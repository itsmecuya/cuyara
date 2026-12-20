/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const pluginConfig = {
  name: "tekslebay",
  alias: ["mocktext"],
  category: "tools",
  description: "Ubah teks menjadi gaya huruf besar-kecil bergantian (sPoNgEbOb)",
  usage: ".tekslebay <teks>",
  example: ".tekslebay halo semua apa kabar",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};
async function handler(m) {
  const txt = (m.text || m.quoted?.body || "").trim();
  if (!txt) return m.reply("✦ 「 🤪 *TEKS LEBAY* 」\n\n✧ Format: *.tekslebay <teks>*");
  const out = Array.from(txt).map((c, i) => i % 2 === 0 ? c.toLowerCase() : c.toUpperCase()).join("");
  return m.reply(out);
}
export default { config: pluginConfig, handler };
