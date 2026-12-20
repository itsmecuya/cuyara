import { getAutoStorySettings, setAutoStorySettings, autoStoryMessages } from "../../src/lib/features/auto-story.js";

const pluginConfig = {
  name: "autostory",
  alias: ["storyconfig", "autoreadstory"],
  category: "owner",
  description: "Mengatur auto-read, auto-like, dan unduhan status WhatsApp",
  usage: ".autostory <status|on|off|fitur on/off|daftar add/del nomor|lang id/en>",
  example: ".autostory autolike on",
  isOwner: true,
  isPrivate: true,
  cooldown: 2,
  energi: 0,
  isEnabled: true,
};

async function handler(m, { db }) {
  const state = getAutoStorySettings(db);
  const [action, value, extra] = m.args || [];
  const locale = autoStoryMessages[state.language] || autoStoryMessages.id;
  if (!action || action === "status") {
    return m.reply(`📖 *Auto Story*\n\n• Auto-read: ${state.autoReadStatus ? "ON" : "OFF"}\n• Auto-like: ${state.autoLikeStatus ? "ON" : "OFF"}\n• Unduh media: ${state.downloadMediaStatus ? "ON" : "OFF"}\n• Blacklist: ${state.blacklist.length}\n• Whitelist: ${state.whitelist.length}\n\n${locale.help}`);
  }
  if (action === "on" || action === "off") {
    setAutoStorySettings(db, { autoReadStatus: action === "on" });
  } else if (["autoread", "autolike", "download"].includes(action) && ["on", "off"].includes(value)) {
    const key = { autoread: "autoReadStatus", autolike: "autoLikeStatus", download: "downloadMediaStatus" }[action];
    setAutoStorySettings(db, { [key]: value === "on" });
  } else if (["blacklist", "whitelist"].includes(action) && ["add", "del"].includes(value) && /^\d{6,20}$/.test(extra || "")) {
    const list = [...new Set(state[action])];
    const next = value === "add" ? [...list, extra] : list.filter((number) => number !== extra);
    setAutoStorySettings(db, { [action]: next });
  } else if (action === "lang" && ["id", "en"].includes(value)) {
    setAutoStorySettings(db, { language: value });
  } else {
    return m.reply(locale.help);
  }
  return m.reply((autoStoryMessages[getAutoStorySettings(db).language] || autoStoryMessages.id).updated);
}

export { pluginConfig as config, handler };
