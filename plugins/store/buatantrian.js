/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const pluginConfig = {
  name: "buatantrian",
  alias: [],
  category: "store",
  description: "Format nomor antrian pesanan untuk buyer",
  usage: ".buatantrian nomor | nama | pesanan",
  example: ".buatantrian 12 | Dina | Edit Logo",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};
async function handler(m) {
  const [no, nama, order] = (m.text || "").split("|").map(s => (s || "").trim());
  if (!no || !nama) return m.reply("✦ 「 🎫 *NOMOR ANTRIAN* 」\n\n✧ Format: *.buatantrian nomor | nama | pesanan*");
  return m.reply(
    `✦ 「 🎫 *ANTRIAN ORDER #${no}* 」\n\n` +
    `✧ Nama    : *${nama}*\n` +
    `✧ Pesanan : ${order || "-"}\n` +
    `✧ Status  : 🔄 Sedang Diproses sesuai urutan`
  );
}
export default { config: pluginConfig, handler };
