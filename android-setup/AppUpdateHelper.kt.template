package com.cuyara.pro

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import java.io.File
import java.io.FileInputStream
import java.security.MessageDigest

/**
 * Helper Instalasi Pembaruan APK Resmi melalui Android Package Installer.
 *
 * Ketentuan keamanan:
 * - Tidak melakukan silent install (Android selalu meminta persetujuan pengguna).
 * - Tidak melewati Play Protect atau kebijakan keamanan Android.
 * - Memvalidasi SHA-256 checksum bila disediakan oleh release resmi.
 * - Signature APK pembaruan harus cocok dengan aplikasi terpasang agar update berjalan tanpa uninstall.
 */
object AppUpdateHelper {

  fun computeSha256Hex(file: File): String {
    val digest = MessageDigest.getInstance("SHA-256")
    FileInputStream(file).use { fis ->
      val buf = ByteArray(16 * 1024)
      var read: Int
      while (fis.read(buf).also { read = it } != -1) {
        digest.update(buf, 0, read)
      }
    }
    return digest.digest().joinToString("") { "%02x".format(it) }
  }

  fun verifyChecksum(apkFile: File, expectedSha256: String?): Boolean {
    if (expectedSha256.isNullOrBlank()) return false
    val clean = expectedSha256.trim().removePrefix("sha256:").lowercase()
    if (!clean.matches(Regex("^[a-f0-9]{64}$"))) return false
    val actual = computeSha256Hex(apkFile)
    return MessageDigest.isEqual(actual.toByteArray(), clean.toByteArray())
  }

  /**
   * Buka Android Package Installer resmi agar pengguna dapat meninjau & menyetujui instalasi.
   * Jika izin "Install unknown apps" belum aktif pada Android 8+, arahkan ke halaman pengaturan resmi.
   */
  fun launchOfficialInstaller(context: Context, apkFile: File): Boolean {
    if (!apkFile.exists() || !apkFile.name.endsWith(".apk", ignoreCase = true)) {
      return false
    }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !context.packageManager.canRequestPackageInstalls()) {
      val permIntent = Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES).apply {
        data = Uri.parse("package:${context.packageName}")
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      context.startActivity(permIntent)
      return false
    }
    val apkUri: Uri = FileProvider.getUriForFile(
      context,
      "${context.packageName}.fileprovider",
      apkFile,
    )
    val installIntent = Intent(Intent.ACTION_VIEW).apply {
      setDataAndType(apkUri, "application/vnd.android.package-archive")
      addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    }
    context.startActivity(installIntent)
    return true
  }
}
