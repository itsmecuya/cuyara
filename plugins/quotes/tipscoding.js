/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const LIST = [
  "Beri nama variabel dan fungsi yang jelas mendeskripsikan tujuannya.",
  "Pisahkan fungsi panjang menjadi modul kecil yang masing-masing punya satu tanggung jawab.",
  "Selalu tangani error (try/catch) di operasi jaringan dan baca/tulis file.",
  "Commit perubahan kecil secara berkala dengan pesan yang jelas."
];

const pluginConfig = {
  name: "tipscoding",
  alias: [],
  category: "quotes",
  description: "Dapatkan Tips Coding Bersih acak setiap hari",
  usage: ".tipscoding",
  example: ".tipscoding",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m) {
  const pick = LIST[Math.floor(Math.random() * LIST.length)];
  return m.reply(`✦ 「 🧩 *TIPS CODING BERSIH* 」\n\n_"${pick}"_`);
}

export default { config: pluginConfig, handler };
