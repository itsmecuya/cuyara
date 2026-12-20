/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "ibukotadunia",
  alias: [],
  category: "edukasi",
  description: 'Daftar ibu kota negara populer',
  usage: '.ibukotadunia',
  example: '.ibukotadunia',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  return m.reply('🌍 *IBU KOTA DUNIA*\\n• Indonesia: Jakarta | Jepang: Tokyo\\n• Korea Selatan: Seoul | Inggris: London\\n• Prancis: Paris | Jerman: Berlin\\n• AS: Washington D.C. | Turki: Ankara');
}

export { pluginConfig as config, handler };
