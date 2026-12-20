/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "dice20",
  alias: [],
  category: "tools",
  description: 'Lempar dadu RPG D20 (1–20)',
  usage: '.dice20',
  example: '.dice20',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  const v=Math.floor(Math.random()*20)+1;return m.reply(`🎲 *D20 Roll:* *${v}* ${v===20?"(CRITICAL HIT! 🔥)":v===1?"(CRITICAL FAIL! 💀)":""}`);
}

export { pluginConfig as config, handler };
