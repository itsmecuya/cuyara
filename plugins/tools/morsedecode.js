/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const REV = { ".-":"A","-...":"B","-.-.":"C","-..":"D",".":"E","..-.":"F","--.":"G","....":"H","..":"I",".---":"J","-.-":"K",".-..":"L","--":"M","-.":"N","---":"O",".--.":"P","--.-":"Q",".-.":"R","...":"S","-":"T","..-":"U","...-":"V",".--":"W","-..-":"X","-.--":"Y","--..":"Z","-----":"0",".----":"1","..---":"2","...--":"3","....-":"4",".....":"5","-....":"6","--...":"7","---..":"8","----.":"9","/":" " };
const pluginConfig = {
  name: "morsedecode",
  alias: ["frommorse"],
  category: "tools",
  description: "Terjemahkan sandi Morse kembali ke teks biasa",
  usage: ".morsedecode <kode_morse>",
  example: ".morsedecode . .-.. -.-- ... .. .-",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};
async function handler(m) {
  const txt = (m.text || m.quoted?.body || "").trim();
  if (!txt) return m.reply("✦ 「 📡 *MORSE DECODE* 」\n\n✧ Format: *.morsedecode <sandi_morse>*");
  const res = txt.split(/\s+/).map(c => REV[c] ?? "?").join("");
  return m.reply(`✦ 「 📡 *HASIL DECODE MORSE* 」\n\n*${res}*`);
}
export default { config: pluginConfig, handler };
