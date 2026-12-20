/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const pluginConfig = {
  name: "hitungppn",
  alias: ["ppn"],
  category: "store",
  description: "Hitung PPN (default 11%) dan total harga setelah pajak",
  usage: ".hitungppn <harga> [persen_ppn]",
  example: ".hitungppn 100000 11",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};
async function handler(m) {
  const [harga, rateRaw] = (m.text || "").trim().split(/\s+/).map(Number);
  const rate = !isNaN(rateRaw) && rateRaw > 0 ? rateRaw : 11;
  if (!harga || harga <= 0) {
    return m.reply("✦ 「 🧾 *KALKULATOR PPN* 」\n\n✧ Format: *.hitungppn <harga> [persen]*\n✧ Contoh: *.hitungppn 100000 11*");
  }
  const pajak = Math.round(harga * (rate / 100));
  return m.reply(
    `✦ 「 🧾 *PERHITUNGAN PPN ${rate}%* 」\n\n` +
    `✧ Harga Dasar : Rp ${harga.toLocaleString("id-ID")}\n` +
    `✧ PPN (${rate}%)   : Rp ${pajak.toLocaleString("id-ID")}\n` +
    `✧ Total Bayar : *Rp ${(harga + pajak).toLocaleString("id-ID")}*`
  );
}
export default { config: pluginConfig, handler };
