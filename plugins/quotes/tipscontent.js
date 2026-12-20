/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const LIST = [
  "3 detik pertama (hook) sangat menentukan apakah penonton lanjut menonton atau scroll.",
  "Fokus pada satu pesan utama per konten agar mudah diingat dan dibagikan.",
  "Konsistensi jadwal upload lebih penting daripada menunggu peralatan mahal.",
  "Akhiri konten dengan ajakan interaksi (CTA) yang ringan dan natural."
];

const pluginConfig = {
  name: "tipscontent",
  alias: [],
  category: "quotes",
  description: "Dapatkan Tips Konten Kreator acak setiap hari",
  usage: ".tipscontent",
  example: ".tipscontent",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m) {
  const pick = LIST[Math.floor(Math.random() * LIST.length)];
  return m.reply(`✦ 「 🎬 *TIPS KONTEN KREATOR* 」\n\n_"${pick}"_`);
}

export default { config: pluginConfig, handler };
