/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "platnomor",
  alias: [],
  category: "edukasi",
  description: 'Daftar kode plat nomor kendaraan Indonesia',
  usage: '.platnomor',
  example: '.platnomor',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  return m.reply('🚗 *PLAT NOMOR INDONESIA*\\n• B: Jakarta | D: Bandung | L: Surabaya | N: Malang\\n• H: Semarang | AB: Yogyakarta | DK: Bali | DD: Makassar');
}

export { pluginConfig as config, handler };
