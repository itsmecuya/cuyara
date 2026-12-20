# Changelog

Semua perubahan penting pada **CUYARA Pro** (`com.cuyara.pro`) dicatat dalam berkas ini.

## [1.0.0] — 2026-12-19

### Ditambahkan
- **Identitas Visual AMOLED Purple (Black Dominant)** sebagai tema default (`#030303`, `#050505`, `#0B0B0E`, `#101014`, `#211B29`, `#9333EA`, `#A855F7`, `#C084FC`) dengan proporsi ~90% hitam/abu-abu gelap dan aksen violet terkendali.
- **Filter Pencarian & Smart Auto-Scroll Log** (`#log-search`) di panel Terminal / Live Logs agar penelusuran log tidak terganggu saat baris baru masuk.
- **Script Audit Kesiapan Rilis** (`scripts/audit-release-readiness.mjs`) untuk memverifikasi sinkronisasi lockfile, aturan `.gitignore`, absennya UI Auto-Follow, dependensi native Android, dan status blocker lisensi/runtime.
- **Aset Ikon Original CUYARA Pro:** favicon SVG, ikon PWA (`192`, `512`, `maskable`, `apple-touch-icon`), launcher mipmap Android (`mdpi`–`xxxhdpi`), adaptive icon foreground/background, splash screen, serta banner & logo README.
- **Halaman About** dengan identitas `SURYA ALFARIZKY` (`@ITSME.CUYA`, `BANDAR LAMPUNG, INDONESIA`), logo developer asli (`public/assets/developer-logo.png`), tagline baru, 8 tautan HTTPS, dan **QRIS Resmi** (`public/assets/qris.jpg`) lengkap dengan modal perbesar & tombol unduh.
- **GitHub Releases Update Checker** (`src/lib/system/app-updater.js`, `GET /api/app/update-check`) dengan perbandingan semver ketat, pencegahan downgrade, filter asset `.apk`, dan verifikasi SHA-256.
- **Android Onboarding & Helper Templates:** `PermissionsOnboarding.kt.template`, `AppUpdateHelper.kt.template`, serta panduan OEM (Xiaomi/HyperOS, OPPO, Vivo, Realme) di tab Diagnostik.
- **Auto-Follow 9 Channel Permanen** terverifikasi langsung terhadap status server WhatsApp (`src/lib/system/auto-follow.js`) dengan lock anti-duplikasi.
- **Proteksi Role Developer & Owner** (`src/lib/core/roles.js`) dan **Multi-Prefix Fleksibel** (`src/lib/core/prefix.js`).
- **Manajer Notifikasi & Telemetri Perangkat** (`src/lib/system/notify-manager.js`, `GET/POST /api/device/telemetry`).
- **Dokumentasi Repositori Lengkap:** `README.md`, `CHANGELOG.md`, `CODE_OF_CONDUCT.md`, `CONTRIBUTING.md`, `SECURITY.md`, dan catatan status blocker lisensi **CCPL v1.0** di `LICENSE`.

### Diubah
- Rebranding dashboard, manifest PWA (`#030303`), service worker (`cuyara-pro-v20`), konfigurasi Capacitor (`com.cuyara.pro`, `#030303`), dan diagnostik runtime.
- Sinkronisasi ulang `package-lock.json` (`npm install --package-lock-only --omit=dev`) agar tidak lagi memuat `puppeteer` / `puppeteer-screen-recorder` lama yang dapat menggagalkan `npm ci --omit=dev`.
- Pengetatan `.gitignore` untuk mengecualikan `.env`, `.env.*` (tetap melacak `.env.example`), dan `.playwright-cli/`.
- GitHub Actions `workflow_dispatch` (`.github/workflows/android-apk.yml`) kini menjalankan seluruh suite unit/compatibility test, menggunakan proyek Gradle `android/` yang terkomit langsung (Gradle `8.10.2`, AGP `8.7.3`, Kotlin `2.0.21`), mendukung pengunduhan opsional artifact `libnode.so` dari workflow Phase 2B, memvalidasi tidak ada binary Linux `x86-64` yang masuk ke APK, memvalidasi alignment ELF `16 KB`, mewajibkan 4 secret signing untuk build release, dan menghasilkan checksum `.sha256` serta build report.
- **Phase 2B Native Runtime Build Kit & Workflow:** `.github/workflows/build-node-android-arm64.yml` untuk membangun `libnode.so` (`arm64-v8a`, Node.js `22.22.0` LTS, NDK `r27c`) lengkap dengan validasi `ELF64`/`AArch64`/`DYN`, alignment `PT_LOAD >= 0x4000`, `NEEDED`, simbol `node::Start`, uji kompilasi CMake JNI bridge, dan SHA-256. (`libnode.so` **belum dibangun** pada kontainer ini.)
- **Phase 3 Proyek Android Gradle Nyata (`android/`):** `settings.gradle`, `build.gradle`, `gradle.properties`, `gradle-wrapper.properties`, `app/build.gradle`, `proguard-rules.pro`, `AndroidManifest.xml`, `network_security_config.xml` (cleartext terbatas `127.0.0.1`/`localhost`), `file_paths.xml`, `MainActivity.kt`, `CuyaraRuntimeManager.kt`, `CuyaraBotService.kt`, `CuyaraNodeBridge.kt`, `PermissionsOnboarding.kt`, `AppUpdateHelper.kt`, CMake/JNI C++, dan ikon AMOLED Purple.
- **Resolusi Blocker Source Android:** seluruh referensi `process.cwd()` di luar `runtime-env.js` dimigrasikan ke helper `getAppDir()` / `getDbBaseDir()` / `getStorageBaseDir()` / `getRuntimeTempDir()` (11 file → 1 file fallback resmi), dan seluruh 4 impor statis `@napi-rs/canvas` di `src/` dikonversi menjadi lazy loading (`asset-manager.js`, `brat-emoji.js`, `auralys-poster.cjs`, `timothy-canvas.cjs`).
- **Harden JNI Bridge (`cuyara_node_bridge.cpp`):** atomic runtime state machine, penyalinan argumen aman sebelum spawn thread, penanganan exception C++, getter status/error, validasi loopback host, dan zeroization token IPC saat teardown.
- Default mode instalasi baru ditetapkan ke `#self` secara persisten.

### Dihapus
- Seluruh menu, tombol, tile, dan referensi UI `API Fallback` (dengan tetap mempertahankan rute API internal runtime).
- Pemanggilan aktif `handleStoryWatcherStatus` di jalur koneksi `src/connection.js`.
