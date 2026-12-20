# PHASE 5 REPORT — Android Device QA & Release Readiness

- **Project:** CUYARA Pro (`com.cuyara.pro`, `v1.0.0`, `versionCode 1`)
- **Status:** **`NOT TESTED`** (belum ada perangkat Android fisik `arm64-v8a` maupun APK terpasang)
- **Final Verdict:** **`NOT RELEASE READY`**
- **Updated:** `2026-12-19`

## Checklist QA Perangkat Fisik Android ARM64 (Wajib Setelah APK Terbangun)

| No | Skenario Uji | Status |
|---|---|---|
| 1 | Instalasi APK (`com.cuyara.pro`, `v1.0.0`) & verifikasi signature match | `NOT TESTED` |
| 2 | Cold start → ekstraksi asset `cuyara-bot` (`node_modules` pure-JS + `plugins`) tanpa ANR | `NOT TESTED` |
| 3 | `libnode.so` + `libcuyara_node_bridge.so` load di Android API 26–35 (termasuk perangkat page size 16 KB) | `NOT TESTED` |
| 4 | Embedded server bind strictly ke `127.0.0.1:3000` & `GET /api/health` HTTP `200` | `NOT TESTED` |
| 5 | WebView AMOLED Purple Black Dominant memuat dashboard tanpa SSL/mixed-content warning & tanpa kebocoran IPC token | `NOT TESTED` |
| 6 | Navigasi tombol back & `onResume()` tidak menduplikasi runtime Node.js | `NOT TESTED` |
| 7 | Foreground Service `dataSync` notifikasi persisten (Android 13+ `POST_NOTIFICATIONS`) & `onTimeout()` Android 15+ | `NOT TESTED` |
| 8 | Transisi jaringan Wi-Fi ↔ seluler ↔ offline → reconnect backoff tanpa menghapus sesi WhatsApp | `NOT TESTED` |
| 9 | Peringatan baterai rendah & suhu tinggi dengan cooldown (tanpa spam notifikasi) | `NOT TESTED` |
| 10 | Pairing WhatsApp nyata, mode `#self`, multi-account (maks 5), proteksi developer `628172300004`, Auto-Follow 9 channel otomatis tanpa UI | `NOT TESTED` |
| 11 | Pengukuran RSS/heap/CPU/suhu saat idle & aktif (target stabilitas pada perangkat RAM 4–6 GB) | `NOT TESTED` |
| 12 | Degradasi aman fitur berbasis `sharp`/`@napi-rs/canvas`/`ffmpeg` saat env disable aktif | `NOT TESTED` |
| 13 | Graceful stop & restart dari service menjaga integritas database & sesi | `NOT TESTED` |
| 14 | Alur cek pembaruan GitHub Releases (`AppUpdateHelper` + Package Installer resmi, tolak downgrade) | `NOT TESTED` |

## Syarat Sebelum Status Berubah ke `RELEASE READY`
1. `libnode.so` & `libcuyara_node_bridge.so` (`arm64-v8a`, 16 KB aligned) berhasil dibangun dan diuji.
2. Signed APK & AAB dibangun menggunakan 4 GitHub Secrets milik pemilik (`cuyara-pro-release`, SHA-256 `5C:0C:38:AF:FB:5C:10:FC:BF:6E:A3:B9:78:50:6C:1C:7C:83:8C:5D:DE:7F:2A:C7:C2:93:20:C6:02:6B:4B:BB`).
3. Teks resmi lisensi `CCPL v1.0` diverifikasi dan ditempatkan di `LICENSE`.
4. Checklist QA fisik di atas lulus pada minimal 1 perangkat Android ARM64 nyata.
5. 2 test bawaan repo (`media-autofollow-integration.test.mjs`, `runtime-core.test.mjs`) diperiksa pemilik apakah ingin diselaraskan export-nya.
