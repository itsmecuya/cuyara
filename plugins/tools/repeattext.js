/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "repeattext",
  alias: [],
  category: "tools",
  description: 'Ulangi teks beberapa kali (.repeattext 5 Halo)',
  usage: '.repeattext',
  example: '.repeattext',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  const [n,...r]=String(m.text||"").trim().split(/\s+/);const c=Math.min(20,Math.max(1,parseInt(n,10)||3));if(!r.length)return m.reply("Format: .repeattext <jumlah> <teks>");return m.reply(Array(c).fill(r.join(" ")).join("\n"));
}

export { pluginConfig as config, handler };
