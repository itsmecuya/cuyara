/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const LIST = [
  "Malam adalah ruang tenang untuk berdamai dengan hal-hal yang belum selesai hari ini.",
  "Bintang hanya terlihat jelas ketika langit cukup gelap.",
  "Istirahatkan pikiranmu malam ini; esok selalu membawa kesempatan baru.",
  "Heningnya malam sering kali memberi jawaban yang tidak terdengar di riuhnya siang."
];

const pluginConfig = {
  name: "quotemalam",
  alias: [],
  category: "quotes",
  description: "Dapatkan Quote Malam acak setiap hari",
  usage: ".quotemalam",
  example: ".quotemalam",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m) {
  const pick = LIST[Math.floor(Math.random() * LIST.length)];
  return m.reply(`✦ 「 🌙 *QUOTE MALAM* 」\n\n_"${pick}"_`);
}

export default { config: pluginConfig, handler };
