/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "sejarahri",
  alias: [],
  category: "edukasi",
  description: 'Ringkasan tonggak sejarah kemerdekaan RI',
  usage: '.sejarahri',
  example: '.sejarahri',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  return m.reply('📜 *TONGGAK SEJARAH RI*\\n• 20 Mei 1908: Kebangkitan Nasional\\n• 28 Okt 1928: Sumpah Pemuda\\n• 17 Agu 1945: Proklamasi Kemerdekaan\\n• 10 Nov 1945: Pertempuran Surabaya');
}

export { pluginConfig as config, handler };
