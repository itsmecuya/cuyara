/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const LIST = [
  "Sisihkan tabungan di awal saat uang masuk, bukan menunggu sisa di akhir bulan.",
  "Gunakan prinsip 50/30/20: 50% kebutuhan, 30% keinginan, 20% tabungan/investasi.",
  "Tunggu 48 jam sebelum membeli barang non-esensial untuk mencegah belanja impulsif.",
  "Catat pengeluaran kecil harian; kebocoran finansial sering datang dari hal receh."
];

const pluginConfig = {
  name: "tipsnabung",
  alias: [],
  category: "quotes",
  description: "Dapatkan Tips Menabung & Keuangan acak setiap hari",
  usage: ".tipsnabung",
  example: ".tipsnabung",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m) {
  const pick = LIST[Math.floor(Math.random() * LIST.length)];
  return m.reply(`✦ 「 💰 *TIPS MENABUNG & KEUANGAN* 」\n\n_"${pick}"_`);
}

export default { config: pluginConfig, handler };
