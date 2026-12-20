/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "f2c",
  alias: [],
  category: "kalkulator",
  description: 'Konversi Fahrenheit ke Celsius',
  usage: '.f2c',
  example: '.f2c',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  const f=Number(m.text);if(isNaN(f)||!m.text)return m.reply("Contoh: .f2c 86");return m.reply(`🌡️ *${f}°F* = *${((f-32)*5/9).toFixed(2)}°C*`);
}

export { pluginConfig as config, handler };
