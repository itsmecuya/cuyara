/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "rumusvolume",
  alias: [],
  category: "edukasi",
  description: 'Rumus volume bangun ruang',
  usage: '.rumusvolume',
  example: '.rumusvolume',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  return m.reply('🧊 *RUMUS VOLUME BANGUN RUANG*\\n• Kubus: s³\\n• Balok: p × l × t\\n• Tabung: π × r² × t\\n• Kerucut: ⅓ × π × r² × t\\n• Bola: ⁴⁄₃ × π × r³');
}

export { pluginConfig as config, handler };
