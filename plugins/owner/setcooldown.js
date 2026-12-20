/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
  name: "setcooldown",
  alias: ["setcoldown", "setcd", "cooldown", "coldown"],
  category: "owner",
  description: "Atur durasi & aktif/nonaktifkan global cooldown per-user",
  usage: ".setcoldown <detik> | .cooldown <on/off>",
  example: ".setcoldown 5",
  isOwner: true,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 0,
  energi: 0,
  isEnabled: true,
};

async function handler(m, { db, args, command, prefix }) {
  const p = prefix || ".";
  const cmd = String(command || "setcooldown").toLowerCase();
  const arg = String(args[0] || "").trim().toLowerCase();

  const isEnabled = db.setting("globalCooldownEnabled") === true;
  const currentSec = Number(db.setting("globalCooldownSeconds") || 5);

  if (arg === "on" || arg === "aktif" || arg === "enable") {
    db.setting("globalCooldownEnabled", true);
    if (!db.setting("globalCooldownSeconds")) {
      db.setting("globalCooldownSeconds", 5);
    }
    await db.save();
    const sec = Number(db.setting("globalCooldownSeconds") || 5);
    return m.reply(
      `✅ *GLOBAL COOLDOWN AKTIF*\n\n` +
        `• Status: *ON*\n` +
        `• Durasi: *${sec} detik* (terpisah per user)\n` +
        `• Ubah durasi: \`${p}setcoldown <detik>\`\n` +
        `• Matikan: \`${p}cooldown off\``,
    );
  }

  if (arg === "off" || arg === "nonaktif" || arg === "disable" || arg === "matikan") {
    db.setting("globalCooldownEnabled", false);
    await db.save();
    return m.reply(
      `⛔ *GLOBAL COOLDOWN NONAKTIF*\n\n` +
        `• Status: *OFF*\n` +
        `• Durasi tersimpan: *${currentSec} detik*\n` +
        `• Aktifkan lagi: \`${p}cooldown on\``,
    );
  }

  if (/^\d+$/.test(arg)) {
    const sec = parseInt(arg, 10);
    if (sec < 1 || sec > 3600) {
      return m.reply("⚠️ Masukkan durasi antara *1* sampai *3600* detik.");
    }
    db.setting("globalCooldownSeconds", sec);
    await db.save();
    return m.reply(
      `⏱️ *DURASI GLOBAL COOLDOWN DIATUR*\n\n` +
        `• Durasi baru: *${sec} detik* (terpisah per user)\n` +
        `• Status saat ini: *${isEnabled ? "ON (Aktif)" : "OFF (Belum aktif)"}*\n` +
        (!isEnabled ? `\n💡 Aktifkan dengan \`${p}cooldown on\`` : ""),
    );
  }

  return m.reply(
    `✦ 「 ⏱️ *GLOBAL COOLDOWN* 」\n\n` +
      `• Status: *${isEnabled ? "ON (Aktif)" : "OFF (Nonaktif)"}*\n` +
      `• Durasi: *${currentSec} detik* (terpisah per masing-masing user)\n\n` +
      `*Perintah:*\n` +
      `• \`${p}setcoldown <detik>\` — atur jeda global (misal \`${p}setcoldown 5\`)\n` +
      `• \`${p}cooldown on\` — aktifkan global cooldown\n` +
      `• \`${p}cooldown off\` — matikan global cooldown` +
      (cmd === "cooldown" || cmd === "coldown" ? `\n\n_Catatan: untuk cek cooldown RPG gunakan \`${p}rpgcooldown\` atau \`${p}cekcd\`._` : ""),
  );
}

export { pluginConfig as config, handler };
export default { config: pluginConfig, handler };
