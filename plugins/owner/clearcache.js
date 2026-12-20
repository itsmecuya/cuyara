/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import config from "../../config.js";
import {
  clearDatabaseCache,
  getDatabaseCacheStats,
  startDatabaseCacheCleaner,
  stopDatabaseCacheCleaner,
} from "../../src/lib/system/cache-cleaner.js";

const pluginConfig = {
  name: "clearcache",
  alias: ["autoclearcache", "delcache", "cleandbcache"],
  category: "owner",
  description: "Bersihkan atau atur auto-clear folder database/cache",
  usage: ".clearcache [status|on|off]",
  example: ".clearcache",
  isOwner: true,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 3,
  energi: 0,
  isEnabled: true,
};

async function handler(m) {
  const arg = String(m.args?.[0] || "").trim().toLowerCase();
  const opt = (config.database.autoClearCache ||= {
    enabled: true,
    intervalMinutes: 60,
  });

  if (arg === "status") {
    const stats = getDatabaseCacheStats();
    return m.reply(
      `╭─── ❖ 『 🧹 *STATUS AUTO CLEAR CACHE* 』 ❖\n` +
        `│ 📂 *Folder:* \`database/cache\`\n` +
        `│ 📄 *Jumlah File:* ${stats.fileCount} file\n` +
        `│ 💾 *Total Ukuran:* ${stats.formattedSize}\n` +
        `│ ⚙️ *Auto Clear:* ${opt.enabled ? "✅ Aktif" : "❌ Nonaktif"}\n` +
        `│ ⏱️ *Interval:* Tiap ${opt.intervalMinutes || 60} menit\n` +
        `╰──────────────────────────❖`
    );
  }

  if (arg === "on") {
    opt.enabled = true;
    startDatabaseCacheCleaner();
    return m.reply(
      `✅ *Auto Clear \`database/cache\` diaktifkan!*\n> Otomatis bersih tiap *${opt.intervalMinutes || 60} menit*.`
    );
  }

  if (arg === "off") {
    opt.enabled = false;
    stopDatabaseCacheCleaner();
    return m.reply(`🛑 *Auto Clear \`database/cache\` dinonaktifkan.*`);
  }

  const r = clearDatabaseCache();
  if (r.missing || r.deleted === 0) {
    return m.reply(`✨ Folder \`database/cache\` sudah bersih (0 file).`);
  }

  return m.reply(
    `╭─── ❖ 『 🧹 *CACHE DATABASE DIBERSIHKAN* 』 ❖\n` +
      `│ 📂 *Folder:* \`database/cache\`\n` +
      `│ 🗑️ *Dihapus:* ${r.deleted} file\n` +
      `│ 💾 *Ruang Bebas:* ${r.formattedFreed}\n` +
      `│ 🛡️ *Database Utama:* Aman\n` +
      `╰──────────────────────────❖`
  );
}

export { pluginConfig as config, handler };
