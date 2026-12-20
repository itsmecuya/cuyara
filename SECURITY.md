# Security Policy

## Versi yang Didukung

| Versi | Status Dukungan |
| :--- | :--- |
| `1.0.x` | ✅ Didukung aktif |

## Prinsip Keamanan CUYARA Pro

- **Tanpa Bypass Keamanan:** Aplikasi tidak menonaktifkan Google Play Protect, izin runtime Android, maupun kebijakan instalasi resmi Android Package Installer.
- **Kredensial & Sesi Terisolasi:** Sesi WhatsApp disimpan lokal pada server runtime (`session/`) dengan izin terbatas dan tidak pernah ditaruh di `localStorage` browser.
- **Pembaruan APK Transparan:** Pemeriksaan update hanya mengarah ke repositori HTTPS resmi (`https://github.com/itsmecuya/CUYARA/releases`), memblokir downgrade, memvalidasi format asset `.apk`, dan mendukung pemeriksaan `SHA-256`.
- **Otorisasi Backend:** Perlindungan role developer (`628172300004`) dan otorisasi pengelolaan owner diverifikasi langsung di server backend.
- **Release Signing Konsisten:** Build release di GitHub Actions dibatalkan otomatis apabila salah satu secret signing tidak tersedia.

## Melaporkan Kerentanan Keamanan

Jika Anda menemukan celah keamanan, **mohon jangan mempublikasikannya melalui Issue publik**. Laporkan secara langsung dan privat kepada developer:

- **Developer:** SURYA ALFARIZKY (`@ITSME.CUYA`)
- **WhatsApp:** `https://wa.me/628172300004`
- **Website:** `https://itsmecuya.web.id`

Sertakan deskripsi singkat celah, langkah reproduksi (tanpa menyertakan data pribadi atau sesi asli pengguna lain), serta dampak yang diperkirakan.

## Catatan Pengguna

- Unduh APK hanya dari halaman [GitHub Releases resmi](https://github.com/itsmecuya/CUYARA/releases).
- Selalu cocokkan checksum `.sha256` sebelum melakukan instalasi manual.
- Jangan membagikan folder `session/`, `database/`, maupun file `.env` kepada siapa pun.
