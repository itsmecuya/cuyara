/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const LIST = [
  "Cinta yang dewasa adalah memilih untuk tetap memahami bahkan di hari-hari sulit.",
  "Perhatian kecil yang tulus lebih berharga daripada janji besar tanpa bukti.",
  "Saling mendukung untuk bertumbuh adalah bentuk kasih sayang yang paling indah.",
  "Cinta bukan tentang memiliki, melainkan saling menjaga kepercayaan."
];

const pluginConfig = {
  name: "quotecinta",
  alias: [],
  category: "quotes",
  description: "Dapatkan Quote Cinta acak setiap hari",
  usage: ".quotecinta",
  example: ".quotecinta",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m) {
  const pick = LIST[Math.floor(Math.random() * LIST.length)];
  return m.reply(`✦ 「 💖 *QUOTE CINTA* 」\n\n_"${pick}"_`);
}

export default { config: pluginConfig, handler };
