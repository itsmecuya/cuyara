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
  name: "httpcode",
  alias: [],
  category: "devtools",
  description: 'Cek arti kode status HTTP (200, 404, 500, dll)',
  usage: '.httpcode <input>',
  example: '.httpcode <input>',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  const C={200:"OK",201:"Created",204:"No Content",301:"Moved Permanently",302:"Found",400:"Bad Request",401:"Unauthorized",403:"Forbidden",404:"Not Found",429:"Too Many Requests",500:"Internal Server Error",502:"Bad Gateway",503:"Service Unavailable",504:"Gateway Timeout"};const k=String(m.text||"").trim();return m.reply(C[k]?`🌐 *HTTP ${k}:* ${C[k]}`:"Contoh: .httpcode 404");
}

export { pluginConfig as config, handler };
