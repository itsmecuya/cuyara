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
  name: "passgen",
  alias: [],
  category: "devtools",
  description: 'Generate password kuat acak',
  usage: '.passgen <input>',
  example: '.passgen <input>',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  const len=Math.min(64,Math.max(8,parseInt(m.text,10)||16));const c="ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%&*";const b=crypto.randomBytes(len);return m.reply(`🔐 *Password:*\n\`${[...b].map(x=>c[x%c.length]).join("")}\``);
}

export { pluginConfig as config, handler };
