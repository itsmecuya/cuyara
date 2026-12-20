/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "antonim",
  alias: [],
  category: "edukasi",
  description: 'Contoh pasangan Antonim (lawan kata)',
  usage: '.antonim',
  example: '.antonim',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  return m.reply('📚 *ANTONIM*\\n• Panjang × Pendek | Cepat × Lambat\\n• Gelap × Terang | Kaya × Miskin\\n• Besar × Kecil | Awal × Akhir');
}

export { pluginConfig as config, handler };
