/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "zonawaktu",
  alias: [],
  category: "edukasi",
  description: 'Pembagian 3 Zona Waktu di Indonesia',
  usage: '.zonawaktu',
  example: '.zonawaktu',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  return m.reply('🕒 *ZONA WAKTU INDONESIA*\\n• WIB (UTC+7): Sumatra, Jawa, Kalbar, Kalteng\\n• WITA (UTC+8): Bali, NTB, NTT, Kalimantan lainnya, Sulawesi\\n• WIT (UTC+9): Maluku & Papua');
}

export { pluginConfig as config, handler };
