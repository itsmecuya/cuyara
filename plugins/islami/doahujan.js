/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "doahujan",
  alias: [],
  category: "islami",
  description: 'Doa ketika turun hujan',
  usage: '.doahujan',
  example: '.doahujan',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  return m.reply("🌧️ *DOA TURUN HUJAN*\\nاَللّٰهُمَّ صَيِّبًا نَافِعًا\\n_Allahumma shayyiban nafi'a._\\nArtinya: Ya Allah, turunkanlah hujan yang bermanfaat.");
}

export { pluginConfig as config, handler };
