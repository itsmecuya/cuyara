# PHASE 2A REPORT — Android Foundation & Runtime Compatibility Preparation

- **Project:** CUYARA Pro (`com.cuyara.pro`, `v1.0.0`, `versionCode 1`)
- **Repository:** `https://github.com/itsmecuya/cuyara`
- **Developer:** SURYA ALFARIZKY — `@ITSME.CUYA`
- **Status:** **VERIFIED (Linux x64)** — *Belum diuji di Android ARM64*
- **Tanggal:** `2026-12-19`
- **Commit / Baseline:** `NO_GIT`, Node `v22.24.0`

## A. Audit Struktur Android
- Direktori `android/` (proyek Gradle lengkap) **belum ada** di repository.
- Hanya tersedia `android-setup/` (template Kotlin, snippet Manifest, ProGuard, icon/resource, README), `capacitor.config.json`, dan `.github/workflows/android-apk.yml` (yang menjalankan `npx cap add android` saat workflow berjalan).
- Tidak dibuat folder duplikat.

## B. Migrasi Path Runtime (`process.cwd()` → `runtime-env.js`)
- Menambah `getSessionBaseDir()` (`CUYARA_SESSION_DIR`, default `<appDir>/session`) ke `src/lib/system/runtime-env.js`.
- Memigrasikan **15 file tulis/baca/cleaner inti**: `lid.js`, `vn-audio.js`, `exif.js`, `brat-emoji.js`, `jadibot-database.js`, `jadibot-manager.js`, `store-backup.js`, `auto-backup.js`, `auto-jpm.js`, `broadcast-store.js`, `cache-cleaner.js`, `plugin-health.js`, `session-backup.js`, `session-cleaner.js`, `temp-cleaner.js`, `webhook-notifier.js` (plus `runtime-env.js` update).
- Hasil scan: `process.cwd()` di `src/` turun dari **27 file (50 ref)** → **11 file (25 ref)**.
- Sisa 11 file (`connection.js`, `handler.js`, `media.js`, `rank-canvas.js`, `serialize.js`, `database.js`, `premium-db.js`, `timothy-canvas.cjs`, `elysia-engine.js`, `media-scraper.js`, dan `runtime-env.js` sendiri sebagai fallback) harus ditangani atau dipastikan `process.chdir(filesDir)` dilakukan saat embedded Node start di Android.

## C. Audit Dependency Native
- `sharp`: **0** impor statis di `src/` (centralized lazy `sharp-loader.js`).
- `@ffmpeg-installer/ffmpeg`: **0** impor statis di `src/` (centralized lazy `ffmpeg-loader.js`, dilewati di Android tanpa override).
- `@roamhq/wrtc`: **0** impor di `src/` (hanya 1 plugin).
- `@napi-rs/canvas`: modul lazy terpusat baru `src/lib/system/canvas-loader.js` diterapkan pada `src/lib/core/brat.js`. Impor statis di `src/` turun **5 → 4** (`asset-manager.js` sinkron, `brat-emoji.js`, `auralys-poster.cjs`, `timothy-canvas.cjs`).
- Binary Linux x64 di `node_modules/` (`@ffmpeg-installer/linux-x64`, `@img/sharp-linux-*`, `@napi-rs/canvas-linux-*`) **wajib dikecualikan** dari APK Android.

## D. Audit `child_process` (10 file di `src/`)
Tidak ada satu pun dari 10 file (`handler.js`, `brat-emoji.js`, `vn-audio.js`, `elysia-audiofx.js`, `faa-api.js`, `elysia-engine.js`, `media-scraper.js`, `rpg-kernel.js`, `social-kernel.js`, `ytdl.js`) yang memblokir boot server; semuanya hanya dipanggil saat command media/eval/audio dieksekusi. Di Android, fitur berbasis binary FFmpeg harus menggunakan `CUYARA_FFMPEG_PATH` atau graceful error.

## E. Hardening Android Foreground Service (`android-setup/CuyaraBotService.kt.template`)
- Menambahkan **`override fun onTimeout(startId: Int, fgsType: Int)`** wajib untuk batas 6 jam `foregroundServiceType="dataSync"` Android 15/16.
- Mengubah WakeLock timeout menjadi **5 jam** (aman di bawah batas 6 jam) dengan cleanup `try/catch` pada `onTimeout()` & `onDestroy()`.
- Menambahkan **`internalTokenProvider`** untuk menyertakan header `x-cuyara-internal-token` secara dinamis ke `POST /api/bot/restart` dan `POST /api/device/telemetry` (tanpa token statis/hardcoded).
- Mempertahankan `android:exported="false"`, `POST_NOTIFICATIONS` Android 13+, dan binding loopback `http://127.0.0.1:3000`.

## F. Hasil Pengujian Aktual
- `node --check` (19 file) + `bash -n build-libnode-arm64.sh`: **ALL_SYNTAX_OK**.
- `node --test --test-force-exit` (6 suite termasuk `cuyara-phase2a-android-compat.test.mjs`): **38 pass / 0 fail / 0 skipped**.
- `node scripts/check-android-compat.mjs`: **10 checks, 2 warnings, 0 failures**.
- **Belum diuji di perangkat Android ARM64 atau dikompilasi dengan Gradle/kotlinc.**

## Langkah Berikutnya
Masuk ke **Phase 2B** di host Linux x86_64 dengan Android NDK `r27+` untuk membangun `libnode.so` (`arm64-v8a`, 16 KB page aligned).
