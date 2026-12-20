/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

import { getDatabase } from "../../src/lib/data/database.js";

const pluginConfig = {
  name: "liststore",
  alias: ["listproduk", "produk"],
  category: "store",
  description: "Lihat daftar produk store grup atau detail 1 produk tertentu",
  usage: ".liststore [nama_produk]",
  example: ".liststore",
  isOwner: false, isPremium: false, isGroup: true, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m) {
  const db = getDatabase();
  const group = db.getGroup(m.chat) || {};
  const list = group.storeList || {};
  const keys = Object.keys(list);

  if (!keys.length) {
    return m.reply("✦ 「 🛒 *LIST STORE GRUP* 」\n\n✧ Belum ada produk. Admin dapat menambah dengan *.addlist nama | detail*");
  }

  const query = (m.text || "").trim().toLowerCase();
  if (query) {
    const item = list[query] || Object.values(list).find((v) => (v.title || "").toLowerCase().includes(query));
    if (!item) return m.reply(`❌ Produk *${query}* tidak ditemukan. Ketik *.liststore* untuk melihat semua.`);
    return m.reply(`✦ 「 🛍️ *${item.title.toUpperCase()}* 」\n\n${item.content}`);
  }

  let txt = `✦ 「 🛒 *DAFTAR PRODUK STORE (${keys.length})* 」\n\n`;
  keys.forEach((k, i) => {
    txt += `✧ ${i + 1}. *${list[k].title || k}*\n`;
  });
  txt += `\n_Ketik *.liststore <nama>* untuk melihat detail & harga._`;
  return m.reply(txt);
}

export default { config: pluginConfig, handler };
