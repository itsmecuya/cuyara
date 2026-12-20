/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const LIST = [
  "Kopi pahit pun tetap dinikmati, karena hidup tidak selalu harus manis untuk terasa nikmat.",
  "Ide besar sering lahir dari secangkir kopi hangat dan pikiran yang tenang.",
  "Seduh perlahan, nikmati prosesnya, seperti membangun mimpi dari nol.",
  "Satu tegukan kopi, seribu semangat untuk menuntaskan tugas hari ini."
];

const pluginConfig = {
  name: "quotekopi",
  alias: [],
  category: "quotes",
  description: "Dapatkan Quote Kopi acak setiap hari",
  usage: ".quotekopi",
  example: ".quotekopi",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m) {
  const pick = LIST[Math.floor(Math.random() * LIST.length)];
  return m.reply(`✦ 「 ☕ *QUOTE KOPI* 」\n\n_"${pick}"_`);
}

export default { config: pluginConfig, handler };
