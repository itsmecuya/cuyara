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
  name: "unixtime",
  alias: [],
  category: "devtools",
  description: 'Konversi Unix Timestamp / lihat waktu sekarang',
  usage: '.unixtime <input>',
  example: '.unixtime <input>',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  const v=parseInt(m.text,10);if(!v)return m.reply(`🕒 *Unix Now:* \`${Math.floor(Date.now()/1000)}\`\n📅 ${new Date().toLocaleString("id-ID",{timeZone:"Asia/Makassar"})} WITA`);const d=new Date(v<1e12?v*1000:v);return m.reply(`📅 ${d.toLocaleString("id-ID",{timeZone:"Asia/Makassar"})} WITA`);
}

export { pluginConfig as config, handler };
