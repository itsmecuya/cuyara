# Contributing to CUYARA Pro

Terima kasih telah tertarik berkontribusi pada **CUYARA Pro** (`com.cuyara.pro`).

## Panduan Umum

1. **Fork & Branch:** Buat branch baru dari `main` dengan nama deskriptif (mis. `fix/reconnect-backoff` atau `feat/about-links`).
2. **Pertahankan Stabilitas Runtime:** Jangan merusak alur auth-store, lock sesi, auto-follow 9 channel, mode default `#self`, maupun proteksi otorisasi backend.
3. **Jaga Kebersihan Kode & Keamanan:**
   - Jangan pernah menambahkan API key, keystore, password, atau file sesi (`session/`, `database/`) ke dalam commit.
   - Jangan menonaktifkan atau mencoba melewati mekanisme keamanan Android / Play Protect.
   - Jangan menambahkan tombol demo atau status simulasi palsu.

## Pengujian Sebelum Pull Request

Jalankan pemeriksaan berikut secara lokal sebelum mengirim PR:

```bash
node --check server.js
node --check bot-runtime.js
node --check index.js
node --check config.js
node --test --test-force-exit tests/cuyara-pro.test.mjs
node --test --test-force-exit tests/cuyara-pro-identity.test.mjs
node scripts/check-android-compat.mjs
```

Jangan menjalankan test otomatis terhadap sesi WhatsApp asli atau mengirim pesan nyata.

## Regenerasi Aset Ikon (Bila Diperlukan)

```bash
node scripts/generate-brand-assets.mjs
```

Jangan memodifikasi file logo developer asli (`public/assets/developer-logo.png`) maupun file QRIS asli (`public/assets/qris.jpg`).

## Format Pull Request

Sertakan ringkasan singkat:
- Masalah yang diperbaiki atau fitur yang ditambahkan.
- Daftar pengujian yang sudah dijalankan (unit/mock/lokal/perangkat fisik).
- Screenshot bila ada perubahan antarmuka.
