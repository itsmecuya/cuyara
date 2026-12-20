/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const pluginConfig = {
  name: "buattesti",
  alias: [],
  category: "store",
  description: "Format pesan testimoni transaksi rapi untuk channel/grup",
  usage: ".buattesti produk | nominal | catatan",
  example: ".buattesti Sewa Bot Permanen | 50000 | Fast respon mantap!",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};
async function handler(m) {
  const [produk, nominal, catatan] = (m.text || "").split("|").map(s => (s || "").trim());
  if (!produk) return m.reply("✦ 「 ⭐ *BUAT TESTIMONI* 」\n\n✧ Format: *.buattesti produk | nominal | catatan*");
  const tgl = new Date().toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
  return m.reply(
    `✦ 「 ⭐ *TESTIMONI TRANSAKSI* 」\n\n` +
    `✧ Tanggal : ${tgl}\n` +
    `✧ Produk  : *${produk}*\n` +
    `✧ Nominal : ${nominal || "-"}\n` +
    `✧ Ulasan  : _"${catatan || "Transaksi amanah & cepat!"}"_\n` +
    `✧ Status  : ✅ *DONE & TRUSTED*`
  );
}
export default { config: pluginConfig, handler };
