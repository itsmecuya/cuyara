/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "sortlines",
  alias: [],
  category: "tools",
  description: 'Urutkan baris teks secara alfabet A-Z',
  usage: '.sortlines',
  example: '.sortlines',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  if(!m.text)return m.reply("Masukkan beberapa baris teks!");return m.reply(m.text.split("\n").map(s=>s.trim()).filter(Boolean).sort((a,b)=>a.localeCompare(b)).join("\n"));
}

export { pluginConfig as config, handler };
