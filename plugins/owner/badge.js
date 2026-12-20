/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import fs from "fs";
import path from "path";
import { downloadContentFromMessage } from "@rexxhayanasi/elaina-baileys";

const BADGE_FILE = path.join(process.cwd(), "database", "badge.json");

const pluginConfig = {
  name: "badge",
  alias: ["autobadge", "badgereact"],
  category: "owner",
  description: "Set stiker badge & nyalakan/matikan auto react stiker",
  usage: ".badge on/off/status (reply stiker)",
  example: ".badge on",
  isOwner: true,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 3,
  energi: 0,
  isEnabled: true,
};

const readBadgeData = () => {
  const fallback = { autobadge: true, badge: null };
  try {
    if (!fs.existsSync(BADGE_FILE)) return fallback;
    const raw = JSON.parse(fs.readFileSync(BADGE_FILE, "utf8"));
    return {
      autobadge: raw?.autobadge !== false,
      badge: raw?.badge && raw.badge.buffer ? raw.badge : null,
    };
  } catch {
    return fallback;
  }
};

const writeBadgeData = (data) => {
  fs.mkdirSync(path.dirname(BADGE_FILE), { recursive: true });
  fs.writeFileSync(BADGE_FILE, JSON.stringify(data, null, 2));
};

const manualDownloadSticker = async (stickerMessage) => {
  if (!stickerMessage) return null;
  const stream = await downloadContentFromMessage(stickerMessage, "sticker");
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  return Buffer.concat(chunks);
};

// Ambil stiker dari reply stiker, atau dari pesan itu sendiri kalau stiker
const extractSticker = async (m) => {
  for (const s of [m.quoted, m]) {
    if (!s) continue;
    const isSt =
      s.isSticker === true ||
      s.type === "stickerMessage" ||
      s.mtype === "stickerMessage" ||
      !!s.message?.stickerMessage;
    if (!isSt) continue;

    let buffer = null;
    if (typeof s.download === "function") {
      buffer = await s.download().catch(() => null);
    }
    if (!Buffer.isBuffer(buffer) || !buffer.length) {
      buffer = await manualDownloadSticker(s.message?.stickerMessage).catch(() => null);
    }
    if (Buffer.isBuffer(buffer) && buffer.length) {
      return {
        buffer,
        isAnimated: !!(
          s.isAnimated ??
          s.msg?.isAnimated ??
          s.message?.stickerMessage?.isAnimated ??
          false
        ),
      };
    }
  }
  return null;
};

async function handler(m, { sock, conn, text, prefix }) {
  const client = sock || conn;
  const pfx = prefix || m.prefix || ".";
  const react = (e) =>
    client
      ? client.sendMessage(m.chat, { react: { text: e, key: m.key } }).catch(() => {})
      : m.react?.(e).catch(() => {});
  const action = String(text || m.args?.[0] || "")
    .trim()
    .split(/\s+/)[0]
    .toLowerCase();

  if (!["on", "off", "status"].includes(action)) {
    return m.reply(
      `✨ *ʙᴀᴅɢᴇ ᴀᴜᴛᴏ ʀᴇᴀᴄᴛ sᴛɪᴋᴇʀ*\n\n` +
        `> \`${pfx}badge on\` — reply stiker buat jadi badge\n` +
        `> \`${pfx}badge off\` — matikan auto react\n` +
        `> \`${pfx}badge status\` — cek status`
    );
  }

  await react("⏱️");
  const data = readBadgeData();

  if (action === "status") {
    const enabled = data.autobadge !== false;
    const hasBadge = !!data.badge?.buffer;
    const sizeKb = hasBadge
      ? (Buffer.from(data.badge.buffer, "base64").length / 1024).toFixed(1)
      : 0;
    await react("✅");
    return m.reply(
      `✨ *sᴛᴀᴛᴜs ʙᴀᴅɢᴇ*\n\n` +
        `> Auto React: *${enabled ? "ON ✅" : "OFF ❌"}*\n` +
        `> Badge: *${hasBadge ? `ada (${sizeKb} KB${data.badge.isAnimated ? ", animasi" : ""})` : "belum diset"}*\n` +
        (hasBadge && data.badge.updatedAt ? `> Diperbarui: _${data.badge.updatedAt}_\n` : "") +
        `\n*ᴄᴀʀᴀ ᴘᴀᴋᴀɪ:*\n` +
        `> \`${pfx}badge on\` — reply stiker buat set badge`
    );
  }

  if (action === "off") {
    data.autobadge = false;
    writeBadgeData(data);
    await react("✅");
    return m.reply(
      `❌ *ᴀᴜᴛᴏ ʀᴇᴀᴄᴛ sᴛɪᴋᴇʀ ᴍᴀᴛɪ*\n\n> Badge tetap tersimpan, kirim \`${pfx}badge on\` buat nyalain lagi.`
    );
  }

  const sticker = await extractSticker(m);
  if (!sticker) {
    if (data.badge?.buffer) {
      data.autobadge = true;
      writeBadgeData(data);
      await react("✅");
      return m.reply(`✅ *ᴀᴜᴛᴏ ʀᴇᴀᴄᴛ sᴛɪᴋᴇʀ ᴏɴ*\n\n> Pakai badge yang sudah tersimpan.`);
    }
    await react("❌");
    return m.reply(`❌ *sᴛɪᴋᴇʀ ɢᴀᴋ ᴋᴇᴅᴇᴛᴇᴋsɪ*\n\n> Reply sebuah stiker dengan \`${pfx}badge on\`.`);
  }

  try {
    data.badge = {
      buffer: sticker.buffer.toString("base64"),
      isAnimated: sticker.isAnimated,
      updatedAt: new Date().toISOString(),
    };
    data.autobadge = true;
    writeBadgeData(data);

    await react("✅");
    return m.reply(
      `✅ *ʙᴀᴅɢᴇ ᴛᴇʀsɪᴍᴘᴀɴ & ᴀᴜᴛᴏ ʀᴇᴀᴄᴛ ᴏɴ*\n\n` +
        `> Ukuran: *${(sticker.buffer.length / 1024).toFixed(1)} KB*\n` +
        `> Tipe: *${sticker.isAnimated ? "stiker animasi" : "stiker statis"}*\n` +
        `> Sekarang bot auto react pesan pakai stiker ini.`
    );
  } catch (e) {
    await react("❌");
    return m.reply(`❌ *ɢᴀɢᴀʟ sɪᴍᴘᴀɴ ʙᴀᴅɢᴇ*\n\n> \`${e.message}\``);
  }
}

export { pluginConfig as config, handler };
export default { config: pluginConfig, handler };
