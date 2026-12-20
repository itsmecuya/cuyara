/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "camelcase",
  alias: [],
  category: "tools",
  description: 'Ubah teks ke format camelCase',
  usage: '.camelcase',
  example: '.camelcase',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  if(!m.text)return m.reply("Masukkan teks!");const w=m.text.trim().toLowerCase().split(/[\s_-]+/);return m.reply(w[0]+w.slice(1).map(x=>x.charAt(0).toUpperCase()+x.slice(1)).join(""));
}

export { pluginConfig as config, handler };
