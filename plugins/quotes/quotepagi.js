/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const LIST = [
  "Pagi adalah halaman kosong; tuliskan langkah terbaikmu hari ini.",
  "Mulai hari dengan syukur, lanjutkan dengan aksi kecil yang konsisten.",
  "Tidak perlu menunggu sempurna untuk memulai pagi yang produktif.",
  "Energi pagimu menentukan ritme seluruh harimu."
];

const pluginConfig = {
  name: "quotepagi",
  alias: [],
  category: "quotes",
  description: "Dapatkan Quote Semangat Pagi acak setiap hari",
  usage: ".quotepagi",
  example: ".quotepagi",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m) {
  const pick = LIST[Math.floor(Math.random() * LIST.length)];
  return m.reply(`✦ 「 ☀️ *QUOTE SEMANGAT PAGI* 」\n\n_"${pick}"_`);
}

export default { config: pluginConfig, handler };
