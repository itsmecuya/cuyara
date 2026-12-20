/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const LIST = [
  "Tidak apa-apa merasa lelah, yang penting jangan berhenti menyayangi dirimu sendiri.",
  "Beberapa orang memang hanya mampir untuk memberi pelajaran, bukan untuk tinggal.",
  "Melepaskan sesuatu yang menyakitkan adalah langkah awal menuju ketenangan.",
  "Waktu tidak menghapus kenangan, tapi ia melunakkan rasa sakitnya."
];

const pluginConfig = {
  name: "quotegalau",
  alias: [],
  category: "quotes",
  description: "Dapatkan Quote Galau acak setiap hari",
  usage: ".quotegalau",
  example: ".quotegalau",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m) {
  const pick = LIST[Math.floor(Math.random() * LIST.length)];
  return m.reply(`✦ 「 🥀 *QUOTE GALAU* 」\n\n_"${pick}"_`);
}

export default { config: pluginConfig, handler };
