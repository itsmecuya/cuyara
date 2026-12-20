/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "countdown",
  alias: [],
  category: "tools",
  description: 'Hitung mundur ke tanggal target (.countdown YYYY-MM-DD)',
  usage: '.countdown',
  example: '.countdown',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  const d=new Date(m.text);if(isNaN(d))return m.reply("Format: .countdown 2027-01-01");const diff=d.getTime()-Date.now();if(diff<=0)return m.reply("Tanggal tersebut sudah lewat!");const days=Math.floor(diff/86400000);const hrs=Math.floor((diff%86400000)/3600000);return m.reply(`⏳ Hitung mundur ke *${m.text}*: *${days} hari ${hrs} jam* lagi!`);
}

export { pluginConfig as config, handler };
