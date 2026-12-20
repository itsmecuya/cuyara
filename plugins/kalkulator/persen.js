/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "persen",
  alias: [],
  category: "kalkulator",
  description: 'Hitung persentase (contoh: .persen 20 150000)',
  usage: '.persen',
  example: '.persen',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  const [p,v]=(m.text||"").split(/\s+/).map(Number);if(!p||!v)return m.reply("Format: .persen <persen> <nilai>");return m.reply(`🧮 *${p}% dari ${v.toLocaleString("id-ID")}* = *${((p/100)*v).toLocaleString("id-ID")}*`);
}

export { pluginConfig as config, handler };
