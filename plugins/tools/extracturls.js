/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "extracturls",
  alias: [],
  category: "tools",
  description: 'Ekstrak semua link URL dari teks',
  usage: '.extracturls',
  example: '.extracturls',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  const u=(m.text||"").match(/https?:\/\/[^\s]+/gi)||[];return m.reply(u.length?u.join("\n"):"Tidak ada URL ditemukan.");
}

export { pluginConfig as config, handler };
