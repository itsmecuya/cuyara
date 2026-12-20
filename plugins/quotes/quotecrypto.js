/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const LIST = [
  "DYOR (Do Your Own Research) adalah tameng terbaik di pasar yang bergerak 24/7.",
  "Jangan FOMO saat lilin hijau sudah di pucuk; beli saat ada rencana, bukan emosi.",
  "Not your keys, not your coins — keamanan aset selalu nomor satu.",
  "Volatilitas tinggi berarti peluang besar sekaligus risiko besar; jaga manajemen modal.",
  "Profit belum jadi milikmu sampai kamu benar-benar take profit."
];

const pluginConfig = {
  name: "quotecrypto",
  alias: [],
  category: "quotes",
  description: "Dapatkan Quote Dunia Crypto acak setiap hari",
  usage: ".quotecrypto",
  example: ".quotecrypto",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m) {
  const pick = LIST[Math.floor(Math.random() * LIST.length)];
  return m.reply(`✦ 「 🪙 *QUOTE DUNIA CRYPTO* 」\n\n_"${pick}"_`);
}

export default { config: pluginConfig, handler };
