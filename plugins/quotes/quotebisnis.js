/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const LIST = [
  "Bisnis hebat dimulai dari menyelesaikan masalah nyata orang lain.",
  "Omset itu kebanggaan, profit itu kewarasan, cashflow itu nyawa.",
  "Pelanggan yang puas adalah tim marketing terbaik yang tidak perlu digaji.",
  "Mulai kecil, bergerak cepat, evaluasi rutin, dan konsisten bertumbuh.",
  "Kualitas pelayanan membuat orang kembali bahkan ketika kompetitor lebih murah."
];

const pluginConfig = {
  name: "quotebisnis",
  alias: [],
  category: "quotes",
  description: "Dapatkan Quote Bisnis & Wirausaha acak setiap hari",
  usage: ".quotebisnis",
  example: ".quotebisnis",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m) {
  const pick = LIST[Math.floor(Math.random() * LIST.length)];
  return m.reply(`✦ 「 💼 *QUOTE BISNIS & WIRAUSAHA* 」\n\n_"${pick}"_`);
}

export default { config: pluginConfig, handler };
