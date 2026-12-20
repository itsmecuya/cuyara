/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "faktasejarah",
  alias: [],
  category: "quotes",
  description: 'Fakta sejarah dunia & Nusantara',
  usage: '.faktasejarah',
  example: '.faktasejarah',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  const P=['Candi Borobudur dibangun pada abad ke-8 hingga ke-9 pada masa Dinasti Syailendra.', 'Perpustakaan tertua yang masih beroperasi adalah Al-Qarawiyyin di Maroko (859 M).'];return m.reply(`💬 *${pluginConfig.name.toUpperCase()}*\n\n"${P[Math.floor(Math.random()*P.length)]}"`);
}

export { pluginConfig as config, handler };
