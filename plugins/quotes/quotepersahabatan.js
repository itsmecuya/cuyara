/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const LIST = [
  "Sahabat sejati hadir bukan hanya saat tertawa, tapi juga saat kamu kehabisan kata.",
  "Pertemanan yang tulus tidak diukur dari seberapa sering bertemu, melainkan seberapa kuat saling menjaga.",
  "Bersama teman yang tepat, beban berat terasa jauh lebih ringan.",
  "Hargai sahabat yang berani mengingatkanmu saat kamu mulai melenceng."
];

const pluginConfig = {
  name: "quotepersahabatan",
  alias: [],
  category: "quotes",
  description: "Dapatkan Quote Persahabatan acak setiap hari",
  usage: ".quotepersahabatan",
  example: ".quotepersahabatan",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m) {
  const pick = LIST[Math.floor(Math.random() * LIST.length)];
  return m.reply(`✦ 「 🤝 *QUOTE PERSAHABATAN* 」\n\n_"${pick}"_`);
}

export default { config: pluginConfig, handler };
