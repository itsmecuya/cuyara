/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "istilahekonomi",
  alias: [],
  category: "edukasi",
  description: 'Istilah dasar Ekonomi & Bisnis',
  usage: '.istilahekonomi',
  example: '.istilahekonomi',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  return m.reply('📈 *ISTILAH EKONOMI*\\n• Inflasi: kenaikan harga umum\\n• ROI: tingkat pengembalian investasi\\n• Cashflow: arus kas masuk & keluar');
}

export { pluginConfig as config, handler };
