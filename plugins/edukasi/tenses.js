/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "tenses",
  alias: [],
  category: "edukasi",
  description: 'Ringkasan tenses bahasa Inggris',
  usage: '.tenses',
  example: '.tenses',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  return m.reply('🇬🇧 *TENSES DASAR*\\n• Simple Present: S + V1(s/es)\\n• Present Continuous: S + am/is/are + V-ing\\n• Simple Past: S + V2\\n• Simple Future: S + will + V1');
}

export { pluginConfig as config, handler };
