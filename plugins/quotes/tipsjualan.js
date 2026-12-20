/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const LIST = [
  "Tampilkan foto/preview produk yang jernih dan jujur sesuai kondisi asli.",
  "Balas chat calon pembeli dengan cepat, ramah, dan langsung jawab intinya.",
  "Tunjukkan testimoni nyata agar pembeli baru merasa aman bertransaksi.",
  "Tawarkan paket bundling untuk meningkatkan rata-rata nilai pesanan."
];

const pluginConfig = {
  name: "tipsjualan",
  alias: [],
  category: "quotes",
  description: "Dapatkan Tips Jualan Online acak setiap hari",
  usage: ".tipsjualan",
  example: ".tipsjualan",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m) {
  const pick = LIST[Math.floor(Math.random() * LIST.length)];
  return m.reply(`✦ 「 🛍️ *TIPS JUALAN ONLINE* 」\n\n_"${pick}"_`);
}

export default { config: pluginConfig, handler };
