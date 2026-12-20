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
  name: "wordcount",
  alias: [],
  category: "devtools",
  description: 'Hitung jumlah kata, huruf & baris',
  usage: '.wordcount <input>',
  example: '.wordcount <input>',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  if(!m.text)return m.reply("Masukkan teks!");const w=m.text.trim().split(/\s+/).filter(Boolean).length;return m.reply(`📊 *ANALISIS TEKS*\n• Kata: *${w}*\n• Karakter: *${m.text.length}*\n• Baris: *${m.text.split("\n").length}*`);
}

export { pluginConfig as config, handler };
