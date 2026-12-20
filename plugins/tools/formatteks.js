/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const pluginConfig = {
  name: "formatteks",
  alias: ["caseconv"],
  category: "tools",
  description: "Ubah teks ke UPPERCASE, lowercase, Title Case, snake_case, dan kebab-case",
  usage: ".formatteks <teks>",
  example: ".formatteks CUYARA Automation bot",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};
async function handler(m) {
  const txt = (m.text || m.quoted?.body || "").trim();
  if (!txt) return m.reply("✦ 「 🔤 *FORMAT TEKS* 」\n\n✧ Format: *.formatteks <teks>*");
  const title = txt.toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
  const snake = txt.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
  const kebab = txt.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return m.reply(
    `✦ 「 🔤 *HASIL FORMAT TEKS* 」\n\n` +
    `✧ UPPER : ${txt.toUpperCase()}\n` +
    `✧ lower : ${txt.toLowerCase()}\n` +
    `✧ Title : ${title}\n` +
    `✧ snake : ${snake}\n` +
    `✧ kebab : ${kebab}`
  );
}
export default { config: pluginConfig, handler };
