# PHASE 4 REPORT — APK Packaging, Signing & GitHub Actions

- **Project:** CUYARA Pro (`com.cuyara.pro`, `v1.0.0`, `versionCode 1`)
- **Status:** **`IMPLEMENTED / BLOCKED`** (workflow CI/CD sudah diperbaiki & terverifikasi secara statis; APK/AAB belum dibangun, 4 signing secrets belum terkonfirmasi di GitHub, teks resmi `CCPL v1.0` belum tersedia)
- **Updated:** `2026-12-19`

## Identitas Signing Rilis Resmi (Metadata Publik)
- **Key Alias:** `cuyara-pro-release`
- **Certificate SHA-256 Fingerprint:** `5C:0C:38:AF:FB:5C:10:FC:BF:6E:A3:B9:78:50:6C:1C:7C:83:8C:5D:DE:7F:2A:C7:C2:93:20:C6:02:6B:4B:BB`
- **Required GitHub Secrets (nama saja):**
  - `ANDROID_KEYSTORE_BASE64`
  - `ANDROID_KEYSTORE_PASSWORD`
  - `ANDROID_KEY_ALIAS`
  - `ANDROID_KEY_PASSWORD`
- **Jaminan Keamanan:** Tidak ada keystore baru yang dibuat otomatis, dan tidak ada password/Base64/token yang dicetak atau disimpan ke repositori.

## Perbaikan Kritis pada Pass 2 (`.github/workflows/android-apk.yml`)
1. **Bundling `node_modules` Pure-JS:** Sebelumnya asset bundle hanya menyalin source JS/plugins/public tanpa `node_modules/`. Kini workflow menjalankan `npm ci --omit=dev --ignore-scripts --no-audit --no-fund` di dalam `android/app/src/main/assets/cuyara-bot/`, lalu menghapus paket native desktop/Linux x64 (`sharp`, `@img`, `@napi-rs/canvas*`, `@ffmpeg-installer`, `ffmpeg-static`, `@roamhq/wrtc*`, `*.node`, `*.dll`, `*.dylib`, `*.exe`) dan tetap memblokir binary `ELF.*x86-64`.
2. **Staging `libc++_shared.so`:** Otomatis disalin ke `android/app/src/main/jniLibs/arm64-v8a/` bila hadir di artefak `build-node-android-arm64.yml`.
3. **Validasi Identitas Signing:** Build `release` gagal eksplisit bila salah satu dari 4 secret kosong, bila `ANDROID_KEY_ALIAS != cuyara-pro-release`, atau bila digest SHA-256 dari `apksigner verify --print-certs` tidak cocok dengan fingerprint resmi pemilik (parsed aman dengan `sed -E` untuk format colon maupun hex rapat).
4. **Cek Statis Workflow:** `android-apk.yml` (335 baris, 0 tabs), `build-node-android-arm64.yml` (115 baris, 0 tabs). PyYAML tidak tersedia di kontainer untuk full YAML parser lint.

## Hasil Audit Rilis (`scripts/audit-release-readiness.mjs`)
- **7 passed, 6 warnings, 2 release blockers:**
  1. `License (CCPL v1.0)` — teks resmi belum disuplai pemilik.
  2. `Embedded Node Runtime` — `libnode.so` `arm64-v8a` belum dibangun.

## Blocker Aktif
- Push ke GitHub diperlukan agar kedua workflow `workflow_dispatch` bisa dijalankan.
- APK/AAB = **NOT BUILT**.
