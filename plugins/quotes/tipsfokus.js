/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const LIST = [
  "Kerjakan satu tugas sampai tuntas (single-tasking) daripada multitasking.",
  "Rapikan meja kerja dan tutup tab browser yang tidak relevan.",
  "Minum segelas air putih dan lakukan peregangan ringan saat fokus mulai buyar.",
  "Pecah tugas besar menjadi langkah kecil yang jelas."
];

const pluginConfig = {
  name: "tipsfokus",
  alias: [],
  category: "quotes",
  description: "Dapatkan Tips Meningkatkan Fokus acak setiap hari",
  usage: ".tipsfokus",
  example: ".tipsfokus",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m) {
  const pick = LIST[Math.floor(Math.random() * LIST.length)];
  return m.reply(`✦ 「 🎯 *TIPS MENINGKATKAN FOKUS* 」\n\n_"${pick}"_`);
}

export default { config: pluginConfig, handler };
