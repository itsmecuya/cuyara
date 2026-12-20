/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "sinonim",
  alias: [],
  category: "edukasi",
  description: 'Contoh pasangan Sinonim (persamaan kata)',
  usage: '.sinonim',
  example: '.sinonim',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  return m.reply('📚 *SINONIM*\\n• Besar = Raya | Cepat = Laju\\n• Pintar = Cerdas | Indah = Elok\\n• Sedih = Pilu | Berani = Tangguh');
}

export { pluginConfig as config, handler };
