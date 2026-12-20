/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import config from "../../config.js";

const pluginConfig = {
  name: "owneroffline",
  alias: ["autoreplypc", "offlinemode", "pcautoreply"],
  category: "owner",
  description:
    "Auto-reply chat pribadi saat nomor bot (owner) dichat tanpa command",
  usage: ".owneroffline <on|off|set teks>",
  example: ".owneroffline on | .owneroffline set Maaf owner sedang sibuk",
  isOwner: true,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 3,
  energi: 0,
  isEnabled: true,
};

const DEFAULT_OFFLINE_MSG =
  "Maaf, owner mungkin sedang offline. Silakan tunggu untuk dibalas ya 🙏";
const COOLDOWN_MS = 30 * 60 * 1000; // 30 menit per pengirim agar tidak spam

if (!globalThis.__ownerOfflineCooldown) {
  globalThis.__ownerOfflineCooldown = new Map();
}

export async function handleOwnerOfflineReply(m, sock, db) {
  try {
    if (!m || m.isGroup || m.fromMe || m.isCommand) return false;
    if (!m.chat || m.chat === "status@broadcast" || m.chat.endsWith("@newsletter")) {
      return false;
    }

    // Abaikan jika owner sendiri yang chat
    if (m.isOwner) return false;

    const settingVal = db.setting("ownerOffline");
    const isEnabled = settingVal === true; // Nonaktif secara default (aktifkan via .owneroffline on)
    if (!isEnabled) return false;

    const key = String(m.sender || m.chat);
    const lastSent = globalThis.__ownerOfflineCooldown.get(key) || 0;
    if (Date.now() - lastSent < COOLDOWN_MS) return false;

    globalThis.__ownerOfflineCooldown.set(key, Date.now());
    const customMsg = db.setting("ownerOfflineMsg") || DEFAULT_OFFLINE_MSG;
    const botName = config.bot?.name || "CUYARA Assistant";

    await sock.sendMessage(
      m.chat,
      {
        text:
          `╭─❖「 💤 *AUTO REPLY — ${botName.toUpperCase()}* 」\n` +
          `│ ${customMsg}\n` +
          `╰─────────────────────❖\n` +
          `_Jika ingin memakai fitur bot, ketik \`${config.command?.prefix || "."}menu\`._`,
      },
      { quoted: m }
    );
    return true;
  } catch (err) {
    console.error("[OwnerOffline]", err?.message || err);
    return false;
  }
}

async function handler(m, { db }) {
  const args = m.args || [];
  const sub = String(args[0] || "").toLowerCase();

  if (sub === "on") {
    db.setting("ownerOffline", true);
    globalThis.__ownerOfflineCooldown.clear();
    return m.reply("✅ *Owner Offline Auto-Reply AKTIF* untuk chat pribadi.");
  }

  if (sub === "off") {
    db.setting("ownerOffline", false);
    globalThis.__ownerOfflineCooldown.clear();
    return m.reply("❌ *Owner Offline Auto-Reply NONAKTIF*.");
  }

  if (sub === "set") {
    const newMsg = args.slice(1).join(" ").trim();
    if (!newMsg) {
      return m.reply(
        `Masukkan pesan auto-reply!\n> Contoh: \`${m.prefix}owneroffline set Maaf owner sedang offline, tunggu dibalas ya.\``
      );
    }
    db.setting("ownerOfflineMsg", newMsg);
    const isOn = db.setting("ownerOffline") === true;
    return m.reply(
      `✅ Pesan *Owner Offline* berhasil diperbarui:\n> _${newMsg}_\n\n` +
      `Status saat ini: *${isOn ? "🟢 AKTIF" : "🔴 NONAKTIF"}*` +
      (isOn ? "" : ` (ketik \`${m.prefix}owneroffline on\` untuk mengaktifkan)`)
    );
  }

  const enabled = db.setting("ownerOffline") === true;
  const curMsg = db.setting("ownerOfflineMsg") || DEFAULT_OFFLINE_MSG;
  return m.reply(
    `╭─❖「 💤 *OWNER OFFLINE AUTO-REPLY* 」\n` +
      `│ Status : *${enabled ? "🟢 AKTIF" : "🔴 NONAKTIF"}*\n` +
      `│ Pesan  : _${curMsg}_\n` +
      `│ Jeda   : 30 menit / pengirim (anti-spam)\n` +
      `├───〔 *PERINTAH* 〕\n` +
      `│ • \`${m.prefix}owneroffline on\`\n` +
      `│ • \`${m.prefix}owneroffline off\`\n` +
      `│ • \`${m.prefix}owneroffline set <pesan>\`\n` +
      `╰─────────────────────❖`
  );
}

export { pluginConfig as config, handler };
