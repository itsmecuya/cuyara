/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "ibukotaprov",
  alias: [],
  category: "edukasi",
  description: 'Daftar ibu kota provinsi di Indonesia',
  usage: '.ibukotaprov',
  example: '.ibukotaprov',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  return m.reply('🇮🇩 *IBU KOTA PROVINSI (CONTOH)*\\n• Jawa Timur: Surabaya | Jawa Barat: Bandung\\n• Jawa Tengah: Semarang | Bali: Denpasar\\n• Sulsel: Makassar | Sumut: Medan | Kaltim: Samarinda');
}

export { pluginConfig as config, handler };
