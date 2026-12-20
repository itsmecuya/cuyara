# PHASE 3 REPORT — Android Native Integration

- **Project:** CUYARA Pro (`com.cuyara.pro`, `v1.0.0`, `versionCode 1`)
- **Status:** **`IMPLEMENTED / BLOCKED`** (proyek Gradle & sumber Kotlin/XML/C++ lengkap; belum dikompilasi Gradle karena Java/Gradle/Android SDK tidak tersedia di kontainer)
- **Updated:** `2026-12-19`

## Komponen Terimplementasi (`android/`)
- **Gradle Config:** `settings.gradle`, `build.gradle` (AGP `8.7.3`, Kotlin `2.0.21`), `gradle.properties`, `gradle/wrapper/gradle-wrapper.properties` (Gradle `8.10.2`), `app/build.gradle` (`compileSdk`/`targetSdk 35`, `minSdk 26`, `ndkVersion "27.2.12479018"`, `abiFilters "arm64-v8a"`, `useLegacyPackaging = false`, conditional CMake saat `libnode.so` nyata tersedia, `-Pcuyara.requireNative`).
- **Manifest & Security Config:** `AndroidManifest.xml` (`usesCleartextTraffic="false"`, `foregroundServiceType="dataSync"`, `FileProvider`), `res/xml/network_security_config.xml` (cleartext hanya untuk `127.0.0.1` / `localhost`), `res/xml/file_paths.xml`, `res/values/styles.xml` (AMOLED Purple Black Dominant).
- **Kotlin Classes (`android/app/src/main/java/com/cuyara/pro/`):**
  - `CuyaraNodeBridge.kt` — kontrak JNI sinkron dengan C++ bridge.
  - `CuyaraRuntimeManager.kt` — singleton runtime manager, token IPC acak per-boot hanya di memori, **Pass 2:** strict `HTTP_OK` (`200`) health check dengan `finally { conn?.disconnect() }` & penulisan atomic `.tmp` → `renameTo` untuk versi ekstraksi asset.
  - `CuyaraBotService.kt` — Foreground Service `dataSync`, `onTimeout()` Android 15/16, `PARTIAL_WAKE_LOCK` < 6 jam, `NetworkCallback` backoff+jitter, telemetri baterai/suhu dengan cooldown.
  - `MainActivity.kt` — WebView AMOLED Purple `#030107`, **Pass 2:** `MIXED_CONTENT_NEVER_ALLOW`, `allowFileAccess = false`, `allowFileAccessFromFileURLs = false`, `allowUniversalAccessFromFileURLs = false`, `onReceivedSslError` memanggil `handler?.cancel()`, navigasi back via `onBackPressedDispatcher`, `onResume()` re-check health tanpa duplikasi runtime, dan **tidak pernah** mengekspos IPC token ke JS.
  - `PermissionsOnboarding.kt` — notifikasi Android 13+, battery optimization exemption, fallback OEM autostart.
  - `AppUpdateHelper.kt` — verifikasi SHA-256 constant-time & Android Package Installer resmi (tanpa silent install).

## Blocker Aktif
- Belum ada `java`, `javac`, `gradle`, `Android SDK` di kontainer → **kompilasi Kotlin/Gradle = NOT TESTED / BLOCKED**.
- `gradle-wrapper.jar`/`gradlew` sengaja tidak dibuat palsu; CI menggunakan `gradle/actions/setup-gradle@v4` (`8.10.2`).
