/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "etikatanya",
  alias: [],
  category: "edukasi",
  description: 'Panduan etika bertanya yang baik di grup/forum',
  usage: '.etikatanya',
  example: '.etikatanya',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  return m.reply('🤝 *ETIKA BERTANYA*\\n1. Sapa singkat & langsung ke inti\\n2. Sertakan detail error/screenshot\\n3. Ucapkan terima kasih setelah dibantu');
}

export { pluginConfig as config, handler };
