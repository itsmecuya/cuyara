/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "kodenegara",
  alias: [],
  category: "edukasi",
  description: 'Kode telepon internasional populer',
  usage: '.kodenegara',
  example: '.kodenegara',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  return m.reply('☎️ *KODE NEGARA*\\n• Indonesia: +62 | Malaysia: +60 | Singapura: +65\\n• Jepang: +81 | Korea Selatan: +82 | AS: +1 | Inggris: +44');
}

export { pluginConfig as config, handler };
