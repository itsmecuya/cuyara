package com.cuyara.pro

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.os.BatteryManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import org.json.JSONObject
import kotlin.math.min
import kotlin.random.Random

/**
 * Foreground Service Android nyata untuk CUYARA Pro (com.cuyara.pro).
 *
 * Fitur:
 * - Android 13+ POST_NOTIFICATIONS awareness
 * - Android 14+ SPECIAL_USE foreground service for a user-started persistent bot runtime
 * - Android 10-13 DATA_SYNC foreground service compatibility
 * - Terhubung langsung ke CuyaraRuntimeManager (single Node.js runtime invariant)
 * - PARTIAL_WAKE_LOCK dengan batas aman < 6 jam dan cleanup di onDestroy()
 * - NetworkCallback reconnect dengan exponential backoff + jitter (tanpa hapus sesi WA)
 * - Monitoring baterai & suhu + cooldown notifikasi lokal
 */
class CuyaraBotService : Service() {
  private var wakeLock: PowerManager.WakeLock? = null
  private var connectivityManager: ConnectivityManager? = null
  private val handler = Handler(Looper.getMainLooper())
  private var reconnectAttempt = 0
  private var reconnectScheduled = false
  private var lastLowBatteryAlertMs = 0L
  private var lastHighTempAlertMs = 0L
  private var lastDisconnectAlertMs = 0L

  private val runtimeListener: (String, String) -> Unit = { status, detail ->
    updateForegroundNotification("CUYARA Pro [$status]\n$detail")
  }

  companion object {
    const val CHANNEL_ID = "cuyara_pro_runtime"
    const val ALERT_CHANNEL_ID = "cuyara_pro_alerts"
    const val NOTIF_ID = 1001
    const val ALERT_NOTIF_BATTERY = 1002
    const val ALERT_NOTIF_THERMAL = 1003
    const val ALERT_NOTIF_CONN = 1004

    const val ACTION_START = "com.cuyara.pro.action.START"
    const val ACTION_STOP = "com.cuyara.pro.action.STOP"
    const val ACTION_RESTART = "com.cuyara.pro.action.RESTART"

    private const val MAX_RECONNECT_ATTEMPTS = 8
    private const val BASE_BACKOFF_MS = 2_000L
    private const val MAX_BACKOFF_MS = 60_000L
    private const val LOW_BATTERY_PCT = 20
    private const val HIGH_TEMP_C = 42.0
    private const val BATTERY_COOLDOWN_MS = 15 * 60 * 1000L
    private const val THERMAL_COOLDOWN_MS = 10 * 60 * 1000L
    private const val CONN_COOLDOWN_MS = 2 * 60 * 1000L
    private const val WAKELOCK_TIMEOUT_MS = 5 * 60 * 60 * 1000L
  }

  private val networkCallback = object : ConnectivityManager.NetworkCallback() {
    override fun onAvailable(network: Network) {
      reconnectAttempt = 0
      updateForegroundNotification("CUYARA Pro\nJaringan tersedia. Memeriksa koneksi WhatsApp...")
      scheduleReconnectCheck("network_restored")
    }

    override fun onLost(network: Network) {
      notifyWithCooldown(
        ALERT_NOTIF_CONN,
        "CUYARA Pro",
        "WhatsApp disconnected.\nAttempting automatic reconnection...",
        lastDisconnectAlertMs,
      ) { lastDisconnectAlertMs = it }
      updateForegroundNotification("CUYARA Pro\nJaringan terputus. Menunggu koneksi kembali...")
    }
  }

  private val batteryReceiver = object : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
      if (intent.action != Intent.ACTION_BATTERY_CHANGED) return
      val level = intent.getIntExtra(BatteryManager.EXTRA_LEVEL, -1)
      val scale = intent.getIntExtra(BatteryManager.EXTRA_SCALE, -1)
      val status = intent.getIntExtra(BatteryManager.EXTRA_STATUS, -1)
      val isCharging = status == BatteryManager.BATTERY_STATUS_CHARGING ||
        status == BatteryManager.BATTERY_STATUS_FULL
      val rawTemp = intent.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, Int.MIN_VALUE)
      val tempSupported = rawTemp != Int.MIN_VALUE && rawTemp > 0
      val tempC = if (tempSupported) rawTemp / 10.0 else null
      val pct = if (level >= 0 && scale > 0) (level * 100) / scale else -1

      if (pct in 0..LOW_BATTERY_PCT && !isCharging) {
        notifyWithCooldown(
          ALERT_NOTIF_BATTERY,
          "CUYARA Pro",
          "Warning: Device battery is low ($pct%).",
          lastLowBatteryAlertMs,
        ) { lastLowBatteryAlertMs = it }
      }
      if (tempC != null && tempC >= HIGH_TEMP_C) {
        notifyWithCooldown(
          ALERT_NOTIF_THERMAL,
          "CUYARA Pro",
          "Warning: Device temperature is high (${String.format("%.1f", tempC)}°C).",
          lastHighTempAlertMs,
        ) { lastHighTempAlertMs = it }
      }

      sendTelemetryToLocalRuntime(pct, isCharging, tempC, tempSupported)
    }
  }

  override fun onCreate() {
    super.onCreate()
    createNotificationChannels()

    val pm = getSystemService(Context.POWER_SERVICE) as PowerManager
    wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "CuyaraPro::RuntimeWakeLock").apply {
      setReferenceCounted(false)
      acquire(WAKELOCK_TIMEOUT_MS)
    }

    val notification = buildForegroundNotification("CUYARA Pro berjalan di latar belakang")
    when {
      Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE -> {
        // The persistent WhatsApp socket/automation runtime is not a finite data-transfer job.
        // SPECIAL_USE avoids Android 15's six-hour DATA_SYNC timeout for this user-visible service.
        startForeground(NOTIF_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
      }
      Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q -> {
        startForeground(NOTIF_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC)
      }
      else -> startForeground(NOTIF_ID, notification)
    }

    CuyaraRuntimeManager.addStatusListener(runtimeListener)
    registerNetworkMonitor()
    registerReceiver(batteryReceiver, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    when (intent?.action) {
      ACTION_STOP -> {
        Thread {
          CuyaraRuntimeManager.requestGracefulStop()
          stopSelf()
        }.start()
        return START_NOT_STICKY
      }
      ACTION_RESTART -> {
        Thread {
          if (!CuyaraRuntimeManager.requestGracefulRestart("service_action_restart")) {
            CuyaraRuntimeManager.startRuntime(applicationContext)
          }
        }.start()
      }
      else -> {
        Thread {
          CuyaraRuntimeManager.startRuntime(applicationContext)
        }.start()
      }
    }
    return START_STICKY
  }

  /** Fallback timeout handler; Android 15+ persistent runtime uses SPECIAL_USE instead of DATA_SYNC. */
  override fun onTimeout(startId: Int, fgsType: Int) {
    handler.removeCallbacksAndMessages(null)
    Thread {
      CuyaraRuntimeManager.requestGracefulStop()
    }.start()
    notifyWithCooldown(
      ALERT_NOTIF_CONN,
      "CUYARA Pro",
      "Batas waktu latar belakang sistem Android tercapai. Buka aplikasi untuk melanjutkan.",
      0L,
    ) {}
    try {
      wakeLock?.let { if (it.isHeld) it.release() }
    } catch (_: Exception) {}
    stopSelf(startId)
  }

  override fun onDestroy() {
    handler.removeCallbacksAndMessages(null)
    CuyaraRuntimeManager.removeStatusListener(runtimeListener)
    try {
      unregisterReceiver(batteryReceiver)
    } catch (_: Exception) {}
    try {
      connectivityManager?.unregisterNetworkCallback(networkCallback)
    } catch (_: Exception) {}
    try {
      wakeLock?.let { if (it.isHeld) it.release() }
    } catch (_: Exception) {}
    super.onDestroy()
  }

  override fun onBind(intent: Intent?): IBinder? = null

  private fun registerNetworkMonitor() {
    connectivityManager = getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
    val req = NetworkRequest.Builder()
      .addCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
      .build()
    try {
      connectivityManager?.registerNetworkCallback(req, networkCallback)
    } catch (_: Exception) {}
  }

  private fun scheduleReconnectCheck(reason: String) {
    if (reconnectScheduled || reconnectAttempt >= MAX_RECONNECT_ATTEMPTS) return
    reconnectScheduled = true
    val exp = min(MAX_BACKOFF_MS, BASE_BACKOFF_MS * (1L shl reconnectAttempt.coerceAtMost(5)))
    val jitter = Random.nextLong(0, 750L)
    val delayMs = min(MAX_BACKOFF_MS, exp + jitter)
    reconnectAttempt++

    handler.postDelayed({
      reconnectScheduled = false
      Thread {
        if (CuyaraRuntimeManager.isRunning()) {
          CuyaraRuntimeManager.requestGracefulRestart(reason)
        }
      }.start()
    }, delayMs)
  }

  private fun sendTelemetryToLocalRuntime(
    batteryPercent: Int,
    isCharging: Boolean,
    temperatureC: Double?,
    temperatureSupported: Boolean,
  ) {
    if (batteryPercent < 0 || !CuyaraRuntimeManager.isRunning()) return
    Thread {
      val payload = JSONObject()
        .put("batteryPercent", batteryPercent)
        .put("isCharging", isCharging)
        .put("temperatureSupported", temperatureSupported)
        .put("networkType", getActiveNetworkType())
      if (temperatureSupported && temperatureC != null) {
        payload.put("temperatureC", temperatureC)
      }
      CuyaraRuntimeManager.postLocalIpc("/api/device/telemetry", payload)
    }.start()
  }

  private fun getActiveNetworkType(): String {
    val cm = connectivityManager ?: return "unknown"
    val caps = cm.getNetworkCapabilities(cm.activeNetwork ?: return "offline") ?: return "unknown"
    return when {
      caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) -> "wifi"
      caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR) -> "cellular"
      caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET) -> "ethernet"
      else -> "other"
    }
  }

  private fun canPostNotifications(): Boolean {
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
    } else {
      true
    }
  }

  private fun notifyWithCooldown(
    id: Int,
    title: String,
    text: String,
    lastSentMs: Long,
    onSent: (Long) -> Unit,
  ) {
    val now = System.currentTimeMillis()
    val cooldown = when (id) {
      ALERT_NOTIF_BATTERY -> BATTERY_COOLDOWN_MS
      ALERT_NOTIF_THERMAL -> THERMAL_COOLDOWN_MS
      else -> CONN_COOLDOWN_MS
    }
    if (now - lastSentMs < cooldown || !canPostNotifications()) return
    onSent(now)
    val notif = NotificationCompat.Builder(this, ALERT_CHANNEL_ID)
      .setContentTitle(title)
      .setContentText(text)
      .setStyle(NotificationCompat.BigTextStyle().bigText(text))
      .setSmallIcon(android.R.drawable.ic_dialog_alert)
      .setPriority(NotificationCompat.PRIORITY_DEFAULT)
      .setAutoCancel(true)
      .build()
    val mgr = getSystemService(NotificationManager::class.java)
    mgr.notify(id, notif)
  }

  private fun updateForegroundNotification(text: String) {
    if (!canPostNotifications()) return
    val mgr = getSystemService(NotificationManager::class.java)
    mgr.notify(NOTIF_ID, buildForegroundNotification(text))
  }

  private fun createNotificationChannels() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val mgr = getSystemService(NotificationManager::class.java)
      mgr.createNotificationChannel(
        NotificationChannel(CHANNEL_ID, getString(R.string.notification_channel_runtime), NotificationManager.IMPORTANCE_LOW),
      )
      mgr.createNotificationChannel(
        NotificationChannel(ALERT_CHANNEL_ID, getString(R.string.notification_channel_alerts), NotificationManager.IMPORTANCE_DEFAULT),
      )
    }
  }

  private fun buildForegroundNotification(text: String): Notification {
    return NotificationCompat.Builder(this, CHANNEL_ID)
      .setContentTitle(getString(R.string.app_name))
      .setContentText(text)
      .setStyle(NotificationCompat.BigTextStyle().bigText(text))
      .setSmallIcon(android.R.drawable.ic_dialog_info)
      .setOngoing(true)
      .build()
  }
}
