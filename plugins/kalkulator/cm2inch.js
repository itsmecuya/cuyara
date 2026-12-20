/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "cm2inch",
  alias: [],
  category: "kalkulator",
  description: 'Konversi Sentimeter ke Inci',
  usage: '.cm2inch',
  example: '.cm2inch',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  const v=Number(m.text);if(!v)return m.reply("Contoh: .cm2inch 170");return m.reply(`📏 *${v} cm* = *${(v/2.54).toFixed(2)} inci*`);
}

export { pluginConfig as config, handler };
