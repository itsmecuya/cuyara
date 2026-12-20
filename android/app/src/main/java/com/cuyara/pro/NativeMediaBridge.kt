package com.cuyara.pro

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import java.io.File
import java.io.FileOutputStream
import java.lang.reflect.Proxy
import java.util.UUID
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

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
  private val executor: ExecutorService = Executors.newFixedThreadPool(2)
  private val closed = AtomicBoolean(false)

  fun capabilities(): Map<String, Any?> {
    val ffmpegReady = try {
      Class.forName("com.arthenica.ffmpegkit.FFmpegKit")
      true
    } catch (_: Throwable) {
      false
    }
    return mapOf(
      "androidBitmapCanvas" to true,
      "ffmpegKitNext" to ffmpegReady,
      "ffmpegBackend" to if (ffmpegReady) "FFmpegKitNext" else null,
      "closed" to closed.get(),
    )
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
        val decoded = BitmapFactory.decodeFile(source.absolutePath)
          ?: throw IllegalArgumentException("Gambar sumber tidak dapat dibaca.")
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
        val baseline = (height / 2f) - (paint.ascent() + paint.descent()) / 2f
        canvas.drawText(text, x, baseline, paint)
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
    (session.javaClass.getMethod("getSessionId").invoke(session) as Number).toLong()
  }

  fun cancelFfmpeg(sessionId: Long) {
    if (closed.get()) return
    val ffmpegClass = Class.forName("com.arthenica.ffmpegkit.FFmpegKit")
    ffmpegClass.getMethod("cancel", java.lang.Long.TYPE).invoke(null, sessionId)
  }

  fun resolveAppFile(path: String): File {
    val candidate = File(path).canonicalFile
    val roots = listOf(appContext.filesDir.canonicalFile, appContext.cacheDir.canonicalFile)
    require(roots.any { root -> candidate.toPath().startsWith(root.toPath()) }) {
      "Akses file media di luar direktori privat aplikasi ditolak."
    }
    require(candidate.isFile) { "File media tidak ditemukan." }
    return candidate
  }

  fun close() {
    if (closed.compareAndSet(false, true)) {
      executor.shutdownNow()
    }
  }

  private fun quoteFfmpegArgument(value: String): String =
    "\"" + value.replace("\\", "\\\\").replace("\"", "\\\"") + "\""
}
