/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "unsurkimia",
  alias: [],
  category: "edukasi",
  description: 'Simbol unsur kimia penting sehari-hari',
  usage: '.unsurkimia',
  example: '.unsurkimia',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  return m.reply('🧪 *UNSUR PENTING*\\n• H2O: Air | NaCl: Garam | CO2: Karbon dioksida | O2: Oksigen | Au: Emas | Fe: Besi');
}

export { pluginConfig as config, handler };
