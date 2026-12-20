/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const LIST = [
  "Kode yang baik adalah kode yang mudah dibaca manusia, bukan cuma dimengerti mesin.",
  "Sebelum mengoptimasi, pastikan dulu kodenya benar-benar bekerja.",
  "Debugging itu seperti jadi detektif di film kriminal di mana kamu sendiri pelakunya.",
  "Satu jam perencanaan bisa menghemat sepuluh jam refactoring.",
  "Jangan takut error; setiap stack trace adalah petunjuk menuju solusi."
];

const pluginConfig = {
  name: "quotecoding",
  alias: [],
  category: "quotes",
  description: "Dapatkan Quote Programmer acak setiap hari",
  usage: ".quotecoding",
  example: ".quotecoding",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m) {
  const pick = LIST[Math.floor(Math.random() * LIST.length)];
  return m.reply(`✦ 「 💻 *QUOTE PROGRAMMER* 」\n\n_"${pick}"_`);
}

export default { config: pluginConfig, handler };
