/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "c2f",
  alias: [],
  category: "kalkulator",
  description: 'Konversi Celsius ke Fahrenheit',
  usage: '.c2f',
  example: '.c2f',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  const c=Number(m.text);if(isNaN(c)||!m.text)return m.reply("Contoh: .c2f 30");return m.reply(`🌡️ *${c}°C* = *${((c*9/5)+32).toFixed(2)}°F*`);
}

export { pluginConfig as config, handler };
