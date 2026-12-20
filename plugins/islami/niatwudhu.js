/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "niatwudhu",
  alias: [],
  category: "islami",
  description: 'Bacaan niat wudhu lengkap',
  usage: '.niatwudhu',
  example: '.niatwudhu',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  return m.reply("💧 *NIAT WUDHU*\\nنَوَيْتُ الْوُضُوْءَ لِرَفْعِ الْحَدَثِ الْاَصْغَرِ فَرْضًا لِلّٰهِ تَعَالَى\\nArtinya: Aku niat berwudhu untuk menghilangkan hadas kecil fardhu karena Allah Ta'ala.");
}

export { pluginConfig as config, handler };
