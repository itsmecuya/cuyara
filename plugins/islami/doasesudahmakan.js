/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "doasesudahmakan",
  alias: [],
  category: "islami",
  description: 'Doa sesudah makan beserta artinya',
  usage: '.doasesudahmakan',
  example: '.doasesudahmakan',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  return m.reply('🍽️ *DOA SESUDAH MAKAN*\\nاَلْحَمْدُ لِلّٰهِ الَّذِيْ اَطْعَمَنَا وَسَقَانَا وَجَعَلَنَا مِنَ الْمُسْلِمِيْنَ\\nArtinya: Segala puji bagi Allah yang telah memberi kami makan dan minum serta menjadikan kami golongan orang muslim.');
}

export { pluginConfig as config, handler };
