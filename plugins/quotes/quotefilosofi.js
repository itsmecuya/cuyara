/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const LIST = [
  "Mengenal diri sendiri adalah awal dari segala kebijaksanaan. — Aristoteles",
  "Hidup yang tidak direfleksikan akan berlalu begitu saja tanpa arah.",
  "Pikiran yang tenang melihat solusi; pikiran yang panik hanya melihat rintangan.",
  "Kebahagiaan bergantung pada kualitas pikiran kita sendiri."
];

const pluginConfig = {
  name: "quotefilosofi",
  alias: [],
  category: "quotes",
  description: "Dapatkan Quote Filosofi acak setiap hari",
  usage: ".quotefilosofi",
  example: ".quotefilosofi",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m) {
  const pick = LIST[Math.floor(Math.random() * LIST.length)];
  return m.reply(`✦ 「 🦉 *QUOTE FILOSOFI* 」\n\n_"${pick}"_`);
}

export default { config: pluginConfig, handler };
