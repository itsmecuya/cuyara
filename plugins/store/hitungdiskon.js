/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const pluginConfig = {
  name: "hitungdiskon",
  alias: ["diskon"],
  category: "store",
  description: "Hitung harga akhir setelah diskon (mendukung diskon bertingkat)",
  usage: ".hitungdiskon <harga> <diskon1%> [diskon2%]",
  example: ".hitungdiskon 200000 30 10",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};
async function handler(m) {
  const parts = (m.text || "").trim().split(/\s+/).map(Number).filter(n => !isNaN(n));
  if (parts.length < 2 || parts[0] <= 0) {
    return m.reply("✦ 「 🏷️ *HITUNG DISKON* 」\n\n✧ Format: *.hitungdiskon <harga> <persen1> [persen2]*\n✧ Contoh: *.hitungdiskon 200000 30 10*");
  }
  const awal = parts[0];
  let akhir = awal;
  const list = parts.slice(1);
  for (const d of list) akhir = akhir * (1 - d / 100);
  const hemat = awal - akhir;
  return m.reply(
    `✦ 「 🏷️ *KALKULATOR DISKON* 」\n\n` +
    `✧ Harga Awal  : Rp ${awal.toLocaleString("id-ID")}\n` +
    `✧ Diskon      : ${list.map(d => d + "%").join(" + ")}\n` +
    `✧ Hemat       : Rp ${Math.round(hemat).toLocaleString("id-ID")}\n` +
    `✧ Harga Akhir : *Rp ${Math.round(akhir).toLocaleString("id-ID")}*`
  );
}
export default { config: pluginConfig, handler };
