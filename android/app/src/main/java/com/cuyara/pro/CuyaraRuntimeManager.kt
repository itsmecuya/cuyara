package com.cuyara.pro

import android.content.Context
import android.content.res.AssetManager
import android.util.Log
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.CopyOnWriteArrayList

/**
 * CUYARA Pro — Singleton Runtime Manager (com.cuyara.pro)
 *
 * Menjamin hanya SATU instance Node.js runtime yang berjalan di dalam proses Android,
 * termasuk saat WebView di-reload atau Activity dibuat ulang.
 * Mengelola:
 * - Ekstraksi asset `cuyara-bot` ke internal storage (`filesDir/cuyara-bot`)
 * - Inisialisasi & start/stop/restart runtime native via `CuyaraNodeBridge`
 * - Token IPC acak per-boot (hanya di memori native/Kotlin, tidak pernah di public assets)
 * - Authenticated loopback IPC (`127.0.0.1:3000`)
 */
object CuyaraRuntimeManager {
  private const val TAG = "CuyaraRuntimeManager"
  const val LOCAL_HOST = "127.0.0.1"
  const val LOCAL_PORT = 3000
  const val LOCAL_BASE_URL = "http://$LOCAL_HOST:$LOCAL_PORT"
  const val INTERNAL_TOKEN_HEADER = "x-cuyara-internal-token"
  private const val ASSET_BUNDLE_DIR = "cuyara-bot"
  private const val ASSET_STAMP_FILE = ".cuyara_bundle_version"
  private const val MAX_LOG_LINES = 200

  @Volatile
  private var bridge: CuyaraNodeBridge? = null

  @Volatile
  private var currentStatus: String = "idle"

  @Volatile
  private var currentDetail: String = "Runtime belum dimulai"

  @Volatile
  private var lastError: String = ""

  private val listeners = CopyOnWriteArrayList<(status: String, detail: String) -> Unit>()
  private val recentLogs = ArrayDeque<String>()

  fun addStatusListener(listener: (status: String, detail: String) -> Unit) {
    listeners.addIfAbsent(listener)
    listener(currentStatus, currentDetail)
  }

  fun removeStatusListener(listener: (status: String, detail: String) -> Unit) {
    listeners.remove(listener)
  }

  fun getStatus(): String = currentStatus
  fun getDetail(): String = currentDetail
  fun getLastError(): String = lastError

  @Synchronized
  fun getRecentLogs(): List<String> = recentLogs.toList()

  @Synchronized
  private fun appendLog(level: String, message: String) {
    val line = "[$level] $message"
    if (recentLogs.size >= MAX_LOG_LINES) {
      recentLogs.removeFirst()
    }
    recentLogs.addLast(line)
    Log.i(TAG, line)
  }

  private fun notifyStatus(status: String, detail: String) {
    currentStatus = status
    currentDetail = detail
    for (listener in listeners) {
      try {
        listener(status, detail)
      } catch (_: Exception) {}
    }
  }

  @Synchronized
  fun ensureBridge(): CuyaraNodeBridge {
    bridge?.let { return it }
    val created = CuyaraNodeBridge(
      onStatus = { status, detail -> notifyStatus(status, detail) },
      onLog = { level, message -> appendLog(level, message) },
      onError = { code, message ->
        lastError = "$code: $message"
        appendLog("error", lastError)
      },
    )
    bridge = created
    if (!created.isNativeAvailable()) {
      notifyStatus("unavailable", "libnode.so (arm64-v8a) belum dibundel di APK ini.")
    }
    return created
  }

  fun isNativeAvailable(): Boolean = ensureBridge().isNativeAvailable()

  fun isRunning(): Boolean = ensureBridge().isRunning()

  fun getInternalToken(): String? {
    val b = bridge ?: return null
    return if (b.isNativeAvailable()) b.getOrCreateInternalToken() else null
  }

  @Synchronized
  fun startRuntime(context: Context): Boolean {
    val appContext = context.applicationContext
    val b = ensureBridge()
    if (!b.isNativeAvailable()) {
      val msg = "Native runtime libnode.so (arm64-v8a) belum tersedia pada build ini."
      lastError = msg
      notifyStatus("unavailable", msg)
      return false
    }
    if (b.isRunning()) {
      notifyStatus("running", "Embedded Node.js runtime sudah aktif")
      return true
    }

    return try {
      val appDir = File(appContext.filesDir, ASSET_BUNDLE_DIR)
      syncAssetsIfNeeded(appContext.assets, ASSET_BUNDLE_DIR, appDir)
      val entryScript = File(appDir, "server.js")
      if (!entryScript.exists()) {
        val msg = "server.js tidak ditemukan di ${entryScript.absolutePath}"
        lastError = msg
        notifyStatus("fatal", msg)
        return false
      }

      if (!b.initialize(appContext)) {
        val msg = b.getLastError()
        lastError = msg
        notifyStatus("fatal", msg)
        return false
      }

      val rc = b.startBot(entryScript.absolutePath, LOCAL_HOST, LOCAL_PORT)
      if (rc != 0) {
        val msg = "nativeStartBot gagal (rc=$rc): ${b.getLastError()}"
        lastError = msg
        notifyStatus("fatal", msg)
        false
      } else {
        notifyStatus("starting", "Memulai server lokal $LOCAL_BASE_URL")
        true
      }
    } catch (ex: Exception) {
      lastError = ex.message ?: ex.javaClass.simpleName
      notifyStatus("fatal", lastError)
      false
    }
  }

  fun requestGracefulStop(): Boolean {
    val b = bridge ?: return false
    if (!b.isRunning()) {
      notifyStatus("stopped", "Runtime tidak aktif")
      return true
    }
    b.stopBot()
    return postLocalIpc("/api/bot/stop", JSONObject().put("reason", "android_service_stop"))
  }

  fun requestGracefulRestart(reason: String = "android_manual_restart"): Boolean {
    val b = bridge ?: return false
    if (!b.isRunning()) {
      return false
    }
    b.restartBot()
    return postLocalIpc("/api/bot/restart", JSONObject().put("reason", reason))
  }

  fun postLocalIpc(path: String, payload: JSONObject): Boolean {
    val allowedPaths = setOf("/api/bot/stop", "/api/bot/restart", "/api/device/telemetry")
    if (!allowedPaths.contains(path)) {
      Log.w(TAG, "Blocked unauthorized local IPC path: $path")
      return false
    }
    val token = getInternalToken()?.takeIf { it.length >= 16 } ?: return false
    return try {
      val url = URL("$LOCAL_BASE_URL$path")
      val conn = (url.openConnection() as HttpURLConnection).apply {
        requestMethod = "POST"
        connectTimeout = 4000
        readTimeout = 8000
        doOutput = true
        setRequestProperty("Content-Type", "application/json")
        setRequestProperty(INTERNAL_TOKEN_HEADER, token)
      }
      OutputStreamWriter(conn.outputStream).use { it.write(payload.toString()) }
      val code = conn.responseCode
      conn.disconnect()
      code in 200..299
    } catch (_: Exception) {
      false
    }
  }

  fun isLocalServerHealthy(): Boolean {
    var conn: HttpURLConnection? = null
    return try {
      val url = URL("$LOCAL_BASE_URL/api/health")
      conn = (url.openConnection() as HttpURLConnection).apply {
        requestMethod = "GET"
        connectTimeout = 1500
        readTimeout = 2000
      }
      conn.responseCode == HttpURLConnection.HTTP_OK
    } catch (_: Exception) {
      false
    } finally {
      conn?.disconnect()
    }
  }

  @Synchronized
  fun release() {
    bridge?.release()
    bridge = null
    notifyStatus("stopped", "Runtime dilepaskan")
  }

  private fun syncAssetsIfNeeded(assets: AssetManager, assetRoot: String, destDir: File) {
    val expectedStamp = "${BuildConfig.VERSION_NAME}-${BuildConfig.VERSION_CODE}"
    val stampFile = File(destDir, ASSET_STAMP_FILE)
    val tmpStampFile = File(destDir, "$ASSET_STAMP_FILE.tmp")
    if (destDir.exists() && stampFile.exists() && stampFile.readText().trim() == expectedStamp) {
      return
    }
    destDir.mkdirs()
    try {
      stampFile.delete()
      copyAssetTree(assets, assetRoot, destDir)
      tmpStampFile.writeText(expectedStamp)
      if (!tmpStampFile.renameTo(stampFile)) {
        stampFile.writeText(expectedStamp)
        tmpStampFile.delete()
      }
    } catch (ex: Exception) {
      tmpStampFile.delete()
      stampFile.delete()
      throw ex
    }
  }

  private fun copyAssetTree(assets: AssetManager, assetPath: String, dest: File) {
    val children = assets.list(assetPath) ?: return
    if (children.isEmpty()) {
      // File leaf
      dest.parentFile?.mkdirs()
      assets.open(assetPath).use { input ->
        FileOutputStream(dest).use { output ->
          input.copyTo(output)
        }
      }
    } else {
      dest.mkdirs()
      for (child in children) {
        copyAssetTree(assets, "$assetPath/$child", File(dest, child))
      }
    }
  }
}
