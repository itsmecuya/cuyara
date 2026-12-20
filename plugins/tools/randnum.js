/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "randnum",
  alias: [],
  category: "tools",
  description: 'Generate angka acak (.randnum min max)',
  usage: '.randnum',
  example: '.randnum',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  const [a,b]=(m.text||"1 100").split(/\s+/).map(Number);const lo=Math.min(a||1,b||100),hi=Math.max(a||1,b||100);return m.reply(`🔢 Angka acak (${lo}–${hi}): *${Math.floor(Math.random()*(hi-lo+1))+lo}*`);
}

export { pluginConfig as config, handler };
