/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "mil2km",
  alias: [],
  category: "kalkulator",
  description: 'Konversi Mil ke Kilometer',
  usage: '.mil2km',
  example: '.mil2km',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  const v=Number(m.text);if(!v)return m.reply("Contoh: .mil2km 10");return m.reply(`📏 *${v} mil* = *${(v*1.60934).toFixed(3)} km*`);
}

export { pluginConfig as config, handler };
