/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const pluginConfig = {
  name: "waktudunia",
  alias: ["worldclock"],
  category: "tools",
  description: "Cek jam real-time WIB, WITA, WIT, Tokyo, Seoul, London, New York",
  usage: ".waktudunia",
  example: ".waktudunia",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};
async function handler(m) {
  const zones = [
    ["🇮🇩 WIB (Jakarta)", "Asia/Jakarta"],
    ["🇮🇩 WITA (Makassar)", "Asia/Makassar"],
    ["🇮🇩 WIT (Jayapura)", "Asia/Jayapura"],
    ["🇯🇵 Tokyo", "Asia/Tokyo"],
    ["🇰🇷 Seoul", "Asia/Seoul"],
    ["🇬🇧 London", "Europe/London"],
    ["🇺🇸 New York", "America/New_York"],
    ["🌐 UTC", "UTC"],
  ];
  const now = new Date();
  let txt = "✦ 「 🌍 *JAM DUNIA REAL-TIME* 」\n\n";
  for (const [label, tz] of zones) {
    const t = now.toLocaleTimeString("id-ID", { timeZone: tz, hour: "2-digit", minute: "2-digit", second: "2-digit" });
    txt += `✧ ${label} : *${t}*\n`;
  }
  return m.reply(txt.trim());
}
export default { config: pluginConfig, handler };
