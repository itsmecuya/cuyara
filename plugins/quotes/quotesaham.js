/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const LIST = [
  "Pasar saham adalah alat pemindah uang dari orang tidak sabar ke orang sabar. — Warren Buffett",
  "Jangan pernah berinvestasi pada bisnis yang tidak kamu pahami.",
  "Harga adalah apa yang kamu bayar, nilai adalah apa yang kamu dapatkan.",
  "Saat orang lain serakah, berhati-hatilah; saat orang lain takut, lihatlah peluang.",
  "Dividen yang konsisten adalah hadiah terbaik bagi investor jangka panjang."
];

const pluginConfig = {
  name: "quotesaham",
  alias: [],
  category: "quotes",
  description: "Dapatkan Quote Investasi Saham acak setiap hari",
  usage: ".quotesaham",
  example: ".quotesaham",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m) {
  const pick = LIST[Math.floor(Math.random() * LIST.length)];
  return m.reply(`✦ 「 📈 *QUOTE INVESTASI SAHAM* 」\n\n_"${pick}"_`);
}

export default { config: pluginConfig, handler };
