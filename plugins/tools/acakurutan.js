/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const pluginConfig = {
  name: "acakurutan",
  alias: ["shuffle"],
  category: "tools",
  description: "Acak urutan daftar item/nama (pisahkan dengan koma)",
  usage: ".acakurutan item1, item2, item3",
  example: ".acakurutan Andi, Budi, Citra, Dina",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};
async function handler(m) {
  const items = (m.text || "").split(",").map(s => s.trim()).filter(Boolean);
  if (items.length < 2) return m.reply("✦ 「 🔀 *ACAK URUTAN* 」\n\n✧ Format: *.acakurutan item1, item2, item3*");
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return m.reply("✦ 「 🔀 *HASIL ACAK URUTAN* 」\n\n" + items.map((x, i) => `✧ ${i + 1}. ${x}`).join("\n"));
}
export default { config: pluginConfig, handler };
