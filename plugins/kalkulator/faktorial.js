/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "faktorial",
  alias: [],
  category: "kalkulator",
  description: 'Hitung faktorial angka (1-20)',
  usage: '.faktorial',
  example: '.faktorial',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  const n=parseInt(m.text,10);if(isNaN(n)||n<0||n>20)return m.reply("Masukkan angka 0-20!");let r=1n;for(let i=2n;i<=BigInt(n);i++)r*=i;return m.reply(`🧮 *${n}!* = *${r.toString()}*`);
}

export { pluginConfig as config, handler };
