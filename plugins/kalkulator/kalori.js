/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "kalori",
  alias: [],
  category: "kalkulator",
  description: 'Estimasi kebutuhan kalori harian (.kalori berat_kg)',
  usage: '.kalori',
  example: '.kalori',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  const w=Number(m.text);if(!w)return m.reply("Format: .kalori <berat_kg>");return m.reply(`🔥 Estimasi kebutuhan kalori harian: *~${Math.round(w*30)} kkal/hari*`);
}

export { pluginConfig as config, handler };
