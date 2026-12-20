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
  name: "jwtdecode",
  alias: [],
  category: "devtools",
  description: 'Decode payload token JWT',
  usage: '.jwtdecode <input>',
  example: '.jwtdecode <input>',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  const p=String(m.text||"").trim().split(".");if(p.length<2)return m.reply("Masukkan token JWT!");try{const h=JSON.parse(Buffer.from(p[0],"base64url").toString());const b=JSON.parse(Buffer.from(p[1],"base64url").toString());return m.reply(`🪪 *JWT DECODED*\n\n*Header:*\n\`\`\`json\n${JSON.stringify(h,null,2)}\n\`\`\`\n*Payload:*\n\`\`\`json\n${JSON.stringify(b,null,2)}\n\`\`\``);}catch{return m.reply("❌ Token JWT tidak valid!");}
}

export { pluginConfig as config, handler };
