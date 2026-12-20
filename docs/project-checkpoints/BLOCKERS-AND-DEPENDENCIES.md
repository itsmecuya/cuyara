# BLOCKERS AND DEPENDENCIES — CUYARA Pro

- **Updated:** `2026-12-19` (Validation Pass A → J)

## 1. Blocker yang SUDAH Diselesaikan
- ✅ **Proyek Gradle `android/`** lengkap (`com.cuyara.pro`, API 35, `minSdk 26`, `arm64-v8a`, `16 KB` alignment, `network_security_config.xml`, Kotlin runtime manager, FGS `onTimeout()`, MainActivity).
- ✅ **11 file `process.cwd()` (25 ref)** di `src/` → tersisa **1 file (`src/lib/system/runtime-env.js` fallback resmi saja)**.
- ✅ **4 impor statis `@napi-rs/canvas`** di `src/` → **0 file** (lazy & menghormati `CUYARA_DISABLE_CANVAS=1`).
- ✅ **Missing `node_modules/` bundling di `android-apk.yml`** → diperbaiki dengan `npm ci --omit=dev --ignore-scripts` + penghapusan native addon Linux x64 + guard `ELF.*x86-64`.
- ✅ **JNI `chdir(appDir)` & log forwarder** → ditambahkan beserta redaksi token internal di kedua salinan `cuyara_node_bridge.cpp`.
- ✅ **`libc++_shared.so` bundling** → ditangani di `build-libnode-arm64.sh`, `build-node-android-arm64.yml`, dan `android-apk.yml`.
- ✅ **Verifikasi identitas signing di CI** → `android-apk.yml` memvalidasi alias `cuyara-pro-release` & SHA-256 fingerprint via `apksigner`.
- ✅ **SSRF webhook & symlink/null-byte static guard** → diperbaiki di `webhook-notifier.js` (termasuk normalisasi IPv6 `::ffff:7f00:1`) dan `server.js`.
- ✅ **WebView hardening** → `MIXED_CONTENT_NEVER_ALLOW`, disable file/universal URL access, `onReceivedSslError` cancel di `MainActivity.kt`.

## 2. Blocker Toolchain & CI/CD yang Masih Aktif
| Komponen | Status | Dampak & Resolusi |
|---|---|---|
| Java 17 / Gradle / Android SDK / NDK `r27c` / CMake `3.22.1` / Ninja / Clang | **BLOCKED** (tidak ada di kontainer) | Jalankan pada GitHub Actions `ubuntu-24.04` |
| `.git` & `gh` CLI | **BLOCKED** (tidak ada di kontainer) | Pemilik push source ke `https://github.com/itsmecuya/cuyara` |
| `libnode.so` (`arm64-v8a`) | **BLOCKED / NOT BUILT** | Jalankan `.github/workflows/build-node-android-arm64.yml` |
| `libcuyara_node_bridge.so` (`arm64-v8a`) | **BLOCKED / NOT BUILT** | Dikompilasi otomatis setelah `libnode.so` di workflow Phase 2B |
| `gradle-wrapper.jar` / `gradlew` | **NOT BUNDLED** (tidak dibuat palsu) | CI memakai `gradle/actions/setup-gradle@v4` (Gradle `8.10.2`) |
| APK / AAB | **BLOCKED / NOT BUILT** | Jalankan `.github/workflows/android-apk.yml` |

## 3. Blocker Source / Test / Kompatibilitas (Pre-existing & Non-blocking Boot)
- **2 test bawaan repo gagal sebelum modifikasi (tidak diubah):**
  - `tests/media-autofollow-integration.test.mjs`: `STANDARD_THUMB_KEYS` tidak diekspor dari `src/lib/core/media.js`.
  - `tests/runtime-core.test.mjs`: `getPrefixSettings` tidak diekspor dari `src/handler.js`.
- **10 file inti memakai `child_process`** — tetap dipertahankan untuk kompatibilitas server/Linux; fitur FFmpeg/media native dinonaktifkan via env pada Android sampai binary arm64 tersedia.
- **149 plugin memakai dependency native** (`@napi-rs/canvas` 112, `sharp` 32, `@ffmpeg-installer/ffmpeg` 18, `ffmpeg-static` 1, `@roamhq/wrtc` 1).
- **87 plugin bentrok nama/alias** dan **106 plugin boot hook** — ditunda sebelum refactor lazy plugin loader.
- **PyYAML tidak tersedia di kontainer** — validasi struktur YAML workflow hanya cek dasar (tabs/baris/regex), belum full YAML parser lint.
- **Secondary lockfile `bun.lock`** — dibuat otomatis oleh environment container AI Studio; CI menggunakan `package-lock.json` (`npm ci --omit=dev`).

## 4. Blocker Credential & Legal (Release)
- **4 GitHub Secrets signing rilis** belum terkonfirmasi dikonfigurasi di GitHub (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`). Identitas publik: alias `cuyara-pro-release`, SHA-256 `5C:0C:38:AF:FB:5C:10:FC:BF:6E:A3:B9:78:50:6C:1C:7C:83:8C:5D:DE:7F:2A:C7:C2:93:20:C6:02:6B:4B:BB`.
- **Teks resmi lisensi `CCPL v1.0`** belum diberikan pemilik (`LICENSE` tetap mencantumkan blocker — tidak dikarang, tidak diganti MIT/Apache/CC0/ISC).

## 5. Blocker Perangkat (Phase 5)
- Perangkat Android fisik `arm64-v8a` (disarankan Android 13–15+) diperlukan untuk Device QA nyata (**NOT TESTED**).
