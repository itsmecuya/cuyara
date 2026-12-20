/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "golongandarah",
  alias: [],
  category: "edukasi",
  description: 'Info kecocokan donor golongan darah',
  usage: '.golongandarah',
  example: '.golongandarah',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  return m.reply('🩸 *GOLONGAN DARAH*\\n• O: donor universal (sel darah merah)\\n• AB: penerima universal\\n• A: terima dari A & O\\n• B: terima dari B & O');
}

export { pluginConfig as config, handler };
