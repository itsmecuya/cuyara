/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const LIST = [
  "Hujan tidak pernah meminta izin untuk turun, ia hanya datang membawa kesejukan.",
  "Di balik awan mendung dan rintik hujan, selalu ada tanah yang kembali subur.",
  "Suara hujan adalah musik paling jujur untuk menemani malam yang sunyi.",
  "Jangan benci hujan, tanpa hujan tidak akan pernah ada pelangi."
];

const pluginConfig = {
  name: "quotehujan",
  alias: [],
  category: "quotes",
  description: "Dapatkan Quote Hujan acak setiap hari",
  usage: ".quotehujan",
  example: ".quotehujan",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m) {
  const pick = LIST[Math.floor(Math.random() * LIST.length)];
  return m.reply(`✦ 「 🌧️ *QUOTE HUJAN* 」\n\n_"${pick}"_`);
}

export default { config: pluginConfig, handler };
