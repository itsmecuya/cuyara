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
  name: "dellist",
  alias: ["hapuslist"],
  category: "store",
  description: "Hapus item produk dari daftar list store grup",
  usage: ".dellist <nama_produk>",
  example: ".dellist panel4gb",
  isOwner: false, isPremium: false, isGroup: true, isPrivate: false,
  isAdmin: true, cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m) {
  const key = (m.text || "").trim().toLowerCase();
  if (!key) return m.reply("✦ 「 🗑️ *HAPUS LIST STORE* 」\n\n✧ Format: *.dellist <nama_produk>*");

  const db = getDatabase();
  const group = db.getGroup(m.chat) || {};
  const list = { ...(group.storeList || {}) };
  if (!list[key]) return m.reply(`❌ Item *${key}* tidak ditemukan di daftar store grup.`);

  const title = list[key].title || key;
  delete list[key];
  db.setGroup(m.chat, { ...group, storeList: list });
  return m.reply(`✅ Item *${title}* berhasil dihapus dari daftar store.`);
}

export default { config: pluginConfig, handler };
