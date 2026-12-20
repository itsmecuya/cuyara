/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import crypto from "node:crypto";
const pluginConfig = {
  name: "chmodcalc",
  alias: [],
  category: "devtools",
  description: 'Cek arti permission Linux CHMOD (755, 644, dll)',
  usage: '.chmodcalc <input>',
  example: '.chmodcalc <input>',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  const s=String(m.text||"").trim();if(!/^[0-7]{3}$/.test(s))return m.reply("Contoh: .chmodcalc 755");const m1=n=>((n&4)?"r":"-")+((n&2)?"w":"-")+((n&1)?"x":"-");return m.reply(`🐧 *CHMOD ${s}:* \`${m1(+s[0])}${m1(+s[1])}${m1(+s[2])}\`\n• Owner: ${m1(+s[0])}\n• Group: ${m1(+s[1])}\n• Other: ${m1(+s[2])}`);
}

export { pluginConfig as config, handler };
