/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "romawi",
  alias: [],
  category: "kalkulator",
  description: 'Konversi angka ke bilangan Romawi',
  usage: '.romawi',
  example: '.romawi',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  let n=parseInt(m.text,10);if(!n||n<1||n>3999)return m.reply("Masukkan angka 1-3999!");const t=[[1000,"M"],[900,"CM"],[500,"D"],[400,"CD"],[100,"C"],[90,"XC"],[50,"L"],[40,"XL"],[10,"X"],[9,"IX"],[5,"V"],[4,"IV"],[1,"I"]];let r="";for(const[v,s]of t)while(n>=v){r+=s;n-=v;}return m.reply(`🏛️ *Romawi:* *${r}*`);
}

export { pluginConfig as config, handler };
