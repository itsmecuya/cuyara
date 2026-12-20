/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "doakesembuhan",
  alias: [],
  category: "islami",
  description: 'Doa menjenguk / memohon kesembuhan',
  usage: '.doakesembuhan',
  example: '.doakesembuhan',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  return m.reply('💚 *DOA KESEMBUHAN*\\nاَللّٰهُمَّ رَبَّ النَّاسِ أَذْهِبِ الْبَأْسَ اشْفِ أَنْتَ الشَّافِي\\nArtinya: Ya Allah Tuhan seluruh manusia, hilangkanlah penyakit dan sembuhkanlah, Engkaulah Maha Penyembuh.');
}

export { pluginConfig as config, handler };
