/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const pluginConfig = {
  name: "cekkabisat",
  alias: [],
  category: "tools",
  description: "Cek apakah suatu tahun adalah tahun kabisat",
  usage: ".cekkabisat <tahun>",
  example: ".cekkabisat 2028",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};
async function handler(m) {
  const y = parseInt((m.text || "").trim());
  if (!y) return m.reply("✦ 「 📆 *CEK TAHUN KABISAT* 」\n\n✧ Format: *.cekkabisat <tahun>*");
  const isLeap = (y % 4 === 0 && y % 100 !== 0) || (y % 400 === 0);
  return m.reply(`✦ 「 📆 *TAHUN ${y}* 」\n\n✧ Status: *${isLeap ? "Tahun Kabisat (366 hari, Feb 29 hari)" : "Bukan Tahun Kabisat (365 hari)"}*`);
}
export default { config: pluginConfig, handler };
