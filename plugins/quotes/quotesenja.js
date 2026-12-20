/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const LIST = [
  "Senja mengajarkan bahwa sesuatu yang indah tidak harus bertahan selamanya untuk bermakna.",
  "Di ujung hari yang lelah, langit jingga selalu punya cara menenangkan pikiran.",
  "Terkadang kita hanya butuh duduk tenang, menatap senja, dan mensyukuri hari ini.",
  "Matahari terbenam bukan tanda berakhir, melainkan janji akan pagi yang baru."
];

const pluginConfig = {
  name: "quotesenja",
  alias: [],
  category: "quotes",
  description: "Dapatkan Quote Senja acak setiap hari",
  usage: ".quotesenja",
  example: ".quotesenja",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m) {
  const pick = LIST[Math.floor(Math.random() * LIST.length)];
  return m.reply(`✦ 「 🌇 *QUOTE SENJA* 」\n\n_"${pick}"_`);
}

export default { config: pluginConfig, handler };
