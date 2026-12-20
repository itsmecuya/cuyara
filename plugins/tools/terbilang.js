/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

function toWords(n) {
  const satuan = ["", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan", "sepuluh", "sebelas"];
  if (n < 12) return satuan[n];
  if (n < 20) return toWords(n - 10) + " belas";
  if (n < 100) return toWords(Math.floor(n / 10)) + " puluh " + toWords(n % 10);
  if (n < 200) return "seratus " + toWords(n - 100);
  if (n < 1000) return toWords(Math.floor(n / 100)) + " ratus " + toWords(n % 100);
  if (n < 2000) return "seribu " + toWords(n - 1000);
  if (n < 1000000) return toWords(Math.floor(n / 1000)) + " ribu " + toWords(n % 1000);
  if (n < 1000000000) return toWords(Math.floor(n / 1000000)) + " juta " + toWords(n % 1000000);
  if (n < 1000000000000) return toWords(Math.floor(n / 1000000000)) + " miliar " + toWords(n % 1000000000);
  return toWords(Math.floor(n / 1000000000000)) + " triliun " + toWords(n % 1000000000000);
}
const pluginConfig = {
  name: "terbilang",
  alias: [],
  category: "tools",
  description: "Ubah angka menjadi teks terbilang bahasa Indonesia",
  usage: ".terbilang <angka>",
  example: ".terbilang 1250000",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};
async function handler(m) {
  const n = parseInt((m.text || "").replace(/[^0-9]/g, ""));
  if (isNaN(n) || n > 999999999999999) return m.reply("✦ 「 🔢 *TERBILANG* 」\n\n✧ Format: *.terbilang <angka>*");
  const res = n === 0 ? "nol" : toWords(n).replace(/\s+/g, " ").trim();
  return m.reply(`✦ 「 🔢 *HASIL TERBILANG* 」\n\n✧ Angka : *${n.toLocaleString("id-ID")}*\n✧ Baca  : _"${res}"_`);
}
export default { config: pluginConfig, handler };
