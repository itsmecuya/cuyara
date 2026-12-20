/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "rukunislam",
  alias: [],
  category: "islami",
  description: 'Daftar 5 Rukun Islam',
  usage: '.rukunislam',
  example: '.rukunislam',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  return m.reply('🕌 *5 RUKUN ISLAM*\\n1. Mengucap dua kalimat syahadat\\n2. Mendirikan sholat 5 waktu\\n3. Menunaikan zakat\\n4. Berpuasa di bulan Ramadhan\\n5. Menunaikan ibadah haji bagi yang mampu');
}

export { pluginConfig as config, handler };
