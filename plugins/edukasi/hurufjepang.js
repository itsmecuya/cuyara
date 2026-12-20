/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "hurufjepang",
  alias: [],
  category: "edukasi",
  description: 'Pengenalan huruf Jepang (Hiragana & Katakana)',
  usage: '.hurufjepang',
  example: '.hurufjepang',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  return m.reply('🇯🇵 *HURUF JEPANG*\\n• Hiragana: あ(a) い(i) う(u) え(e) お(o)\\n• Katakana: ア(a) イ(i) ウ(u) エ(e) オ(o)');
}

export { pluginConfig as config, handler };
