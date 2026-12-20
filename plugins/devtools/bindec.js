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
  name: "bindec",
  alias: [],
  category: "devtools",
  description: 'Konversi Biner ke teks',
  usage: '.bindec <input>',
  example: '.bindec <input>',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  if(!m.text)return m.reply("Masukkan biner!");return m.reply(m.text.trim().split(/\s+/).map(b=>String.fromCharCode(parseInt(b,2))).join(""));
}

export { pluginConfig as config, handler };
