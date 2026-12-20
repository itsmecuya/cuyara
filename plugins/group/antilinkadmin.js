/**
———–·「 Information 」·–———
✧ bot name: @ITSME.CUYA
✧ getsc & website: @ITSME.CUYAspace.my.id
✧ creator/dev: @ITSME.CUYA
✧ channel: Insstagram.com/Itsme.Cuya
————–· 「 YT : @ITSME.CUYA 」·–————
 */
import { getDatabase } from "../../src/lib/data/database.js";

const pluginConfig = {
  name: "antilinkadmin",
  alias: ["aladmin", "antilinkadm", "linkadmin"],
  category: "group",
  description: "Atur apakah link dari admin ikut dihapus oleh semua antilink (antilink, antilinkgc, antilinkall)",
  usage: ".antilinkadmin <on/off>",
  example: ".antilinkadmin on",
  isOwner: false,
  isPremium: false,
  isGroup: true,
  isPrivate: false,
  cooldown: 3,
  energi: 0,
  isEnabled: true,
  isAdmin: true,
  isBotAdmin: true,
};

function handler(m) {
  const db = getDatabase();
  const option = m.text?.toLowerCase()?.trim();
  const group = db.getGroup(m.chat) || {};
  const active = group.antilinkAdmin === "on";

  if (option === "on") {
    db.setGroup(m.chat, { antilinkAdmin: "on" });
    return m.reply(
      `✅ *Antilink Admin Aktif*\n\n` +
        `> Link dari *admin* juga akan dihapus\n` +
        `> Berlaku untuk antilink, antilinkgc, dan antilinkall yang sedang aktif\n` +
        `> Admin tidak di-kick, pesannya saja yang dihapus`
    );
  }

  if (option === "off") {
    db.setGroup(m.chat, { antilinkAdmin: "off" });
    return m.reply(`❌ *Antilink Admin Nonaktif*\n\n> Link dari admin tidak dihapus lagi (admin dikecualikan)`);
  }

  return m.reply(
    `🔗 *Antilink Admin*\n\n` +
      `> Status: *${active ? "Aktif ✅ (link admin dihapus)" : "Nonaktif ❌ (admin dikecualikan)"}*\n\n` +
      `*PENGGUNAAN:*\n` +
      `> *${m.prefix}antilinkadmin on* — Link dari admin ikut dihapus\n` +
      `> *${m.prefix}antilinkadmin off* — Admin dikecualikan (default)\n\n` +
      `_Hanya berlaku bila antilink / antilinkgc / antilinkall aktif di grup ini._`
  );
}

export { pluginConfig as config, handler };
