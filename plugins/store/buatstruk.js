/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const pluginConfig = {
  name: "buatstruk",
  alias: ["struk"],
  category: "store",
  description: "Buat struk transaksi lunas siap kirim ke pelanggan",
  usage: ".buatstruk nama | produk | nominal | metode",
  example: ".buatstruk Andi | Sewa Bot 1 Bulan | 25000 | QRIS",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};
async function handler(m) {
  const [nama, produk, nomRaw, metode] = (m.text || "").split("|").map(s => (s || "").trim());
  const nom = parseInt((nomRaw || "").replace(/[^0-9]/g, "")) || 0;
  if (!nama || !produk || !nom) {
    return m.reply("✦ 「 ✅ *BUAT STRUK LUNAS* 」\n\n✧ Format: *.buatstruk nama | produk | nominal | metode*\n✧ Contoh: *.buatstruk Andi | Sewa Bot | 25000 | QRIS*");
  }
  const trx = "TRX-" + Math.random().toString(36).slice(2, 8).toUpperCase();
  const waktu = new Date().toLocaleString("id-ID");
  return m.reply(
    `✦ 「 ✅ *STRUK TRANSAKSI BERHASIL* 」\n\n` +
    `✧ ID Transaksi : *${trx}*\n` +
    `✧ Waktu        : ${waktu}\n` +
    `✧ Pelanggan    : *${nama}*\n` +
    `✧ Item         : ${produk}\n` +
    `✧ Nominal      : *Rp ${nom.toLocaleString("id-ID")}*\n` +
    `✧ Metode       : ${metode || "Transfer / QRIS"}\n` +
    `✧ Status       : ✅ *LUNAS*`
  );
}
export default { config: pluginConfig, handler };
