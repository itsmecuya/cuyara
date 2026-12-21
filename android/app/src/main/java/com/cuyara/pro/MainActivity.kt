package com.cuyara.pro

import android.Manifest
import android.annotation.SuppressLint
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.webkit.JavascriptInterface
import android.webkit.SslErrorHandler
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.net.http.SslError
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat

/**
 * MainActivity CUYARA Pro (com.cuyara.pro) — AMOLED Purple Black Dominant Shell.
 *
 * Keamanan & Lifecycle:
 * - WebView hanya memuat `http://127.0.0.1:3000` (atau status lokal jujur bila `libnode.so` belum dibundel).
 * - Reload WebView TIDAK pernah membuat ulang/menduplikasi Node.js runtime.
 * - Token IPC TIDAK pernah diekspos ke JavaScript bridge maupun asset publik.
 * - SSL error selalu dibatalkan (tidak pernah proceed).
 */
class MainActivity : AppCompatActivity() {
  private lateinit var webView: WebView
  private val handler = Handler(Looper.getMainLooper())
  private var polling = false
  @Volatile private var nativeCheckInProgress = false

  private val notifPermissionLauncher = registerForActivityResult(
    ActivityResultContracts.RequestPermission(),
  ) { _ ->
    startBotService()
  }

  private val statusListener: (String, String) -> Unit = { status, detail ->
    handler.post {
      if (status == "running") {
        pollUntilLocalServerReady()
      } else if (status == "unavailable" || status == "fatal") {
        renderNativeStatusPage(status, detail)
      }
    }
  }

  @SuppressLint("SetJavaScriptEnabled")
  @Suppress("DEPRECATION")
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)

    webView = WebView(this).apply {
      setBackgroundColor(Color.parseColor("#030107"))
      settings.apply {
        javaScriptEnabled = true
        domStorageEnabled = true
        databaseEnabled = true
        cacheMode = WebSettings.LOAD_DEFAULT
        mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
        allowFileAccess = false
        allowFileAccessFromFileURLs = false
        allowUniversalAccessFromFileURLs = false
        allowContentAccess = true
      }
      addJavascriptInterface(SafeNativeBridge(), "CuyaraNative")
      webViewClient = object : WebViewClient() {
        override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
          val uri = request?.url ?: return false
          val host = uri.host ?: return false
          if (host == "127.0.0.1" || host == "localhost") {
            return false
          }
          // Open external HTTPS links in system browser safely
          if (uri.scheme == "https") {
            startActivity(Intent(Intent.ACTION_VIEW, uri))
          }
          return true
        }

        override fun onReceivedSslError(
          view: WebView?,
          handler: SslErrorHandler?,
          error: SslError?,
        ) {
          // Always reject invalid TLS certificates; never bypass SSL verification.
          handler?.cancel()
        }
      }
    }
    setContentView(webView)

    onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
      override fun handleOnBackPressed() {
        if (::webView.isInitialized && webView.canGoBack()) {
          webView.goBack()
        } else {
          isEnabled = false
          onBackPressedDispatcher.onBackPressed()
        }
      }
    })

    CuyaraRuntimeManager.addStatusListener(statusListener)

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
      ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
    ) {
      notifPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
    } else {
      startBotService()
    }

    // Never load libnode.so synchronously on the UI thread. System.loadLibrary()
    // can take several seconds on first launch and previously caused startup ANRs.
    renderNativeStatusPage("starting", "Menyiapkan runtime CUYARA Pro...")
    checkNativeRuntimeInBackground()
  }

  override fun onResume() {
    super.onResume()
    // Native availability check is performed off-main-thread; this also recovers
    // the dashboard after the Activity is recreated following a process restart.
    checkNativeRuntimeInBackground()
  }

  private fun checkNativeRuntimeInBackground() {
    if (nativeCheckInProgress || isFinishing || isDestroyed) return
    nativeCheckInProgress = true
    Thread({
      val available = runCatching { CuyaraRuntimeManager.isNativeAvailable() }.getOrDefault(false)
      handler.post {
        nativeCheckInProgress = false
        if (isFinishing || isDestroyed) return@post
        if (available) {
          pollUntilLocalServerReady()
        } else {
          val detail = CuyaraRuntimeManager.getLastError().ifBlank {
            "Native runtime libnode.so (arm64-v8a) tidak tersedia."
          }
          renderNativeStatusPage("unavailable", detail)
        }
      }
    }, "cuyara-native-loader").start()
  }

  private fun startBotService() {
    val intent = Intent(this, CuyaraBotService::class.java).apply {
      action = CuyaraBotService.ACTION_START
    }
    try {
      ContextCompat.startForegroundService(this, intent)
    } catch (_: Exception) {
      // Foreground service start may be blocked if app is backgrounded
    }
  }

  private fun pollUntilLocalServerReady(attempts: Int = 0) {
    if (polling && attempts == 0) return
    polling = true
    Thread {
      val healthy = CuyaraRuntimeManager.isLocalServerHealthy()
      handler.post {
        if (isFinishing || isDestroyed) {
          polling = false
          return@post
        }
        if (healthy) {
          polling = false
          val current = webView.url ?: ""
          if (!current.startsWith(CuyaraRuntimeManager.LOCAL_BASE_URL)) {
            webView.loadUrl(CuyaraRuntimeManager.LOCAL_BASE_URL)
          }
        } else if (attempts < 120 && !isFinishing && !isDestroyed) {
          handler.postDelayed({ pollUntilLocalServerReady(attempts + 1) }, 500L)
        } else {
          polling = false
          if (!isFinishing && !isDestroyed) {
            renderNativeStatusPage(
              "waiting",
              "Runtime Node.js sudah dimuat, tetapi server lokal CUYARA belum siap setelah 60 detik. Tekan tombol Coba Muat Ulang Runtime untuk mencoba kembali.",
            )
          }
        }
      }
    }.start()
  }

  private fun renderNativeStatusPage(status: String, detail: String) {
    val safeStatus = escapeHtml(status.uppercase())
    val safeDetail = escapeHtml(detail)
    val safeErr = escapeHtml(CuyaraRuntimeManager.getLastError())
    val html = """
      <!doctype html>
      <html lang="id">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width,initial-scale=1" />
        <style>
          body{margin:0;padding:24px;background:#030107;color:#f5f3ff;font-family:sans-serif;}
          .card{background:#0f0a1a;border:1px solid #2e1065;border-radius:16px;padding:20px;max-width:520px;margin:12vh auto;}
          .tag{display:inline-block;padding:4px 10px;border-radius:999px;background:#3b0764;color:#e9d5ff;font-size:12px;font-weight:700;letter-spacing:.05em;}
          h1{font-size:22px;margin:14px 0 8px;}
          p{color:#c4b5fd;line-height:1.5;font-size:14px;}
          .meta{margin-top:16px;font-size:12px;color:#9ca3af;word-break:break-word;}
          button{margin-top:16px;background:#9333ea;color:#fff;border:0;border-radius:10px;padding:10px 16px;font-weight:600;}
        </style>
      </head>
      <body>
        <div class="card">
          <span class="tag">$safeStatus</span>
          <h1>CUYARA Pro</h1>
          <p>$safeDetail</p>
          ${if (safeErr.isNotEmpty() && safeErr != safeDetail) "<div class='meta'>$safeErr</div>" else ""}
          <button onclick="window.CuyaraNative && window.CuyaraNative.restartRuntime()">Coba Muat Ulang Runtime</button>
          <div class="meta">Package: com.cuyara.pro · v${BuildConfig.VERSION_NAME} · SURYA ALFARIZKY (@ITSME.CUYA)</div>
        </div>
      </body>
      </html>
    """.trimIndent()
    webView.loadDataWithBaseURL(null, html, "text/html", "utf-8", null)
  }

  private fun escapeHtml(raw: String): String {
    return raw
      .replace("&", "&amp;")
      .replace("<", "&lt;")
      .replace(">", "&gt;")
      .replace("\"", "&quot;")
      .replace("'", "&#39;")
  }

  override fun onDestroy() {
    handler.removeCallbacksAndMessages(null)
    CuyaraRuntimeManager.removeStatusListener(statusListener)
    webView.destroy()
    super.onDestroy()
  }

  /** Safe JS interface: NEVER exposes IPC token or raw shell execution. */
  inner class SafeNativeBridge {
    @JavascriptInterface
    fun getRuntimeStatus(): String = CuyaraRuntimeManager.getStatus()

    @JavascriptInterface
    fun isNativeAvailable(): Boolean = CuyaraRuntimeManager.isNativeAvailable()

    @JavascriptInterface
    fun getPackageVersion(): String = BuildConfig.VERSION_NAME

    @JavascriptInterface
    fun openBatterySettings() {
      PermissionsOnboarding.requestBatteryOptimizationExemption(this@MainActivity)
    }

    @JavascriptInterface
    fun openNotificationSettings() {
      PermissionsOnboarding.openNotificationSettings(this@MainActivity)
    }

    @JavascriptInterface
    fun openAutostartSettings() {
      PermissionsOnboarding.openOemAutostartSettings(this@MainActivity)
    }

    @JavascriptInterface
    fun restartRuntime() {
      val intent = Intent(this@MainActivity, CuyaraBotService::class.java).apply {
        action = CuyaraBotService.ACTION_RESTART
      }
      try {
        ContextCompat.startForegroundService(this@MainActivity, intent)
      } catch (_: Exception) {}
      handler.postDelayed({
        if (!isFinishing && !isDestroyed) checkNativeRuntimeInBackground()
      }, 1500L)
    }

    @JavascriptInterface
    fun openExternalHttps(url: String) {
      val parsed = runCatching { Uri.parse(url) }.getOrNull() ?: return
      if (parsed.scheme == "https") {
        startActivity(Intent(Intent.ACTION_VIEW, parsed))
      }
    }
  }
}
