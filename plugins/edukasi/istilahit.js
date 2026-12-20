/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "istilahit",
  alias: [],
  category: "edukasi",
  description: 'Istilah penting dunia IT & Pemrograman',
  usage: '.istilahit',
  example: '.istilahit',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  return m.reply('💻 *ISTILAH IT*\\n• API: penghubung antar aplikasi\\n• Frontend: tampilan pengguna | Backend: logika server\\n• Database: penyimpanan data terstruktur');
}

export { pluginConfig as config, handler };
