/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "planetinfo",
  alias: [],
  category: "edukasi",
  description: 'Fakta singkat planet terbesar & terkecil',
  usage: '.planetinfo',
  example: '.planetinfo',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  return m.reply('🌌 *INFO PLANET*\\n• Terbesar: Jupiter | Terkecil: Merkurius\\n• Terpanas: Venus | Bercincin indah: Saturnus');
}

export { pluginConfig as config, handler };
