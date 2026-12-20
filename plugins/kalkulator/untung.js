/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "untung",
  alias: [],
  category: "kalkulator",
  description: 'Hitung margin keuntungan (.untung modal jual)',
  usage: '.untung',
  example: '.untung',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  const [a,b]=(m.text||"").split(/\s+/).map(Number);if(!a||!b)return m.reply("Format: .untung <modal> <harga_jual>");const u=b-a;return m.reply(`💰 Laba: *Rp${u.toLocaleString("id-ID")}* (${((u/a)*100).toFixed(1)}%)`);
}

export { pluginConfig as config, handler };
