# HANDOVER FOR NEW AI STUDIO / RELEASE ENGINEER — CUYARA Pro

- **Project:** CUYARA Pro (`com.cuyara.pro`, `v1.0.0`, `versionCode 1`)
- **Repository:** `https://github.com/itsmecuya/cuyara`
- **Developer:** SURYA ALFARIZKY — `@ITSME.CUYA`
- **Updated:** `2026-12-19`
- **Final Status:** **`NOT RELEASE READY`** (seluruh source, hardening, JNI, Gradle, CI/CD, dan test Linux selesai; biner ARM64, signing secrets, `CCPL v1.0`, dan device QA masih eksternal)

## Yang Sudah Diverifikasi di Linux (Tidak Perlu Diulang)
- 1.544 file proyek diimpor utuh dari GitHub.
- `process.cwd()` di `src/`: hanya tersisa `src/lib/system/runtime-env.js`.
- Static `@napi-rs/canvas` di `src/`: 0 file (semua lazy).
- `android-setup/native/cuyara_node_bridge.cpp` == `android/app/src/main/cpp/cuyara_node_bridge.cpp` (`chdir`, log pipe forwarder, redaksi token, state machine, `secureZero`).
- `android-setup/native/build-libnode-arm64.sh`: `-fPIC -D__ANDROID_API__`, `SHASUMS256.txt`, ELF64/AArch64/DYN/16KB check, `libc++_shared.so` copy bila `NEEDED`.
- `android/` Gradle project lengkap (`MainActivity.kt` hardened, `CuyaraRuntimeManager.kt` HTTP 200 & atomic stamp, `CuyaraBotService.kt` FGS `onTimeout()`).
- `.github/workflows/android-apk.yml`: bundel pure-JS `node_modules` (`npm ci --omit=dev --ignore-scripts`), strip native Linux x64, stage `libc++_shared.so`, cek alias `cuyara-pro-release` & SHA-256 fingerprint `5C:0C:38:AF:FB:5C:10:FC:BF:6E:A3:B9:78:50:6C:1C:7C:83:8C:5D:DE:7F:2A:C7:C2:93:20:C6:02:6B:4B:BB` via `apksigner`.
- `webhook-notifier.js` (SSRF + IPv6 mapped `::ffff:` blocked + `redirect: "error"`) & `server.js` (`serveStatic` null-byte + `realpathSync`).
- Test suite: **8 runnable suites = 55 pass / 0 fail / 0 cancelled / 0 skipped** (`check-android-compat`: 12 checks, 3 warnings, 0 failures; `audit-release-readiness`: 7 passed, 6 warnings, 2 blockers).

## 2 Test Bawaan Repo yang Belum Lulus (Tidak Diubah)
- `tests/media-autofollow-integration.test.mjs` (`STANDARD_THUMB_KEYS` tidak diekspor di `src/lib/core/media.js`)
- `tests/runtime-core.test.mjs` (`getPrefixSettings` tidak diekspor di `src/handler.js`)

## Langkah Eksekusi Berurutan untuk Pemilik / Agent Berikutnya
1. Push kode ke `https://github.com/itsmecuya/cuyara` (kontainer AI Studio tidak memiliki `.git` atau `gh`).
2. Pastikan 4 GitHub Secrets dikonfigurasi (jangan pernah dicetak): `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`.
3. Jalankan `.github/workflows/build-node-android-arm64.yml` → catat Run ID artifact `cuyara-libnode-android-arm64`.
4. Jalankan `.github/workflows/android-apk.yml` (`build_type: debug` dulu, lalu `release` dengan `libnode_run_id` dan `require_native_libnode: true`).
5. Pasok teks resmi `CCPL v1.0` untuk `LICENSE` dan perbarui `package.json`.
6. Lakukan QA perangkat fisik Android ARM64 sesuai checklist di `docs/project-checkpoints/PHASE-5-REPORT.md`.

## Aturan Permanen (Dilarang Dilanggar)
- Jangan ubah `com.cuyara.pro`, `SURYA ALFARIZKY — @ITSME.CUYA`, tema AMOLED Purple Black Dominant, `#self`, max 5 akun, proteksi `628172300004`, atau Auto-Follow 9 saluran permanen (tanpa UI/toggle).
- Jangan hidupkan kembali `plugins/utama`, Auto Story/StoryWatcher, atau `CUYARA-PUSH`.
- Jangan membuat `libnode.so` palsu, `gradle-wrapper.jar` palsu, keystore baru, atau teks lisensi `CCPL v1.0` karangan.
