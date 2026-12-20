import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import pino from "pino";
import {
  downloadMediaMessage,
  getContentType,
  normalizeMessageContent,
} from "@rexxhayanasi/elaina-baileys";
import config from "../../../config.js";
import { getPlugin } from "../core/plugins.js";
import { getDatabase } from "../data/database.js";
import { chat as geminiChat } from "../../scraper/gemini.js";

const root = path.resolve("plugins/utama");
const storage = path.resolve("storage/botcuya-story");
fs.mkdirSync(storage, { recursive: true });
const require = createRequire(path.join(root, "lib", "package.json"));
const { createHost } = require("./host.js");
const { createCrypto } = require("./crypto.js");
const { createPriority } = require("./priority.js");
const { createAntiDelete } = require("./antidelete.cjs");
const statePath = path.join(storage, "config.json");
const initialState = {
  timezone: "Asia/Jakarta",
  language: "id",
  routes: {},
  routeNames: {},
  featureFlags: {},
};
let savedState;
let host;
const attached = new WeakSet();
const diagnostics = { edit: { seen: 0, sent: 0, noCache: 0 }, viewOnce: {} };

function getConfig() {
  if (savedState) return savedState;
  try {
    savedState = { ...initialState, ...JSON.parse(fs.readFileSync(statePath, "utf8")) };
  } catch {
    savedState = { ...initialState };
  }
  return savedState;
}

function updateConfig(key, value) {
  const next = getConfig();
  next[key] = value;
  fs.mkdirSync(storage, { recursive: true });
  fs.writeFileSync(statePath, JSON.stringify(next, null, 2));
}

function getOwnerNumber(sock) {
  return String(sock?.user?.id || "").split("@")[0].split(":")[0];
}

function getContacts() {
  const saved = getDatabase().setting("contacts") || {};
  return Object.fromEntries(Object.entries(saved).map(([jid, value]) => [
    jid.split("@")[0].split(":")[0],
    { ...value, name: value?.name || value?.notify || "" },
  ]));
}

const ai = {
  ready: () => true,
  async chat(instruction, message, options = {}) {
    const result = await geminiChat({
      instruction: `${instruction}\n\nTemperature: ${options.temperature ?? 0}. Max output tokens: ${options.maxTokens ?? 900}.`,
      message,
    });
    return result.text;
  },
  async transcribe() {
    throw new Error("Transkripsi belum tersedia: BOTCUYA-story tidak menyertakan lib/ai.js atau backend transkripsi.");
  },
};

const antiDelete = createAntiDelete({
  downloadMediaMessage,
  normalizeMessageContent,
  getContentType,
  pino,
  logCuy: (message) => console.info(`[CUYARA] ${message}`),
  t(key, ...args) {
    const english = host?.api.lang() === "en";
    const [value] = args;
    const text = {
      unknown: english ? "Unknown" : "Tidak diketahui",
      antiDeleteHeader: ({ name, num, chat, sentAt, deletedAt }) => english
        ? `*Deleted Message Detected*\n\nSender: *${name}* (${num})\nChat: ${chat}\nSent: ${sentAt}\nDeleted: ${deletedAt}`
        : `*Pesan Dihapus Terdeteksi*\n\nPengirim: *${name}* (${num})\nChat: ${chat}\nDikirim: ${sentAt}\nDihapus: ${deletedAt}`,
      antiDeleteChatPrivate: english ? "Private chat" : "Chat pribadi",
      antiDeleteChatGroup: (group) => english ? `Group *${group}*` : `Grup *${group}*`,
      antiDeleteText: (body) => english ? `\n\nMessage:\n${body}` : `\n\nIsi pesan:\n${body}`,
      antiDeleteKinds: english
        ? { image: "image", video: "video", audio: "audio", document: "document", sticker: "sticker" }
        : { image: "gambar", video: "video", audio: "audio", document: "dokumen", sticker: "stiker" },
      antiDeleteMediaLost: (kind, reason) => english
        ? `\n\n(${kind} could not be restored: ${reason})`
        : `\n\n(${kind} tidak bisa dipulihkan: ${reason === "toobig" ? "ukurannya melebihi batas simpan" : reason === "evicted" ? "sudah dibersihkan dari cache karena penyimpanan penuh" : "gagal diunduh saat pesan masuk"})`,
      antiDeleteLog: (name, num) => english
        ? `${name} (${num}) deleted a message; it was sent to your chat.`
        : `${name} (${num}) menghapus pesan, isinya sudah dikirim ke chat kamu.`,
      antiDeleteUnknownLog: english
        ? "A deleted message was not in cache (sent before the bot/feature was active, or expired)."
        : "Ada pesan yang dihapus tapi tidak ada di cache (dikirim sebelum bot/fitur aktif, atau sudah kedaluwarsa).",
    }[key];
    return typeof text === "function" ? text(...args) : text ?? key;
  },
  baseDir: storage,
  cry: createCrypto(storage),
  isEnabled: () => host?.isOn("antidelete") ?? true,
  isTracking: () => (host?.isOn("antidelete") ?? true) || !!host?.isOn("antiedit"),
  getDest: () => host?.router.dest("antidelete") || `${getOwnerNumber(host?.api.sock())}@s.whatsapp.net`,
  getOwnerNumber: () => getOwnerNumber(host?.api.sock()),
  isCensored: () => !!host?.isOn("sensornomor"),
  getContacts,
  formatTime: (ms) => host.api.util.fmtDate(ms, host.api.tz()),
});

host = createHost({
  baseDir: root,
  dataDir: storage,
  pluginDir: root,
  getConfig,
  updateConfig,
  getLang: () => getConfig().language || "id",
  logCuy: (message) => console.info(`[BOTCUYA-story] ${message}`),
  getOwnerNumber: () => getOwnerNumber(host.api.sock()),
  isCensored: () => !!config.sensorNomor,
  downloadMediaMessage,
  normalizeMessageContent,
  getContentType,
  pino,
  cry: createCrypto(storage),
  antiDelete,
  postStatus: (sock, content, jids) => sock.sendMessage("status@broadcast", {
    ...(content.text ? { text: content.text } : {}),
    ...(content.image ? { image: content.image, caption: content.caption } : {}),
    ...(content.video ? { video: content.video, caption: content.caption } : {}),
    ...(content.audio ? { audio: content.audio, ptt: true } : {}),
    statusJidList: jids || [],
  }),
  getContactJids: () => Object.keys(getContacts()).map((number) => `${number}@s.whatsapp.net`),
  getContacts,
  priority: createPriority({ getConfig, updateConfig }),
  diag: diagnostics,
  ai,
  shouldHandleCommand: (_message, command) => !!getPlugin(command.cmd),
});

export function attachBotCuyaStoryHost(sock) {
  if (!sock || attached.has(sock)) return;
  attached.add(sock);
  antiDelete.attach(sock);
  host.attach(sock);
}

export function emitBotCuyaStoryStatus(story) {
  return host.emit("onStory", story);
}

export function getBotCuyaStoryControls() {
  const flags = getConfig().featureFlags || {};
  return {
    enabled: host?.isOn("storywatcher") ?? true,
    silent: host?.isOn("silent") ?? true,
    autoLike: Object.hasOwn(flags, "like") ? !!flags.like : undefined,
  };
}
