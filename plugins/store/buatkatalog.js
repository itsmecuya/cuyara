/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

const pluginConfig = {
  name: "buatkatalog",
  alias: [],
  category: "store",
  description: "Format daftar produk menjadi katalog WhatsApp yang rapi",
  usage: ".buatkatalog Judul | Item1:Harga1, Item2:Harga2",
  example: ".buatkatalog PANEL VIP | RAM 2GB:5000, RAM 4GB:10000, RAM 8GB:18000",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};
async function handler(m) {
  const [judul, itemsRaw] = (m.text || "").split("|").map(s => (s || "").trim());
  if (!judul || !itemsRaw) {
    return m.reply("✦ 「 📋 *BUAT KATALOG* 」\n\n✧ Format: *.buatkatalog Judul | Item1:Harga1, Item2:Harga2*");
  }
  const items = itemsRaw.split(",").map(s => s.trim()).filter(Boolean);
  let txt = `✦ 「 🛍️ *KATALOG ${judul.toUpperCase()}* 」\n\n`;
  items.forEach((it, i) => {
    const [n, h] = it.split(":").map(s => (s || "").trim());
    const num = parseInt((h || "").replace(/[^0-9]/g, ""));
    txt += `✧ ${i + 1}. *${n}* — ${num ? "Rp " + num.toLocaleString("id-ID") : (h || "Hubungi Admin")}\n`;
  });
  txt += `\n_Minat? Langsung chat admin untuk order cepat!_`;
  return m.reply(txt);
}
export default { config: pluginConfig, handler };
