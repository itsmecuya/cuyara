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
  name: "hexrgb",
  alias: [],
  category: "devtools",
  description: 'Konversi warna Hex ke RGB (#ff69b4)',
  usage: '.hexrgb <input>',
  example: '.hexrgb <input>',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  const h=String(m.text||"").replace("#","").trim();if(!/^[0-9a-f]{6}$/i.test(h))return m.reply("Contoh: .hexrgb #ff69b4");const n=parseInt(h,16);return m.reply(`🎨 *#${h.toUpperCase()}*\n• RGB: \`rgb(${(n>>16)&255}, ${(n>>8)&255}, ${n&255})\``);
}

export { pluginConfig as config, handler };
