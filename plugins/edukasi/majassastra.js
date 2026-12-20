/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "majassastra",
  alias: [],
  category: "edukasi",
  description: 'Jenis-jenis Majas dalam Bahasa Indonesia',
  usage: '.majassastra',
  example: '.majassastra',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  return m.reply('✍️ *MAJAS POPULER*\\n• Personifikasi: benda mati seolah hidup\\n• Hiperbola: melebih-lebihkan\\n• Metafora: perbandingan langsung\\n• Ironi: sindiran halus');
}

export { pluginConfig as config, handler };
