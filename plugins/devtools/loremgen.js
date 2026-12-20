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
  name: "loremgen",
  alias: [],
  category: "devtools",
  description: 'Generate teks placeholder Lorem Ipsum',
  usage: '.loremgen <input>',
  example: '.loremgen <input>',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  const n=Math.min(5,Math.max(1,parseInt(m.text,10)||1));const p="Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.";return m.reply(Array(n).fill(p).join("\n\n"));
}

export { pluginConfig as config, handler };
