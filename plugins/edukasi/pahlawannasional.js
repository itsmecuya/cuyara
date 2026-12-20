/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "pahlawannasional",
  alias: [],
  category: "edukasi",
  description: 'Daftar tokoh Pahlawan Nasional Indonesia',
  usage: '.pahlawannasional',
  example: '.pahlawannasional',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  return m.reply('🇮🇩 *PAHLAWAN NASIONAL*\\n• Ir. Soekarno & Drs. Moh. Hatta\\n• R.A. Kartini | Ki Hajar Dewantara\\n• Jenderal Sudirman | Pangeran Diponegoro\\n• Cut Nyak Dien | Pattimura');
}

export { pluginConfig as config, handler };
