/**
———–·「 Information 」·–———
✧ bot name: github.com/itsme-cuya
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
// Bersihkan sesi chat tanpa logout. Hentikan bot dulu, lalu jalankan: npm run clean-session
import { cleanSessionFiles } from "./session-backup.js";

const { found, files, failed, mode } = cleanSessionFiles();

if (!found) {
  console.log("Folder session tidak ditemukan.");
} else {
  console.log(
    `Selesai: ${files} sesi/kunci dihapus${failed ? ` (${failed} gagal dihapus)` : ""} [mode ${mode}]. creds.json dan kunci lain tetap utuh.`,
  );
  console.log("Jalankan bot lagi. Sesi dibuat ulang otomatis saat ada pesan masuk (beberapa pesan pertama bisa tertunda).");
}
process.exit(0);
