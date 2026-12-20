/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "doamakan",
  alias: [],
  category: "islami",
  description: 'Doa sebelum makan beserta artinya',
  usage: '.doamakan',
  example: '.doamakan',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  return m.reply('🍽️ *DOA SEBELUM MAKAN*\\nاَللّٰهُمَّ بَارِكْ لَنَا فِيْمَا رَزَقْتَنَا وَقِنَا عَذَابَ النَّارِ\\nArtinya: Ya Allah, berkahilah kami dalam rezeki yang Engkau berikan dan peliharalah kami dari siksa api neraka.');
}

export { pluginConfig as config, handler };
