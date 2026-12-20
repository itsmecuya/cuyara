/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const pluginConfig = {
  name: "buatgaransi",
  alias: [],
  category: "store",
  description: "Generator kartu garansi digital dengan kode verifikasi unik",
  usage: ".buatgaransi nama | produk | durasi_hari",
  example: ".buatgaransi Raka | Akun Premium | 30",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};
async function handler(m) {
  const [nama, produk, durRaw] = (m.text || "").split("|").map(s => (s || "").trim());
  const dur = parseInt(durRaw) || 30;
  if (!nama || !produk) return m.reply("✦ 「 🛡️ *KARTU GARANSI* 」\n\n✧ Format: *.buatgaransi nama | produk | durasi_hari*");
  const now = new Date();
  const exp = new Date(now.getTime() + dur * 86400000);
  const code = "WRT-" + Math.random().toString(36).slice(2, 8).toUpperCase();
  return m.reply(
    `✦ 「 🛡️ *KARTU GARANSI RESMI* 」\n\n` +
    `✧ Kode Garansi : *${code}*\n` +
    `✧ Pemilik      : *${nama}*\n` +
    `✧ Produk       : ${produk}\n` +
    `✧ Mulai        : ${now.toLocaleDateString("id-ID")}\n` +
    `✧ Berakhir     : *${exp.toLocaleDateString("id-ID")}* (${dur} hari)\n\n` +
    `_Simpan pesan ini sebagai bukti klaim garansi._`
  );
}
export default { config: pluginConfig, handler };
