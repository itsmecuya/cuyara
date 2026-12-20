/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "doatidur",
  alias: [],
  category: "islami",
  description: 'Doa sebelum tidur beserta artinya',
  usage: '.doatidur',
  example: '.doatidur',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  return m.reply('🌙 *DOA SEBELUM TIDUR*\\nبِسْمِكَ اللّٰهُمَّ اَحْيَا وَاَمُوْتُ\\n_Bismikallahumma ahyaa wa amuut._\\nArtinya: Dengan nama-Mu ya Allah aku hidup dan aku mati.');
}

export { pluginConfig as config, handler };
