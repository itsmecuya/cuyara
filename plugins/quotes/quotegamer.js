/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const LIST = [
  "Kalah di satu match bukan akhir; evaluasi strategi lalu main lebih tajam.",
  "Skill tinggi tetap butuh kerja sama tim untuk menang di late game.",
  "Istirahat sejenak saat lose streak lebih bijak daripada memaksa push rank.",
  "Setiap pro player pernah mulai dari level 1.",
  "Fokus ke objektif, bukan cuma ngejar kill."
];

const pluginConfig = {
  name: "quotegamer",
  alias: [],
  category: "quotes",
  description: "Dapatkan Quote Gamer acak setiap hari",
  usage: ".quotegamer",
  example: ".quotegamer",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m) {
  const pick = LIST[Math.floor(Math.random() * LIST.length)];
  return m.reply(`✦ 「 🎮 *QUOTE GAMER* 」\n\n_"${pick}"_`);
}

export default { config: pluginConfig, handler };
