package com.cuyara.pro

import android.content.Context
import java.io.File
import java.security.SecureRandom

/**
 * CUYARA Pro — Kotlin Native Runtime Bridge (com.cuyara.pro)
 *
 * Keamanan:
 * - Token IPC dibuat acak per-boot via SecureRandom (256-bit hex).
 * - Token tidak pernah di-hardcode, tidak disimpan ke SharedPreferences, dan tidak di-log.
 * - Server embedded selalu bind ke `127.0.0.1`.
 */
class CuyaraNodeBridge(
  private val onStatus: (status: String, detail: String) -> Unit = { _, _ -> },
  private val onLog: (level: String, message: String) -> Unit = { _, _ -> },
  private val onError: (code: String, message: String) -> Unit = { _, _ -> },
) {
  @Volatile
  private var internalToken: String? = null

  @Volatile
  private var nativeLoaded: Boolean = false

  @Volatile
  private var loadError: String? = null

  @Volatile
  private var nativeMediaBridge: NativeMediaBridge? = null

  init {
    nativeLoaded = try {
      System.loadLibrary("node")
      System.loadLibrary("cuyara_node_bridge")
      loadError = null
      true
    } catch (err: UnsatisfiedLinkError) {
      loadError = err.message ?: "UnsatisfiedLinkError"
      false
    } catch (err: SecurityException) {
      loadError = err.message ?: "SecurityException"
      false
    }
  }

  fun isNativeAvailable(): Boolean = nativeLoaded

  fun getLoadError(): String? = loadError

  @Synchronized
  fun getOrCreateInternalToken(): String {
    internalToken?.let { return it }
    val bytes = ByteArray(32)
    SecureRandom().nextBytes(bytes)
    val hex = bytes.joinToString("") { "%02x".format(it) }
    internalToken = hex
    return hex
  }

  @Synchronized
  fun invalidateToken() {
    internalToken = null
  }

  fun initialize(context: Context): Boolean {
    if (!nativeLoaded) {
      val msg = "Native library libnode.so (arm64-v8a) belum dibundel." + (loadError?.let { " ($it)" } ?: "")
      onStatus("unavailable", msg)
      return false
    }
    val filesRoot = context.filesDir
    val appDir = File(filesRoot, "cuyara-bot").apply { mkdirs() }
    val dbDir = File(filesRoot, "database").apply { mkdirs() }
    val storageDir = File(filesRoot, "storage").apply { mkdirs() }
    val sessionDir = File(filesRoot, "session").apply { mkdirs() }
    val token = getOrCreateInternalToken()
    nativeMediaBridge?.close()
    nativeMediaBridge = NativeMediaBridge(context.applicationContext)
    val mediaEndpoint = nativeMediaBridge!!.startServer()
    val initialized = nativeInit(
      appDir.absolutePath,
      dbDir.absolutePath,
      storageDir.absolutePath,
      sessionDir.absolutePath,
      token,
      mediaEndpoint.port,
      mediaEndpoint.token,
    )
    if (!initialized) {
      nativeMediaBridge?.close()
      nativeMediaBridge = null
    }
    return initialized
  }

  fun getNativeMediaBridge(): NativeMediaBridge? = nativeMediaBridge

  fun startBot(entryScript: String, host: String = "127.0.0.1", port: Int = 3000): Int {
    if (!nativeLoaded) return -1
    val safeHost = if (host == "127.0.0.1" || host == "localhost") host else "127.0.0.1"
    return nativeStartBot(entryScript, safeHost, port)
  }

  fun stopBot(): Boolean = if (nativeLoaded) nativeStopBot() else false
  fun restartBot(): Boolean = if (nativeLoaded) nativeRestartBot() else false
  fun sendArgs(argsJson: String): Boolean = if (nativeLoaded) nativeSendArgs(argsJson) else false
  fun getState(): String = if (nativeLoaded) nativeGetState() else "unavailable"
  fun isRunning(): Boolean = if (nativeLoaded) nativeIsRunning() else false
  fun getLastError(): String = if (nativeLoaded) nativeGetLastError() else (loadError ?: "Native library unavailable")

  fun release() {
    nativeMediaBridge?.close()
    nativeMediaBridge = null
    if (nativeLoaded) {
      nativeRelease()
    }
    invalidateToken()
  }

  @Suppress("unused")
  fun onNativeStatus(status: String, detail: String) {
    onStatus(status, detail)
  }

  @Suppress("unused")
  fun onNativeLog(level: String, message: String) {
    onLog(level, message)
  }

  @Suppress("unused")
  fun onNativeError(code: String, message: String) {
    onError(code, message)
  }

  private external fun nativeInit(
    appDir: String,
    dbDir: String,
    storageDir: String,
    sessionDir: String,
    internalToken: String,
    mediaBridgePort: Int,
    mediaBridgeToken: String,
  ): Boolean

  private external fun nativeStartBot(entryScript: String, host: String, port: Int): Int
  private external fun nativeStopBot(): Boolean
  private external fun nativeRestartBot(): Boolean
  private external fun nativeSendArgs(argsJson: String): Boolean
  private external fun nativeGetState(): String
  private external fun nativeIsRunning(): Boolean
  private external fun nativeGetLastError(): String
  private external fun nativeRelease()
}
