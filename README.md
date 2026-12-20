<div align="center">

<img src="assets/branding/cuyara-pro-banner.png" alt="CUYARA Pro — AMOLED Purple Edition Banner" width="100%" />

<br />

<img src="assets/branding/cuyara-pro-logo.png" alt="Logo CUYARA Pro" width="88" />

# CUYARA Pro

**Pusat Kendali Otomasi WhatsApp Multi-Device · AMOLED Purple Edition**

[![Version](https://img.shields.io/badge/version-1.0.0%20(1)-9333EA?style=for-the-badge&labelColor=07030F)](CHANGELOG.md)
[![Package](https://img.shields.io/badge/package-com.cuyara.pro-7C3AED?style=for-the-badge&labelColor=07030F)](#persyaratan-android-dan-perangkat)
[![Android](https://img.shields.io/badge/Android-8%20(API%2026)%E2%80%9316-A855F7?style=for-the-badge&labelColor=07030F)](#persyaratan-android-dan-perangkat)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D%2022.0.0-6D28D9?style=for-the-badge&labelColor=07030F)](#panduan-instalasi)
[![Build](https://img.shields.io/badge/build-workflow__dispatch-C084FC?style=for-the-badge&labelColor=07030F)](.github/workflows/android-apk.yml)
[![License](https://img.shields.io/badge/license-CCPL%20v1.0%20pending%20text-211B29?style=for-the-badge&labelColor=050505)](LICENSE)

[Releases](https://github.com/itsmecuya/CUYARA/releases) · [Issues](https://github.com/itsmecuya/CUYARA/issues) · [Security Policy](SECURITY.md) · [Contributing](CONTRIBUTING.md) · [Donasi](#donasi)

</div>

---

## Daftar Isi

1. [Tentang CUYARA Pro](#tentang-cuyara-pro)
2. [Visi dan Tujuan Aplikasi](#visi-dan-tujuan-aplikasi)
3. [Fitur Utama](#fitur-utama)
4. [Status Fitur](#status-fitur)
5. [Galeri Screenshot](#galeri-screenshot)
6. [Persyaratan Android dan Perangkat](#persyaratan-android-dan-perangkat)
7. [Panduan Instalasi](#panduan-instalasi)
8. [Panduan Pairing WhatsApp](#panduan-pairing-whatsapp)
9. [Panduan Start/Stop Bot](#panduan-startstop-bot)
10. [Panduan Auto-Follow Channel](#panduan-auto-follow-channel)
11. [Panduan Mode SELF dan PUBLIC](#panduan-mode-self-dan-public)
12. [Panduan Prefix Command](#panduan-prefix-command)
13. [Panduan Konfigurasi Owner](#panduan-konfigurasi-owner)
14. [Panduan Izin Background Android](#panduan-izin-background-android)
15. [Panduan Update Aplikasi](#panduan-update-aplikasi)
16. [Troubleshooting](#troubleshooting)
17. [Privasi dan Keamanan](#privasi-dan-keamanan)
18. [Struktur Proyek](#struktur-proyek)
19. [Konfigurasi GitHub Actions](#konfigurasi-github-actions)
20. [Informasi Developer](#informasi-developer)
21. [Donasi](#donasi)
22. [Changelog](#changelog)
23. [Code of Conduct](#code-of-conduct)
24. [Contributing](#contributing)
25. [License](#license)
26. [Security Policy](#security-policy)

---

## Tentang CUYARA Pro

**CUYARA Pro** (`com.cuyara.pro`, `v1.0.0`, versionCode `1`) adalah aplikasi pusat kendali otomasi WhatsApp Multi-Device dengan identitas visual **AMOLED Purple**, dibangun di atas runtime Node.js modular dengan 1.240+ plugin aktif, dashboard responsif (mobile, tablet, desktop), serta template integrasi Android Foreground Service.

CUYARA Pro merupakan pengembangan beridentitas mandiri dalam keluarga ekosistem **CUYARA** oleh **SURYA ALFARIZKY (`@ITSME.CUYA`)**.

---

## Visi dan Tujuan Aplikasi

- **Kontrol Jujur & Sinkron:** Status dashboard, tombol Start/Stop, dan status Reconnecting selalu mengikuti state runtime asli tanpa tombol simulasi atau status palsu.
- **Keamanan & Transparansi:** Penyimpanan sesi terisolasi, default mode `#self`, validasi otorisasi role di backend, verifikasi SHA-256 pada pembaruan APK, serta tidak ada bypass Google Play Protect maupun izin Android.
- **Identitas AMOLED Purple:** Nyaman digunakan jangka panjang pada layar OLED/AMOLED dengan kontras tinggi dan hierarki visual yang bersih.
- **Dokumentasi Terukur:** Membedakan secara jujur fitur yang sudah diterapkan, diuji unit/mock, diverifikasi lokal, dan yang masih membutuhkan perangkat fisik atau rilis resmi.

---

## Fitur Utama

<p align="center">
  <img src="assets/documentation/whatsapp-automation.png" alt="Arsitektur Otomasi Pesan & Plugin Modular CUYARA Pro" width="100%" />
</p>
<p align="center"><sub><em>Ilustrasi konseptual ekosistem otomasi modular &amp; orkestrasi 1.240+ plugin CUYARA Pro.</em></sub></p>

| Kategori | Fitur | Ringkasan |
| :--- | :--- | :--- |
| **Runtime & Koneksi** | Multi-Device Baileys + Auth Store | Kunci sesi anti-duplikasi, penulisan `.bak` atomik, dan pencegahan double socket. |
| **Auto-Follow Channel** | Verifikasi 9 Channel Permanen | Mengecek status langganan langsung ke server WhatsApp saat pairing & reconnect, dengan verifikasi hasil dan lock anti-duplikasi. |
| **Dashboard Control** | Sinkronisasi Start/Stop/Reconnecting | Menampilkan `Stopped`, `Starting`, `Connected & Running`, atau `Reconnecting` dari satu sumber state runtime. |
| **Mode & Akses** | Default `#self` + Proteksi Role | Instalasi baru selalu dimulai dalam mode `#self` persisten; role developer bawaan dilindungi di backend (HTTP `403`). |
| **Command Parser** | Multi-Prefix Case-Insensitive | Mendukung `@`, `!`, `#`, `.`, `,`, serta mode `noPrefix` khusus command yang terdaftar. |
| **Plugin Modular** | 1.240+ Plugin Siap Kelola | Pencarian, filter kategori, toggle per plugin/kategori, favorit, dan preset. |
| **Visual Identity** | Tema Default AMOLED Purple | Komposisi ~90% hitam AMOLED (`#030303`, `#050505`, `#0B0B0E`, `#101014`, border `#211B29`) dengan aksen violet terkendali (`#9333EA`, `#A855F7`, `#C084FC`). |
| **About & Donasi** | Logo Developer + QRIS Asli | Menampilkan `LOGO.PNG` asli `@ITSME.CUYA`, 8 tautan HTTPS, QRIS asli beresolusi penuh dengan modal perbesar & tombol unduh. |
| **Update Checker** | GitHub Releases Updater | Cek release resmi `itsmecuya/CUYARA`, blokir downgrade, filter asset `.apk`, dan verifikasi SHA-256. |
| **Android Readiness** | Foreground Service & Onboarding Izin | Template `CuyaraBotService.kt`, `PermissionsOnboarding.kt`, `AppUpdateHelper.kt`, dan panduan OEM (Xiaomi/OPPO/Vivo/Realme). |

---

## Status Fitur

| Fitur | Implemented | Unit / Mock Tested | Local Verified | Real WA / Device Verified | Keterangan |
| :--- | :---: | :---: | :---: | :---: | :--- |
| Auto-follow 9 channel permanen | ✅ | ✅ | ➖ | ⏳ Belum | Diuji penuh dengan mock server WhatsApp (tanpa sesi asli). |
| Sinkronisasi Start / Stop / Reconnecting | ✅ | ✅ | ✅ | ⏳ Belum | Diverifikasi lokal dalam status `Stopped` & endpoint API. |
| Default mode `#self` persisten | ✅ | ✅ | ✅ | ⏳ Belum | Terbaca aktif pada `GET /api/status` dan dashboard. |
| Proteksi role developer (HTTP `403`) | ✅ | ✅ | ✅ | ⏳ Belum | `POST /api/users/delete` untuk `08172300004` mengembalikan `403`. |
| Multi-prefix (`@ ! # . ,`) & `noPrefix` | ✅ | ✅ | ➖ | ⏳ Belum | Diuji mencegah salah tafsir tanda baca teks biasa. |
| Penghapusan UI `API Fallback` | ✅ | ✅ | ✅ | — | UI dihapus bersih; API internal runtime tetap dipertahankan. |
| Identitas visual **AMOLED Purple** (Black Dominant) | ✅ | ✅ | ✅ | — | Diverifikasi pada desktop (`1280×800`), mobile (`390×844`), dan layar kecil (`320×568`). |
| Logo developer & QRIS asli (+ zoom/unduh) | ✅ | ✅ | ✅ | — | Hash SHA-256 identik dengan file unggahan asli. |
| GitHub Releases Update Checker | ✅ | ✅ | ✅ | ⏳ Belum | Logika semver, anti-downgrade, filter APK & SHA-256 diuji. |
| Onboarding izin & background Android | ✅ | — | ✅ (UI Web) | ⏳ Belum | Template Kotlin & manifest siap; perlu uji perangkat fisik. |
| Icon Android (mipmap, adaptive, splash) | ✅ | ✅ | — | ⏳ Belum | Aset tersedia di `android-setup/res/` & disalin di GitHub Actions. |
| Embedded `libnode.so` Android runtime | 📋 Planned | — | — | ⏳ Belum | Belum dibundel; lihat catatan dependensi native di `android-setup/README.md`. |
| Build APK/AAB Signed Release | ⚙️ Workflow Siap | ✅ | — | ⏳ Belum | Memerlukan 4 GitHub Secrets & eksekusi `workflow_dispatch`. |

---

## Galeri Screenshot

Seluruh screenshot berikut diambil langsung dari preview aplikasi nyata **CUYARA Pro** versi terbaru bertema **AMOLED Purple** (bukan mockup):

| Dashboard Desktop (`1280×800`) | Pairing & Status Koneksi WhatsApp |
| :---: | :---: |
| <img src="assets/screenshots/actual-app-preview/dashboard-desktop.png" alt="Dashboard CUYARA Pro AMOLED Purple" width="100%" /> | <img src="assets/screenshots/actual-app-preview/connection-pairing.png" alt="Pairing dan Status Koneksi WhatsApp" width="100%" /> |

| Terminal & Live Logs Runtime | Pengaturan Mode SELF / Prefix / Owner |
| :---: | :---: |
| <img src="assets/screenshots/actual-app-preview/live-logs.png" alt="Terminal Log Langsung CUYARA Pro" width="100%" /> | <img src="assets/screenshots/actual-app-preview/settings-mode.png" alt="Pengaturan Mode SELF, Prefix, dan Owner" width="100%" /> |

| Diagnostik & Onboarding Izin Android | Halaman About & Update Checker |
| :---: | :---: |
| <img src="assets/screenshots/actual-app-preview/android-permissions.png" alt="Diagnostik dan Onboarding Izin Android" width="100%" /> | <img src="assets/screenshots/actual-app-preview/about-developer.png" alt="Halaman About CUYARA Pro" width="100%" /> |

| Donasi & QRIS Asli | Lightbox Perbesar QRIS (Full-Fit) |
| :---: | :---: |
| <img src="assets/screenshots/actual-app-preview/qris-donation.png" alt="Donasi QRIS Resmi CUYARA Pro" width="100%" /> | <img src="assets/screenshots/actual-app-preview/qris-zoom-modal.png" alt="Zoom QRIS Resmi Tanpa Scroll" width="100%" /> |

| Tampilan Mobile (`390×844`) |
| :---: |
| <img src="assets/screenshots/actual-app-preview/mobile-about.png" alt="Tampilan Mobile CUYARA Pro" width="260" /> |

<br />

<p align="center">
  <img src="assets/documentation/system-monitoring.png" alt="Visualisasi Monitoring Runtime & Telemetri CUYARA Pro" width="100%" />
</p>
<p align="center"><sub><em>Ilustrasi konseptual monitoring runtime, latensi, dan telemetri sistem CUYARA Pro.</em></sub></p>

---

## Persyaratan Android dan Perangkat

| Komponen | Spesifikasi |
| :--- | :--- |
| **Application ID** | `com.cuyara.pro` |
| **Version** | `1.0.0` (versionCode `1`) |
| **Android Minimum** | Android 8.0 Oreo (API 26) |
| **Target Kompatibilitas** | Android 9–15, serta persiapan kompatibilitas Android 16 (API 36) / Android 17 saat SDK stabil tersedia di toolchain build |
| **Runtime Server** | Node.js `>= 22.0.0` (Linux / Windows / macOS / Termux / Server) |
| **Koneksi** | Internet stabil untuk koneksi WhatsApp Web socket & pemeriksaan GitHub Releases |

---

## Panduan Instalasi

### Menjalankan Dashboard & Runtime di Lokal / Server

```bash
git clone https://github.com/itsmecuya/CUYARA.git
cd CUYARA
npm install
cp .env.example .env
npm start
```

Buka dashboard di browser pada alamat:

```text
http://localhost:3000
```

### Regenerasi Aset Brand & Icon

```bash
node scripts/generate-brand-assets.mjs
```

### Instalasi APK Android

1. Unduh APK resmi hanya dari halaman [GitHub Releases](https://github.com/itsmecuya/CUYARA/releases).
2. Verifikasi checksum SHA-256 (`.sha256`) jika tersedia.
3. Instal melalui Android Package Installer resmi (Android akan selalu meminta konfirmasi pengguna).
4. Untuk membangun sendiri dari source, jalankan workflow manual di tab **Actions** (lihat [Konfigurasi GitHub Actions](#konfigurasi-github-actions)).

---

## Panduan Pairing WhatsApp

1. Buka tab **Pairing & Sesi** pada dashboard CUYARA Pro.
2. Pilih metode **Pairing Code** (masukkan nomor WhatsApp berformat internasional tanpa `+`, mis. `628xxxxxxxxxx`) atau **QR Code**.
3. Klik tombol **Start** / **Mulai Tautkan**.
4. Di ponsel WhatsApp Anda, buka **Perangkat Tertaut → Tautkan Perangkat** lalu pindai QR atau masukkan kode pairing.
5. Tunggu hingga status berubah menjadi **Connected & Running**.

> **Catatan keamanan:** Kredensial sesi disimpan lokal dan terisolasi pada server runtime (tidak pernah di `localStorage` browser).

---

## Panduan Start/Stop Bot

- **Stopped:** Bot belum berjalan; tombol **Start Bot** aktif, tombol **Stop Bot** nonaktif.
- **Starting:** Proses startup sedang berlangsung; tombol terkunci sementara untuk mencegah double start / double socket.
- **Connected & Running:** WhatsApp benar-benar terhubung; tombol **Start Bot** nonaktif dan tombol **Stop Bot** tersedia.
- **Reconnecting:** Proses runtime masih hidup tetapi koneksi terputus sementara; sistem menampilkan status **Reconnecting** beserta log alasan koneksi.

---

## Panduan Auto-Follow Channel

Saat koneksi WhatsApp pertama kali terbuka maupun saat **reconnect**, CUYARA Pro menjalankan verifikasi berurutan terhadap **9 channel permanen** melalui status aktual server WhatsApp (bukan hanya marker database lokal):

```text
[AUTO-FOLLOW] Checking 1/9...
[AUTO-FOLLOW] Already followed
[AUTO-FOLLOW] Checking 2/9...
[AUTO-FOLLOW] Follow requested
[AUTO-FOLLOW] Follow verified
...
[AUTO-FOLLOW] COMPLETED: 9/9
```

Ringkasan hasil dipisahkan secara jujur menjadi: `alreadyFollowed`, `newlyFollowed`, `reFollowed`, `failed`, dan `unverified`.

---

## Panduan Mode SELF dan PUBLIC

- **Default:** Setiap instalasi baru dimulai pada mode **`#self`**.
- **Mode SELF:** Hanya nomor bot sendiri (dan otorisasi owner/developer sesuai kebijakan runtime) yang dapat mengeksekusi command.
- **Mode PUBLIC:** Harus diaktifkan secara eksplisit oleh owner melalui command atau menu **Pengaturan**.
- **Persistensi:** Perubahan mode tersimpan di database lokal dan tidak kembali ke `public` saat restart.

---

## Panduan Prefix Command

CUYARA Pro mendukung multi-prefix **case-insensitive**:

| Prefix | Contoh Penggunaan | Keterangan |
| :---: | :--- | :--- |
| `@` | `@MENU` | Aktif default |
| `!` | `!Ping` | Aktif default |
| `#` | `#Help sticker` | Aktif default |
| `.` | `.INFO` | Aktif default |
| `,` | `,ping 123` | Aktif default |
| *(tanpa prefix)* | `menu` | Hanya untuk command yang terdaftar eksplisit |

Tanda baca yang diikuti spasi seperti `, halo` atau `. test` diabaikan agar tidak bentrok dengan percakapan biasa.

---

## Panduan Konfigurasi Owner

- Nomor owner dinormalisasi ke format internasional angka saja (contoh: `08172300004` / `+62 817-230-0004` → `628172300004`) tanpa duplikasi.
- Role developer bawaan (`628172300004`) dilindungi di level backend (`HTTP 403` bila dicoba dihapus) dengan dokumentasi terbuka.
- Pengguna aplikasi tetap dapat menambah dan menghapus nomor owner tambahan miliknya sendiri melalui menu **User & Database** atau **Pengaturan**.

---

## Panduan Izin Background Android

<p align="center">
  <img src="assets/documentation/android-runtime.png" alt="Ilustrasi Arsitektur Android Foreground Runtime" width="100%" />
</p>
<p align="center"><sub><em>Ilustrasi konseptual lapisan Android Foreground Service, Wake Lock, dan Network Callback.</em></sub></p>

Agar bot lebih stabil di latar belakang (Android 8–16), aktifkan izin melalui mekanisme resmi sistem (Android tidak mengizinkan bypass otomatis):

1. **Notifikasi (`POST_NOTIFICATIONS`):** Wajib di Android 13+ agar status Foreground Service & peringatan disconnect/baterai tampil.
2. **Battery Optimization Exemption:** Izinkan melalui dialog resmi sistem (`Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`).
3. **Panduan Vendor OEM:**
   - **Xiaomi / Redmi / HyperOS:** Aktifkan *Autostart* dan pilih *Tidak ada pembatasan* pada penghemat baterai.
   - **OPPO / ColorOS:** Aktifkan *Izinkan aktivitas latar belakang* dan *Auto-launch*.
   - **Vivo / FuntouchOS:** Izinkan konsumsi daya latar belakang tinggi (*Background power consumption*).
   - **Realme UI:** Aktifkan *Allow background activity* dan *Allow auto-launch*.

> **Catatan jujur:** Tidak ada aplikasi Android biasa yang 100% kebal dari penghentian paksa OS/OEM. Pengaturan di atas membantu meningkatkan stabilitas sesuai kebijakan resmi Android.

---

## Panduan Update Aplikasi

1. Buka tab **About** pada CUYARA Pro.
2. Klik **Periksa Pembaruan** (`GET /api/app/update-check`).
3. Aplikasi memeriksa release terbaru dari repositori resmi [`itsmecuya/CUYARA`](https://github.com/itsmecuya/CUYARA/releases).
4. Pembaruan hanya ditawarkan jika versi release **lebih tinggi** dari versi terpasang (downgrade dicegah).
5. Unduh asset `.apk` yang sesuai dan verifikasi SHA-256 checksum bila tersedia.
6. Instal melalui **Android Package Installer** resmi (pengguna selalu diminta konfirmasi, dan signature APK harus cocok agar tidak perlu uninstall).

---

## Troubleshooting

| Masalah | Penyebab Umum | Solusi |
| :--- | :--- | :--- |
| Dashboard tidak terbuka | Port `3000` sedang dipakai | Hentikan proses lama atau atur `PORT` di `.env`. |
| Status `Reconnecting` terus | Jaringan tidak stabil / sesi perlu ditautkan ulang | Cek koneksi internet, buka **Log & Pesan**, atau jalankan **Reconnect**. |
| `Check Update` gagal | Offline atau rate limit GitHub API | Coba lagi nanti atau buka langsung halaman Releases di browser. |
| Tidak bisa hapus developer | Proteksi otorisasi backend | Perilaku yang diharapkan; kelola owner tambahan di daftar yang sama. |
| Bot berhenti saat layar mati | Optimasi baterai / pembatasan OEM | Aktifkan *Foreground Service*, izinkan notifikasi, dan ikuti panduan OEM. |

---

## Privasi dan Keamanan

<p align="center">
  <img src="assets/documentation/security-architecture.png" alt="Ilustrasi Arsitektur Keamanan & Verifikasi CUYARA Pro" width="100%" />
</p>
<p align="center"><sub><em>Ilustrasi konseptual isolasi sesi, proteksi role backend, dan verifikasi integritas SHA-256.</em></sub></p>

- **Google Play Protect:** Distribusi menggunakan release signing yang konsisten, izin minimal, tidak ada kode tersembunyi, dan tanpa mekanisme bypass Play Protect. Hasil pemindaian tetap berada di bawah kebijakan Google.
- **Penyimpanan Lokal:** Sesi WhatsApp, log, dan database disimpan di direktori lokal server (`session/`, `database/`). Jangan commit folder tersebut ke repositori publik.
- **Integritas Update:** URL release dibatasi ke domain HTTPS resmi GitHub dan mendukung verifikasi `SHA-256`.
- Lihat detail pelaporan kerentanan pada [SECURITY.md](SECURITY.md).

---

## Struktur Proyek

```text
CUYARA/
├── .github/workflows/
│   └── android-apk.yml          # Build debug/release APK & AAB manual
├── android-setup/
│   ├── res/                     # Icon mipmap, adaptive icon, splash & warna AMOLED Purple
│   ├── AndroidManifest.snippet.xml
│   ├── AppUpdateHelper.kt.template
│   ├── CuyaraBotService.kt.template
│   ├── PermissionsOnboarding.kt.template
│   ├── proguard-rules.pro
│   └── README.md
├── assets/
│   ├── branding/                # Banner PNG/SVG, logo & ikon README AMOLED Purple
│   ├── documentation/           # Ilustrasi konseptual Android, otomasi, keamanan & monitoring
│   └── screenshots/
│       └── actual-app-preview/  # Screenshot nyata dari preview aplikasi terbaru
├── public/
│   ├── assets/
│   │   ├── developer-logo.png   # Logo asli ITSME.CUYA (tidak dimodifikasi)
│   │   └── qris.jpg             # QRIS asli PapSky (tidak dimodifikasi)
│   ├── app.js                   # Logika dashboard, tema, QRIS modal & update checker
│   ├── index.html               # UI kontrol CUYARA Pro
│   ├── manifest.json            # Manifest PWA AMOLED Purple
│   ├── styles.css               # Design system AMOLED Purple
│   └── sw.js                    # Service worker
├── scripts/
│   ├── audit-release-readiness.mjs
│   ├── check-android-compat.mjs
│   └── generate-brand-assets.mjs
├── src/
│   ├── connection.js            # Koneksi Baileys + auto-follow terverifikasi
│   ├── helper.js                # Normalisasi role & helper runtime
│   └── lib/
│       ├── core/                # roles.js, prefix.js, serialize.js, plugins.js
│       └── system/              # auto-follow.js, auth-store.js, notify-manager.js, app-updater.js
├── tests/
│   ├── cuyara-pro.test.mjs
│   └── cuyara-pro-identity.test.mjs
├── bot-runtime.js
├── config.js
├── server.js
└── capacitor.config.json
```

---

## Konfigurasi GitHub Actions

Workflow [`.github/workflows/android-apk.yml`](.github/workflows/android-apk.yml) dijalankan secara manual melalui **Actions → Run workflow** (`workflow_dispatch`).

Input yang tersedia:
- `build_type`: `debug` atau `release`
- `version_name`: default `"1.0.0"`
- `version_code`: default `"1"`
- `include_bot_bundle`: default `true`

Secret wajib untuk `build_type=release` (**build release otomatis gagal jika ada yang kosong**):

| Nama Secret | Format |
| :--- | :--- |
| `ANDROID_KEYSTORE_BASE64` | Isi file `.jks` / `.keystore` yang di-encode Base64 satu baris |
| `ANDROID_KEYSTORE_PASSWORD` | Password keystore |
| `ANDROID_KEY_ALIAS` | Alias key signing |
| `ANDROID_KEY_PASSWORD` | Password alias key |

Workflow otomatis menyalin aset icon AMOLED Purple dari `android-setup/res/`, memvalidasi `applicationId=com.cuyara.pro`, `versionCode`, `versionName`, daftar `.so`, signature melalui `apksigner verify`, dan mengunggah APK/AAB beserta file checksum `.sha256`.

---

## Informasi Developer

<div align="center">

<img src="public/assets/developer-logo.png" alt="Logo ITSME.CUYA" width="76" />

### **SURYA ALFARIZKY**
**`@ITSME.CUYA`** · 📍 **BANDAR LAMPUNG, INDONESIA**

*Visionary Thinker | Entrepreneurial Mindset | Tech Explorer Exploring the intersection of Technology, Business, Economics, Psychology, Law, Agriculture & Hum*

</div>

| Platform | Tautan Resmi |
| :--- | :--- |
| **WhatsApp** | [+628172300004](https://wa.me/628172300004) |
| **Instagram** | [@ITSME.CUYA](https://www.instagram.com/itsme.cuya) |
| **TikTok** | [@ITSME.CUYA](https://www.tiktok.com/@itsme.cuya) |
| **YouTube** | [@ITSME-CUYA](https://www.youtube.com/@ITSME-CUYA) |
| **GitHub** | [@ITSMECUYA](https://github.com/itsmecuya) |
| **Website** | [ITSMECUYA.WEB.ID](https://itsmecuya.web.id) |

---

## Donasi

Jika **CUYARA Pro** bermanfaat bagi aktivitas Anda, dukung pengembangan melalui kanal resmi berikut:

- ☕ **Trakteer:** [https://trakteer.com/itsme.cuya](https://trakteer.com/itsme.cuya)
- 💛 **Saweria:** [https://saweria.co/halocuya](https://saweria.co/halocuya)
- 📱 **QRIS Resmi (PapSky):**

<div align="center">
  <img src="public/assets/qris.jpg" alt="QRIS Resmi Kanal Donasi Developer ITSME.CUYA — PapSky" width="280" />
</div>

---

## Changelog

Riwayat perubahan lengkap tersedia pada [CHANGELOG.md](CHANGELOG.md).

## Code of Conduct

Panduan etika komunitas tersedia pada [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

## Contributing

Panduan kontribusi dan pengujian sebelum Pull Request tersedia pada [CONTRIBUTING.md](CONTRIBUTING.md).

## License

Target lisensi CUYARA Pro adalah adaptasi yang secara eksplisit mencakup package ID `com.cuyara.pro` dari CCPL v1.0. Teks resmi CCPL v1.0 kini terverifikasi tersedia di [repositori CUYARA Core](https://github.com/itsmecuya/CUYARA-Core/blob/main/LICENSE), tetapi teks tersebut secara eksplisit mencakup `com.cuyara.core`, bukan CUYARA Pro. Karena itu, lisensi tersebut tidak disalin atau diubah secara otomatis. `package.json` menggunakan `"license": "UNLICENSED"` sampai pemilik menyetujui teks CCPL khusus CUYARA Pro. Lihat [LICENSE](LICENSE).

## Security Policy

Kebijakan keamanan, cakupan proteksi, dan prosedur pelaporan kerentanan tersedia pada [SECURITY.md](SECURITY.md).
