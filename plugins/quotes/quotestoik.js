/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const LIST = [
  "Fokuslah pada apa yang bisa kamu kendalikan, dan lepaskan apa yang di luar kendalimu. — Epictetus",
  "Kita lebih sering menderita dalam imajinasi daripada dalam kenyataan. — Seneca",
  "Hambatan menuju tindakan memajukan tindakan; apa yang menghalangi jalan menjadi jalan itu sendiri. — Marcus Aurelius",
  "Ketenangan batin lahir saat kamu berhenti menuntut dunia berjalan persis seperti maumu."
];

const pluginConfig = {
  name: "quotestoik",
  alias: [],
  category: "quotes",
  description: "Dapatkan Quote Stoikisme acak setiap hari",
  usage: ".quotestoik",
  example: ".quotestoik",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m) {
  const pick = LIST[Math.floor(Math.random() * LIST.length)];
  return m.reply(`✦ 「 🏛️ *QUOTE STOIKISME* 」\n\n_"${pick}"_`);
}

export default { config: pluginConfig, handler };
