/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "c2k",
  alias: [],
  category: "kalkulator",
  description: 'Konversi Celsius ke Kelvin',
  usage: '.c2k',
  example: '.c2k',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  const c=Number(m.text);if(isNaN(c)||!m.text)return m.reply("Contoh: .c2k 25");return m.reply(`🌡️ *${c}°C* = *${(c+273.15).toFixed(2)} K*`);
}

export { pluginConfig as config, handler };
