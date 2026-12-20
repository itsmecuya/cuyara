/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const pluginConfig = {
  name: "buatbroadcast",
  alias: [],
  category: "store",
  description: "Format pesan broadcast pengumuman atau promo toko",
  usage: ".buatbroadcast judul | isi_pesan | kontak",
  example: ".buatbroadcast RESTOCK PANEL | Panel 4GB-16GB sudah ready lagi! | wa.me/628xxx",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};
async function handler(m) {
  const [judul, isi, kontak] = (m.text || "").split("|").map(s => (s || "").trim());
  if (!judul || !isi) return m.reply("✦ 「 📢 *FORMAT BROADCAST* 」\n\n✧ Format: *.buatbroadcast judul | isi_pesan | kontak*");
  return m.reply(
    `📢 *${judul.toUpperCase()}*\n\n` +
    `${isi}\n\n` +
    `📲 Info & Order: ${kontak || "Reply pesan ini"}`
  );
}
export default { config: pluginConfig, handler };
