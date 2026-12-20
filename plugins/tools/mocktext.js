/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "mocktext",
  alias: [],
  category: "tools",
  description: 'Ubah teks jadi gaya AlAy sElAnG-sElInG',
  usage: '.mocktext',
  example: '.mocktext',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  if(!m.text)return m.reply("Masukkan teks!");return m.reply([...m.text].map((c,i)=>i%2?c.toUpperCase():c.toLowerCase()).join(""));
}

export { pluginConfig as config, handler };
