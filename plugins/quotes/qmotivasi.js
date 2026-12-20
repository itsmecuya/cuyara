/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "qmotivasi",
  alias: [],
  category: "quotes",
  description: 'Quotes motivasi harian',
  usage: '.qmotivasi',
  example: '.qmotivasi',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  const P=['Mulai saja dulu, sempurna bisa menyusul sambil berjalan.', 'Langkah kecil setiap hari lebih kuat daripada rencana besar tanpa aksi.', 'Jangan bandingkan bab 1-mu dengan bab 20 orang lain.'];return m.reply(`💬 *${pluginConfig.name.toUpperCase()}*\n\n"${P[Math.floor(Math.random()*P.length)]}"`);
}

export { pluginConfig as config, handler };
