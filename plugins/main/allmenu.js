/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { getThumb, getJpegThumb } from "../../src/lib/core/media.js";
import fs from "fs";
import sharp from "sharp";
import { convertToVoiceNote } from "../../src/lib/core/vn-audio.js";
import { prepareWAMessageMedia, generateWAMessageFromContent } from "@rexxhayanasi/elaina-baileys";
import config from "../../config.js";
import { getTimeGreeting } from "../../src/lib/core/formatter.js";
import {
  getCommandsByCategory,
  getCategories,
  getPlugin,
} from "../../src/lib/core/plugins.js";
import { getCasesByCategory, getCaseCount } from "../../src/case/elysia.js";

const pluginConfig = {
  name: "allmenu",
  alias: ["fullmenu", "am", "allcommand", "semua"],
  category: "main",
  description: "Menampilkan semua fitur bot dengan tampilan ringkas dan rapi",
  usage: ".allmenu [kategori]",
  example: ".allmenu ai",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 0,
  isEnabled: true,
};

const CATEGORY_EMOJIS = {
  owner: "👑",
  rpg: "⚔️",
  crypto: "🪙",
  saham: "📈",
  rich: "🕹️",
  stalker: "🔎",
  roleplay: "🎭",
  tebak: "🧩",
  vercel: "▲",
  audiofx: "🎚️",
  devtools: "💻",
  islami: "🕌",
  primbon: "🔮",
  edukasi: "📚",
  quotes: "💬",
  kalkulator: "🧮",
  store: "🛒",
  audio: "🎧",
  maker: "🎨",
  channel: "📢",
  clan: "🏰",
  pushkontak: "📲",
  main: "🏠",
  utility: "🔧",
  tools: "🛠️",
  fun: "🎮",
  game: "🎯",
  download: "📥",
  downloader: "📥",
  search: "🔍",
  sticker: "🖼️",
  media: "🎬",
  ai: "🤖",
  group: "👥",
  religi: "☪️",
  islamic: "🕌",
  info: "ℹ️",
  cek: "🔮",
  menfess: "💌",
  user: "📊",
  canvas: "🎨",
  random: "🎲",
  premium: "💎",
  ephoto: "🖌️",
  jpm: "📨",
  pushkontak: "📨",
  store: "🛍️",
  convert: "🔄",
  vps: "☁️",
  linode: "☁️",
  primbon: "🔮",
  tts: "🗣️",
  anime: "🍥",
  berita: "📰",
};

const CATEGORY_ORDER = [
  "main", "utility", "tools", "ai", "download", "search", "media",
  "sticker", "game",
    "rich", "fun", "group", "religi", "economy", "canvas",
  "random", "convert", "info", "cek", "menfess", "user", "premium", "store",
  "ephoto", "jpm", "pushkontak", "vps", "linode", "primbon", "tts",
  "anime", "berita", "owner",
];

function getModeFilter(m, botMode) {
  const modeConfig = {
    md: { allowed: null, excluded: ["panel", "otp"] },
    store: { allowed: ["main", "group", "sticker", "owner", "store"], excluded: [] },
    pushkontak: { allowed: ["main", "group", "sticker", "owner", "pushkontak"], excluded: [] },
    all: { allowed: null, excluded: [] },
  };

  const current = modeConfig[botMode] || modeConfig.md;
  return (category) => {
    const cat = category.toLowerCase();
    if (cat === "owner" && !m.isOwner) return false;
    if (current.allowed && !current.allowed.includes(cat)) return false;
    if (current.excluded?.includes(cat)) return false;
    return true;
  };
}

function sortCategories(categories) {
  return [...categories].sort((a, b) => {
    const ai = CATEGORY_ORDER.indexOf(a.toLowerCase());
    const bi = CATEGORY_ORDER.indexOf(b.toLowerCase());
    return (ai < 0 ? 999 : ai) - (bi < 0 ? 999 : bi) || a.localeCompare(b);
  });
}

function normalizeCommands(commands) {
  return [...new Set((commands || []).map(String).filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

function formatCommandList(commands, prefix) {
  return commands.map((cmd) => `${prefix}${cmd}`);
}

function categoryBlock(category, commands, prefix) {
  const emoji = CATEGORY_EMOJIS[category.toLowerCase()] || "📋";
  const title = `${category.toUpperCase()} (${commands.length})`;
  const rows = formatCommandList(commands, prefix);
  let text = `✦「 ${emoji} ${title} 」\n`;
  for (const row of rows) text += `   ✧ ${row}\n`;
  return text.trimEnd();
}

function findRequestedCategory(input, categories) {
  if (!input) return null;
  const wanted = input.toLowerCase().replace(/[^a-z0-9_-]/g, "");
  return categories.find((cat) => cat.toLowerCase() === wanted) || null;
}

async function handler(m, { sock, config: botConfig, db }) {
  const prefix = botConfig.command?.prefix || ".";
  const groupData = m.isGroup ? db.getGroup(m.chat) || {} : {};
  const botMode = groupData.botMode || "md";
  const commandsByCategory = getCommandsByCategory();
  const casesByCategory = getCasesByCategory();
  const visible = getModeFilter(m, botMode);
  const categories = sortCategories(getCategories()).filter(visible);

  const requestedCategory = findRequestedCategory(m.args?.[0], categories);
  const sections = [];
  let totalCommands = 0;

  for (const category of categories) {
    if (requestedCategory && category !== requestedCategory) continue;

    const pluginCommands = normalizeCommands(commandsByCategory[category]);
    const caseCommands = normalizeCommands(casesByCategory[category]);
    const commands = normalizeCommands([...pluginCommands, ...caseCommands]);
    if (!commands.length) continue;

    totalCommands += commands.length;
    sections.push(categoryBlock(category, commands, prefix));
  }

  if (m.args?.[0] && !requestedCategory) {
    const available = categories.map((cat) => cat).join(", ");
    return m.reply(
      `❌ *KATEGORI TIDAK DITEMUKAN*\n\n` +
      `Gunakan *${prefix}allmenu* untuk semua fitur.\n` +
      `Atau *${prefix}allmenu ai* untuk melihat satu kategori.\n\n` +
      `Kategori: ${available}`,
    );
  }

  if (!sections.length) {
    return m.reply("⚠️ *Belum ada fitur yang tersedia pada mode ini.*");
  }

  const user = db.getUser(m.sender) || {};
  const botName = botConfig.bot?.name || "CUYARA Automation";
  const version = botConfig.bot?.version || "1.0.0";
  const greeting = getTimeGreeting();
  const role = m.isOwner ? "Owner" : m.isPremium ? "Premium" : "Member";
  const caseCount = getCaseCount();
  const title = requestedCategory
    ? `${CATEGORY_EMOJIS[requestedCategory.toLowerCase()] || "▪"} ${requestedCategory.toUpperCase()}`
    : "ALL MENU";

  const ownerNameFallback = botConfig.owner?.name || botConfig.bot?.developer || "@ITSME.CUYA";
  const statusEmojiFallback = m.isOwner ? "👑" : m.isPremium ? "💎" : "🆓";
  const remainingFallback = m.isOwner || m.isPremium ? "∞" : (user.energi ?? 0);
  let text = `ɪ ᴀᴍ CUYARA ʏᴏᴜʀ ᴘᴇʀꜱᴏɴᴀʟ ᴀᴜᴛᴏᴍᴀᴛᴇᴅ ᴀꜱꜱɪꜱᴛᴀɴᴛ ᴏɴ ᴡʜᴀᴛꜱᴀᴘᴘ, ʜᴇʀᴇ ᴛᴏ ʜᴇʟᴘ ʏᴏᴜ ᴡɪᴛʜ ᴄᴏᴍᴍᴀɴᴅꜱ, ᴛᴏᴏʟꜱ, ᴀɴᴅ ᴀʟʟ ᴛʜᴇ ꜰᴇᴀᴛᴜʀᴇꜱ ᴀᴠᴀɪʟᴀʙʟᴇ ɪɴ ᴛʜɪꜱ ʙᴏᴛ.\n\n`;
  text += `—–·「 PROFILE 」·–—\n`;
  text += `   ✧ Username : ${m.pushName || "User"}\n`;
  text += `   ✧ Status   : ${statusEmojiFallback} ${role}\n`;
  text += `   ✧ Limit    : ${remainingFallback}\n\n`;
  text += `—–·「 SYSTEM 」·–—\n`;
  text += `   ✧ Bot Name      : ${botName}\n`;
  text += `   ✧ Owner         : ${ownerNameFallback}\n`;
  text += `   ✧ Version       : v${version}\n`;
  text += `   ✧ Total Feature : ${totalCommands}\n\n`;
  text += sections.join("\n\n");
  text += `\n\n Enjoy the bot's features`;

  // Gaya All Menu disamakan dengan uji.zip: pesan daftar panjang
  // dengan satu tombol lebar "☰ Menu" untuk membuka pilihan kategori.
  try {
    const thumbnail8 = await getJpegThumb("allmenu", { width: 300, height: 170 });

    const categoryRows8 = categories.map((category) => {
      const categoryCommands = normalizeCommands([
        ...(commandsByCategory[category] || []),
        ...(casesByCategory[category] || []),
      ]);
      const emoji = CATEGORY_EMOJIS[category.toLowerCase()] || "▪";
      return {
        title: `${emoji} ${category.toUpperCase()}`,
        description: `${categoryCommands.length} fitur tersedia`,
        id: `${prefix}allmenu ${category}`,
      };
    }).filter((row) => row.description !== "0 fitur tersedia");

    const categorySections8 = [];
    const chunkSize8 = 10;
    for (let i = 0; i < categoryRows8.length; i += chunkSize8) {
      categorySections8.push({
        title: i === 0 ? "📋 PILIH KATEGORI" : `📋 KATEGORI LANJUTAN ${Math.floor(i / chunkSize8) + 1}`,
        rows: categoryRows8.slice(i, i + chunkSize8),
      });
    }
    const paramsJson8 = JSON.stringify({ title: "☰ Menu", sections: categorySections8 });

    const now8 = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Makassar" }));
    const time8 = `${String(now8.getHours()).padStart(2, "0")}.${String(now8.getMinutes()).padStart(2, "0")}`;
    const messageTime8 = m.messageTimestamp ? m.messageTimestamp * 1000 : Date.now();
    const ping8 = Math.max(1, Date.now() - messageTime8);
    const uptimeSeconds8 = Math.floor(process.uptime());
    const days8 = Math.floor(uptimeSeconds8 / 86400);
    const hours8 = Math.floor((uptimeSeconds8 % 86400) / 3600);
    const minutes8 = Math.floor((uptimeSeconds8 % 3600) / 60);
    const uptimeText8 = days8 ? `${days8} hari ${hours8} jam` : hours8 ? `${hours8} jam ${minutes8} menit` : `${minutes8} menit`;
    const ownerNumber8 = String(
      Array.isArray(botConfig.owner?.number)
        ? (botConfig.owner.number[0] || "")
        : (botConfig.owner?.number || ""),
    ).replace(/\D/g, "");

    const ownerName8 = botConfig.owner?.name || botConfig.bot?.developer || "@ITSME.CUYA";
    const statusEmoji8 = m.isOwner ? "👑" : m.isPremium ? "💎" : "🆓";
    const remaining8 = m.isOwner || m.isPremium ? "∞" : (user.energi ?? 0);
    const profileSystem8 = [
      "—–·「 PROFILE 」·–—",
      `   ✧ Username : ${m.pushName || "User"}`,
      `   ✧ Status   : ${statusEmoji8} ${role}`,
      `   ✧ Limit    : ${remaining8}`,
      "",
      "—–·「 SYSTEM 」·–—",
      `   ✧ Bot Name      : ${botName}`,
      `   ✧ Owner         : ${ownerName8}`,
      `   ✧ Version       : v${version}`,
      `   ✧ Total Feature : ${totalCommands}`,
      `   ✧ Time          : ${time8} WITA`,
      `   ✧ Active since  : ${uptimeText8}`,
      "",
    ].join("\n");
    const longList8 = `${profileSystem8}\n${sections.join("\n\n")}\n\n Enjoy the bot's features`;
    const saluranId8 = botConfig.saluran?.id || "120363432723285710@newsletter";
    const saluranName8 = botConfig.saluran?.name || botName;

    await sock.relayMessage(
      m.chat,
      {
        buttonsMessage: {
          buttons: [{
            buttonId: "pilihan_menu",
            buttonText: { displayText: "☰ Menu" },
            type: 1,
            nativeFlowInfo: {
              name: "single_select",
              paramsJson: paramsJson8,
            },
          }],
          locationMessage: {
            name: `──「 ${botName} 」──`,
            address: `⏱ ${uptimeText8} · ◷ ${time8} WITA · ⌁ ${ping8}ms`,
            ...(thumbnail8 ? { jpegThumbnail: thumbnail8 } : {}),
          },
          contentText: `ɪ ᴀᴍ CUYARA ʏᴏᴜʀ ᴘᴇʀꜱᴏɴᴀʟ ᴀᴜᴛᴏᴍᴀᴛᴇᴅ ᴀꜱꜱɪꜱᴛᴀɴᴛ ᴏɴ ᴡʜᴀᴛꜱᴀᴘᴘ, ʜᴇʀᴇ ᴛᴏ ʜᴇʟᴘ ʏᴏᴜ ᴡɪᴛʜ ᴄᴏᴍᴍᴀɴᴅꜱ, ᴛᴏᴏʟꜱ, ᴀɴᴅ ᴀʟʟ ᴛʜᴇ ꜰᴇᴀᴛᴜʀᴇꜱ ᴀᴠᴀɪʟᴀʙʟᴇ ɪɴ ᴛʜɪꜱ ʙᴏᴛ.`,
          footerText: longList8,
          contextInfo: {
            mentionedJid: [m.sender],
            forwardingScore: 777,
            isForwarded: true,
            forwardedNewsletterMessageInfo: {
              newsletterJid: saluranId8,
              newsletterName: saluranName8,
              serverMessageId: 127,
            },
          },
          headerType: 6,
          messageContextInfo: {
            deviceListMetadata: {},
            deviceListMetadataVersion: 2,
          },
        },
      },
      {},
    );

  } catch (error) {
    console.error("[AllMenu] Error:", error);
    await m.reply(text);
  }
}

export { pluginConfig as config, handler };
