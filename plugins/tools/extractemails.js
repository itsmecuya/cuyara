/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "extractemails",
  alias: [],
  category: "tools",
  description: 'Ekstrak semua alamat email dari teks',
  usage: '.extractemails',
  example: '.extractemails',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  const e=(m.text||"").match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-z]{2,}/gi)||[];return m.reply(e.length?e.join("\n"):"Tidak ada email ditemukan.");
}

export { pluginConfig as config, handler };
