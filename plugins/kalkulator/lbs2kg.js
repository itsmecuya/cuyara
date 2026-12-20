/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "lbs2kg",
  alias: [],
  category: "kalkulator",
  description: 'Konversi Pound (lbs) ke Kilogram',
  usage: '.lbs2kg',
  example: '.lbs2kg',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  const v=Number(m.text);if(!v)return m.reply("Contoh: .lbs2kg 130");return m.reply(`⚖️ *${v} lbs* = *${(v/2.20462).toFixed(2)} kg*`);
}

export { pluginConfig as config, handler };
