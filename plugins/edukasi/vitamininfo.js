/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "vitamininfo",
  alias: [],
  category: "edukasi",
  description: 'Fungsi vitamin utama bagi tubuh',
  usage: '.vitamininfo',
  example: '.vitamininfo',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  return m.reply('🍊 *INFO VITAMIN*\\n• Vit A: kesehatan mata\\n• Vit B: energi & saraf\\n• Vit C: daya tahan tubuh\\n• Vit D: kekuatan tulang\\n• Vit E: antioksidan kulit\\n• Vit K: pembekuan darah');
}

export { pluginConfig as config, handler };
