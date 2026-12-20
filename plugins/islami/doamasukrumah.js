/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "doamasukrumah",
  alias: [],
  category: "islami",
  description: 'Doa masuk rumah beserta artinya',
  usage: '.doamasukrumah',
  example: '.doamasukrumah',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  return m.reply('🏠 *DOA MASUK RUMAH*\\nاَللّٰهُمَّ اِنِّيْ اَسْئَلُكَ خَيْرَ الْمَوْلِجِ وَخَيْرَ الْمَخْرَجِ\\nArtinya: Ya Allah, sesungguhnya aku mohon kepada-Mu kebaikan tempat masuk dan tempat keluar.');
}

export { pluginConfig as config, handler };
