/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "rumusluas",
  alias: [],
  category: "edukasi",
  description: 'Rumus luas bangun datar',
  usage: '.rumusluas',
  example: '.rumusluas',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  return m.reply('📏 *RUMUS LUAS BANGUN DATAR*\\n• Persegi: s × s\\n• Persegi Panjang: p × l\\n• Segitiga: ½ × a × t\\n• Lingkaran: π × r²\\n• Trapesium: ½ × (a+b) × t');
}

export { pluginConfig as config, handler };
