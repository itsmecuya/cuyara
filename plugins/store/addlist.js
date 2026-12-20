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
  name: "addlist",
  alias: ["tambahlist"],
  category: "store",
  description: "Tambah item produk/harga ke daftar list store grup",
  usage: ".addlist <nama_produk> | <detail_harga_atau_info>",
  example: ".addlist panel4gb | Panel Pterodactyl 4GB Rp10.000/bln",
  isOwner: false, isPremium: false, isGroup: true, isPrivate: false,
  isAdmin: true, cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m) {
  const raw = (m.text || "").trim();
  const sepIdx = raw.indexOf("|");
  if (sepIdx === -1) {
    return m.reply("✦ 「 🛒 *ADD LIST STORE* 」\n\n✧ Format: *.addlist nama | isi/harga*\n✧ Contoh: *.addlist panel4gb | Panel 4GB Rp10.000*");
  }
  const key = raw.slice(0, sepIdx).trim();
  const val = raw.slice(sepIdx + 1).trim();
  if (!key || !val) return m.reply("❌ Nama item dan isi tidak boleh kosong.");

  const db = getDatabase();
  const group = db.getGroup(m.chat) || {};
  const list = { ...(group.storeList || {}) };
  list[key.toLowerCase()] = { title: key, content: val, updatedAt: Date.now() };
  db.setGroup(m.chat, { ...group, storeList: list });

  return m.reply(`✅ Item *${key}* berhasil ditambahkan ke daftar store grup!\n✧ Cek dengan *.liststore*`);
}

export default { config: pluginConfig, handler };
