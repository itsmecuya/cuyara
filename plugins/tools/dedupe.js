/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "dedupe",
  alias: [],
  category: "tools",
  description: 'Hapus baris duplikat dari daftar teks',
  usage: '.dedupe',
  example: '.dedupe',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  if(!m.text)return m.reply("Masukkan beberapa baris teks!");return m.reply([...new Set(m.text.split("\n").map(s=>s.trim()).filter(Boolean))].join("\n"));
}

export { pluginConfig as config, handler };
