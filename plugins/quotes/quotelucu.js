/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const LIST = [
  "Kerja keras itu penting, tapi rebahan juga bagian dari menjaga stabilitas mental.",
  "Dompetku seperti bawang: setiap kali dibuka selalu bikin menangis.",
  "Rencana tidur jam 10, realita masih scroll HP jam 2 pagi.",
  "Hidup itu singkat, tersenyumlah selagi masih punya gigi."
];

const pluginConfig = {
  name: "quotelucu",
  alias: [],
  category: "quotes",
  description: "Dapatkan Quote Lucu & Santai acak setiap hari",
  usage: ".quotelucu",
  example: ".quotelucu",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m) {
  const pick = LIST[Math.floor(Math.random() * LIST.length)];
  return m.reply(`✦ 「 😂 *QUOTE LUCU & SANTAI* 」\n\n_"${pick}"_`);
}

export default { config: pluginConfig, handler };
