package com.cuyara.pro

import android.Manifest
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat

/**
 * Helper Onboarding Izin & Pengaturan Background Resmi Android untuk CUYARA Pro.
 *
 * Kompatibel mulai Android 8 Oreo (API 26) hingga Android 15/16+.
 * Catatan jujur:
 * - Tidak pernah mengklaim izin diberikan otomatis jika memerlukan persetujuan pengguna.
 * - Tidak mencoba melewati mekanisme keamanan Android atau Play Protect.
 * - Autostart OEM bersifat best-effort dengan fallback aman ke App Details.
 */
object PermissionsOnboarding {

  data class PermissionState(
    val notificationsGranted: Boolean,
    val batteryOptimizationIgnored: Boolean,
    val foregroundServiceAllowed: Boolean,
    val manufacturer: String,
    val sdkInt: Int,
  )

  fun inspect(context: Context): PermissionState {
    val notifGranted = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      ContextCompat.checkSelfPermission(
        context,
        Manifest.permission.POST_NOTIFICATIONS,
      ) == PackageManager.PERMISSION_GRANTED &&
        NotificationManagerCompat.from(context).areNotificationsEnabled()
    } else {
      NotificationManagerCompat.from(context).areNotificationsEnabled()
    }

    val pm = context.getSystemService(Context.POWER_SERVICE) as? PowerManager
    val batteryIgnored = pm?.isIgnoringBatteryOptimizations(context.packageName) ?: false

    return PermissionState(
      notificationsGranted = notifGranted,
      batteryOptimizationIgnored = batteryIgnored,
      foregroundServiceAllowed = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O,
      manufacturer = Build.MANUFACTURER.orEmpty(),
      sdkInt = Build.VERSION.SDK_INT,
    )
  }

  /** Buka halaman pengaturan notifikasi resmi aplikasi. */
  fun openNotificationSettings(context: Context) {
    val intent = Intent().apply {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        action = Settings.ACTION_APP_NOTIFICATION_SETTINGS
        putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
      } else {
        action = Settings.ACTION_APPLICATION_DETAILS_SETTINGS
        data = Uri.parse("package:${context.packageName}")
      }
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    }
    safeStart(context, intent)
  }

  /** Minta pengecualian optimasi baterai melalui dialog resmi sistem Android. */
  fun requestBatteryOptimizationExemption(context: Context) {
    val pm = context.getSystemService(Context.POWER_SERVICE) as? PowerManager
    if (pm?.isIgnoringBatteryOptimizations(context.packageName) == true) return
    val intent = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS).apply {
      data = Uri.parse("package:${context.packageName}")
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    }
    if (!safeStart(context, intent)) {
      safeStart(
        context,
        Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
      )
    }
  }

  /** Arahkan ke pengaturan Autostart OEM bila tersedia, fallback ke App Details. */
  fun openOemAutostartSettings(context: Context) {
    val mfg = Build.MANUFACTURER.orEmpty().lowercase()
    val candidates = mutableListOf<Intent>()
    when {
      mfg.contains("xiaomi") || mfg.contains("redmi") || mfg.contains("poco") -> {
        candidates.add(Intent().setComponent(ComponentName("com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity")))
      }
      mfg.contains("oppo") || mfg.contains("realme") || mfg.contains("oneplus") -> {
        candidates.add(Intent().setComponent(ComponentName("com.coloros.safecenter", "com.coloros.safecenter.permission.startup.StartupAppListActivity")))
        candidates.add(Intent().setComponent(ComponentName("com.coloros.safecenter", "com.coloros.safecenter.startupapp.StartupAppListActivity")))
        candidates.add(Intent().setComponent(ComponentName("com.oplus.safecenter", "com.oplus.safecenter.permission.startup.StartupAppListActivity")))
      }
      mfg.contains("vivo") || mfg.contains("iqoo") -> {
        candidates.add(Intent().setComponent(ComponentName("com.vivo.permissionmanager", "com.vivo.permissionmanager.activity.BgStartUpManagerActivity")))
        candidates.add(Intent().setComponent(ComponentName("com.iqoo.secure", "com.iqoo.secure.ui.phoneoptimize.AddWhiteListActivity")))
      }
    }
    for (intent in candidates) {
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      if (safeStart(context, intent)) return
    }
    safeStart(
      context,
      Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
        data = Uri.parse("package:${context.packageName}")
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      },
    )
  }

  private fun safeStart(context: Context, intent: Intent): Boolean {
    return try {
      context.startActivity(intent)
      true
    } catch (_: Exception) {
      false
    }
  }
}
