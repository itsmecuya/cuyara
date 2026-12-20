/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "rukuniman",
  alias: [],
  category: "islami",
  description: 'Daftar 6 Rukun Iman',
  usage: '.rukuniman',
  example: '.rukuniman',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  return m.reply('✨ *6 RUKUN IMAN*\\n1. Iman kepada Allah SWT\\n2. Iman kepada Malaikat Allah\\n3. Iman kepada Kitab-kitab Allah\\n4. Iman kepada Nabi & Rasul\\n5. Iman kepada Hari Kiamat\\n6. Iman kepada Qada dan Qadar');
}

export { pluginConfig as config, handler };
