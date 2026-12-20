/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "pantunsemangat",
  alias: [],
  category: "quotes",
  description: 'Pantun penyemangat kerja/belajar',
  usage: '.pantunsemangat',
  example: '.pantunsemangat',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  const P=['Burung elang terbang tinggi,\\nMelintasi awan di langit biru.\\nAyo bangun dan kejar mimpi,\\nJangan tunda sampai waktu berlalu.'];return m.reply(`💬 *${pluginConfig.name.toUpperCase()}*\n\n"${P[Math.floor(Math.random()*P.length)]}"`);
}

export { pluginConfig as config, handler };
