/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const pluginConfig = {
  name: "buatinvoice",
  alias: ["invoice"],
  category: "store",
  description: "Buat nota/invoice pesanan rapi siap kirim ke pelanggan",
  usage: ".buatinvoice nama | produk | qty | harga",
  example: ".buatinvoice Budi | Panel Pterodactyl 4GB | 2 | 15000",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};
async function handler(m) {
  const [nama, produk, qtyRaw, hargaRaw] = (m.text || "").split("|").map(s => (s || "").trim());
  const qty = parseInt(qtyRaw) || 1;
  const harga = parseInt((hargaRaw || "").replace(/[^0-9]/g, "")) || 0;
  if (!nama || !produk || !harga) {
    return m.reply("✦ 「 🧾 *BUAT INVOICE* 」\n\n✧ Format: *.buatinvoice nama | produk | qty | harga*\n✧ Contoh: *.buatinvoice Budi | Panel 4GB | 2 | 15000*");
  }
  const invNo = "INV-" + Date.now().toString().slice(-6);
  const total = qty * harga;
  const tgl = new Date().toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" });
  return m.reply(
    `✦ 「 🧾 *INVOICE PEMBAYARAN* 」\n\n` +
    `✧ No. Invoice : *${invNo}*\n` +
    `✧ Tanggal     : ${tgl}\n` +
    `✧ Pembeli     : *${nama}*\n` +
    `✧ Produk      : ${produk}\n` +
    `✧ Jumlah      : ${qty}x @ Rp ${harga.toLocaleString("id-ID")}\n` +
    `✧ Total Bayar : *Rp ${total.toLocaleString("id-ID")}*\n` +
    `✧ Status      : ⏳ Menunggu Pembayaran\n\n` +
    `_Terima kasih sudah berbelanja!_`
  );
}
export default { config: pluginConfig, handler };
