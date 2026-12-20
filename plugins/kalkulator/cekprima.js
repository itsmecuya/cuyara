/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "cekprima",
  alias: [],
  category: "kalkulator",
  description: 'Cek apakah suatu bilangan adalah prima',
  usage: '.cekprima',
  example: '.cekprima',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  const n=parseInt(m.text,10);if(!n||n<2)return m.reply("Masukkan angka >= 2!");let p=true;for(let i=2;i*i<=n;i++)if(n%i===0){p=false;break;}return m.reply(`🔢 *${n}* adalah *${p?"Bilangan Prima ✅":"Bukan Bilangan Prima ❌"}*`);
}

export { pluginConfig as config, handler };
