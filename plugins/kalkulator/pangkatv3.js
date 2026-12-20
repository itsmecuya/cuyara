/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "pangkatv3",
  alias: [],
  category: "kalkulator",
  description: 'Hitung bilangan berpangkat (.pangkat 2 10)',
  usage: '.pangkat',
  example: '.pangkat',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  const [a,b]=(m.text||"").split(/\s+/).map(Number);if(isNaN(a)||isNaN(b)||!m.text)return m.reply("Format: .pangkat <angka> <pangkat>");return m.reply(`🧮 *${a}^${b}* = *${Math.pow(a,b).toLocaleString("id-ID")}*`);
}

export { pluginConfig as config, handler };
