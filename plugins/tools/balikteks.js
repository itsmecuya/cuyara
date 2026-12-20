/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const pluginConfig = {
  name: "balikteks",
  alias: [],
  category: "tools",
  description: "Membalik urutan huruf pada teks",
  usage: ".balikteks <teks>",
  example: ".balikteks CUYARA Assistant",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};
async function handler(m) {
  const txt = (m.text || m.quoted?.body || "").trim();
  if (!txt) return m.reply("✦ 「 🔄 *BALIK TEKS* 」\n\n✧ Format: *.balikteks <teks>*");
  return m.reply(Array.from(txt).reverse().join(""));
}
export default { config: pluginConfig, handler };
