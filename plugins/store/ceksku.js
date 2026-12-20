/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const pluginConfig = {
  name: "ceksku",
  alias: ["buatsku"],
  category: "store",
  description: "Generator kode SKU produk otomatis untuk manajemen stok",
  usage: ".ceksku <kategori> <nama_produk> [varian]",
  example: ".ceksku KAOS Polos Hitam-L",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};
async function handler(m) {
  const parts = (m.text || "").trim().split(/\s+/);
  if (parts.length < 2) return m.reply("✦ 「 🏷️ *GENERATOR SKU* 」\n\n✧ Format: *.ceksku <kategori> <produk> [varian]*");
  const clean = s => s.replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, 4);
  const rand = Math.floor(100 + Math.random() * 900);
  const sku = `${clean(parts[0])}-${clean(parts[1])}-${parts[2] ? clean(parts[2]) + "-" : ""}${rand}`;
  return m.reply(`✦ 「 🏷️ *KODE SKU PRODUK* 」\n\n✧ SKU: \`${sku}\``);
}
export default { config: pluginConfig, handler };
