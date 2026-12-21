package com.cuyara.pro

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.Rect
import android.graphics.RectF
import android.graphics.Typeface
import android.graphics.pdf.PdfRenderer
import android.os.ParcelFileDescriptor
import android.util.Base64
import java.io.File
import java.io.BufferedOutputStream
import java.io.ByteArrayOutputStream
import java.io.FileOutputStream
import java.lang.reflect.Proxy
import java.net.InetAddress
import java.net.ServerSocket
import java.net.Socket
import java.security.MessageDigest
import java.security.SecureRandom
import java.util.UUID
import kotlin.math.min
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean
import org.json.JSONObject

/**
 * CUYARA Pro native media backend.
 *
 * Bitmap/Canvas work is performed by Android's native graphics stack. FFmpeg
 * execution is delegated to the official FFmpegKitNext Android API when its
 * locally-built AAR is packaged in the APK. No shell process is spawned.
 *
 * FFmpegKitNext is loaded reflectively so the normal app source remains
 * compilable while the separately-built AAR is being prepared by CI.
 */
class NativeMediaBridge(context: Context) {
  data class FfmpegResult(
    val sessionId: Long,
    val success: Boolean,
    val returnCode: String?,
    val output: String?,
    val error: String?,
  )

  private val appContext = context.applicationContext
  private val mediaDir = File(appContext.cacheDir, "cuyara-native-media").apply { mkdirs() }
  data class Endpoint(val port: Int, val token: String)
  data class PdfPageResult(val file: File, val pageCount: Int, val width: Int, val height: Int)

  private val executor: ExecutorService = Executors.newFixedThreadPool(3)
  private val closed = AtomicBoolean(false)
  private val jobs = ConcurrentHashMap<Long, JSONObject>()
  @Volatile private var serverSocket: ServerSocket? = null
  @Volatile private var serverThread: Thread? = null
  @Volatile private var bridgeToken: String? = null

  /**
   * Start an authenticated loopback HTTP bridge consumed by the embedded Node
   * runtime. The port is ephemeral and the bearer token is per-runtime.
   */
  @Synchronized
  fun startServer(): Endpoint {
    check(!closed.get()) { "NativeMediaBridge sudah ditutup." }
    serverSocket?.let { return Endpoint(it.localPort, bridgeToken ?: error("Token bridge hilang.")) }
    val tokenBytes = ByteArray(32).also { SecureRandom().nextBytes(it) }
    val token = tokenBytes.joinToString("") { "%02x".format(it) }
    tokenBytes.fill(0)
    val socket = ServerSocket(0, 16, InetAddress.getByName("127.0.0.1"))
    serverSocket = socket
    bridgeToken = token
    serverThread = Thread({
      while (!closed.get() && !socket.isClosed) {
        try {
          val client = socket.accept()
          executor.execute { handleHttpClient(client) }
        } catch (_: Exception) {
          if (!socket.isClosed && !closed.get()) continue
          break
        }
      }
    }, "CuyaraNativeMediaHttp").apply { isDaemon = true; start() }
    return Endpoint(socket.localPort, token)
  }

  private fun handleHttpClient(client: Socket) {
    client.use { socket ->
      socket.soTimeout = 15000
      try {
        val input = socket.getInputStream()
        val headerBytes = ByteArrayOutputStream()
        var matched = 0
        val delimiter = byteArrayOf(13, 10, 13, 10)
        while (headerBytes.size() < 16_384 && matched < delimiter.size) {
          val value = input.read()
          if (value < 0) break
          headerBytes.write(value)
          matched = if (value.toByte() == delimiter[matched]) matched + 1
          else if (value.toByte() == delimiter[0]) 1 else 0
        }
        require(matched == delimiter.size) { "HTTP header tidak lengkap." }
        val headerText = headerBytes.toString(Charsets.ISO_8859_1.name())
        val lines = headerText.split("\r\n")
        val request = lines.firstOrNull()?.split(" ") ?: emptyList()
        require(request.size >= 2) { "HTTP request tidak valid." }
        val method = request[0].uppercase()
        val target = request[1]
        val headers = lines.drop(1).mapNotNull { line ->
          val index = line.indexOf(':')
          if (index <= 0) null else line.substring(0, index).trim().lowercase() to line.substring(index + 1).trim()
        }.toMap()
        val body = if (headers["transfer-encoding"]?.equals("chunked", ignoreCase = true) == true) {
          readChunkedBody(input)
        } else {
          val contentLength = (headers["content-length"] ?: "0").toIntOrNull() ?: 0
          require(contentLength in 0..32_000_000) { "Ukuran request melebihi batas." }
          ByteArray(contentLength).also { bytes ->
            var offset = 0
            while (offset < contentLength) {
              val count = input.read(bytes, offset, contentLength - offset)
              if (count < 0) break
              offset += count
            }
            require(offset == contentLength) { "Body request tidak lengkap." }
          }
        }
        if (!constantTimeEquals(headers["x-cuyara-media-token"] ?: "", bridgeToken ?: "")) {
          writeHttpResponse(socket, 401, JSONObject().put("ok", false).put("error", "Unauthorized"))
          return
        }
        val response = routeRequest(method, target, body)
        writeHttpResponse(socket, response.first, response.second)
      } catch (error: Throwable) {
        runCatching {
          writeHttpResponse(
            socket,
            400,
            JSONObject().put("ok", false).put("error", error.message ?: "Invalid media request"),
          )
        }
      }
    }
  }

  private fun readChunkedBody(input: java.io.InputStream): ByteArray {
    val output = ByteArrayOutputStream()
    while (true) {
      val sizeLine = readHttpLine(input)
      val size = sizeLine.substringBefore(';').trim().toIntOrNull(16)
        ?: throw IllegalArgumentException("Chunk size tidak valid.")
      if (size == 0) {
        while (readHttpLine(input).isNotEmpty()) Unit
        break
      }
      require(size >= 0 && output.size().toLong() + size <= 32_000_000L) {
        "Ukuran request melebihi batas."
      }
      val chunk = ByteArray(size)
      var offset = 0
      while (offset < size) {
        val count = input.read(chunk, offset, size - offset)
        if (count < 0) throw IllegalArgumentException("Chunk body tidak lengkap.")
        offset += count
      }
      output.write(chunk)
      require(input.read() == 13 && input.read() == 10) { "Delimiter chunk tidak valid." }
    }
    return output.toByteArray()
  }

  private fun readHttpLine(input: java.io.InputStream): String {
    val bytes = ByteArrayOutputStream()
    var previous = -1
    while (bytes.size() < 8192) {
      val value = input.read()
      if (value < 0) throw IllegalArgumentException("HTTP line tidak lengkap.")
      if (previous == 13 && value == 10) {
        val line = bytes.toByteArray()
        return line.copyOf(line.size - 1).toString(Charsets.ISO_8859_1)
      }
      bytes.write(value)
      previous = value
    }
    throw IllegalArgumentException("HTTP line terlalu panjang.")
  }

  private fun routeRequest(method: String, target: String, body: ByteArray): Pair<Int, JSONObject> {
    val path = target.substringBefore('?')
    val query = target.substringAfter('?', "").split('&').mapNotNull {
      val pair = it.split('=', limit = 2)
      if (pair.size == 2) pair[0] to pair[1] else null
    }.toMap()
    return when {
      method == "GET" && path == "/health" ->
        200 to JSONObject(capabilities()).put("ok", true)

      method == "POST" && path == "/canvas/render" -> {
        val data = JSONObject(body.toString(Charsets.UTF_8))
        val output = renderStickerCanvas(
          width = data.getInt("width"),
          height = data.getInt("height"),
          text = data.optString("text", ""),
          backgroundColor = data.optInt("backgroundColor", Color.TRANSPARENT),
          textColor = data.optInt("textColor", Color.WHITE),
          fontSizePx = data.optDouble("fontSizePx", 48.0).toFloat(),
          sourceImagePath = data.optString("sourceImagePath").takeIf { it.isNotBlank() },
        )
        200 to JSONObject().put("ok", true).put("path", output.absolutePath)
      }

      method == "POST" && path == "/canvas/scene" -> {
        val data = JSONObject(body.toString(Charsets.UTF_8))
        val output = renderCanvasScene(
          width = data.getInt("width"),
          height = data.getInt("height"),
          backgroundColor = data.optInt("backgroundColor", Color.TRANSPARENT),
          layers = data.getJSONArray("layers"),
        )
        200 to JSONObject().put("ok", true).put("path", output.absolutePath)
      }

      method == "POST" && path == "/pdf/render" -> {
        val data = JSONObject(body.toString(Charsets.UTF_8))
        val pdfBytes = Base64.decode(data.getString("pdfBase64"), Base64.DEFAULT)
        val rendered = renderPdfBytes(
          pdfBytes = pdfBytes,
          pageIndex = data.getInt("pageIndex"),
          maxWidth = data.optInt("maxWidth", 1440),
          maxHeight = data.optInt("maxHeight", 1800),
        )
        200 to JSONObject()
          .put("ok", true)
          .put("path", rendered.file.absolutePath)
          .put("pageCount", rendered.pageCount)
          .put("width", rendered.width)
          .put("height", rendered.height)
      }

      method == "POST" && path == "/ffmpeg/exec" -> {
        val data = JSONObject(body.toString(Charsets.UTF_8))
        val array = data.getJSONArray("arguments")
        val args = (0 until array.length()).map { array.getString(it) }
        val sessionId = executeFfmpegAsync(args) { result ->
          storeJob(
            result.sessionId,
            JSONObject()
              .put("status", if (result.success) "success" else "failed")
              .put("sessionId", result.sessionId)
              .put("returnCode", result.returnCode)
              .put("output", result.output)
              .put("error", result.error),
          )
        }
        if (!jobs.containsKey(sessionId)) {
          storeJob(sessionId, JSONObject().put("status", "running").put("sessionId", sessionId))
        }
        202 to JSONObject().put("ok", true).put("sessionId", sessionId).put("status", "running")
      }

      method == "GET" && path == "/ffmpeg/job" -> {
        val sessionId = query["id"]?.toLongOrNull()
          ?: return 400 to JSONObject().put("ok", false).put("error", "Job ID tidak valid.")
        val status = jobs[sessionId]
          ?: return 404 to JSONObject().put("ok", false).put("error", "Job tidak ditemukan.")
        200 to JSONObject(status.toString()).put("ok", true)
      }

      method == "POST" && path == "/ffmpeg/cancel" -> {
        val data = JSONObject(body.toString(Charsets.UTF_8))
        val sessionId = data.optLong("sessionId", -1L)
        require(sessionId > 0L) { "Session ID tidak valid." }
        cancelFfmpeg(sessionId)
        storeJob(sessionId, JSONObject().put("status", "cancelled").put("sessionId", sessionId))
        200 to JSONObject().put("ok", true).put("sessionId", sessionId)
      }

      else -> 404 to JSONObject().put("ok", false).put("error", "Route tidak ditemukan.")
    }
  }

  private fun storeJob(sessionId: Long, value: JSONObject) {
    if (jobs.size >= 128 && !jobs.containsKey(sessionId)) {
      jobs.keys.minOrNull()?.let { jobs.remove(it) }
    }
    jobs[sessionId] = value
  }

  private fun constantTimeEquals(left: String, right: String): Boolean =
    MessageDigest.isEqual(left.toByteArray(Charsets.UTF_8), right.toByteArray(Charsets.UTF_8))

  private fun writeHttpResponse(socket: Socket, status: Int, payload: JSONObject) {
    val bytes = payload.toString().toByteArray(Charsets.UTF_8)
    val reason = when (status) {
      200 -> "OK"
      202 -> "Accepted"
      400 -> "Bad Request"
      401 -> "Unauthorized"
      404 -> "Not Found"
      else -> "Internal Server Error"
    }
    val headers = "HTTP/1.1 $status $reason\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: ${bytes.size}\r\nConnection: close\r\nCache-Control: no-store\r\n\r\n"
    val output = BufferedOutputStream(socket.getOutputStream())
    output.write(headers.toByteArray(Charsets.UTF_8))
    output.write(bytes)
    output.flush()
  }

  fun capabilities(): Map<String, Any?> {
    val ffmpegReady = try {
      Class.forName("com.arthenica.ffmpegkit.FFmpegKit")
      true
    } catch (_: Throwable) {
      false
    }
    return mapOf(
      "androidBitmapCanvas" to true,
      "androidPdfRenderer" to true,
      "ffmpegKitNext" to ffmpegReady,
      "ffmpegBackend" to if (ffmpegReady) "FFmpegKitNext" else null,
      "closed" to closed.get(),
    )
  }

  /**
   * Render one PDF page using Android's built-in PdfRenderer. The source must
   * be inside the app-private files/cache directories; no external process is
   * spawned and the result is written to the private native-media cache.
   */
  fun renderPdfBytes(
    pdfBytes: ByteArray,
    pageIndex: Int,
    maxWidth: Int = 1440,
    maxHeight: Int = 1800,
  ): PdfPageResult {
    check(!closed.get()) { "NativeMediaBridge sudah ditutup." }
    require(pdfBytes.isNotEmpty() && pdfBytes.size <= 20 * 1024 * 1024) {
      "Ukuran PDF di luar batas 20 MB."
    }
    require(pageIndex >= 0) { "Indeks halaman PDF tidak valid." }
    require(maxWidth in 320..2048 && maxHeight in 320..2048) { "Dimensi render PDF di luar batas." }

    // Never accept a filesystem path from the Node/WhatsApp request. The
    // native side creates an unpredictable private file and owns its lifetime.
    val source = File(mediaDir, "pdf-input-${UUID.randomUUID()}.pdf")
    FileOutputStream(source).use { stream ->
      stream.write(pdfBytes)
      stream.flush()
    }
    try {
      val descriptor = ParcelFileDescriptor.open(source, ParcelFileDescriptor.MODE_READ_ONLY)
      try {
        val renderer = PdfRenderer(descriptor)
        try {
          val pageCount = renderer.pageCount
          require(pageCount > 0 && pageIndex < pageCount) { "Halaman PDF tidak ditemukan." }
          val page = renderer.openPage(pageIndex)
          try {
            val scale = min(maxWidth.toDouble() / page.width, maxHeight.toDouble() / page.height).coerceAtMost(2.0)
            val width = (page.width * scale).toInt().coerceAtLeast(1)
            val height = (page.height * scale).toInt().coerceAtLeast(1)
            require(width.toLong() * height.toLong() <= 8_388_608L) { "Hasil render PDF terlalu besar." }
            val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
            try {
              bitmap.eraseColor(Color.WHITE)
              page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
              val output = File(mediaDir, "pdf-page-${UUID.randomUUID()}.jpg")
              FileOutputStream(output).use { stream ->
                check(bitmap.compress(Bitmap.CompressFormat.JPEG, 88, stream)) {
                  "Gagal mengompres halaman PDF."
                }
                stream.flush()
              }
              return PdfPageResult(output, pageCount, width, height)
            } finally {
              bitmap.recycle()
            }
          } finally {
            page.close()
          }
        } finally {
          renderer.close()
        }
      } finally {
        runCatching { descriptor.close() }
      }
    } finally {
      runCatching { source.delete() }
    }
  }

  /**
   * Render a PNG with Android Bitmap + Canvas. Optional source image is copied
   * onto the canvas and text is drawn using Android Paint/Typeface.
   */
  fun renderStickerCanvas(
    width: Int,
    height: Int,
    text: String,
    backgroundColor: Int = Color.TRANSPARENT,
    textColor: Int = Color.WHITE,
    fontSizePx: Float = 48f,
    sourceImagePath: String? = null,
  ): File {
    check(!closed.get()) { "NativeMediaBridge sudah ditutup." }
    require(width in 1..4096 && height in 1..4096) { "Ukuran canvas di luar batas." }
    require(width.toLong() * height.toLong() <= 16_777_216L) { "Canvas terlalu besar." }
    require(text.length <= 4000) { "Teks terlalu panjang." }
    require(fontSizePx.isFinite() && fontSizePx in 1f..1024f) { "Ukuran font tidak valid." }

    val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
    try {
      val canvas = Canvas(bitmap)
      canvas.drawColor(backgroundColor)
      if (!sourceImagePath.isNullOrBlank()) {
        val source = resolveAppFile(sourceImagePath)
        val boundsOptions = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeFile(source.absolutePath, boundsOptions)
        val sourceWidth = boundsOptions.outWidth
        val sourceHeight = boundsOptions.outHeight
        require(sourceWidth in 1..32768 && sourceHeight in 1..32768) {
          "Dimensi gambar sumber tidak valid."
        }
        require(sourceWidth.toLong() * sourceHeight.toLong() <= 268_435_456L) {
          "Gambar sumber melampaui batas 268 megapiksel."
        }
        val targetMax = maxOf(width, height).coerceAtMost(4096)
        var sampleSize = 1
        while (sourceWidth / sampleSize > targetMax || sourceHeight / sampleSize > targetMax) {
          sampleSize *= 2
        }
        val decoded = BitmapFactory.decodeFile(
          source.absolutePath,
          BitmapFactory.Options().apply {
            inSampleSize = sampleSize
            inPreferredConfig = Bitmap.Config.ARGB_8888
          },
        ) ?: throw IllegalArgumentException("Gambar sumber tidak dapat dibaca.")
        try {
          val destination = RectF(0f, 0f, width.toFloat(), height.toFloat())
          canvas.drawBitmap(decoded, null, destination, Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG))
        } finally {
          decoded.recycle()
        }
      }
      if (text.isNotEmpty()) {
        val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
          color = textColor
          textSize = fontSizePx
          typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
          textAlign = Paint.Align.CENTER
          setShadowLayer(3f, 1f, 2f, Color.BLACK)
        }
        val x = width / 2f
        val lines = text.split('\n').take(32)
        val lineHeight = fontSizePx * 1.25f
        val totalTextHeight = lineHeight * lines.size
        val firstBaseline = (height - totalTextHeight) / 2f - paint.ascent()
        lines.forEachIndexed { index, line ->
          val safeLine = if (line.length > 96) line.take(93) + "..." else line
          canvas.drawText(safeLine, x, firstBaseline + index * lineHeight, paint)
        }
      }
      val output = File(mediaDir, "sticker-${UUID.randomUUID()}.png")
      FileOutputStream(output).use { stream ->
        check(bitmap.compress(Bitmap.CompressFormat.PNG, 100, stream)) {
          "Gagal mengompres Bitmap menjadi PNG."
        }
        stream.flush()
      }
      return output
    } finally {
      bitmap.recycle()
    }
  }

  /**
   * Render a bounded, declarative scene using Android's native Canvas.
   * Coordinates are absolute pixels; image paths are restricted to app-private
   * storage. The bridge deliberately accepts drawing primitives, not scripts.
   */
  fun renderCanvasScene(
    width: Int,
    height: Int,
    backgroundColor: Int = Color.TRANSPARENT,
    layers: org.json.JSONArray,
  ): File {
    check(!closed.get()) { "NativeMediaBridge sudah ditutup." }
    require(width in 1..4096 && height in 1..4096) { "Ukuran canvas di luar batas." }
    require(width.toLong() * height.toLong() <= 16_777_216L) { "Canvas terlalu besar." }
    require(layers.length() in 1..200) { "Scene harus memiliki 1 sampai 200 layer." }

    fun color(layer: JSONObject, key: String, fallback: Int): Int {
      val value = layer.opt(key)
      return when (value) {
        is Number -> value.toInt()
        is String -> runCatching { Color.parseColor(value) }.getOrDefault(fallback)
        else -> fallback
      }
    }
    fun number(layer: JSONObject, key: String, fallback: Float): Float {
      val value = layer.optDouble(key, fallback.toDouble()).toFloat()
      require(value.isFinite() && kotlin.math.abs(value) <= 8192f) { "Koordinat scene tidak valid: $key" }
      return value
    }
    fun wrappedLines(text: String, paint: Paint, maxWidth: Float, maxLines: Int): List<String> {
      val output = mutableListOf<String>()
      text.split('\n').forEach { paragraph ->
        if (paragraph.isEmpty()) {
          output.add("")
        } else {
          var line = ""
          paragraph.split(Regex("\\s+")).forEach { word ->
            val candidate = if (line.isEmpty()) word else "$line $word"
            if (line.isNotEmpty() && paint.measureText(candidate) > maxWidth) {
              output.add(line)
              line = word
            } else line = candidate
          }
          if (line.isNotEmpty()) output.add(line)
        }
      }
      return output.take(maxLines)
    }

    val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
    try {
      val canvas = Canvas(bitmap)
      canvas.drawColor(backgroundColor)
      for (index in 0 until layers.length()) {
        val layer = layers.optJSONObject(index) ?: throw IllegalArgumentException("Layer $index bukan object.")
        val type = layer.optString("type").lowercase()
        val x = number(layer, "x", 0f)
        val y = number(layer, "y", 0f)
        val w = number(layer, "width", width.toFloat())
        val h = number(layer, "height", height.toFloat())
        require(w >= 0f && h >= 0f) { "Dimensi layer tidak valid." }
        val bounds = RectF(x, y, x + w, y + h)
        when (type) {
          "rect", "roundrect" -> {
            val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
              color = color(layer, "color", Color.TRANSPARENT)
              style = if (layer.optBoolean("stroke", false)) Paint.Style.STROKE else Paint.Style.FILL
              strokeWidth = number(layer, "strokeWidth", 1f).coerceIn(0f, 128f)
            }
            if (type == "roundrect") canvas.drawRoundRect(bounds, number(layer, "radius", 16f), number(layer, "radius", 16f), paint)
            else canvas.drawRect(bounds, paint)
          }
          "circle" -> {
            val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
              color = color(layer, "color", Color.TRANSPARENT)
              style = if (layer.optBoolean("stroke", false)) Paint.Style.STROKE else Paint.Style.FILL
              strokeWidth = number(layer, "strokeWidth", 1f).coerceIn(0f, 128f)
            }
            canvas.drawCircle(x + w / 2f, y + h / 2f, min(w, h) / 2f, paint)
          }
          "line" -> {
            val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
              color = color(layer, "color", Color.WHITE)
              strokeWidth = number(layer, "strokeWidth", 2f).coerceIn(0.1f, 128f)
            }
            canvas.drawLine(x, y, x + w, y + h, paint)
          }
          "image" -> {
            val sourcePath = layer.optString("path")
            require(sourcePath.isNotBlank()) { "Image layer $index tidak memiliki path." }
            require(w > 0f && h > 0f) { "Image layer $index harus memiliki area positif." }
            val source = resolveAppFile(sourcePath)
            val boundsOptions = BitmapFactory.Options().apply { inJustDecodeBounds = true }
            BitmapFactory.decodeFile(source.absolutePath, boundsOptions)
            val sourceWidth = boundsOptions.outWidth
            val sourceHeight = boundsOptions.outHeight
            require(sourceWidth in 1..32768 && sourceHeight in 1..32768) {
              "Dimensi sumber image layer $index tidak valid."
            }
            require(sourceWidth.toLong() * sourceHeight.toLong() <= 268_435_456L) {
              "Image layer $index melampaui batas 268 megapiksel."
            }
            val targetMax = (maxOf(w, h).toInt().coerceAtLeast(1) * 2).coerceAtMost(4096)
            var sampleSize = 1
            while (sourceWidth / sampleSize > targetMax || sourceHeight / sampleSize > targetMax) {
              sampleSize *= 2
            }
            val decoded = BitmapFactory.decodeFile(
              source.absolutePath,
              BitmapFactory.Options().apply {
                inSampleSize = sampleSize
                inPreferredConfig = Bitmap.Config.ARGB_8888
              },
            ) ?: throw IllegalArgumentException("Image layer $index tidak dapat dibaca.")
            try {
              val fit = layer.optString("fit", "cover").lowercase()
              val paint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG).apply {
                alpha = layer.optInt("alpha", 255).coerceIn(0, 255)
              }
              canvas.save()
              if (layer.optBoolean("clipCircle", false)) {
                val clip = Path().apply {
                  addCircle(bounds.centerX(), bounds.centerY(), min(w, h) / 2f, Path.Direction.CW)
                }
                canvas.clipPath(clip)
              }
              val destination = when (fit) {
                "contain" -> {
                  val scale = min(w / decoded.width.toFloat(), h / decoded.height.toFloat())
                  val dw = decoded.width * scale
                  val dh = decoded.height * scale
                  RectF(x + (w - dw) / 2f, y + (h - dh) / 2f, x + (w + dw) / 2f, y + (h + dh) / 2f)
                }
                "stretch" -> bounds
                else -> {
                  val sourceRatio = decoded.width.toFloat() / decoded.height.toFloat()
                  val targetRatio = if (h == 0f) sourceRatio else w / h
                  val src = if (sourceRatio > targetRatio) {
                    val cropWidth = (decoded.height * targetRatio).toInt().coerceAtLeast(1)
                    val left = (decoded.width - cropWidth) / 2
                    Rect(left, 0, left + cropWidth, decoded.height)
                  } else {
                    val cropHeight = (decoded.width / targetRatio).toInt().coerceAtLeast(1)
                    val top = (decoded.height - cropHeight) / 2
                    Rect(0, top, decoded.width, top + cropHeight)
                  }
                  canvas.drawBitmap(decoded, src, bounds, paint)
                  null
                }
              }
              if (destination != null) canvas.drawBitmap(decoded, null, destination, paint)
              canvas.restore()
            } finally {
              decoded.recycle()
            }
          }
          "text" -> {
            val text = layer.optString("text")
            require(text.length <= 4000) { "Teks layer terlalu panjang." }
            if (text.isNotEmpty()) {
              val fontSize = number(layer, "fontSize", 32f).coerceIn(1f, 512f)
              val bold = layer.optBoolean("bold", false)
              val family = layer.optString("fontFamily", "sans-serif")
              val align = when (layer.optString("align", "left").lowercase()) {
                "center" -> Paint.Align.CENTER
                "right" -> Paint.Align.RIGHT
                else -> Paint.Align.LEFT
              }
              val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = color(layer, "color", Color.WHITE)
                textSize = fontSize
                textAlign = align
                typeface = Typeface.create(family, if (bold) Typeface.BOLD else Typeface.NORMAL)
              }
              val maxWidth = number(layer, "maxWidth", if (w > 0f) w else width.toFloat()).coerceIn(1f, width.toFloat() * 2f)
              val lines = wrappedLines(text, paint, maxWidth, layer.optInt("maxLines", 32).coerceIn(1, 64))
              val lineHeight = number(layer, "lineHeight", fontSize * 1.2f).coerceIn(fontSize * 0.8f, fontSize * 2.5f)
              val totalHeight = lines.size * lineHeight
              val vertical = layer.optString("verticalAlign", "top").lowercase()
              val startY = when (vertical) {
                "center" -> y + (h - totalHeight) / 2f - paint.ascent()
                "bottom" -> y + h - totalHeight - paint.ascent()
                else -> y - paint.ascent()
              }
              val strokeWidth = number(layer, "strokeWidth", 0f).coerceIn(0f, 32f)
              val strokeColor = color(layer, "strokeColor", Color.TRANSPARENT)
              val shadowRadius = number(layer, "shadowRadius", 0f).coerceIn(0f, 64f)
              val shadowColor = color(layer, "shadowColor", Color.BLACK)
              val shadowDx = number(layer, "shadowDx", 0f)
              val shadowDy = number(layer, "shadowDy", 0f)
              val textX = when (align) {
                Paint.Align.CENTER -> x + w / 2f
                Paint.Align.RIGHT -> x + w
                else -> x
              }
              lines.forEachIndexed { lineIndex, line ->
                val baseline = startY + lineIndex * lineHeight
                if (strokeWidth > 0f) {
                  val stroke = Paint(paint).apply {
                    style = Paint.Style.STROKE
                    this.strokeWidth = strokeWidth
                    color = strokeColor
                    clearShadowLayer()
                  }
                  canvas.drawText(line, textX, baseline, stroke)
                }
                if (shadowRadius > 0f) paint.setShadowLayer(shadowRadius, shadowDx, shadowDy, shadowColor)
                canvas.drawText(line, textX, baseline, paint)
                paint.clearShadowLayer()
              }
            }
          }
          else -> throw IllegalArgumentException("Jenis layer tidak didukung: $type")
        }
      }
      val output = File(mediaDir, "scene-${UUID.randomUUID()}.png")
      FileOutputStream(output).use { stream ->
        check(bitmap.compress(Bitmap.CompressFormat.PNG, 100, stream)) { "Gagal mengompres scene menjadi PNG." }
        stream.flush()
      }
      return output
    } finally {
      bitmap.recycle()
    }
  }

  fun renderStickerCanvasAsync(
    width: Int,
    height: Int,
    text: String,
    backgroundColor: Int = Color.TRANSPARENT,
    textColor: Int = Color.WHITE,
    fontSizePx: Float = 48f,
    sourceImagePath: String? = null,
    onComplete: (Result<File>) -> Unit,
  ) {
    check(!closed.get()) { "NativeMediaBridge sudah ditutup." }
    executor.execute {
      val result = runCatching {
        renderStickerCanvas(width, height, text, backgroundColor, textColor, fontSizePx, sourceImagePath)
      }
      onComplete(result)
    }
  }

  /**
   * Run FFmpeg asynchronously through FFmpegKitNext. Arguments are passed as
   * individually quoted tokens; they are never sent to a shell.
   */
  fun executeFfmpegAsync(
    arguments: List<String>,
    onComplete: (FfmpegResult) -> Unit,
  ): Long {
    check(!closed.get()) { "NativeMediaBridge sudah ditutup." }
    require(arguments.isNotEmpty() && arguments.size <= 256) { "Argumen FFmpeg tidak valid." }
    require(arguments.all { it.isNotEmpty() && it.length <= 8192 && !it.contains('\u0000') }) {
      "Argumen FFmpeg mengandung nilai tidak valid."
    }

    val ffmpegClass = try {
      Class.forName("com.arthenica.ffmpegkit.FFmpegKit")
    } catch (error: Throwable) {
      throw IllegalStateException(
        "FFmpegKitNext belum dibundel. Jalankan workflow build-ffmpegkitnext-android terlebih dahulu.",
        error,
      )
    }
    val callbackClass = Class.forName("com.arthenica.ffmpegkit.FFmpegSessionCompleteCallback")
    val command = arguments.joinToString(" ") { quoteFfmpegArgument(it) }
    val callback = Proxy.newProxyInstance(
      callbackClass.classLoader,
      arrayOf(callbackClass),
    ) { _, method, args ->
      if (method.name == "apply" && !args.isNullOrEmpty()) {
        val session = args[0]
        val sessionId = (session.javaClass.getMethod("getSessionId").invoke(session) as Number).toLong()
        val returnCode = session.javaClass.getMethod("getReturnCode").invoke(session)
        val returnText = returnCode?.toString()
        val output = session.javaClass.getMethod("getOutput").invoke(session)?.toString()
        val failure = session.javaClass.getMethod("getFailStackTrace").invoke(session)?.toString()
        onComplete(
          FfmpegResult(
            sessionId = sessionId,
            success = returnText == "0",
            returnCode = returnText,
            output = output,
            error = failure,
          ),
        )
      }
      null
    }
    val session = ffmpegClass
      .getMethod("executeAsync", String::class.java, callbackClass)
      .invoke(null, command, callback)
    return (session.javaClass.getMethod("getSessionId").invoke(session) as Number).toLong()
  }

  fun cancelFfmpeg(sessionId: Long) {
    if (closed.get()) return
    val ffmpegClass = Class.forName("com.arthenica.ffmpegkit.FFmpegKit")
    ffmpegClass.getMethod("cancel", java.lang.Long.TYPE).invoke(null, sessionId)
  }

  fun resolveAppFile(path: String): File {
    require(path.isNotBlank() && path.length <= 4096 && !path.contains('\u0000')) {
      "Path file media tidak valid."
    }

    // Resolve symlinks and traversal before checking containment. A plain
    // string-prefix check on the uncanonicalized input is not sufficient.
    val candidatePath = File(path).canonicalPath
    val rootPaths = listOf(appContext.filesDir, appContext.cacheDir).map { it.canonicalPath }
    val isInsidePrivateRoot = rootPaths.any { rootPath ->
      candidatePath.startsWith(rootPath + File.separator)
    }
    require(isInsidePrivateRoot) {
      "Akses file media di luar direktori privat aplikasi ditolak."
    }

    val candidate = File(candidatePath)
    require(candidate.isFile) { "File media tidak ditemukan." }
    return candidate
  }

  fun close() {
    if (closed.compareAndSet(false, true)) {
      runCatching { serverSocket?.close() }
      serverSocket = null
      bridgeToken = null
      serverThread?.interrupt()
      serverThread = null
      executor.shutdownNow()
      jobs.clear()
    }
  }

  private fun quoteFfmpegArgument(value: String): String =
    "\"" + value.replace("\\", "\\\\").replace("\"", "\\\"") + "\""
}
