/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "hitungumur",
  alias: [],
  category: "kalkulator",
  description: 'Hitung umur dari tanggal lahir (.hitungumur YYYY-MM-DD)',
  usage: '.hitungumur',
  example: '.hitungumur',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  const d=new Date(m.text);if(isNaN(d))return m.reply("Format: .hitungumur 2005-08-17");const ms=Date.now()-d.getTime();const y=Math.floor(ms/31557600000);return m.reply(`🎂 Umur kamu saat ini: *${y} tahun* (${Math.floor(ms/86400000).toLocaleString("id-ID")} hari)`);
}

export { pluginConfig as config, handler };
