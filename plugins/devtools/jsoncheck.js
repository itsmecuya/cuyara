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
  name: "jsoncheck",
  alias: [],
  category: "devtools",
  description: 'Validasi sintaks JSON',
  usage: '.jsoncheck <input>',
  example: '.jsoncheck <input>',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  try{const o=JSON.parse(m.text);return m.reply(`✅ JSON Valid! Tipe: *${Array.isArray(o)?"Array":typeof o}*`);}catch(e){return m.reply(`❌ JSON Error: ${e.message}`);}
}

export { pluginConfig as config, handler };
