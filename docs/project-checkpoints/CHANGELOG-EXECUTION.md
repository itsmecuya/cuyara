# CHANGELOG EXECUTION — CUYARA Pro

## 2026-12-19 — Pass 3: Android Native Build Forensic Repair & Optimization
- **Audit Sumber Upstream Node.js v22.22.0:** Menginspeksi langsung `tools/v8_gypfiles/v8.gyp`, `tools/gyp/pylib/gyp/input.py`, `tools/gyp/pylib/gyp/generator/make.py`, `android_configure.py`, `configure.py`, `common.gypi`, `deps/zlib/zlib.gyp`, `deps/zlib/BUILD.gn`, dan `deps/v8/src/trap-handler/*`.
- **Root Cause Terbukti:**
  - `build-libnode-arm64.sh` meng-prepend `$TOOLCHAIN/bin` di depan `PATH` (upstream meng-append) & tidak menyetel `AR_host` sehingga `make.py:2483` fallback ke NDK `llvm-ar` untuk library host.
  - `deps/zlib/android-cpu-features.c` hilang (menimbulkan risiko `undefined symbol: android_getCpuFeatures` karena `ARMV8_OS_ANDROID`).
  - Tidak ada pre-flight gate pasca-`./configure` maupun cache (`ccache`, tarball Node, NDK/CMake) serta `concurrency` sehingga run duplikat/gagal menghabiskan ~1h 51m per percobaan.
- **Perbaikan:**
  - `android-setup/native/build-libnode-arm64.sh`: isolasi toolchain host vs target, pemulihan idempoten `deps/zlib/android-cpu-features.c`, target-only `-Wl,-z,max-page-size=16384` di `common.gypi`, hapus flag deprecated `--without-snapshot`, tambah pre-flight gate (< 15 detik), shim `ccache`, hash build tree inkremental, RAM-aware `BUILD_JOBS`, dan pemeriksaan `llvm-nm -Du`.
  - `.github/workflows/build-node-android-arm64.yml`: tambah `concurrency`, `bash -n`, `ccache` + cache, cache tarball Node & NDK/CMake, dan upload diagnostik build graph saat gagal.
  - `.github/workflows/android-apk.yml`: tambah `concurrency`, `tests/cuyara-final-validation.test.mjs`, cache NDK/CMake, dan konsisten `-Pcuyara.requireNative=true` pada build Release.
  - `android/app/build.gradle`: `jniLibs.srcDirs = ["src/main/jniLibs", "src/main/cpp/prebuilt"]` & `pickFirsts += ["lib/arm64-v8a/libc++_shared.so"]`.
- **Verifikasi:** `bash -n` PASS, dry-run patch idempoten (Run #1 & #2) PASS, simulasi pre-flight gate PASS (positif + 2 negatif), compile test `g++` x86_64 simulator PASS, 8 CUYARA suites 55/55 PASS, `check-android-compat.mjs` 12/3/0, `audit-release-readiness.mjs` 7/6/2, `compile_applet` & `lint_applet` PASS.

## 2026-12-19 — Pass 2: Deep Audit, Hardening, CI Fix & Final Validation (A → J)
- **Audit Keamanan & Runtime:** Membaca `security-guard.js`, `webhook-notifier.js`, `app-updater.js`, `runtime-env.js`, `server.js`, `MainActivity.kt`, `CuyaraRuntimeManager.kt`, `CuyaraBotService.kt`, `AppUpdateHelper.kt`, `PermissionsOnboarding.kt`, `cuyara_node_bridge.cpp`, `build-libnode-arm64.sh`, serta kedua workflow GitHub Actions.
- **Perbaikan Keamanan & Backend:**
  - `src/lib/system/webhook-notifier.js`: blokir SSRF (loopback, metadata, RFC1918, CGNAT, IPv6 mapped `::ffff:` termasuk normalisasi hex Node `::ffff:7f00:1`, `fe80:`, `fc/fd`, `2002:`, `64:ff9b:`), tambah `redirect: "error"`.
  - `server.js`: `serveStatic()` menolak null byte (`\0`) dan memverifikasi `fs.realpathSync()` containment di `PUBLIC_DIR`.
- **Hardening Android Native & Shell:**
  - `android-setup/native/cuyara_node_bridge.cpp` & `android/app/src/main/cpp/cuyara_node_bridge.cpp`: tambah `chdir(appDir)`, pipe stdout/stderr → Android Logcat + `emitLog()`, redaksi token `[REDACTED]`.
  - `android-setup/native/build-libnode-arm64.sh`: tambah `-fPIC -D__ANDROID_API__=${NDK_API}` dan bundling+SHA-256 `libc++_shared.so` bila `NEEDED`.
  - `android/app/src/main/java/com/cuyara/pro/MainActivity.kt`: `MIXED_CONTENT_NEVER_ALLOW`, disable file/universal URL access, `onReceivedSslError` cancel, back nav via `onBackPressedDispatcher`, `onResume()` health check.
  - `android/app/src/main/java/com/cuyara/pro/CuyaraRuntimeManager.kt`: health check ketat `HTTP_OK` (`200`), `finally { conn?.disconnect() }`, atomic `.tmp` → `renameTo` untuk asset stamp.
- **Perbaikan Kritis CI/CD:**
  - `.github/workflows/android-apk.yml`: bundel pure-JS `node_modules` (`npm ci --omit=dev --ignore-scripts --no-audit --no-fund`), strip paket native Linux x64 (`sharp`, `@img`, `@napi-rs/canvas*`, `@ffmpeg-installer`, `ffmpeg-static`, `@roamhq/wrtc*`, `*.node`, `*.dll`, `*.dylib`, `*.exe`), stage `libc++_shared.so` ke `jniLibs/arm64-v8a/`, validasi alias `cuyara-pro-release` & SHA-256 fingerprint `apksigner` via `sed -E`.
  - `.github/workflows/build-node-android-arm64.yml`: upload `prebuilt/arm64-v8a/**` agar `libc++_shared.so` opsional ikut terbawa.
  - `android-setup/README.md`: dokumentasi alias/fingerprint publik & status terbaru folder `android/`.
- **Regresi & Verifikasi:**
  - Menambah `tests/cuyara-final-validation.test.mjs` (10 tes; langsung menangkap bug normalisasi IPv6 `::ffff:7f00:1` yang segera diperbaiki).
  - 8 runnable CUYARA suites: **55 pass / 0 fail / 0 cancelled / 0 skipped**.
  - 2 pre-existing repo test files (`media-autofollow-integration.test.mjs`, `runtime-core.test.mjs`): gagal bawaan repo (tidak disembunyikan).
  - `check-android-compat.mjs`: **12 checks, 3 warnings, 0 failures**.
  - `audit-release-readiness.mjs`: **7 passed, 6 warnings, 2 release blockers**.
  - `compile_applet` & `lint_applet`: **PASS**.
  - Live server smoke check: `GET /api/health` → `ok:true`, `GET /` → `200`, `GET /api/status` → `CUYARA Pro / 1.0.0 / mode=self`, path traversal & null-byte → SPA fallback (tanpa kebocoran).

## 2026-12-19 — Pass 1: Impor & Eksekusi Phase 2B → Phase 5
- Impor 1.544 file byte-for-byte dari `https://github.com/itsmecuya/CUYARA` (`DIFF_EXIT=0`).
- Eliminasi `process.cwd()` 11→1 file & static `@napi-rs/canvas` 4→0 file di `src/`.
- Pembuatan proyek Gradle `android/` (`com.cuyara.pro`), JNI bridge awal, `build-libnode-arm64.sh`, `.github/workflows/build-node-android-arm64.yml`, dan pembaruan `.github/workflows/android-apk.yml`.
- 7 suites: `45 pass / 0 fail / 0 skipped`.
