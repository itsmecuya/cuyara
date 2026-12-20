/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "irregularverb",
  alias: [],
  category: "edukasi",
  description: 'Daftar Irregular Verbs populer',
  usage: '.irregularverb',
  example: '.irregularverb',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  return m.reply('📘 *IRREGULAR VERBS*\\n• go - went - gone\\n• eat - ate - eaten\\n• see - saw - seen\\n• write - wrote - written\\n• take - took - taken');
}

export { pluginConfig as config, handler };
