# CUYARA Pro — Android Setup & Release Guide

- **Application Name:** `CUYARA Pro`
- **Application ID:** `com.cuyara.pro`
- **Version Name:** `1.0.0`
- **Version Code:** `1`
- **Original Developer:** SURYA ALFARIZKY — `@ITSME.CUYA`

## Peran Developer Bawaan (Transparan)

Nomor developer bawaan (`628172300004` / `08172300004`, dinormalisasi menjadi `628172300004`) memiliki role developer yang terdokumentasi dan dilindungi di backend (`src/lib/core/roles.js` dan `bot-runtime.js`). Pengguna tetap bebas menambah maupun menghapus owner tambahan miliknya sendiri, namun tidak dapat menghapus identitas developer bawaan.

## GitHub Secrets untuk Release Signing

Workflow `.github/workflows/android-apk.yml` hanya menggunakan 4 secret berikut pada build `release`:

| Nama Secret | Format | Cara Membuat |
| --- | --- | --- |
| `ANDROID_KEYSTORE_BASE64` | String Base64 satu baris dari file `.jks` / `.keystore` | `base64 -w 0 release.keystore` |
| `ANDROID_KEYSTORE_PASSWORD` | Plaintext password keystore | Password saat membuat keystore |
| `ANDROID_KEY_ALIAS` | Nama alias key di dalam keystore | `cuyara-pro-release` (resmi) |
| `ANDROID_KEY_PASSWORD` | Plaintext password key alias | Password untuk alias tersebut |

### Identitas Sertifikat Rilis Resmi (Metadata Publik)

- **Key Alias:** `cuyara-pro-release`
- **Certificate SHA-256 Fingerprint:** `5C:0C:38:AF:FB:5C:10:FC:BF:6E:A3:B9:78:50:6C:1C:7C:83:8C:5D:DE:7F:2A:C7:C2:93:20:C6:02:6B:4B:BB`
- Workflow `.github/workflows/android-apk.yml` memvalidasi kesesuaian alias dan SHA-256 fingerprint via `apksigner` pada build `release`.

Jangan pernah menyimpan keystore atau nilai secret ke repository, log, README, atau artefak publik. Jika secret belum diset, build `release` akan **gagal secara eksplisit** agar tidak menghasilkan unsigned release palsu. Untuk pengujian tanpa secret, gunakan `build_type: debug`.

## Menjalankan Background Service di Android (13 / 14 / 15)

1. Izinkan `POST_NOTIFICATIONS` pada Android 13+.
2. Gunakan `foregroundServiceType="dataSync"` (`FOREGROUND_SERVICE_DATA_SYNC`) pada Android 14/15.
3. Nonaktifkan optimasi baterai untuk **CUYARA Pro** di pengaturan sistem Android.
4. Catatan jujur: Android OS dan manajemen daya OEM tetap dapat menghentikan proses latar belakang; tidak ada jaminan 100% anti-putus.

## Status Bundling Native Dependency

Project Gradle Android sudah tersedia di `android/` (`com.cuyara.pro`, `minSdk 26`, `targetSdk 35`, `arm64-v8a`), namun binary `arm64-v8a/libnode.so` **belum dibangun** (menunggu eksekusi workflow `.github/workflows/build-node-android-arm64.yml` dengan NDK r27c). Workflow `.github/workflows/android-apk.yml` membundel `node_modules` pure-JS (`npm ci --omit=dev --ignore-scripts`) dan menghapus seluruh native addon Linux x64 (`sharp`, `@img/*`, `@napi-rs/canvas*`, `@ffmpeg-installer/*`, `ffmpeg-static`, `@roamhq/wrtc*`, `*.node`, `*.dll`, `*.dylib`, `*.exe`). Mode **Web/PWA + Runtime Eksternal** berjalan penuh hari ini.

## File QRIS Asli

Halaman About sudah memiliki placeholder QRIS tanpa gambar palsu. Simpan gambar QRIS asli dari developer ke `public/assets/qris.png` ketika siap diaktifkan.
