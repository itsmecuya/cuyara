/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const pluginConfig = {
  name: "hitungjadian",
  alias: ["anniv"],
  category: "tools",
  description: "Hitung sudah berapa lama jadian / anniversary dari tanggal mulai",
  usage: ".hitungjadian YYYY-MM-DD",
  example: ".hitungjadian 2024-02-14",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};
async function handler(m) {
  const raw = (m.text || "").trim();
  const start = new Date(raw);
  if (!raw || isNaN(start.getTime())) return m.reply("✦ 「 💑 *HITUNG JADIAN* 」\n\n✧ Format: *.hitungjadian YYYY-MM-DD*");
  const now = new Date();
  const days = Math.floor((now - start) / 86400000);
  const months = Math.floor(days / 30.4375);
  const years = Math.floor(days / 365.25);
  return m.reply(`✦ 「 💑 *DURASI JADIAN* 」\n\n✧ Mulai   : ${start.toLocaleDateString("id-ID")}\n✧ Total   : *${days.toLocaleString("id-ID")} hari*\n✧ Sekitar : *${years} tahun* / *${months} bulan*`);
}
export default { config: pluginConfig, handler };
