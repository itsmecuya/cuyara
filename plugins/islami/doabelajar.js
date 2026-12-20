/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "doabelajar",
  alias: [],
  category: "islami",
  description: 'Doa sebelum belajar beserta artinya',
  usage: '.doabelajar',
  example: '.doabelajar',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  return m.reply("📖 *DOA SEBELUM BELAJAR*\\nرَبِّ زِدْنِي عِلْمًا وَارْزُقْنِي فَهْمًا\\n_Rabbi zidnii 'ilmaa warzuqnii fahmaa._\\nArtinya: Ya Tuhanku, tambahkanlah kepadaku ilmu dan berilah aku pemahaman yang baik.");
}

export { pluginConfig as config, handler };
