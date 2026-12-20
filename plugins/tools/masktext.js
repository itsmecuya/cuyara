/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "masktext",
  alias: [],
  category: "tools",
  description: 'Sensor sebagian huruf di teks',
  usage: '.masktext',
  example: '.masktext',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  if(!m.text)return m.reply("Masukkan teks!");return m.reply(m.text.split(/\s+/).map(w=>w.length<=2?w:w[0]+"*".repeat(w.length-2)+w[w.length-1]).join(" "));
}

export { pluginConfig as config, handler };
