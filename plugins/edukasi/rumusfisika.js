/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "rumusfisika",
  alias: [],
  category: "edukasi",
  description: 'Kumpulan rumus dasar Fisika',
  usage: '.rumusfisika',
  example: '.rumusfisika',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  return m.reply('⚛️ *RUMUS DASAR FISIKA*\\n• Kecepatan: v = s / t\\n• Gaya: F = m × a\\n• Usaha: W = F × s\\n• Daya: P = W / t\\n• Energi Kinetik: Ek = ½ m v²\\n• Hukum Ohm: V = I × R');
}

export { pluginConfig as config, handler };
