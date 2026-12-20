/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const LIST = [
  "Sukses adalah akumulasi dari kebiasaan kecil yang dilakukan setiap hari.",
  "Disiplin mengalahkan motivasi ketika semangat sedang turun.",
  "Orang sukses bukan yang tidak pernah gagal, tapi yang paling cepat belajar dari kegagalan.",
  "Fokus pada progres 1% setiap hari; dalam setahun hasilnya luar biasa."
];

const pluginConfig = {
  name: "quotesukses",
  alias: [],
  category: "quotes",
  description: "Dapatkan Quote Sukses acak setiap hari",
  usage: ".quotesukses",
  example: ".quotesukses",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m) {
  const pick = LIST[Math.floor(Math.random() * LIST.length)];
  return m.reply(`✦ 「 🏆 *QUOTE SUKSES* 」\n\n_"${pick}"_`);
}

export default { config: pluginConfig, handler };
