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
  name: "jsonmin",
  alias: [],
  category: "devtools",
  description: 'Perkecil JSON jadi satu baris (Minify)',
  usage: '.jsonmin <input>',
  example: '.jsonmin <input>',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  try{return m.reply(JSON.stringify(JSON.parse(m.text)));}catch(e){return m.reply("❌ JSON tidak valid: "+e.message);}
}

export { pluginConfig as config, handler };
