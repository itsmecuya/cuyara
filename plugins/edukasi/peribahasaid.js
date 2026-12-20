/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "peribahasaid",
  alias: [],
  category: "edukasi",
  description: 'Daftar peribahasa Indonesia & maknanya',
  usage: '.peribahasaid',
  example: '.peribahasaid',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  return m.reply('📜 *PERIBAHASA*\\n• Tong kosong nyaring bunyinya (banyak bicara minim ilmu)\\n• Sedia payung sebelum hujan (waspada sebelum masalah datang)');
}

export { pluginConfig as config, handler };
