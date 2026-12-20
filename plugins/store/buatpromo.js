/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const pluginConfig = {
  name: "buatpromo",
  alias: [],
  category: "store",
  description: "Generator teks copywriting promo jualan siap sebar",
  usage: ".buatpromo produk | harga_normal | harga_promo | batas",
  example: ".buatpromo Panel 8GB | 25000 | 15000 | Hari Ini",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};
async function handler(m) {
  const [produk, normal, promo, batas] = (m.text || "").split("|").map(s => (s || "").trim());
  if (!produk || !promo) {
    return m.reply("✦ 「 🔥 *GENERATOR PROMO* 」\n\n✧ Format: *.buatpromo produk | harga_normal | harga_promo | batas*");
  }
  return m.reply(
    `🔥 *FLASH SALE TERBATAS!* 🔥\n\n` +
    `Lagi cari *${produk}* kualitas mantap dengan harga miring?\n` +
    `Sekarang saatnya!\n\n` +
    `${normal ? `❌ Harga Normal: ~Rp ${normal}~\n` : ""}` +
    `✅ *Harga Promo: Rp ${promo}*\n` +
    `⏰ Berlaku sampai: *${batas || "Stok Habis"}*\n\n` +
    `⚡ Proses cepat, amanah, dan bergaransi. Langsung chat sekarang sebelum kehabisan!`
  );
}
export default { config: pluginConfig, handler };
