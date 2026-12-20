/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "kpk",
  alias: [],
  category: "kalkulator",
  description: 'Hitung KPK dari 2 angka (.kpk 12 18)',
  usage: '.kpk',
  example: '.kpk',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  let [a,b]=(m.text||"").split(/\s+/).map(x=>Math.abs(parseInt(x,10)));if(!a||!b)return m.reply("Format: .kpk 12 18");const x=a,y=b;while(b){[a,b]=[b,a%b];}return m.reply(`🧮 KPK(${x}, ${y}) = *${(x*y)/a}*`);
}

export { pluginConfig as config, handler };
