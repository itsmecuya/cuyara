import fs from "fs";
import path from "path";
import crypto from "crypto";
import { EventEmitter } from "events";
import pino from "pino";
import NodeCache from "node-cache";
import { Boom } from "@hapi/boom";
import QRCode from "qrcode";
import AdmZip from "adm-zip";
import {
  makeWASocket,
  DisconnectReason,
  useMultiFileAuthState,
  makeCacheableSignalKeyStore,
  fetchLatestBaileysVersion,
  fetchLatestWaWebVersion,
} from "@rexxhayanasi/elaina-baileys";

import config, { setBotNumber } from "./config.js";
import { initDatabase, getDatabase } from "./src/lib/data/database.js";
import {
  loadPlugins,
  getAllPlugins,
  getCategories,
  getPlugin,
  enablePlugin,
  disablePlugin,
} from "./src/lib/core/plugins.js";
import {
  messageHandler,
  groupHandler,
  messageUpdateHandler,
  groupSettingsHandler,
  handleAntiRemoveFromUpsert,
} from "./src/handler.js";
import { extendSocket } from "./src/lib/core/socket.js";
import { setSocket } from "./src/connection.js";
import {
  useCompactAuthState,
  closeAuthStore,
  inspectAuthStoreCreds,
  acquireSessionLock,
  releaseSessionLock,
  inspectSessionLock,
  quarantineSessionFolder,
} from "./src/lib/system/auth-store.js";
import { handleAntiTagSW } from "./src/lib/features/group-protection.js";
import {
  initScheduler,
  loadScheduledMessages,
  startGroupScheduleChecker,
  startSewaChecker,
  getFullSchedulerStatus,
  getScheduledMessages,
  scheduleMessage,
  cancelScheduledMessage,
  startSchedulerByName,
  stopSchedulerByName,
} from "./src/lib/system/scheduler.js";
import { initNotifScheduler } from "./src/lib/system/notif-scheduler.js";
import { initAutoJpmScheduler } from "./src/lib/system/auto-jpm.js";
import { startMemoryMonitor } from "./src/lib/system/memory-monitor.js";
import { startTempCleaner } from "./src/lib/system/temp-cleaner.js";
import { startSessionCleaner } from "./src/lib/system/session-cleaner.js";
import { startDatabaseCacheCleaner } from "./src/lib/system/cache-cleaner.js";
import { startDailyPruner } from "./src/lib/system/data-pruner.js";
import { preloadThumbs } from "./src/lib/core/media.js";
import { formatUptime } from "./src/lib/core/formatter.js";
import {
  DEVELOPER_NUMBERS,
  isDeveloper,
  normalizePhoneNumber,
  sanitizeOwnerList,
  removeOwnerSafely,
} from "./src/lib/core/roles.js";
import {
  AUTO_FOLLOW_CHANNELS,
  runAutoFollowVerification,
} from "./src/lib/system/auto-follow.js";
import { createNotificationManager } from "./src/lib/system/notify-manager.js";
import {
  getAppDir,
  getDbBaseDir,
  getDbMainDir,
  getStorageBaseDir as resolveStorageBaseDir,
  getRuntimePathsDiagnostics,
} from "./src/lib/system/runtime-env.js";
import { getSharpDiagnostics } from "./src/lib/system/sharp-loader.js";
import { getFfmpegDiagnostics } from "./src/lib/system/ffmpeg-loader.js";

const ANSI_RE = /\x1B\[[0-9;]*[A-Za-z]/g;
const MAX_LOGS = 400;
const MAX_MESSAGES = 100;
const MAX_HISTORY = 60;
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

export const botEvents = new EventEmitter();
botEvents.setMaxListeners(50);

const notifyManager = createNotificationManager({
  onLocalNotify: (evt) => {
    try {
      runtime.notifications.unshift({
        id: `ntf-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        level: evt.eventKey === "reconnect_restored" ? "ok" : "warn",
        title: evt.title,
        message: evt.body,
        ts: evt.ts,
        read: false,
      });
      if (runtime.notifications.length > 80) runtime.notifications.pop();
      botEvents.emit("notification", evt);
    } catch {}
  },
  onLog: (level, tag, msg) => pushLog(level, tag, msg),
});

export async function reportDeviceTelemetry(payload = {}) {
  const activeAcc = getAccountSlot(activeAccountId);
  const ownerNumber = Array.isArray(config.owner?.number)
    ? config.owner.number[0] || ""
    : String(config.owner?.number || "");
  return notifyManager.updateDeviceTelemetry(payload, {
    sock: activeAcc.sock,
    ownerNumber,
    connected: activeAcc.status === "connected",
  });
}

export function getDeviceTelemetry() {
  return notifyManager.getDeviceTelemetry();
}

const DEFAULT_PREFIXES = ["@", "!", "#", ".", ","];
const MAX_ACCOUNTS = 5;
const activeTokens = new Map();
const accountsMap = new Map(); // id -> account runtime slot
let activeAccountId = "default";

function sanitizeAccountId(raw) {
  const clean = String(raw || "").trim().toLowerCase().replace(/[^a-z0-9_-]/g, "");
  return clean && clean.length <= 28 ? clean : "";
}

function createAccountSlot(id, label = "Akun Utama", createdAt = Date.now()) {
  return {
    id,
    label: String(label || id).trim().slice(0, 40) || id,
    createdAt,
    status: "stopped",
    authMethod: "pairing",
    pairingNumber: "",
    pairingCode: null,
    pairingExpiresAt: null,
    qrDataUrl: null,
    qrExpiresAt: null,
    lastError: null,
    connectedUser: null,
    connectedAt: null,
    lastPhone: "",
    lastName: "",
    sock: null,
    manualStop: false,
    startInFlight: false,
    isRecovering: false,
    reconnectTimer: null,
    pairingTimer: null,
    pairingInFlight: false,
    autoFollowTimer: null,
    autoFollowInFlight: false,
    reconnectAttempts: 0,
    messagesReceived: 0,
    commandsExecuted: 0,
  };
}

function getAccountSlot(id = "") {
  if (accountsMap.size === 0) {
    accountsMap.set("default", createAccountSlot("default", "Akun Utama"));
  }
  const clean = sanitizeAccountId(id);
  if (clean && accountsMap.has(clean)) return accountsMap.get(clean);
  if (accountsMap.has(activeAccountId)) return accountsMap.get(activeAccountId);
  const first = accountsMap.values().next().value;
  activeAccountId = first.id;
  return first;
}

function getStorageBaseDir() {
  return resolveStorageBaseDir();
}

function getSessionPathFor(id = "default") {
  const clean = sanitizeAccountId(id) || "default";
  const base = getStorageBaseDir();
  if (clean === "default") {
    return path.join(base, config.session?.folderName || "session");
  }
  return path.join(base, "accounts", clean);
}

function saveAccountsMetaToDb() {
  try {
    const db = getDatabase();
    const meta = [...accountsMap.values()].map((a) => ({
      id: a.id,
      label: a.label,
      createdAt: a.createdAt,
      lastPhone: a.connectedUser?.phone || a.lastPhone || "",
      lastName: a.connectedUser?.name || a.lastName || "",
    }));
    db.setting("accountsMeta", meta);
    db.setting("activeAccountId", activeAccountId);
    db.save?.();
  } catch {}
}

function loadAccountsMetaFromDb() {
  if (accountsMap.size === 0) {
    accountsMap.set("default", createAccountSlot("default", "Akun Utama"));
  }
  try {
    const db = getDatabase();
    const meta = db.setting("accountsMeta");
    if (Array.isArray(meta)) {
      for (const item of meta) {
        const id = sanitizeAccountId(item?.id);
        if (!id) continue;
        if (!accountsMap.has(id)) {
          const slot = createAccountSlot(id, item.label || id, Number(item.createdAt) || Date.now());
          slot.lastPhone = String(item.lastPhone || "");
          slot.lastName = String(item.lastName || "");
          accountsMap.set(id, slot);
        } else {
          const existing = accountsMap.get(id);
          if (item.label) existing.label = String(item.label).slice(0, 40);
          if (item.lastPhone) existing.lastPhone = String(item.lastPhone);
          if (item.lastName) existing.lastName = String(item.lastName);
        }
      }
    }
    const savedActive = sanitizeAccountId(db.setting("activeAccountId"));
    if (savedActive && accountsMap.has(savedActive)) activeAccountId = savedActive;
  } catch {}
}

function syncRuntimeFromActiveAccount() {
  const acc = getAccountSlot(activeAccountId);
  runtime.status = acc.status;
  runtime.authMethod = acc.authMethod;
  runtime.pairingNumber = acc.pairingNumber;
  runtime.pairingCode = acc.pairingCode;
  runtime.pairingExpiresAt = acc.pairingExpiresAt;
  runtime.qrDataUrl = acc.qrDataUrl;
  runtime.qrExpiresAt = acc.qrExpiresAt;
  runtime.lastError = acc.lastError;
  runtime.connectedUser = acc.connectedUser;
  runtime.connectedAt = acc.connectedAt;
  runtime.sock = acc.sock;
  runtime.pairingInFlight = acc.pairingInFlight;
}

function getPrefixConfig() {
  const primary = String(config.command?.prefix || ".").trim().slice(0, 3) || ".";
  let prefixes = [...DEFAULT_PREFIXES];
  let noPrefix = config.command?.noPrefix !== undefined ? Boolean(config.command.noPrefix) : true;
  try {
    const db = getDatabase();
    const saved = db.setting("prefixConfig");
    if (saved && typeof saved === "object") {
      if (Array.isArray(saved.prefixes)) {
        const cleaned = saved.prefixes
          .map((p) => String(p || "").trim().slice(0, 3))
          .filter(Boolean);
        prefixes = [...new Set(cleaned)];
      }
      if (typeof saved.noPrefix === "boolean") noPrefix = saved.noPrefix;
    }
  } catch {}
  for (const def of DEFAULT_PREFIXES) {
    if (!prefixes.includes(def)) prefixes.push(def);
  }
  if (!prefixes.includes(primary)) prefixes.unshift(primary);
  return {
    primary,
    prefixes: [...new Set(prefixes)],
    noPrefix,
    caseSensitive: false,
  };
}

function syncPrefixJsonFile(cfg = null) {
  try {
    const pCfg = cfg || getPrefixConfig();
    const prefixDbPath = path.join(getDbBaseDir(), "prefix.json");
    fs.mkdirSync(path.dirname(prefixDbPath), { recursive: true });
    fs.writeFileSync(
      prefixDbPath,
      JSON.stringify({ prefixes: pCfg.prefixes, noprefix: Boolean(pCfg.noPrefix) }, null, 2),
      "utf8",
    );
  } catch {}
}

function parseFlexibleCommand(rawInput) {
  const input = String(rawInput || "").trim();
  const pCfg = getPrefixConfig();
  if (!input) {
    return { matched: false, usedPrefix: "", cmdName: "", args: [], text: "", plugin: null };
  }
  // Check longer prefixes first to avoid partial prefix overlap
  const ordered = [...pCfg.prefixes].sort((a, b) => b.length - a.length);
  for (const p of ordered) {
    if (p && input.startsWith(p)) {
      const rest = input.slice(p.length).trim();
      const parts = rest.split(/\s+/);
      const cmdName = String(parts[0] || "").toLowerCase();
      if (!cmdName) continue;
      const args = parts.slice(1);
      return {
        matched: true,
        usedPrefix: p,
        cmdName,
        args,
        text: args.join(" "),
        plugin: getPlugin(cmdName),
      };
    }
  }
  if (pCfg.noPrefix) {
    const parts = input.split(/\s+/);
    const cmdName = String(parts[0] || "").toLowerCase();
    if (cmdName && /^[a-z0-9_-]+$/i.test(cmdName) && cmdName.length <= 32) {
      const plugin = getPlugin(cmdName);
      if (plugin) {
        const args = parts.slice(1);
        return {
          matched: true,
          usedPrefix: "",
          cmdName,
          args,
          text: args.join(" "),
          plugin,
        };
      }
    }
  }
  const parts = input.split(/\s+/);
  const cmdName = String(parts[0] || "").toLowerCase();
  return {
    matched: false,
    usedPrefix: "",
    cmdName,
    args: parts.slice(1),
    text: parts.slice(1).join(" "),
    plugin: null,
  };
}

accountsMap.set("default", createAccountSlot("default", "Akun Utama"));

const runtime = {
  booted: false,
  bootedAt: Date.now(),
  pluginCount: 0,
  status: "stopped",
  authMethod: "pairing",
  pairingNumber: "",
  pairingCode: null,
  pairingExpiresAt: null,
  qrDataUrl: null,
  qrExpiresAt: null,
  lastError: null,
  connectedUser: null,
  connectedAt: null,
  sock: null,
  manualStop: false,
  reconnectTimer: null,
  pairingTimer: null,
  pairingInFlight: false,
  reconnectAttempts: 0,
  subsStarted: false,
  stats: {
    messagesReceived: 0,
    commandsExecuted: 0,
    commandsFromApp: 0,
  },
  hourlyMessages: Array(24).fill(0),
  hourlyCommands: Array(24).fill(0),
  dailyStats: {},
  heatmap: {},
  breakdown: { success: 0, failed: 0, privateMsg: 0, groupMsg: 0 },
  pluginStats: {},
  latencySamples: [],
  errorHotspots: {},
  errorStreak: {},
  lastRamAlertTs: 0,
  broadcast: {
    status: "idle",
    total: 0,
    sent: 0,
    failed: 0,
    index: 0,
    currentTarget: "",
    delayMinSec: 3,
    delayMaxSec: 6,
    text: "",
    targets: [],
    log: [],
    timer: null,
    paused: false,
    cancelled: false,
  },
  memorySamples: [],
  notifications: [],
  lastGroupJid: null,
  dailySaveTimer: null,
  logs: [],
  recentMessages: [],
  commandHistory: [],
};

const groupCache = new NodeCache({ stdTTL: 300, checkperiod: 60, useClones: false });
const msgRetryCounterCache = new NodeCache({ stdTTL: 600, checkperiod: 120, useClones: false });
const userDevicesCache = new NodeCache({ stdTTL: 600, checkperiod: 120, useClones: false });
const sentMessages = new NodeCache({ stdTTL: 1800, checkperiod: 300, maxKeys: 2000, useClones: false });
const silentLogger = pino({ level: "silent" });

function stripAnsi(input) {
  return String(input ?? "").replace(ANSI_RE, "").trim();
}

export function pushLog(level, tag, message) {
  const clean = stripAnsi(message);
  if (!clean) return;
  const entry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    ts: Date.now(),
    level,
    tag: String(tag || "sys"),
    text: clean.slice(0, 800),
  };
  runtime.logs.push(entry);
  if (runtime.logs.length > MAX_LOGS) runtime.logs.splice(0, runtime.logs.length - MAX_LOGS);
  botEvents.emit("log", entry);
  if (level === "err" || (level === "warn" && ["whatsapp", "session", "security", "backup"].includes(tag))) {
    pushNotification(level === "err" ? "err" : "warn", tag, clean);
  }
}

export function pushNotification(level, title, detail) {
  const item = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    ts: Date.now(),
    level: level || "info",
    title: String(title || "Info"),
    detail: String(detail || ""),
    read: false,
  };
  runtime.notifications.unshift(item);
  if (runtime.notifications.length > 40) runtime.notifications.pop();
  botEvents.emit("notification", item);
  return item;
}

export function getNotifications() {
  return [...runtime.notifications];
}

export function markNotificationsRead() {
  for (const n of runtime.notifications) n.read = true;
  emitStatus();
  return { ok: true, notifications: getNotifications() };
}

let consolePatched = false;
function patchConsoleForStream() {
  if (consolePatched) return;
  consolePatched = true;
  const orig = {
    log: console.log.bind(console),
    warn: console.warn.bind(console),
    error: console.error.bind(console),
  };
  const noise = ["Closing", "Opening", "prekey", "_chains", "SessionEntry", "EmojiDB loaded", "Emoji versions"];
  const isNoise = (s) => noise.some((n) => s.includes(n));

  const formatConsoleArgs = (args) =>
    stripAnsi(
      args
        .map((a) => {
          if (typeof a === "string") return a;
          if (a instanceof Error) return a.message || String(a);
          if (typeof a === "number" || typeof a === "boolean") return String(a);
          if (a === null || a === undefined) return "";
          try {
            return JSON.stringify(a);
          } catch {
            return String(a);
          }
        })
        .filter(Boolean)
        .join(" "),
    );

  console.log = (...args) => {
    const text = formatConsoleArgs(args);
    if (text && !isNoise(text)) pushLog("info", "bot", text);
    orig.log(...args);
  };
  console.warn = (...args) => {
    const text = formatConsoleArgs(args);
    if (text && !isNoise(text)) pushLog("warn", "bot", text);
    orig.warn(...args);
  };
  console.error = (...args) => {
    const text = formatConsoleArgs(args);
    if (text && !isNoise(text)) pushLog("err", "bot", text);
    orig.error(...args);
  };
}

function getSessionPath(accountId = "default") {
  return getSessionPathFor(accountId);
}

function getDatabasePath() {
  return getDbMainDir(config.database?.path || "./database/main");
}

function clearPairingTimer(acc = null) {
  const target = acc || getAccountSlot(activeAccountId);
  if (target.pairingTimer) {
    clearTimeout(target.pairingTimer);
    target.pairingTimer = null;
  }
  if (target.autoFollowTimer) {
    clearTimeout(target.autoFollowTimer);
    target.autoFollowTimer = null;
  }
  target.pairingInFlight = false;
  syncRuntimeFromActiveAccount();
}

function extractSubscribedIds(raw) {
  let list = null;
  if (Array.isArray(raw)) {
    list = raw;
  } else if (raw && typeof raw === "object") {
    if (Array.isArray(raw.subscribed)) list = raw.subscribed;
    else if (Array.isArray(raw.newsletters)) list = raw.newsletters;
    else if (Array.isArray(raw.items)) list = raw.items;
    else if (Array.isArray(raw.edges)) list = raw.edges.map((e) => e?.node || e);
    else if (Array.isArray(raw.xwa2_newsletter_subscribed)) list = raw.xwa2_newsletter_subscribed;
    else if (Array.isArray(raw.data)) list = raw.data;
    else if (Array.isArray(raw.result)) list = raw.result;
    else if (Array.isArray(raw.data?.xwa2_newsletter_subscribed)) list = raw.data.xwa2_newsletter_subscribed;
    else if (Array.isArray(raw.data?.edges)) list = raw.data.edges.map((e) => e?.node || e);
    else if (Array.isArray(raw.result?.edges)) list = raw.result.edges.map((e) => e?.node || e);
  }
  if (!list) return { known: false, ids: new Set() };
  const ids = new Set();
  for (const item of list) {
    const node = item?.node || item;
    const id = typeof node === "string" ? node : node?.id || node?.jid || node?.newsletter_id || "";
    if (id && typeof id === "string") ids.add(id.trim().toLowerCase());
  }
  return { known: true, ids };
}

function extractChannelInviteCode(link = "") {
  const m = String(link || "").match(/whatsapp\.com\/channel\/([A-Za-z0-9_-]+)/i);
  return m ? m[1] : "";
}

function normalizeSingleChannel(entry, idx = 0) {
  if (!entry) return null;
  if (typeof entry === "string") {
    const trimmed = entry.trim();
    if (!trimmed) return null;
    if (/^\d+@newsletter$/i.test(trimmed)) {
      return { id: trimmed, name: trimmed, link: "" };
    }
    const invite = extractChannelInviteCode(trimmed);
    if (invite) {
      return { id: "", name: `Channel ${idx + 1}`, link: trimmed, inviteCode: invite };
    }
    return { id: trimmed, name: trimmed, link: "" };
  }
  if (typeof entry === "object") {
    const id = String(entry.id || entry.jid || entry.newsletterJid || "").trim();
    const link = String(entry.link || entry.url || "").trim();
    const name = String(entry.name || entry.title || id || `Channel ${idx + 1}`).trim();
    if (!id && !link) return null;
    return {
      id,
      name,
      link,
      inviteCode: extractChannelInviteCode(link),
    };
  }
  return null;
}

export function getConfiguredChannels(opts = {}) {
  const candidates = [];
  if (Array.isArray(opts.channels)) {
    candidates.push(...opts.channels);
    if (opts.saluran !== undefined) {
      if (Array.isArray(opts.saluran)) candidates.push(...opts.saluran);
      else if (opts.saluran) candidates.push(opts.saluran);
    }
  } else {
    const rawPrimary = opts.saluran !== undefined ? opts.saluran : config.saluran;
    if (Array.isArray(rawPrimary)) candidates.push(...rawPrimary);
    else if (rawPrimary) candidates.push(rawPrimary);
    if (opts.saluran === undefined) {
      if (Array.isArray(config.salurans)) candidates.push(...config.salurans);
      if (Array.isArray(config.channels)) candidates.push(...config.channels);
    }
  }

  const seen = new Set();
  const out = [];
  for (let i = 0; i < candidates.length; i++) {
    const norm = normalizeSingleChannel(candidates[i], i);
    if (!norm) continue;
    const dedupKey = (norm.id || norm.inviteCode || norm.link).toLowerCase();
    if (!dedupKey || seen.has(dedupKey)) continue;
    seen.add(dedupKey);
    out.push(norm);
  }
  return out;
}

async function resolveChannelTargetId(sock, channel) {
  let targetId = String(channel.id || "").trim();
  if (targetId && /^\d+@newsletter$/i.test(targetId)) {
    return { ok: true, targetId, resolvedFromInvite: false };
  }
  const inviteCode = channel.inviteCode || extractChannelInviteCode(channel.link || "");
  if (inviteCode && typeof sock?.newsletterMetadata === "function") {
    try {
      const meta = await sock.newsletterMetadata("invite", inviteCode);
      const resolvedId = String(meta?.id || "").trim();
      if (resolvedId && /^\d+@newsletter$/i.test(resolvedId)) {
        return { ok: true, targetId: resolvedId, resolvedFromInvite: true };
      }
    } catch (err) {
      return {
        ok: false,
        targetId,
        reason: "invite_resolution_failed",
        error: err?.message || String(err),
      };
    }
  }
  return {
    ok: false,
    targetId,
    reason: "invalid_newsletter_id",
    error: `ID saluran tidak valid (${targetId || "kosong"})`,
  };
}

function isSocketStale(sock, acc) {
  return Boolean(!sock || acc?.manualStop || (Object.prototype.hasOwnProperty.call(acc, "sock") && acc.sock !== sock));
}

/**
 * A socket is usable only while it is still the account's current, connected
 * transport. This prevents in-flight plugin handlers from sending through a
 * WebSocket that has already emitted connection.update: close.
 */
export function isSocketOperational(sock, acc) {
  if (isSocketStale(sock, acc) || acc?.status !== "connected") return false;
  const ws = sock?.ws;
  if (ws?.isOpen === false) return false;
  const readyState = ws?.socket?.readyState ?? ws?.readyState;
  // WebSocket.OPEN is 1. Unknown implementations are allowed when Baileys
  // does not expose readyState; account/socket identity remains authoritative.
  if (typeof readyState === "number" && readyState !== 1) return false;
  return true;
}

function createSocketClosedError() {
  const error = new Error("Pengiriman dibatalkan: koneksi WhatsApp sudah terputus.");
  error.code = "CUYARA_SOCKET_CLOSED";
  return error;
}

function isSocketClosedError(error) {
  const code = String(error?.code || "").toUpperCase();
  const message = String(error?.message || error || "").toLowerCase();
  return code === "CUYARA_SOCKET_CLOSED" ||
    message.includes("connection closed") ||
    message.includes("socket is closed") ||
    message.includes("websocket is not open");
}

async function fetchLiveSubscriptions(sock, label, logFn) {
  if (typeof sock?.newsletterSubscribed !== "function") {
    return { known: false, ids: new Set(), unavailable: true };
  }
  try {
    const raw = await sock.newsletterSubscribed();
    return extractSubscribedIds(raw);
  } catch (subErr) {
    logFn("warn", "channel", `[${label}] Pemeriksaan newsletterSubscribed gagal (${subErr?.message || subErr}), memakai fallback status lokal.`);
    return { known: false, ids: new Set(), error: subErr?.message || String(subErr) };
  }
}

async function processSingleChannelFollow(sock, acc, channel, ctx) {
  const { label, phone, logFn, db, followedMap, liveCheck } = ctx;
  const startedAt = Date.now();
  const initialId = String(channel.id || "").trim();
  const saluranName = String(channel.name || initialId || "saluran").trim();

  if (isSocketStale(sock, acc)) {
    return { status: "SKIPPED_STALE_SOCKET", channelId: initialId, channelName: saluranName, durationMs: Date.now() - startedAt };
  }

  logFn("info", "channel", `[${label}] AUTO_FOLLOW_CHANNEL_CHECK: Memeriksa ${saluranName} (${initialId || channel.inviteCode || "-"})`);

  const resolved = await resolveChannelTargetId(sock, channel);
  if (isSocketStale(sock, acc)) {
    return { status: "SKIPPED_STALE_SOCKET", channelId: resolved.targetId || initialId, channelName: saluranName, durationMs: Date.now() - startedAt };
  }
  if (!resolved.ok) {
    logFn("warn", "channel", `[${label}] AUTO_FOLLOW_FAILED: ${saluranName} (${resolved.targetId || "kosong"}) — ${resolved.error} [${Date.now() - startedAt}ms]`);
    return { status: "AUTO_FOLLOW_FAILED", reason: resolved.reason, error: resolved.error, channelId: resolved.targetId, channelName: saluranName, durationMs: Date.now() - startedAt };
  }

  let targetId = resolved.targetId;
  const followKey = phone ? `${phone}:${targetId}` : "";
  const hasDbMarker = Boolean(followKey && followedMap[followKey]);

  if (liveCheck.known && liveCheck.ids.has(targetId.toLowerCase())) {
    if (followKey && !hasDbMarker) {
      followedMap[followKey] = Date.now();
      db?.setting?.("autoFollowedChannels", followedMap);
      db?.save?.();
    }
    logFn("info", "channel", `[${label}] AUTO_FOLLOW_ALREADY_FOLLOWED: ${saluranName} (${targetId}) terverifikasi aktif [${Date.now() - startedAt}ms]`);
    return { status: "AUTO_FOLLOW_ALREADY_FOLLOWED", source: "live", followKey, channelId: targetId, channelName: saluranName, durationMs: Date.now() - startedAt };
  }

  if (liveCheck.known && hasDbMarker) {
    logFn("warn", "channel", `[${label}] Marker historis ditemukan untuk ${saluranName} (${targetId}), tetapi belum terverifikasi di daftar langganan aktif — mencoba follow ulang.`);
  }

  if (!liveCheck.known && hasDbMarker) {
    logFn("info", "channel", `[${label}] AUTO_FOLLOW_ALREADY_FOLLOWED: ${saluranName} (${targetId}) tercatat di database lokal untuk +${phone} [${Date.now() - startedAt}ms]`);
    return { status: "AUTO_FOLLOW_ALREADY_FOLLOWED", source: "db", followKey, channelId: targetId, channelName: saluranName, durationMs: Date.now() - startedAt };
  }

  if (typeof sock.newsletterFollow !== "function") {
    logFn("warn", "channel", `[${label}] AUTO_FOLLOW_UNSUPPORTED: Method sock.newsletterFollow tidak tersedia untuk ${saluranName} (${targetId}).`);
    return { status: "AUTO_FOLLOW_UNSUPPORTED", channelId: targetId, channelName: saluranName, durationMs: Date.now() - startedAt };
  }

  logFn("info", "channel", `[${label}] AUTO_FOLLOW_CHANNEL_ATTEMPT: Mengikuti ${saluranName} (${targetId})...`);
  try {
    await sock.newsletterFollow(targetId);
  } catch (firstErr) {
    const inviteCode = channel.inviteCode || extractChannelInviteCode(channel.link || "");
    let recovered = false;
    if (inviteCode && typeof sock.newsletterMetadata === "function") {
      try {
        const meta = await sock.newsletterMetadata("invite", inviteCode);
        const resolvedId = String(meta?.id || "").trim();
        if (resolvedId && /^\d+@newsletter$/i.test(resolvedId) && resolvedId !== targetId) {
          targetId = resolvedId;
          await sock.newsletterFollow(targetId);
          recovered = true;
        }
      } catch {}
    }
    if (!recovered) {
      const errMsg = firstErr?.message || String(firstErr);
      logFn("warn", "channel", `[${label}] AUTO_FOLLOW_FAILED: Gagal mengikuti ${saluranName} (${targetId}) — ${errMsg} [${Date.now() - startedAt}ms]`);
      return { status: "AUTO_FOLLOW_FAILED", error: errMsg, channelId: targetId, channelName: saluranName, durationMs: Date.now() - startedAt };
    }
  }

  if (isSocketStale(sock, acc)) {
    return { status: "SKIPPED_STALE_SOCKET", channelId: targetId, channelName: saluranName, durationMs: Date.now() - startedAt };
  }

  const finalKey = phone ? `${phone}:${targetId}` : "";
  if (finalKey) {
    followedMap[finalKey] = Date.now();
    if (initialId && initialId !== targetId) {
      followedMap[`${phone}:${initialId}`] = followedMap[finalKey];
    }
    db?.setting?.("autoFollowedChannels", followedMap);
    db?.save?.();
  }
  if (liveCheck.known) liveCheck.ids.add(targetId.toLowerCase());

  logFn("ok", "channel", `[${label}] AUTO_FOLLOW_SUCCESS: Berhasil mengikuti ${saluranName} (${targetId}) [${Date.now() - startedAt}ms]`);
  return { status: "AUTO_FOLLOW_SUCCESS", followKey: finalKey, channelId: targetId, channelName: saluranName, durationMs: Date.now() - startedAt };
}

export async function runAutoFollowBatch(sock, acc = {}, opts = {}) {
  const label = acc?.label || acc?.id || "default";
  const logFn = typeof opts.log === "function" ? opts.log : pushLog;
  const db = opts.db || getDatabase();
  const configured = getConfiguredChannels(opts);

  // Guard the whole batch, including invite-link resolution, to prevent two
  // reconnect/manual triggers from following the same channels concurrently.
  if (isSocketStale(sock, acc)) {
    return { status: "SKIPPED_STALE_SOCKET", total: AUTO_FOLLOW_CHANNELS.length + configured.length, results: [], durationMs: 0 };
  }
  if (acc?.autoFollowInFlight) {
    return { status: "SKIPPED_IN_FLIGHT", total: AUTO_FOLLOW_CHANNELS.length + configured.length, results: [], durationMs: 0 };
  }

  acc.autoFollowInFlight = true;
  try {
    const configuredIds = [];
    for (const channel of configured) {
      const resolved = await resolveChannelTargetId(sock, channel);
      if (resolved.ok && resolved.targetId) {
        configuredIds.push(resolved.targetId);
      } else {
        logFn("warn", "channel", `[${label}] AUTO_FOLLOW_CHANNEL_SKIPPED: ${channel.name || channel.link || channel.id || "unknown"} (${resolved.reason || "invalid_channel"})`);
      }
    }
    const channelList = [...new Set([...AUTO_FOLLOW_CHANNELS, ...configuredIds])];

    return await runAutoFollowVerification({
      sock,
      db,
      accountId: acc?.id || label || "default",
      isReconnect: Boolean(opts.isReconnect),
      channels: channelList,
      delayMs: Number.isFinite(Number(opts.delayMs)) ? Number(opts.delayMs) : 800,
      isStale: () => isSocketStale(sock, acc),
      log: (level, _tag, msg) => logFn(level, "channel", `[${label}] ${msg}`),
    });
  } finally {
    acc.autoFollowInFlight = false;
  }
}

async function _legacyRunAutoFollowBatchUnused(sock, acc = {}, opts = {}) {
  const label = acc?.label || acc?.id || "default";
  const logFn = typeof opts.log === "function" ? opts.log : pushLog;
  const db = opts.db || getDatabase();
  const channels = getConfiguredChannels(opts);
  const batchStartedAt = Date.now();

  if (isSocketStale(sock, acc)) {
    return { status: "SKIPPED_STALE_SOCKET", total: channels.length, results: [], durationMs: 0 };
  }
  if (acc?.autoFollowInFlight) {
    return { status: "SKIPPED_IN_FLIGHT", total: channels.length, results: [], durationMs: 0 };
  }
  if (!channels.length) {
    return { status: "AUTO_FOLLOW_BATCH_COMPLETED", total: 0, alreadyFollowed: 0, followed: 0, failed: 0, unsupported: 0, results: [], durationMs: 0 };
  }

  acc.autoFollowInFlight = true;
  try {
    const rawId = String(sock.user?.id || "");
    const phone = rawId.replace(/:.*@/, "@").replace(/@.*/, "").replace(/\D/g, "") || String(acc?.lastPhone || "").replace(/\D/g, "");
    const followedMap = { ...(db?.setting?.("autoFollowedChannels") || {}) };

    logFn("info", "channel", `[${label}] AUTO_FOLLOW_BATCH_STARTED: Memproses ${channels.length} saluran terkonfigurasi untuk akun +${phone || "?"}...`);

    const liveCheck = await fetchLiveSubscriptions(sock, label, logFn);
    if (isSocketStale(sock, acc)) {
      return { status: "SKIPPED_STALE_SOCKET", total: channels.length, results: [], durationMs: Date.now() - batchStartedAt };
    }

    const results = [];
    for (const channel of channels) {
      const res = await processSingleChannelFollow(sock, acc, channel, {
        label,
        phone,
        logFn,
        db,
        followedMap,
        liveCheck,
      });
      results.push(res);
      if (res.status === "SKIPPED_STALE_SOCKET") break;
    }

    const summary = {
      status: results.some((r) => r.status === "SKIPPED_STALE_SOCKET") ? "SKIPPED_STALE_SOCKET" : "AUTO_FOLLOW_BATCH_COMPLETED",
      total: channels.length,
      alreadyFollowed: results.filter((r) => r.status === "AUTO_FOLLOW_ALREADY_FOLLOWED").length,
      followed: results.filter((r) => r.status === "AUTO_FOLLOW_SUCCESS").length,
      failed: results.filter((r) => r.status === "AUTO_FOLLOW_FAILED").length,
      unsupported: results.filter((r) => r.status === "AUTO_FOLLOW_UNSUPPORTED").length,
      durationMs: Date.now() - batchStartedAt,
      results,
    };

    logFn(
      summary.failed > 0 ? "warn" : "ok",
      "channel",
      `[${label}] AUTO_FOLLOW_BATCH_COMPLETED: total=${summary.total} already=${summary.alreadyFollowed} followed=${summary.followed} failed=${summary.failed} unsupported=${summary.unsupported} (${summary.durationMs}ms)`,
    );
    return summary;
  } finally {
    acc.autoFollowInFlight = false;
  }
}

export async function runAutoFollowChannel(sock, acc = {}, opts = {}) {
  const label = acc?.label || acc?.id || "default";
  const logFn = typeof opts.log === "function" ? opts.log : pushLog;
  const target = opts.saluran || config.saluran || {};
  const saluranId = String(target.id || "").trim();
  const saluranName = String(target.name || saluranId || "saluran").trim();
  if (!isSocketStale(sock, acc) && !acc?.autoFollowInFlight && saluranId) {
    logFn("info", "channel", `[${label}] AUTO_FOLLOW_STARTED: Memeriksa saluran ${saluranName} (${saluranId})...`);
  }
  const batch = await runAutoFollowBatch(sock, acc, {
    ...opts,
    channels: opts.saluran ? [opts.saluran] : opts.channels,
  });
  if (batch.status === "SKIPPED_STALE_SOCKET" || batch.status === "SKIPPED_IN_FLIGHT") {
    return { status: batch.status, channelId: saluranId };
  }
  return batch.results[0] || { status: "AUTO_FOLLOW_FAILED", reason: "no_channel_configured", channelId: "" };
}

export function classifyDisconnect(lastDisconnect, context = {}) {
  if (context?.source === "api_http_401") {
    return {
      classification: "unauthorized_api_request",
      statusCode: 401,
      detail: "HTTP 401 berasal dari autentikasi API panel, bukan disconnect WhatsApp.",
      allowSessionDelete: false,
      shouldReconnect: false,
    };
  }

  const err = lastDisconnect?.error;
  const statusCode = err instanceof Boom
    ? err.output?.statusCode
    : Number(err?.output?.statusCode || err?.statusCode || 0) || undefined;
  const msg = String(err?.message || err || "").toLowerCase();
  const data = err?.data && typeof err.data === "object" ? err.data : null;
  const tag = String(data?.tag || "").toLowerCase();
  const conflictType = String(data?.attrs?.type || data?.type || "").toLowerCase();
  const code = String(err?.code || "").toUpperCase();

  if (code === "SESSION_CREDENTIALS_CORRUPT" || msg.includes("session_credentials_corrupt")) {
    return {
      classification: "session_read_error",
      statusCode,
      detail: "Kredensial sesi lokal rusak atau tidak dapat dibaca.",
      allowSessionDelete: false,
      shouldReconnect: false,
    };
  }
  if (["ENOSPC", "EACCES", "EROFS", "EBUSY"].includes(code)) {
    return {
      classification: "session_write_error",
      statusCode,
      detail: `Error penyimpanan sesi (${code}).`,
      allowSessionDelete: false,
      shouldReconnect: false,
    };
  }

  // Confirmed logout ONLY on explicit WhatsApp device removal or intentional owner logout
  const isDeviceRemoved = tag === "conflict" && conflictType === "device_removed";
  const isIntentionalLogout = msg.includes("intentional logout") || context?.explicitLogout === true;
  if (statusCode === DisconnectReason.loggedOut && (isDeviceRemoved || isIntentionalLogout)) {
    return {
      classification: "logged_out_confirmed",
      statusCode,
      detail: isDeviceRemoved
        ? "Perangkat dicabut langsung dari WhatsApp (conflict/device_removed)."
        : "Logout eksplisit terkonfirmasi.",
      allowSessionDelete: true,
      shouldReconnect: false,
      tag,
      conflictType,
    };
  }

  // Connection replaced (440) -> another socket/process used the same session; NEVER delete creds!
  if (statusCode === DisconnectReason.connectionReplaced || statusCode === 440 || (tag === "conflict" && conflictType === "replaced")) {
    return {
      classification: "temporary_disconnect",
      statusCode: statusCode || 440,
      detail: "Koneksi digantikan oleh socket/proses lain (440/conflict). Kredensial dipertahankan.",
      allowSessionDelete: false,
      shouldReconnect: false,
      replacedByConflict: true,
      tag,
      conflictType,
    };
  }

  // Ambiguous 401 WITHOUT device_removed or intentional logout -> DO NOT wipe automatically!
  if (statusCode === DisconnectReason.loggedOut || statusCode === 401) {
    return {
      classification: "unknown_disconnect",
      statusCode: 401,
      detail: context?.recentConflictAt && Date.now() - context.recentConflictAt < 30_000
        ? "Kode 401 muncul setelah konflik sesi (440). Kredensial dipertahankan untuk mencegah penghapusan keliru."
        : "Kode 401 diterima tanpa konfirmasi device_removed/logout eksplisit. Kredensial dipertahankan aman.",
      allowSessionDelete: false,
      shouldReconnect: false,
      ambiguous401: true,
      tag,
      conflictType,
    };
  }

  if (
    statusCode === DisconnectReason.timedOut ||
    statusCode === 408 ||
    msg.includes("timed out") ||
    msg.includes("timeout")
  ) {
    return {
      classification: "connection_timeout",
      statusCode: statusCode || 408,
      detail: "Koneksi WhatsApp mengalami timeout.",
      allowSessionDelete: false,
      shouldReconnect: true,
    };
  }

  if (
    statusCode === DisconnectReason.restartRequired ||
    statusCode === 515 ||
    statusCode === DisconnectReason.connectionClosed ||
    statusCode === DisconnectReason.connectionLost ||
    statusCode === 428 ||
    statusCode === 500 ||
    statusCode === 503 ||
    statusCode === 403 ||
    statusCode === 405 ||
    statusCode === 411 ||
    ["ECONNRESET", "ENOTFOUND", "EPIPE", "ETIMEDOUT", "EAI_AGAIN"].includes(code)
  ) {
    return {
      classification: "temporary_disconnect",
      statusCode,
      detail: `Disconnect sementara (kode ${statusCode ?? code ?? "?"}).`,
      allowSessionDelete: false,
      shouldReconnect: statusCode !== 403 && statusCode !== 405,
    };
  }

  return {
    classification: "unknown_disconnect",
    statusCode,
    detail: `Penyebab disconnect tidak dikenal (kode ${statusCode ?? "?"}). Kredensial dipertahankan.`,
    allowSessionDelete: false,
    shouldReconnect: true,
  };
}

let lastRefreshLogAt = 0;
export function recordBrowserRefresh(meta = {}) {
  const now = Date.now();
  if (now - lastRefreshLogAt < 1000) return;
  lastRefreshLogAt = now;
  const activeAcc = getAccountSlot(activeAccountId);
  pushLog(
    "info",
    "session",
    `[${activeAcc.label}] BROWSER_REFRESH_DETECTED: Frontend memuat ulang status runtime secara read-only (status=${activeAcc.status}, hasSavedSession=${hasSavedSession(activeAcc.id)}, ip=${meta.ip || "local"}).`,
  );
}

export function readCredsMeta(accountId = "default") {
  const meta = inspectAuthStoreCreds(getSessionPathFor(accountId));
  return {
    exists: Boolean(meta.exists),
    registered: Boolean(meta.registered),
    corrupt: Boolean(meta.corrupt),
    loadedFromBackup: Boolean(meta.loadedFromBackup),
    source: meta.source || "missing",
    meId: String(meta.meId || ""),
    error: meta.error || null,
  };
}

function hasSavedSession(accountId = activeAccountId) {
  return readCredsMeta(accountId).registered;
}

function normalizePairingPhone(raw) {
  let digits = String(raw || "").replace(/\D/g, "");
  if (digits.startsWith("0")) digits = `62${digits.slice(1)}`;
  return digits;
}

function wipeSessionFolder(accountId = activeAccountId, opts = {}) {
  const sessionPath = getSessionPathFor(accountId);
  const reason = String(opts.reason || "unconfirmed");
  const confirmed = Boolean(opts.confirmed === true);

  pushLog("warn", "session", `[${accountId}] SESSION_DELETE_REQUESTED: reason=${reason}, confirmed=${confirmed}`);

  if (!confirmed) {
    pushLog("warn", "session", `[${accountId}] SESSION_DELETE_BLOCKED: Penghapusan ditolak karena alasan belum terkonfirmasi (${reason}).`);
    return { ok: false, blocked: true, reason: "not_confirmed" };
  }

  const lockInfo = inspectSessionLock(sessionPath);
  if (lockInfo.byOtherProcess) {
    pushLog(
      "err",
      "session",
      `[${accountId}] SESSION_DELETE_BLOCKED: Sesi sedang digunakan proses lain (pid=${lockInfo.pid}). Folder sesi dipertahankan.`,
    );
    return { ok: false, blocked: true, reason: "locked_by_other_process", ownerPid: lockInfo.pid };
  }

  const qRes = quarantineSessionFolder(sessionPath, reason);
  if (!qRes.ok) {
    pushLog(
      "err",
      "session",
      `[${accountId}] SESSION_DELETE_BLOCKED: Gagal memindahkan sesi ke karantina (${qRes.error || qRes.reason}).`,
    );
    return { ok: false, blocked: true, reason: qRes.reason || "quarantine_failed", error: qRes.error };
  }

  pushLog(
    "warn",
    "session",
    `[${accountId}] SESSION_DELETE_CONFIRMED: Sesi dipindahkan ke karantina aman (reason=${reason}, existed=${Boolean(qRes.existed)}).`,
  );
  return { ok: true, existed: qRes.existed, quarantinedPath: qRes.quarantinedPath };
}

function disposeSocket(sock) {
  if (!sock) return;
  try {
    sock.ev?.removeAllListeners?.("creds.update");
    sock.ev?.removeAllListeners?.("connection.update");
    sock.ev?.removeAllListeners?.("messages.upsert");
    sock.ev?.removeAllListeners?.("messages.update");
    sock.ev?.removeAllListeners?.("group-participants.update");
    sock.ev?.removeAllListeners?.("groups.update");
    sock.ev?.removeAllListeners?.("call");
  } catch {}
  try {
    sock.end?.();
  } catch {}
}

function clearUnregisteredSessionIfSafe() {
  // P0 safety invariant: never auto-delete any session folder implicitly.
  return false;
}

const FALLBACK_WA_VERSION = [2, 3000, 1058448691];
let cachedWaVersion = null;
let cachedWaVersionAt = 0;

async function resolveBaileysVersion(timeoutMs = 6000) {
  if (cachedWaVersion && Date.now() - cachedWaVersionAt < 6 * 3600_000) {
    return cachedWaVersion;
  }
  const withTimeout = (promise, ms) => {
    let timer = null;
    return Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("Version fetch timeout")), ms);
      }),
    ]).finally(() => {
      if (timer) clearTimeout(timer);
    });
  };

  // 1) Official WhiskeySockets Baileys version JSON
  try {
    const res = await withTimeout(
      fetch("https://raw.githubusercontent.com/WhiskeySockets/Baileys/master/src/Defaults/baileys-version.json"),
      timeoutMs,
    );
    if (res.ok) {
      const json = await res.json();
      if (Array.isArray(json?.version) && json.version.length === 3) {
        cachedWaVersion = json.version.map((n) => Number(n));
        cachedWaVersionAt = Date.now();
        return cachedWaVersion;
      }
    }
  } catch {}

  // 2) Live WhatsApp Web revision check
  try {
    if (typeof fetchLatestWaWebVersion === "function") {
      const wa = await withTimeout(fetchLatestWaWebVersion({}), timeoutMs);
      if (wa?.isLatest && Array.isArray(wa?.version) && wa.version.length === 3) {
        cachedWaVersion = wa.version;
        cachedWaVersionAt = Date.now();
        return cachedWaVersion;
      }
    }
  } catch {}

  // 3) Fork fetch only if genuinely latest (avoid dead-URL 404 stale fallback)
  try {
    const res = await withTimeout(fetchLatestBaileysVersion(), timeoutMs);
    if (res?.isLatest && Array.isArray(res?.version) && res.version.length === 3) {
      cachedWaVersion = res.version;
      cachedWaVersionAt = Date.now();
      return cachedWaVersion;
    }
  } catch {}

  pushLog("warn", "whatsapp", `Gagal memuat versi WA terbaru, memakai fallback ${FALLBACK_WA_VERSION.join(".")}.`);
  return FALLBACK_WA_VERSION;
}

function emitStatus() {
  syncRuntimeFromActiveAccount();
  botEvents.emit("status", getStatusSnapshot());
}

function summarizeAccount(acc) {
  return {
    id: acc.id,
    label: acc.label,
    createdAt: acc.createdAt,
    isDefault: acc.id === "default",
    isActive: acc.id === activeAccountId,
    status: acc.status,
    authMethod: acc.authMethod,
    pairingCode: acc.pairingCode,
    pairingExpiresAt: acc.pairingExpiresAt,
    pairingPending: Boolean(acc.pairingInFlight),
    qrDataUrl: acc.qrDataUrl,
    qrExpiresAt: acc.qrExpiresAt,
    lastError: acc.lastError,
    connectedUser: acc.connectedUser,
    connectedAt: acc.connectedAt,
    connectedUptime: acc.connectedAt ? formatUptime((Date.now() - acc.connectedAt) / 1000) : null,
    lastPhone: acc.connectedUser?.phone || acc.lastPhone || "",
    lastName: acc.connectedUser?.name || acc.lastName || "",
    hasSavedSession: hasSavedSession(acc.id),
    sessionCorrupt: Boolean(readCredsMeta(acc.id).corrupt && !readCredsMeta(acc.id).loadedFromBackup),
    isRecovering: Boolean(acc.isRecovering),
    sessionFolder: acc.id === "default" ? `storage/${config.session?.folderName || "session"}` : `storage/accounts/${acc.id}`,
    messagesReceived: acc.messagesReceived || 0,
    commandsExecuted: acc.commandsExecuted || 0,
  };
}

export function listAccounts() {
  const accounts = [...accountsMap.values()].map(summarizeAccount);
  return {
    ok: true,
    activeAccountId,
    maxAccounts: MAX_ACCOUNTS,
    connectedCount: accounts.filter((a) => a.status === "connected").length,
    runningCount: accounts.filter((a) => ["connected", "connecting", "pairing", "qr"].includes(a.status)).length,
    accounts,
  };
}

export function setActiveAccount(id) {
  const clean = sanitizeAccountId(id);
  if (!clean || !accountsMap.has(clean)) {
    return { ok: false, error: "Akun tidak ditemukan." };
  }
  activeAccountId = clean;
  syncRuntimeFromActiveAccount();
  saveAccountsMetaToDb();
  emitStatus();
  return { ok: true, activeAccountId, status: getStatusSnapshot() };
}

export function createAccount(label = "") {
  if (accountsMap.size >= MAX_ACCOUNTS) {
    return { ok: false, error: `Batas maksimal ${MAX_ACCOUNTS} akun bersamaan tercapai.` };
  }
  const suffix = crypto.randomBytes(3).toString("hex");
  const id = `acc-${suffix}`;
  const cleanLabel = String(label || "").trim().slice(0, 40) || `Akun ${accountsMap.size + 1}`;
  const slot = createAccountSlot(id, cleanLabel);
  accountsMap.set(id, slot);
  activeAccountId = id;
  saveAccountsMetaToDb();
  pushLog("ok", "account", `Slot akun baru dibuat: ${cleanLabel} (${id})`);
  emitStatus();
  return { ok: true, account: summarizeAccount(slot), status: getStatusSnapshot() };
}

export function renameAccount(id, label = "") {
  const clean = sanitizeAccountId(id);
  if (!clean || !accountsMap.has(clean)) {
    return { ok: false, error: "Akun tidak ditemukan." };
  }
  const cleanLabel = String(label || "").trim().slice(0, 40);
  if (!cleanLabel) return { ok: false, error: "Nama akun tidak boleh kosong." };
  const slot = accountsMap.get(clean);
  slot.label = cleanLabel;
  saveAccountsMetaToDb();
  emitStatus();
  return { ok: true, account: summarizeAccount(slot), status: getStatusSnapshot() };
}

export async function deleteAccount(id) {
  const clean = sanitizeAccountId(id);
  if (!clean || !accountsMap.has(clean)) {
    return { ok: false, error: "Akun tidak ditemukan." };
  }
  if (clean === "default") {
    return { ok: false, error: "Akun utama tidak bisa dihapus. Gunakan Logout & Hapus Sesi." };
  }
  await stopAccount(clean);
  pushLog("warn", "session", `[${clean}] SESSION_LOGOUT_REQUESTED: Penghapusan akun dan sesi diminta.`);
  const delRes = wipeSessionFolder(clean, { confirmed: true, reason: "account_deleted" });
  if (delRes.ok) {
    pushLog("warn", "session", `[${clean}] SESSION_CLEARED: Sesi akun ${clean} dipindahkan ke karantina.`);
  }
  accountsMap.delete(clean);
  if (activeAccountId === clean) activeAccountId = "default";
  saveAccountsMetaToDb();
  pushLog("warn", "account", `Akun dihapus & sesi dibersihkan: ${clean}`);
  emitStatus();
  return { ok: true, deleted: clean, status: getStatusSnapshot() };
}

function resolveConnectedSocket(accountId = "") {
  if (accountId) {
    const clean = sanitizeAccountId(accountId);
    const acc = clean ? accountsMap.get(clean) : null;
    if (acc?.sock && acc.status === "connected") return acc;
  }
  const active = getAccountSlot(activeAccountId);
  if (active?.sock && active.status === "connected") return active;
  for (const acc of accountsMap.values()) {
    if (acc.sock && acc.status === "connected") return acc;
  }
  return null;
}

function hashPin(pin, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = crypto.scryptSync(String(pin), salt, 32).toString("hex");
  return { salt, hash };
}

export function isPinEnabled() {
  try {
    const cfg = getDatabase().setting("studioPin");
    return Boolean(cfg && cfg.salt && cfg.hash);
  } catch {
    return false;
  }
}

export function verifyPin(pin) {
  const cfg = getDatabase().setting("studioPin");
  if (!cfg || !cfg.salt || !cfg.hash) return true;
  if (!pin || typeof pin !== "string") return false;
  try {
    const computed = crypto.scryptSync(pin, cfg.salt, 32);
    const expected = Buffer.from(cfg.hash, "hex");
    if (computed.length !== expected.length) return false;
    return crypto.timingSafeEqual(computed, expected);
  } catch {
    return false;
  }
}

export function createSessionToken() {
  const token = crypto.randomBytes(24).toString("hex");
  activeTokens.set(token, Date.now() + TOKEN_TTL_MS);
  return token;
}

export function isTokenValid(token) {
  if (!isPinEnabled()) return true;
  if (!token) return false;
  const exp = activeTokens.get(token);
  if (!exp) return false;
  if (Date.now() > exp) {
    activeTokens.delete(token);
    return false;
  }
  return true;
}

export function configurePin(newPin, currentPin = "") {
  const db = getDatabase();
  if (isPinEnabled() && !verifyPin(String(currentPin || ""))) {
    return { ok: false, error: "PIN saat ini salah." };
  }
  if (!newPin) {
    db.setting("studioPin", null);
    db.save?.();
    activeTokens.clear();
    pushLog("warn", "security", "Studio PIN disabled");
    emitStatus();
    return { ok: true, pinEnabled: false, token: null };
  }
  const clean = String(newPin).trim();
  if (!/^\d{4,8}$/.test(clean)) {
    return { ok: false, error: "PIN harus berupa 4 hingga 8 digit angka." };
  }
  db.setting("studioPin", hashPin(clean));
  db.save?.();
  activeTokens.clear();
  const token = createSessionToken();
  pushLog("ok", "security", "Studio PIN updated");
  emitStatus();
  return { ok: true, pinEnabled: true, token };
}

function unwrapMessage(message) {
  let content = message;
  for (let i = 0; i < 6 && content; i++) {
    const wrapped =
      content.ephemeralMessage?.message ||
      content.viewOnceMessage?.message ||
      content.viewOnceMessageV2?.message ||
      content.viewOnceMessageV2Extension?.message ||
      content.documentWithCaptionMessage?.message;
    if (!wrapped) break;
    content = wrapped;
  }
  return content;
}

function extractPreview(message) {
  const c = unwrapMessage(message);
  if (!c) return "";
  const text =
    c.conversation ||
    c.extendedTextMessage?.text ||
    c.imageMessage?.caption ||
    c.videoMessage?.caption ||
    c.documentMessage?.caption ||
    c.buttonsResponseMessage?.selectedDisplayText ||
    c.listResponseMessage?.title ||
    c.interactiveResponseMessage?.body?.text ||
    "";
  if (typeof text === "string" && text.trim()) return text.trim().slice(0, 220);
  if (c.imageMessage) return "[Image]";
  if (c.videoMessage) return "[Video]";
  if (c.audioMessage) return "[Audio / Voice Note]";
  if (c.stickerMessage) return "[Sticker]";
  if (c.documentMessage) return "[Document]";
  return "[Message]";
}

function getDisabledPluginSet() {
  const list = getDatabase().setting("disabledPlugins");
  return new Set(Array.isArray(list) ? list.map((n) => String(n).toLowerCase()) : []);
}

function applyDisabledPluginsFromDb() {
  // Backward compatibility: clear stale disable preferences without disabling
  // or hiding any plugin. This policy applies to every installed plugin.
  const db = getDatabase();
  const stale = getDisabledPluginSet();
  for (const plugin of getAllPlugins()) {
    if (plugin?.config) plugin.config.isEnabled = true;
  }
  if (stale.size) {
    db.setting("disabledPlugins", []);
    db.save?.();
    pushLog("info", "plugin", `Ignored ${stale.size} legacy disabled-plugin entries; all plugins remain enabled.`);
  }
}

function getCategoryStats() {
  const seen = new Set();
  const counts = {};
  let uniqueCount = 0;
  let enabledCount = 0;
  for (const p of getAllPlugins()) {
    const name = String(p?.config?.name || "").toLowerCase();
    if (!name || seen.has(name)) continue;
    seen.add(name);
    uniqueCount++;
    if (p?.config?.isEnabled !== false) enabledCount++;
    const cat = String(p?.config?.category || "other").toLowerCase();
    counts[cat] = (counts[cat] || 0) + 1;
  }
  const topCategories = Object.entries(counts)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);
  return { uniqueCount, enabledCount, topCategories };
}

function getLocalDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function pruneDailyStats(store) {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 35);
  const cutoffKey = getLocalDateKey(cutoff);
  for (const key of Object.keys(store)) {
    if (key < cutoffKey) delete store[key];
  }
}

function scheduleSaveDailyStats() {
  if (runtime.dailySaveTimer) return;
  runtime.dailySaveTimer = setTimeout(() => {
    runtime.dailySaveTimer = null;
    try {
      const db = getDatabase();
      pruneDailyStats(runtime.dailyStats);
      pruneDailyStats(runtime.heatmap);
      db.setting("dailyStats", runtime.dailyStats);
      db.setting("heatmapStats", runtime.heatmap);
      db.setting("breakdownStats", runtime.breakdown);
      db.setting("pluginStats", runtime.pluginStats);
      db.setting("errorHotspots", runtime.errorHotspots);
      db.save?.();
    } catch {}
  }, 1000);
}

function recordDailyMetric(field, amount = 1) {
  const now = new Date();
  const key = getLocalDateKey(now);
  const existing = runtime.dailyStats[key] || { messages: 0, commandsWa: 0, commandsApp: 0 };
  existing[field] = (Number(existing[field]) || 0) + amount;
  runtime.dailyStats[key] = existing;
  if (!Array.isArray(runtime.heatmap[key])) runtime.heatmap[key] = Array(24).fill(0);
  runtime.heatmap[key][now.getHours()] = (runtime.heatmap[key][now.getHours()] || 0) + amount;
  scheduleSaveDailyStats();
}

function getAlertRulesSafe() {
  try {
    const saved = getDatabase().setting("alertRules");
    return {
      maxRamMb: Math.max(128, Math.min(4096, Number(saved?.maxRamMb) || 850)),
      errorStreak: Math.max(2, Math.min(20, Number(saved?.errorStreak) || 3)),
      enabled: saved?.enabled !== false,
    };
  } catch {
    return { maxRamMb: 850, errorStreak: 3, enabled: true };
  }
}

function recordPluginRun(name, ok, elapsedMs = 0, errorMsg = "") {
  const key = String(name || "").toLowerCase();
  if (!key) return;
  const cur = runtime.pluginStats[key] || { runs: 0, errors: 0, lastUsed: 0 };
  cur.runs += 1;
  if (!ok) cur.errors += 1;
  cur.lastUsed = Date.now();
  runtime.pluginStats[key] = cur;
  if (ok) {
    runtime.breakdown.success += 1;
    runtime.errorStreak[key] = 0;
  } else {
    runtime.breakdown.failed += 1;
    const prev = runtime.errorHotspots[key] || { count: 0, lastError: "", lastTs: 0 };
    runtime.errorHotspots[key] = {
      count: prev.count + 1,
      lastError: String(errorMsg || "Unknown error").slice(0, 220),
      lastTs: Date.now(),
    };
    const streak = (runtime.errorStreak[key] || 0) + 1;
    runtime.errorStreak[key] = streak;
    const rules = getAlertRulesSafe();
    if (rules.enabled && streak >= rules.errorStreak) {
      pushNotification(
        "err",
        `Alert Error Beruntun: .${key}`,
        `Gagal ${streak}× berturut-turut — ${String(errorMsg || "periksa terminal").slice(0, 140)}`,
      );
      runtime.errorStreak[key] = 0;
    }
  }
  if (elapsedMs > 0) {
    runtime.latencySamples.push(Math.round(elapsedMs));
    if (runtime.latencySamples.length > 60) runtime.latencySamples.shift();
  }
  const rules = getAlertRulesSafe();
  const memMb = Math.round(process.memoryUsage().rss / 1024 / 1024);
  if (rules.enabled && memMb >= rules.maxRamMb && Date.now() - runtime.lastRamAlertTs > 5 * 60 * 1000) {
    runtime.lastRamAlertTs = Date.now();
    pushNotification("warn", "Alert Memori Tinggi", `RAM proses mencapai ${memMb} MB (batas ${rules.maxRamMb} MB).`);
  }
  scheduleSaveDailyStats();
}

function buildHeatmap7d() {
  const rows = [];
  for (let offset = 6; offset >= 0; offset--) {
    const dt = new Date();
    dt.setHours(0, 0, 0, 0);
    dt.setDate(dt.getDate() - offset);
    const key = getLocalDateKey(dt);
    const hours = Array.isArray(runtime.heatmap[key]) ? runtime.heatmap[key] : Array(24).fill(0);
    rows.push({
      date: key,
      label: offset === 0 ? "Hari ini" : `${DAY_NAMES_ID[dt.getDay()]}`,
      hours: hours.slice(0, 24).map((v) => Number(v || 0)),
    });
  }
  return rows;
}

function sampleMemoryMb() {
  const mb = Math.round(process.memoryUsage().rss / 1024 / 1024);
  const last = runtime.memorySamples[runtime.memorySamples.length - 1];
  if (!last || Date.now() - last.ts > 4000) {
    runtime.memorySamples.push({ ts: Date.now(), value: mb });
    if (runtime.memorySamples.length > 18) runtime.memorySamples.shift();
  }
  return mb;
}

const DAY_NAMES_ID = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const FULL_DAYS_ID = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const MONTHS_ID = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

function buildDailyTrend(days = 7) {
  const out = [];
  let totalMessages = 0;
  let totalCommandsWa = 0;
  let totalCommandsApp = 0;

  for (let offset = days - 1; offset >= 0; offset--) {
    const dt = new Date();
    dt.setHours(0, 0, 0, 0);
    dt.setDate(dt.getDate() - offset);
    const key = getLocalDateKey(dt);
    const bucket = runtime.dailyStats[key] || {};
    const messages = Number(bucket.messages || 0);
    const commandsWa = Number(bucket.commandsWa || 0);
    const commandsApp = Number(bucket.commandsApp || 0);
    const commands = commandsWa + commandsApp;

    totalMessages += messages;
    totalCommandsWa += commandsWa;
    totalCommandsApp += commandsApp;

    out.push({
      date: key,
      label: offset === 0 ? "Hari ini" : `${DAY_NAMES_ID[dt.getDay()]} ${dt.getDate()}`,
      fullDate: `${FULL_DAYS_ID[dt.getDay()]}, ${dt.getDate()} ${MONTHS_ID[dt.getMonth()]} ${dt.getFullYear()}`,
      messages,
      commandsWa,
      commandsApp,
      commands,
    });
  }

  return {
    daily: out,
    summary7d: {
      totalMessages,
      totalCommandsWa,
      totalCommandsApp,
      totalCommands: totalCommandsWa + totalCommandsApp,
    },
  };
}

export function getStatusSnapshot() {
  syncRuntimeFromActiveAccount();
  const db = getDatabase();
  const memMb = sampleMemoryMb();
  const { uniqueCount, enabledCount, topCategories } = getCategoryStats();
  const trend = buildDailyTrend(7);
  const favorites = getFavoritePluginSet();
  const pCfg = getPrefixConfig();
  const accountsList = [...accountsMap.values()].map(summarizeAccount);
  const activeAcc = getAccountSlot(activeAccountId);
  let peakHour = null;
  let peakCount = 0;
  for (let i = 0; i < 24; i++) {
    const val = (runtime.hourlyMessages[i] || 0) + (runtime.hourlyCommands[i] || 0);
    if (val > peakCount) { peakCount = val; peakHour = i; }
  }
  const rawStatus = activeAcc.status || "stopped";
  const isStarting = Boolean(activeAcc.startInFlight) || rawStatus === "starting";
  const isConnected = rawStatus === "connected";
  const isReconnecting = rawStatus === "reconnecting" || (Boolean(activeAcc.isRecovering) && rawStatus === "connecting");
  const statusLabel = isConnected
    ? "Connected & Running"
    : isReconnecting
      ? "Reconnecting"
      : isStarting || rawStatus === "connecting"
        ? "Starting"
        : rawStatus === "pairing"
          ? "Pairing"
          : rawStatus === "qr"
            ? "Scanning QR"
            : rawStatus === "error"
              ? "Error"
              : "Stopped";
  const startDisabled = isConnected || isStarting || isReconnecting || rawStatus === "connecting" || rawStatus === "pairing" || rawStatus === "qr";
  const stopDisabled = rawStatus === "stopped" && !isStarting && !activeAcc.sock;

  return {
    name: config.bot?.name || "CUYARA Pro",
    version: config.bot?.version || "1.0.0",
    versionCode: config.bot?.versionCode || 1,
    applicationId: config.bot?.applicationId || "com.cuyara.pro",
    owner: config.owner?.name || config.bot?.developer || "",
    ownerNumber: Array.isArray(config.owner?.number) ? config.owner.number[0] || "" : String(config.owner?.number || ""),
    developerNumbers: [...DEVELOPER_NUMBERS],
    prefix: pCfg.primary,
    prefixes: pCfg.prefixes,
    noPrefix: pCfg.noPrefix,
    caseSensitive: false,
    mode: db.setting("botMode") || config.mode || "self",
    activeAccountId: activeAcc.id,
    activeAccountLabel: activeAcc.label,
    maxAccounts: MAX_ACCOUNTS,
    connectedAccountCount: accountsList.filter((a) => a.status === "connected").length,
    runningAccountCount: accountsList.filter((a) => ["connected", "connecting", "reconnecting", "starting", "pairing", "qr"].includes(a.status)).length,
    accounts: accountsList,
    status: rawStatus,
    statusLabel,
    startDisabled,
    stopDisabled,
    lastAutoFollowSummary: db.setting("lastAutoFollowSummary") || null,
    deviceTelemetry: notifyManager.getDeviceTelemetry(),
    authMethod: activeAcc.authMethod,
    pairingNumber: activeAcc.pairingNumber,
    pairingCode: activeAcc.pairingCode,
    pairingExpiresAt: activeAcc.pairingExpiresAt,
    pairingPending: Boolean(activeAcc.pairingInFlight),
    qrDataUrl: activeAcc.qrDataUrl,
    qrExpiresAt: activeAcc.qrExpiresAt,
    lastError: activeAcc.lastError,
    connectedUser: activeAcc.connectedUser,
    connectedAt: activeAcc.connectedAt,
    connectedUptime: activeAcc.connectedAt ? formatUptime((Date.now() - activeAcc.connectedAt) / 1000) : null,
    lastGroupJid: runtime.lastGroupJid,
    hasSavedSession: hasSavedSession(activeAcc.id),
    sessionCorrupt: Boolean(readCredsMeta(activeAcc.id).corrupt && !readCredsMeta(activeAcc.id).loadedFromBackup),
    isRecovering: Boolean(activeAcc.isRecovering),
    pinEnabled: isPinEnabled(),
    pluginCount: uniqueCount,
    enabledPluginCount: enabledCount,
    favoriteCount: favorites.size,
    unreadAlerts: runtime.notifications.filter((n) => !n.read).length,
    categoryCount: getCategories().length,
    categories: getCategories(),
    topCategories,
    uptime: formatUptime(process.uptime()),
    memoryMb: memMb,
    stats: { ...runtime.stats },
    activity: {
      messages: [...runtime.hourlyMessages],
      commands: [...runtime.hourlyCommands],
      currentHour: new Date().getHours(),
      peakHour,
      ...trend,
      heatmap: buildHeatmap7d(),
      breakdown: { ...runtime.breakdown },
      memoryHistory: runtime.memorySamples.map((s) => ({ label: "", value: s.value })),
    },
    features: {
      autoRead: Boolean(config.features?.autoRead),
      autoTyping: Boolean(config.features?.autoTyping),
      antiCall: Boolean(config.features?.antiCall),
      limitEnabled: config.limit !== false,
      energiEnabled: Boolean(config.energi?.enabled),
      energiDefault: Number(config.energi?.default ?? 200),
    },
  };
}

export function getLogs() {
  return [...runtime.logs];
}

export function getLogsAsText() {
  return runtime.logs
    .map((l) => `[${new Date(l.ts).toISOString()}] [${l.level.toUpperCase()}] [${l.tag}] ${l.text}`)
    .join("\n");
}

export function getRecentMessages() {
  return [...runtime.recentMessages];
}

export function getCommandHistory() {
  return [...runtime.commandHistory];
}

export function clearLogs() {
  runtime.logs = [];
  botEvents.emit("logs_cleared");
}

function getFavoritePluginSet() {
  try {
    const list = getDatabase().setting("favoritePlugins");
    return new Set(Array.isArray(list) ? list.map((n) => String(n).toLowerCase()) : []);
  } catch {
    return new Set();
  }
}

export function listPlugins() {
  const seenCommands = new Set();
  const favorites = getFavoritePluginSet();
  const out = [];
  for (const p of getAllPlugins()) {
    const meta = p?.config || {};
    const originalName = String(meta.name || "").toLowerCase();
    const commandName = String(meta.runtimeCommand || originalName).toLowerCase();
    if (!originalName || !commandName || seenCommands.has(commandName)) continue;
    seenCommands.add(commandName);
    const stat = runtime.pluginStats[originalName] || { runs: 0, errors: 0, lastUsed: 0 };
    const usage = commandName !== originalName
      ? `.${commandName}`
      : meta.usage || `.${commandName}`;
    out.push({
      name: commandName,
      originalName,
      commandName,
      category: String(meta.category || "other").toLowerCase(),
      alias: Array.isArray(meta.alias) ? meta.alias : [],
      description: meta.description || "",
      usage,
      example: commandName !== originalName ? usage : meta.example || meta.usage || usage,
      cooldown: Number(meta.cooldown || 0),
      energi: Number(meta.energi || 0),
      isOwner: Boolean(meta.isOwner),
      isPremium: Boolean(meta.isPremium),
      isGroup: Boolean(meta.isGroup),
      isPrivate: Boolean(meta.isPrivate),
      isEnabled: true,
      isFavorite: favorites.has(originalName),
      runs: Number(stat.runs || 0),
      errors: Number(stat.errors || 0),
      lastUsed: Number(stat.lastUsed || 0),
    });
  }
  out.sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
  return out;
}

export function toggleFavoritePlugin(name, favorite) {
  const key = String(name || "").toLowerCase();
  if (!key) return { ok: false, error: "Nama plugin kosong." };
  const db = getDatabase();
  const favs = getFavoritePluginSet();
  if (favorite) favs.add(key);
  else favs.delete(key);
  db.setting("favoritePlugins", [...favs]);
  db.save?.();
  emitStatus();
  return { ok: true, name: key, isFavorite: Boolean(favorite) };
}

export function bulkToggleCategory(category, enabled) {
  const targetCat = String(category || "").toLowerCase();
  if (!targetCat) return { ok: false, error: "Kategori wajib dipilih." };
  if (!enabled) {
    return {
      ok: false,
      category: targetCat,
      enabled: true,
      changed: 0,
      error: "CUYARA Pro menjaga seluruh plugin tetap aktif. Penonaktifan kategori tidak diizinkan.",
    };
  }
  const db = getDatabase();
  let changed = 0;
  const seen = new Set();
  for (const p of getAllPlugins()) {
    const name = String(p?.config?.name || "").toLowerCase();
    const cat = String(p?.config?.category || "other").toLowerCase();
    if (!name || seen.has(name) || cat !== targetCat) continue;
    seen.add(name);
    if (enablePlugin(name)) changed++;
  }
  db.setting("disabledPlugins", []);
  db.save?.();
  pushLog("info", "plugin", `Ensured ${changed} plugins remain enabled in ${targetCat}`);
  emitStatus();
  return { ok: true, category: targetCat, enabled: true, changed };
}

export function togglePlugin(name, enabled) {
  const key = String(name || "").toLowerCase();
  if (!enabled) {
    return {
      ok: false,
      name: key,
      isEnabled: true,
      error: "CUYARA Pro menjaga seluruh plugin tetap aktif; penonaktifan plugin tidak diizinkan.",
    };
  }
  const ok = enablePlugin(key);
  if (ok) {
    const db = getDatabase();
    db.setting("disabledPlugins", []);
    db.save?.();
    pushLog("info", "plugin", `Ensured command .${key} remains enabled`);
    emitStatus();
  }
  return { ok, name: key, isEnabled: true };
}

export async function listGroups(accountId = "") {
  const connAcc = resolveConnectedSocket(accountId);
  if (!connAcc) {
    return { ok: false, connected: false, groups: [], error: "Belum ada akun WhatsApp yang terhubung." };
  }
  try {
    const raw = await connAcc.sock.groupFetchAllParticipating();
    const groups = Object.values(raw || {})
      .map((g) => ({
        id: g.id,
        subject: g.subject || g.id,
        size: Array.isArray(g.participants) ? g.participants.length : g.size || 0,
        announce: Boolean(g.announce),
      }))
      .sort((a, b) => a.subject.localeCompare(b.subject));
    return { ok: true, connected: true, accountId: connAcc.id, accountLabel: connAcc.label, groups };
  } catch (err) {
    return { ok: false, connected: true, groups: [], error: err?.message || "Gagal mengambil daftar grup." };
  }
}

export function getSchedulerOverview() {
  const db = getDatabase();
  let status = { schedulers: [] };
  let messages = [];
  try {
    status = getFullSchedulerStatus();
  } catch {}
  try {
    const raw = getScheduledMessages();
    messages = Array.isArray(raw) ? raw : [];
  } catch {}
  const sewaMap = db.setting("sewa") || db.db?.data?.sewa || {};
  const sewa = Object.entries(sewaMap || {}).map(([id, info]) => ({
    id,
    name: info?.name || id,
    expiredAt: info?.expired || info?.expiredAt || null,
  }));
  return { status, messages, sewa };
}

export async function addScheduledTask(payload = {}) {
  const id = `web-${Date.now()}`;
  const jid = String(payload.jid || "").includes("@")
    ? String(payload.jid).trim()
    : `${String(payload.jid || "").replace(/\D/g, "")}@s.whatsapp.net`;
  const message = String(payload.message || "").trim();
  const hour = Number(payload.hour);
  const minute = Number(payload.minute || 0);
  const repeat = Boolean(payload.repeat);
  if (!jid || jid.length < 10) return { ok: false, error: "Nomor/JID tujuan tidak valid." };
  if (!message) return { ok: false, error: "Isi pesan tidak boleh kosong." };
  if (!Number.isFinite(hour) || hour < 0 || hour > 23) return { ok: false, error: "Jam harus 0-23." };
  if (!Number.isFinite(minute) || minute < 0 || minute > 59) return { ok: false, error: "Menit harus 0-59." };
  try {
    const connAcc = resolveConnectedSocket();
    await scheduleMessage({ id, jid, message, hour, minute, repeat }, connAcc?.sock || runtime.sock);
    pushLog("ok", "scheduler", `Scheduled message ${id} for ${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`);
    return { ok: true, id, overview: getSchedulerOverview() };
  } catch (err) {
    return { ok: false, error: err?.message || "Gagal menambah jadwal." };
  }
}

export function removeScheduledTask(id) {
  try {
    cancelScheduledMessage(id);
    pushLog("info", "scheduler", `Cancelled schedule ${id}`);
    return { ok: true, overview: getSchedulerOverview() };
  } catch (err) {
    return { ok: false, error: err?.message || "Gagal menghapus jadwal." };
  }
}

export function toggleSchedulerJob(key, start) {
  try {
    const connAcc = resolveConnectedSocket();
    if (start) startSchedulerByName(key, config, connAcc?.sock || runtime.sock);
    else stopSchedulerByName(key);
    pushLog("info", "scheduler", `${start ? "Started" : "Stopped"} scheduler: ${key}`);
    return { ok: true, overview: getSchedulerOverview() };
  } catch (err) {
    return { ok: false, error: err?.message || "Gagal mengubah scheduler." };
  }
}

export function exportBackupZip(scope = "all") {
  const zip = new AdmZip();
  const addDir = (dirPath, zipFolder) => {
    if (!fs.existsSync(dirPath)) return;
    for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
      const full = path.join(dirPath, entry.name);
      const rel = path.posix.join(zipFolder, entry.name);
      if (entry.isDirectory()) addDir(full, rel);
      else {
        try {
          zip.addFile(rel, fs.readFileSync(full));
        } catch {}
      }
    }
  };
  if (scope === "all" || scope === "database") addDir(getDatabasePath(), "database/main");
  if (scope === "all" || scope === "session") addDir(getSessionPath(), `storage/${config.session?.folderName || "session"}`);
  const meta = { exportedAt: new Date().toISOString(), scope, bot: config.bot?.name || "CUYARA Automation" };
  zip.addFile("backup-meta.json", Buffer.from(JSON.stringify(meta, null, 2)));
  pushLog("ok", "backup", `Exported ZIP backup (${scope})`);
  return zip.toBuffer();
}

export function restoreBackupZip(buffer) {
  if (!Buffer.isBuffer(buffer) || !buffer.length) {
    return { ok: false, error: "File backup tidak valid." };
  }
  const zip = new AdmZip(buffer);
  const rootDir = path.resolve(getAppDir());
  const allowedPrefixes = ["database/main/", `storage/${config.session?.folderName || "session"}/`];
  let restored = 0;

  for (const entry of zip.getEntries()) {
    if (entry.isDirectory) continue;
    const norm = entry.entryName.replace(/\\/g, "/").replace(/^\/+/, "");
    if (norm.includes("..") || !allowedPrefixes.some((p) => norm.startsWith(p))) continue;
    const dest = path.resolve(rootDir, norm);
    if (!dest.startsWith(rootDir + path.sep)) continue;
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, entry.getData());
    restored++;
  }

  if (restored === 0) {
    return { ok: false, error: "Tidak ada file database/sesi valid di dalam ZIP." };
  }
  pushLog("ok", "backup", `Restored ${restored} file(s) from backup ZIP`);
  emitStatus();
  return { ok: true, restored };
}

export function updateSettings(patch = {}) {
  const db = getDatabase();

  if (patch.mode === "self" || patch.mode === "public") {
    config.mode = patch.mode;
    db.setting("botMode", patch.mode);
  }
  if (typeof patch.prefix === "string" && patch.prefix.trim()) {
    const p = patch.prefix.trim().slice(0, 3);
    config.command = { ...(config.command || {}), prefix: p };
    db.setting("botPrefix", p);
  }
  if (Array.isArray(patch.prefixes) || typeof patch.noPrefix === "boolean") {
    const cur = getPrefixConfig();
    const nextPrefixes = Array.isArray(patch.prefixes)
      ? [...new Set(patch.prefixes.map((p) => String(p || "").trim().slice(0, 3)).filter(Boolean))]
      : cur.prefixes;
    const primary = String(config.command?.prefix || ".").trim().slice(0, 3) || ".";
    if (!nextPrefixes.includes(primary)) nextPrefixes.unshift(primary);
    const nextCfg = {
      prefixes: nextPrefixes.length ? nextPrefixes : ["."],
      noPrefix: typeof patch.noPrefix === "boolean" ? patch.noPrefix : cur.noPrefix,
    };
    db.setting("prefixConfig", nextCfg);
    syncPrefixJsonFile({ primary, ...nextCfg });
  } else if (typeof patch.prefix === "string" && patch.prefix.trim()) {
    syncPrefixJsonFile();
  }
  if (typeof patch.botName === "string" && patch.botName.trim()) {
    config.bot = { ...(config.bot || {}), name: patch.botName.trim().slice(0, 48) };
    db.setting("botName", config.bot.name);
  }
  if (typeof patch.ownerName === "string" && patch.ownerName.trim()) {
    config.owner = { ...(config.owner || {}), name: patch.ownerName.trim().slice(0, 48) };
    db.setting("ownerName", config.owner.name);
  }
  if (typeof patch.ownerNumber === "string") {
    const digits = normalizePhoneNumber(patch.ownerNumber);
    if (digits) {
      const mergedOwners = sanitizeOwnerList([digits, ...(Array.isArray(config.owner?.number) ? config.owner.number : [])]);
      config.owner = { ...(config.owner || {}), number: mergedOwners };
      db.setting("ownerNumbers", mergedOwners);
      db.setting("ownerNumber", mergedOwners[0]);
    }
  }
  config.features = config.features || {};
  if (typeof patch.autoRead === "boolean") config.features.autoRead = patch.autoRead;
  if (typeof patch.autoTyping === "boolean") config.features.autoTyping = patch.autoTyping;
  if (typeof patch.antiCall === "boolean") config.features.antiCall = patch.antiCall;
  if (typeof patch.limitEnabled === "boolean") config.limit = patch.limitEnabled;
  if (typeof patch.energiEnabled === "boolean") {
    config.energi = { ...(config.energi || {}), enabled: patch.energiEnabled };
  }
  if (Number.isFinite(Number(patch.energiDefault)) && Number(patch.energiDefault) >= 0) {
    config.energi = { ...(config.energi || {}), default: Math.round(Number(patch.energiDefault)) };
  }

  db.setting("uiFeatures", {
    autoRead: config.features.autoRead,
    autoTyping: config.features.autoTyping,
    antiCall: config.features.antiCall,
    limitEnabled: config.limit,
    energiEnabled: config.energi?.enabled,
    energiDefault: config.energi?.default,
  });
  db.save?.();
  pushLog("ok", "config", "Settings updated and saved");
  emitStatus();
  return getStatusSnapshot();
}

export async function bootRuntime() {
  if (runtime.booted) return;
  patchConsoleForStream();
  pushLog("info", "boot", "Initializing database and plugin registry...");

  await initDatabase(getDatabasePath());
  const db = getDatabase();

  const savedDaily = db.setting("dailyStats");
  if (savedDaily && typeof savedDaily === "object") {
    runtime.dailyStats = { ...savedDaily };
    pruneDailyStats(runtime.dailyStats);
  }
  const savedHeatmap = db.setting("heatmapStats");
  if (savedHeatmap && typeof savedHeatmap === "object") {
    runtime.heatmap = { ...savedHeatmap };
    pruneDailyStats(runtime.heatmap);
  }
  const savedBreakdown = db.setting("breakdownStats");
  if (savedBreakdown && typeof savedBreakdown === "object") {
    runtime.breakdown = {
      success: Number(savedBreakdown.success || 0),
      failed: Number(savedBreakdown.failed || 0),
      privateMsg: Number(savedBreakdown.privateMsg || 0),
      groupMsg: Number(savedBreakdown.groupMsg || 0),
    };
  }
  const savedPStats = db.setting("pluginStats");
  if (savedPStats && typeof savedPStats === "object") {
    runtime.pluginStats = { ...savedPStats };
  }
  const savedHotspots = db.setting("errorHotspots");
  if (savedHotspots && typeof savedHotspots === "object") {
    runtime.errorHotspots = { ...savedHotspots };
  }
  const savedBanned = db.setting("bannedUsers");
  if (Array.isArray(savedBanned)) config.bannedUsers = savedBanned;
  if (Array.isArray(db.data?.premium)) config.premiumUsers = db.data.premium;
  const savedOwners = db.setting("ownerNumbers");
  if (Array.isArray(savedOwners) && savedOwners.length) {
    config.owner = { ...(config.owner || {}), number: [...savedOwners] };
  }
  sampleMemoryMb();

  const savedMode = db.setting("botMode");
  if (savedMode === "self" || savedMode === "public") config.mode = savedMode;
  const savedPrefix = db.setting("botPrefix");
  if (typeof savedPrefix === "string" && savedPrefix) config.command.prefix = savedPrefix;
  syncPrefixJsonFile();
  loadAccountsMetaFromDb();
  const savedBotName = db.setting("botName");
  if (typeof savedBotName === "string" && savedBotName) config.bot.name = savedBotName;
  const savedOwnerName = db.setting("ownerName");
  if (typeof savedOwnerName === "string" && savedOwnerName) config.owner.name = savedOwnerName;
  const savedOwnerNum = db.setting("ownerNumber");
  if (typeof savedOwnerNum === "string" && savedOwnerNum) config.owner.number = [savedOwnerNum];
  const savedUi = db.setting("uiFeatures");
  if (savedUi && typeof savedUi === "object") {
    if (typeof savedUi.autoRead === "boolean") config.features.autoRead = savedUi.autoRead;
    if (typeof savedUi.autoTyping === "boolean") config.features.autoTyping = savedUi.autoTyping;
    if (typeof savedUi.antiCall === "boolean") config.features.antiCall = savedUi.antiCall;
    if (typeof savedUi.limitEnabled === "boolean") config.limit = savedUi.limitEnabled;
    if (typeof savedUi.energiEnabled === "boolean") config.energi.enabled = savedUi.energiEnabled;
    if (typeof savedUi.energiDefault === "number") config.energi.default = savedUi.energiDefault;
  }

  const mediaInfo = await preloadThumbs().catch((err) => {
    pushLog("warn", "media", `Gagal preload aset media: ${err?.message || err}`);
    return null;
  });
  if (mediaInfo) {
    pushLog(mediaInfo.ok ? "ok" : "warn", "media", `${mediaInfo.totalAssets} aset gambar dimuat (${mediaInfo.thumbsCount} thumbs, ${mediaInfo.imagesCount} images${mediaInfo.errors?.length ? `, ${mediaInfo.errors.length} error` : ""})`);
  }
  const pluginsPath = path.join(getAppDir(), "plugins");
  runtime.pluginCount = await loadPlugins(pluginsPath);
  applyDisabledPluginsFromDb();
  // CI unit tests can opt out of long-lived scheduler timers while exercising the runtime core.
  if (process.env.CUYARA_DISABLE_SCHEDULERS !== "1") initScheduler(config);
  runtime.booted = true;
  pushLog("ok", "plugin", `${runtime.pluginCount} plugins loaded across ${getCategories().length} categories`);
  emitStatus();

  if (process.env.CUYARA_DISABLE_AUTO_RECOVER !== "1") {
    for (const acc of accountsMap.values()) {
      const meta = readCredsMeta(acc.id);
      if (meta.corrupt && !meta.loadedFromBackup) {
        pushLog("err", "session", `[${acc.label}] SESSION_STORAGE_ERROR: Kredensial sesi tersimpan rusak/tidak terbaca (${meta.error || "corrupt"}). Auto-recovery ditunda agar sesi tidak tertimpa.`);
        continue;
      }
      if (meta.registered) {
        pushLog("info", "session", `[${acc.label}] SESSION_RECOVERY_STARTED: Sesi terdaftar ditemukan (${meta.source}), memulai pemulihan otomatis...`);
        startAccount(acc.id, {
          method: acc.authMethod || "pairing",
          phoneNumber: acc.lastPhone || acc.pairingNumber || "",
          resetSession: false,
          _isReconnect: true,
        }).catch((err) => {
          pushLog("err", "session", `[${acc.label}] SESSION_RECOVERY_FAILED: ${err?.message || err}`);
        });
      }
    }
  }
}

export async function startAccount(accountId, { method = "pairing", phoneNumber = "", resetSession = false, _isReconnect = false } = {}) {
  const acc = getAccountSlot(accountId);
  if (acc.startInFlight) {
    pushLog("info", "session", `[${acc.label}] SOCKET_REINITIALIZATION_BLOCKED: Pembuatan koneksi sudah berjalan, permintaan ganda dilewati.`);
    return getStatusSnapshot();
  }
  if (!_isReconnect && !resetSession && acc.sock && acc.status === "connected") {
    pushLog("info", "session", `[${acc.label}] RUNTIME_ALREADY_RUNNING: Bot sudah terhubung aktif, tidak membuat socket ganda.`);
    pushLog("info", "session", `[${acc.label}] SOCKET_REINITIALIZATION_BLOCKED: Socket aktif dipertahankan.`);
    return getStatusSnapshot();
  }
  acc.startInFlight = true;

  try {
    const sessionPath = getSessionPathFor(acc.id);
    const lockRes = acquireSessionLock(sessionPath, { label: acc.label });
    if (!lockRes.ok && lockRes.reason === "locked_by_other_process") {
      acc.isRecovering = false;
      acc.status = "error";
      acc.lastError = `Sesi sedang digunakan proses lain (PID ${lockRes.ownerPid}). Pembuatan socket diblokir agar tidak memicu konflik 440/401.`;
      pushLog("err", "session", `[${acc.label}] SOCKET_REINITIALIZATION_BLOCKED: ${acc.lastError}`);
      emitStatus();
      return getStatusSnapshot();
    }

    if (acc.reconnectTimer) {
      clearTimeout(acc.reconnectTimer);
      acc.reconnectTimer = null;
    }
    clearPairingTimer(acc);
    if (!_isReconnect) acc.reconnectAttempts = 0;

    if (acc.sock) {
      acc.manualStop = true;
      disposeSocket(acc.sock);
      acc.sock = null;
      if (acc.id === activeAccountId || acc.id === "default") setSocket(null);
    }

    acc.manualStop = false;
    acc.authMethod = method === "qr" ? "qr" : "pairing";
    acc.pairingCode = null;
    acc.pairingExpiresAt = null;
    acc.qrDataUrl = null;
    acc.qrExpiresAt = null;
    acc.lastError = null;

    const cleanedPhone = normalizePairingPhone(phoneNumber || (acc.id === "default" ? config.session?.pairingNumber : "") || "");
    acc.pairingNumber = cleanedPhone;

    let credsMeta = readCredsMeta(acc.id);
    let alreadyRegistered = credsMeta.registered;

    if (resetSession && !_isReconnect) {
      pushLog("warn", "session", `[${acc.label}] SESSION_LOGOUT_REQUESTED: Reset sesi eksplisit untuk pairing ulang.`);
      const delRes = wipeSessionFolder(acc.id, { confirmed: true, reason: "explicit_reset" });
      if (delRes.ok) {
        pushLog("warn", "session", `[${acc.label}] SESSION_CLEARED: Folder sesi lama dipindahkan ke karantina.`);
      }
      credsMeta = readCredsMeta(acc.id);
      alreadyRegistered = false;
    }

    if (credsMeta.corrupt && !credsMeta.loadedFromBackup && !resetSession) {
      acc.isRecovering = false;
      acc.status = "error";
      acc.lastError = "File kredensial sesi rusak atau tidak terbaca. Sistem tidak menghapus otomatis agar sesi aman — gunakan Logout / Hapus Sesi jika ingin pairing ulang.";
      pushLog("err", "session", `[${acc.label}] SESSION_STORAGE_ERROR: ${acc.lastError}`);
      pushLog("err", "session", `[${acc.label}] SESSION_RECOVERY_FAILED: Kredensial tidak dapat dipulihkan (${credsMeta.error || "corrupt"}).`);
      releaseSessionLock(sessionPath);
      emitStatus();
      return getStatusSnapshot();
    }

    if (acc.authMethod === "pairing" && !alreadyRegistered && !/^\d{10,15}$/.test(cleanedPhone)) {
      acc.isRecovering = false;
      acc.status = "error";
      acc.lastError = "Masukkan nomor WhatsApp internasional yang valid (10–15 digit, contoh: 6281234567890).";
      pushLog("err", "pairing", `[${acc.label}] ${acc.lastError}`);
      releaseSessionLock(sessionPath);
      emitStatus();
      return getStatusSnapshot();
    }

    if (!_isReconnect && !alreadyRegistered) {
      clearUnregisteredSessionIfSafe();
    }

    try {
      fs.mkdirSync(sessionPath, { recursive: true, mode: 0o700 });
    } catch (err) {
      acc.isRecovering = false;
      acc.status = "error";
      acc.lastError = `Direktori sesi tidak bisa dibuat/diakses: ${err?.code || err?.message || "storage_error"}`;
      pushLog("err", "session", `[${acc.label}] SESSION_STORAGE_ERROR: ${acc.lastError}`);
      releaseSessionLock(sessionPath);
      emitStatus();
      return getStatusSnapshot();
    }

    acc.isRecovering = Boolean(alreadyRegistered);
    if (acc.isRecovering && !_isReconnect) {
      pushLog("info", "session", `[${acc.label}] SESSION_RECOVERY_STARTED: Menyambung ulang menggunakan sesi tersimpan (${credsMeta.source}).`);
    }

    acc.status = "connecting";
    acc.pairingInFlight = acc.authMethod === "pairing" && !alreadyRegistered;
    pushLog("info", "whatsapp", `[${acc.label}] Connecting via ${alreadyRegistered ? "Saved Session" : (acc.authMethod === "qr" ? "QR Code" : "Pairing Code")}...`);
    emitStatus();

    const onSessionEvent = (level, code, message) => {
      pushLog(level, "session", `[${acc.label}] ${code}: ${message}`);
    };

    const { state, saveCreds } =
      config.session?.compact === false
        ? await useMultiFileAuthState(sessionPath)
        : useCompactAuthState(sessionPath, { onEvent: onSessionEvent });

    const version = await resolveBaileysVersion(6000);
    const socketOpts = {
      logger: silentLogger,
      printQRInTerminal: false,
      auth: {
        creds: state.creds,
        keys: makeCacheableSignalKeyStore(state.keys, silentLogger),
      },
      browser: ["Ubuntu", "Chrome", "124.0.0"],
      syncFullHistory: false,
      shouldSyncHistoryMessage: () => false,
      autoFollowNewsletterOnConnect: false,
      markOnlineOnConnect: false,
      generateHighQualityLinkPreview: false,
      shouldIgnoreJid: (jid) => Boolean(jid && jid.includes("meta_ai")),
      getMessage: async (key) => {
        if (!key?.id) return undefined;
        return sentMessages.get(`${key.remoteJid}:${key.id}`) || sentMessages.get(key.id) || undefined;
      },
      cachedGroupMetadata: async (jid) => {
        const cached = groupCache.get(jid);
        if (cached) return cached;
        try {
          const fresh = await sock.groupMetadata(jid);
          groupCache.set(jid, fresh);
          return fresh;
        } catch {
          return undefined;
        }
      },
      msgRetryCounterCache,
      userDevicesCache,
      maxMsgRetryCount: 4,
      retryRequestDelayMs: 250,
      defaultQueryTimeoutMs: 60_000,
    };
    if (version) socketOpts.version = version;
    const sock = makeWASocket(socketOpts);

    extendSocket(sock);
    acc.sock = sock;
    syncRuntimeFromActiveAccount();

    const origSend = sock.sendMessage.bind(sock);
    sock.sendMessage = async (jid, content, options) => {
      if (!isSocketOperational(sock, acc)) throw createSocketClosedError();
      let res;
      try {
        res = await origSend(jid, content, options);
      } catch (err) {
        // A disconnect can race the WebSocket state check while Baileys is
        // resolving USync devices. Normalize that expected race and never
        // leak the internal sendRawMessage stack into plugin error handling.
        if (!isSocketOperational(sock, acc) || isSocketClosedError(err)) {
          throw createSocketClosedError();
        }
        throw err;
      }
      if (res?.key?.id && res?.message) {
        sentMessages.set(res.key.id, res.message);
        sentMessages.set(`${res.key.remoteJid || jid}:${res.key.id}`, res.message);
      }
      return res;
    };

    const origRelay = sock.relayMessage.bind(sock);
    sock.relayMessage = async (jid, message, options) => {
      if (!isSocketOperational(sock, acc)) throw createSocketClosedError();
      try {
        return await origRelay(jid, message, options);
      } catch (err) {
        if (!isSocketOperational(sock, acc) || isSocketClosedError(err)) {
          throw createSocketClosedError();
        }
        throw err;
      }
    };

    sock.ev.on("creds.update", async () => {
      try {
        await saveCreds();
      } catch (err) {
        pushLog("err", "session", `[${acc.label}] SESSION_STORAGE_ERROR: Gagal menyimpan pembaruan kredensial: ${err?.code || err?.message || "unknown"}`);
      }
    });

    if (acc.authMethod === "pairing" && !sock.authState.creds.registered) {
      let attempt = 0;
      let waitedMs = 0;
      const MAX_WAIT_MS = 12_000;
      const MAX_ATTEMPTS = 3;

      const scheduleAttempt = (delayMs) => {
        if (acc.pairingTimer) clearTimeout(acc.pairingTimer);
        acc.pairingTimer = setTimeout(async () => {
          acc.pairingTimer = null;
          if (acc.sock !== sock || acc.manualStop || sock.authState.creds.registered) {
            acc.pairingInFlight = false;
            return;
          }
          const wsState = sock.ws?.socket?.readyState ?? sock.ws?.readyState;
          const wsOpen = Boolean(sock.ws?.isOpen) || wsState === 1;
          if (!wsOpen && waitedMs < MAX_WAIT_MS) {
            waitedMs += 350;
            scheduleAttempt(350);
            return;
          }
          attempt++;
          try {
            const rawCode = await sock.requestPairingCode(cleanedPhone);
            if (acc.sock !== sock || acc.manualStop) return;
            const clean = String(rawCode || "").replace(/[^A-Za-z0-9]/g, "");
            if (clean.length === 8) {
              acc.pairingInFlight = false;
              acc.pairingCode = clean.match(/.{1,4}/g)?.join("-") || clean;
              acc.pairingExpiresAt = Date.now() + 120_000;
              acc.status = "pairing";
              acc.lastError = null;
              pushLog("ok", "pairing", `[${acc.label}] Pairing code ready for +${cleanedPhone}: ${acc.pairingCode}`);
              emitStatus();
              return;
            }
            throw new Error(`Format kode pairing tidak valid (${clean.length} karakter).`);
          } catch (err) {
            if (acc.sock !== sock || acc.manualStop) return;
            const msg = err?.message || "Gagal meminta kode pairing.";
            if (attempt < MAX_ATTEMPTS && !/rate|banned|401|403/i.test(msg)) {
              pushLog("warn", "pairing", `[${acc.label}] Percobaan pairing ${attempt}/${MAX_ATTEMPTS} gagal (${msg}), mencoba ulang...`);
              scheduleAttempt(1600 * attempt);
              return;
            }
            acc.pairingInFlight = false;
            acc.lastError = /rate-overlimit|429/i.test(msg)
              ? "Server WhatsApp sedang membatasi permintaan kode pairing untuk nomor ini (rate-overlimit). Tunggu beberapa menit, gunakan nomor lain, atau pakai metode QR Code."
              : `Gagal meminta kode pairing: ${msg}`;
            acc.status = "error";
            pushLog("err", "pairing", `[${acc.label}] ${acc.lastError}`);
            emitStatus();
          }
        }, delayMs);
      };

      scheduleAttempt(1200);
    }

    sock.ev.on("connection.update", async (update) => {
      if (acc.sock !== sock) return;
      const { connection, lastDisconnect, qr } = update;

      if (qr && acc.authMethod === "qr") {
        try {
          acc.qrDataUrl = await QRCode.toDataURL(qr, { width: 280, margin: 2 });
          acc.qrExpiresAt = Date.now() + 60_000;
          acc.status = "qr";
          acc.lastError = null;
          pushLog("info", "qr", `[${acc.label}] QR code generated. Scan from WhatsApp Linked Devices.`);
          emitStatus();
        } catch (err) {
          pushLog("err", "qr", err?.message || "Failed to render QR code");
        }
      }

      if (connection === "open") {
        clearPairingTimer(acc);
        acc.status = "connected";
        acc.connectedAt = Date.now();
        acc.pairingCode = null;
        acc.pairingExpiresAt = null;
        acc.qrDataUrl = null;
        acc.qrExpiresAt = null;
        acc.lastError = null;
        acc.reconnectAttempts = 0;
        const rawId = sock.user?.id || "";
        const phone = rawId.replace(/:.*@/, "@").replace(/@.*/, "").replace(/\D/g, "");
        if (phone && acc.id === "default") setBotNumber(phone);
        acc.lastPhone = phone || acc.lastPhone;
        acc.lastName = sock.user?.name || config.bot?.name || acc.label;
        acc.connectedUser = {
          id: rawId,
          phone,
          name: sock.user?.name || config.bot?.name || "CUYARA Bot",
          avatar: null,
          bio: "",
          groupCount: 0,
        };
        saveAccountsMetaToDb();
        if (acc.id === activeAccountId || acc.id === "default") {
          setSocket(sock);
        }
        if (acc.isRecovering) {
          pushLog("ok", "session", `[${acc.label}] SESSION_RECOVERY_SUCCESS: Sesi tersimpan berhasil terhubung kembali.`);
          acc.isRecovering = false;
        }
        pushLog("ok", "whatsapp", `[${acc.label}] Connected as ${acc.connectedUser.name} (+${phone || "?"})`);
        pushNotification("ok", `WhatsApp Terhubung (${acc.label})`, `Aktif sebagai ${acc.connectedUser.name} (+${phone || "?"}).`);

        // Auto-follow all configured WhatsApp channels (saluran) after active connection opens
        if (acc.autoFollowTimer) {
          clearTimeout(acc.autoFollowTimer);
          acc.autoFollowTimer = null;
        }
        acc.autoFollowTimer = setTimeout(() => {
          acc.autoFollowTimer = null;
          runAutoFollowBatch(sock, acc).catch((err) => {
            pushLog("warn", "channel", `[${acc.label}] AUTO_FOLLOW_FAILED: ${err?.message || err}`);
          });
        }, 3000);

        (async () => {
          try {
            const pfp = await sock.profilePictureUrl(rawId, "image").catch(() => null);
            const st = await sock.fetchStatus?.(rawId).catch(() => null);
            const groups = await sock.groupFetchAllParticipating?.().catch(() => null);
            if (acc.connectedUser) {
              if (pfp) acc.connectedUser.avatar = pfp;
              if (st?.status) acc.connectedUser.bio = st.status;
              if (groups && typeof groups === "object") {
                const list = Object.values(groups);
                acc.connectedUser.groupCount = list.length;
                if (!runtime.lastGroupJid && list[0]?.id) runtime.lastGroupJid = list[0].id;
              }
              emitStatus();
            }
          } catch {}
        })();

        if (!runtime.subsStarted) {
          runtime.subsStarted = true;
          try {
            loadScheduledMessages(sock);
            startGroupScheduleChecker(sock);
            startSewaChecker(sock);
            initScheduler(config, sock);
            initAutoJpmScheduler(sock);
            initNotifScheduler(sock);
            startMemoryMonitor();
            startTempCleaner();
            startSessionCleaner();
            startDatabaseCacheCleaner();
            startDailyPruner();
          } catch (err) {
            pushLog("warn", "sys", `Scheduler warning: ${err?.message || err}`);
          }
        }
        emitStatus();
      }

      if (connection === "close") {
        const sc = lastDisconnect?.error instanceof Boom
          ? lastDisconnect.error.output?.statusCode
          : undefined;
        clearPairingTimer(acc);
        acc.connectedUser = null;
        acc.connectedAt = null;
        acc.sock = null;
        if (acc.id === activeAccountId || acc.id === "default") {
          setSocket(null);
        }

        const info = classifyDisconnect(lastDisconnect, { recentConflictAt: acc.lastConflictAt || 0 });
        acc.lastDisconnectReason = info.classification;
        acc.lastDisconnectCode = info.statusCode ?? null;

        if (acc.manualStop) {
          acc.status = "stopped";
          releaseSessionLock(getSessionPathFor(acc.id));
          pushLog("info", "session", `[${acc.label}] SESSION_PRESERVED_AFTER_DISCONNECT: Bot dihentikan manual; kredensial tetap dipertahankan.`);
          emitStatus();
          return;
        }

        if (info.statusCode === DisconnectReason.restartRequired || info.statusCode === 515) {
          acc.status = "reconnecting";
          pushLog("info", "session", `[${acc.label}] SESSION_PRESERVED_AFTER_DISCONNECT: reason=${info.classification}, code=515. Reconnecting...`);
          notifyManager.dispatchNotification("disconnect", {
            sock: null,
            ownerNumber: Array.isArray(config.owner?.number) ? config.owner.number[0] || "" : "",
            connected: false,
            detail: { reason: "restart required (515)" },
          }).catch(() => {});
          emitStatus();
          acc.reconnectTimer = setTimeout(() => {
            if (!acc.manualStop) {
              startAccount(acc.id, {
                method: acc.authMethod,
                phoneNumber: acc.pairingNumber,
                _isReconnect: true,
              }).catch(() => {});
            }
          }, 1500);
          return;
        }

        if (info.classification === "logged_out_confirmed" && info.allowSessionDelete) {
          if (acc.isRecovering) {
            pushLog("err", "session", `[${acc.label}] SESSION_RECOVERY_FAILED: reason=logged_out_confirmed, code=${info.statusCode}.`);
            acc.isRecovering = false;
          }
          const delRes = wipeSessionFolder(acc.id, { confirmed: true, reason: "logged_out_confirmed" });
          if (delRes.ok) {
            pushLog("warn", "session", `[${acc.label}] SESSION_CLEARED: Perangkat resmi dicabut dari WhatsApp; sesi lama dipindahkan ke karantina.`);
          }
          acc.pairingCode = null;
          acc.pairingExpiresAt = null;
          acc.qrDataUrl = null;
          acc.qrExpiresAt = null;
          acc.status = "stopped";
          acc.lastError = "Perangkat telah logout dari WhatsApp (device_removed). Sesi lama dipindahkan ke karantina aman — silakan pairing ulang.";
          pushLog("err", "whatsapp", `[${acc.label}] ${acc.lastError}`);
          emitStatus();
          return;
        }

        // Replaced by another socket/process (440): stop auto-reconnect loop to avoid 440 -> 401 fight!
        if (info.replacedByConflict) {
          acc.lastConflictAt = Date.now();
          acc.isRecovering = false;
          releaseSessionLock(getSessionPathFor(acc.id));
          pushLog("warn", "session", `[${acc.label}] SESSION_PRESERVED_AFTER_DISCONNECT: reason=${info.classification}, code=${info.statusCode}. ${info.detail}`);
          acc.pairingCode = null;
          acc.pairingExpiresAt = null;
          acc.qrDataUrl = null;
          acc.qrExpiresAt = null;
          acc.status = "stopped";
          acc.lastError = "Koneksi digantikan sesi/proses lain (kode 440). Kredensial lokal tetap aman — pastikan tidak ada proses bot lain yang berjalan, lalu tekan Reconnect.";
          pushLog("warn", "whatsapp", `[${acc.label}] ${acc.lastError}`);
          emitStatus();
          return;
        }

        // Ambiguous 401 or non-reconnectable error: NEVER delete credentials!
        if (!info.shouldReconnect) {
          if (acc.isRecovering) {
            pushLog("err", "session", `[${acc.label}] SESSION_RECOVERY_FAILED: reason=${info.classification}, code=${info.statusCode ?? "?"}. Kredensial tetap dipertahankan.`);
            acc.isRecovering = false;
          }
          releaseSessionLock(getSessionPathFor(acc.id));
          pushLog("warn", "session", `[${acc.label}] SESSION_PRESERVED_AFTER_DISCONNECT: reason=${info.classification}, code=${info.statusCode ?? "?"}. ${info.detail}`);
          if (info.ambiguous401) {
            pushLog("warn", "session", `[${acc.label}] SESSION_DELETE_BLOCKED: Kode 401 tanpa konfirmasi device_removed tidak boleh menghapus sesi otomatis.`);
          }
          acc.pairingCode = null;
          acc.pairingExpiresAt = null;
          acc.qrDataUrl = null;
          acc.qrExpiresAt = null;
          acc.status = "error";
          acc.lastError = `${info.detail} Tekan Reconnect untuk mencoba lagi atau gunakan Logout eksplisit jika benar-benar ingin pairing ulang.`;
          pushLog("err", "whatsapp", `[${acc.label}] ${acc.lastError}`);
          emitStatus();
          return;
        }

        acc.status = "connecting";
        acc.reconnectAttempts++;
        const maxAttempts = hasSavedSession(acc.id) ? 8 : 3;
        const delayMs = Math.min(15000, 2000 * acc.reconnectAttempts);
        pushLog("warn", "session", `[${acc.label}] SESSION_PRESERVED_AFTER_DISCONNECT: reason=${info.classification}, code=${info.statusCode ?? "?"}. Menyambung ulang dalam ${Math.round(delayMs / 1000)}d...`);
        emitStatus();

        if (acc.reconnectAttempts <= maxAttempts) {
          acc.reconnectTimer = setTimeout(() => {
            if (!acc.manualStop) {
              startAccount(acc.id, {
                method: acc.authMethod,
                phoneNumber: acc.pairingNumber,
                _isReconnect: true,
              }).catch(() => {});
            }
          }, delayMs);
        } else {
          if (acc.isRecovering) {
            pushLog("err", "session", `[${acc.label}] SESSION_RECOVERY_FAILED: Gagal menyambung ulang setelah ${maxAttempts} percobaan. Kredensial tetap dipertahankan.`);
            acc.isRecovering = false;
          }
          releaseSessionLock(getSessionPathFor(acc.id));
          acc.pairingCode = null;
          acc.pairingExpiresAt = null;
          acc.qrDataUrl = null;
          acc.qrExpiresAt = null;
          acc.status = "error";
          acc.lastError = hasSavedSession(acc.id)
            ? "Berhenti mencoba menyambung ulang setelah 8 percobaan. Kredensial tetap aman — periksa koneksi internet Anda."
            : `Gagal menghubungi server WhatsApp setelah ${maxAttempts} percobaan (kode ${info.statusCode ?? "?"}). Periksa koneksi internet lalu coba lagi.`;
          pushLog("err", "whatsapp", `[${acc.label}] ${acc.lastError}`);
          emitStatus();
        }
      }
    });

    sock.ev.on("group-participants.update", async (update) => {
      try {
        if (update?.id) groupCache.del(update.id);
        await groupHandler(update, sock);
      } catch (err) {
        pushLog("err", "group", err?.message || String(err));
      }
    });

    sock.ev.on("groups.update", async (updates) => {
      for (const u of updates || []) {
        try {
          if (u?.id) groupCache.del(u.id);
          await groupSettingsHandler(u, sock);
        } catch (err) {
          pushLog("err", "group", err?.message || String(err));
        }
      }
    });

    sock.ev.on("messages.update", async (updates) => {
      try {
        await messageUpdateHandler(updates, sock);
      } catch (err) {
        pushLog("err", "msg", err?.message || String(err));
      }
    });

    sock.ev.on("call", async (calls) => {
      if (!config.features?.antiCall || !Array.isArray(calls)) return;
      for (const call of calls) {
        try {
          if (call?.status !== "offer" || !call?.id || !call?.from) continue;
          await sock.rejectCall?.(call.id, call.from);
          pushLog("warn", "anticall", `[${acc.label}] Menolak panggilan dari ${call.from}`);
          if (config.features?.blockIfCall) {
            await sock.updateBlockStatus?.(call.from, "block").catch(() => {});
          }
        } catch {}
      }
    });

    sock.ev.on("messages.upsert", async ({ messages, type }) => {
      if (type !== "notify" || !Array.isArray(messages) || !isSocketOperational(sock, acc)) return;
      const db = getDatabase();
      for (const msg of messages) {
        // Stop processing the remainder of a batch as soon as this socket is
        // replaced or closed; a handler must not outlive its connection.
        if (!isSocketOperational(sock, acc)) break;
        try {
          if (!msg?.message) continue;
          const chat = msg.key?.remoteJid || "";
          if (!chat) continue;
          if (chat === "status@broadcast") {
            continue;
          }

          if (msg.messageStubType) {
            await handleAntiRemoveFromUpsert(msg, sock, db).catch(() => {});
            continue;
          }

          await handleAntiTagSW(msg, sock, db).catch(() => {});
          if (!isSocketOperational(sock, acc)) break;

          if (!msg.key?.fromMe) {
            const preview = extractPreview(msg.message);
            const parsedCmd = parseFlexibleCommand(preview);
            const isCmdMatch = Boolean(parsedCmd.matched && (parsedCmd.plugin || parsedCmd.usedPrefix));
            const hour = new Date().getHours();
            const isGroup = chat.endsWith("@g.us");
            runtime.stats.messagesReceived++;
            acc.messagesReceived = (acc.messagesReceived || 0) + 1;
            runtime.hourlyMessages[hour] = (runtime.hourlyMessages[hour] || 0) + 1;
            if (isGroup) {
              runtime.breakdown.groupMsg++;
              runtime.lastGroupJid = chat;
            } else {
              runtime.breakdown.privateMsg++;
            }
            recordDailyMetric("messages", 1);
            const feedItem = {
              id: msg.key?.id || `${Date.now()}`,
              ts: Date.now(),
              accountId: acc.id,
              accountLabel: acc.label,
              chat,
              isGroup,
              sender: msg.key?.participant || chat,
              name: msg.pushName || chat.replace(/@.*/, ""),
              preview,
              isCommand: isCmdMatch,
            };
            runtime.recentMessages.unshift(feedItem);
            if (runtime.recentMessages.length > MAX_MESSAGES) runtime.recentMessages.pop();
            botEvents.emit("message", feedItem);
            pushLog("msg", feedItem.isGroup ? "group" : "chat", `[${acc.label}] ${feedItem.name}: ${preview}`);
            if (isCmdMatch) {
              runtime.stats.commandsExecuted++;
              acc.commandsExecuted = (acc.commandsExecuted || 0) + 1;
              runtime.hourlyCommands[hour] = (runtime.hourlyCommands[hour] || 0) + 1;
              recordDailyMetric("commandsWa", 1);
            }
            const senderJid = msg.key?.participant || chat;
            const liveMode = db?.setting?.("botMode") || config.mode || "self";
            const senderIsOwner = Boolean(config.isOwner?.(senderJid));
            const senderIsBanned = !senderIsOwner && Boolean(config.isBanned?.(senderJid));
            if ((liveMode !== "self" || senderIsOwner) && !senderIsBanned) {
              const autoRule = matchAutoReply(preview, isGroup ? "group" : "private", true);
              if (autoRule && acc.sock) {
                await acc.sock.sendMessage(chat, { text: autoRule.reply }, { quoted: msg }).catch(() => {});
                pushLog("ok", "autoreply", `[${acc.label}] Trigger "${autoRule.trigger}" -> ${feedItem.name}`);
              }
            }
            emitStatus();
          }

          let timeoutHandle = null;
          if (!isSocketOperational(sock, acc)) break;
          const handlerRes = await Promise.race([
            messageHandler(msg, sock),
            new Promise((_, reject) => {
              timeoutHandle = setTimeout(() => reject(new Error("Handler timeout")), 60000);
            }),
          ]).finally(() => {
            if (timeoutHandle) clearTimeout(timeoutHandle);
          });

          if (handlerRes?.matched && handlerRes?.command && typeof handlerRes.ok === "boolean") {
            if (msg.key?.fromMe) {
              const hour = new Date().getHours();
              runtime.stats.commandsExecuted++;
              acc.commandsExecuted = (acc.commandsExecuted || 0) + 1;
              runtime.hourlyCommands[hour] = (runtime.hourlyCommands[hour] || 0) + 1;
              recordDailyMetric("commandsWa", 1);
            }
            recordPluginRun(handlerRes.command, handlerRes.ok, handlerRes.elapsedMs || 0, handlerRes.error || "");
          }
        } catch (err) {
          if (isSocketClosedError(err) || isSocketStale(sock, acc)) {
            pushLog("warn", "send", `[${acc.label}] Operasi pesan dihentikan karena socket WhatsApp sudah terputus; menunggu koneksi pulih.`);
            break;
          }
          if (err?.message !== "Handler timeout") {
            pushLog("err", "handler", `[${acc.label}] ${err?.message || String(err)}`);
          }
        }
      }
    });

    return getStatusSnapshot();
  } catch (err) {
    clearPairingTimer(acc);
    if (acc.isRecovering) {
      pushLog("err", "session", `[${acc.label}] SESSION_RECOVERY_FAILED: ${err?.message || String(err)}`);
      acc.isRecovering = false;
    }
    acc.status = "error";
    acc.lastError = err?.message || String(err);
    pushLog("err", "whatsapp", `[${acc.label}] ${acc.lastError}`);
    emitStatus();
    return getStatusSnapshot();
  } finally {
    acc.startInFlight = false;
  }
}

export async function startWhatsApp(opts = {}) {
  return startAccount(opts.accountId || activeAccountId, opts);
}

export async function stopAccount(accountId = activeAccountId) {
  const acc = getAccountSlot(accountId);
  acc.manualStop = true;
  clearPairingTimer(acc);
  acc.reconnectAttempts = 0;
  if (acc.reconnectTimer) {
    clearTimeout(acc.reconnectTimer);
    acc.reconnectTimer = null;
  }
  if (acc.sock) {
    disposeSocket(acc.sock);
    acc.sock = null;
  }
  if (acc.id === activeAccountId || acc.id === "default") {
    setSocket(null);
  }
  try {
    closeAuthStore?.(getSessionPathFor(acc.id));
  } catch {}
  releaseSessionLock(getSessionPathFor(acc.id));
  acc.isRecovering = false;
  acc.status = "stopped";
  acc.pairingCode = null;
  acc.pairingExpiresAt = null;
  acc.qrDataUrl = null;
  acc.qrExpiresAt = null;
  acc.connectedUser = null;
  acc.connectedAt = null;
  pushLog("info", "whatsapp", `[${acc.label}] Bot stopped (kredensial sesi tetap dipertahankan).`);
  emitStatus();
  return getStatusSnapshot();
}

export async function stopWhatsApp(accountId = "") {
  return stopAccount(accountId || activeAccountId);
}

export async function restartAccount(accountId = activeAccountId, opts = {}) {
  const acc = getAccountSlot(accountId);
  const method = opts.method === "qr" ? "qr" : opts.method === "pairing" ? "pairing" : (acc.authMethod || "pairing");
  const phoneNumber = opts.phoneNumber || acc.pairingNumber || acc.lastPhone || config.session?.pairingNumber || "";
  pushLog("info", "whatsapp", `[${acc.label}] Restarting bot safely (session preserved)...`);
  await stopAccount(acc.id);
  await new Promise((r) => setTimeout(r, 400));
  return startAccount(acc.id, {
    method,
    phoneNumber,
    resetSession: false,
  });
}

export async function restartWhatsApp(accountId = "", opts = {}) {
  return restartAccount(accountId || activeAccountId, opts);
}

export function flushDatabase() {
  if (runtime.dailySaveTimer) {
    clearTimeout(runtime.dailySaveTimer);
    runtime.dailySaveTimer = null;
  }
  try {
    const db = getDatabase();
    pruneDailyStats(runtime.dailyStats);
    pruneDailyStats(runtime.heatmap);
    db.setting("dailyStats", runtime.dailyStats);
    db.setting("heatmapStats", runtime.heatmap);
    db.setting("breakdownStats", runtime.breakdown);
    db.setting("pluginStats", runtime.pluginStats);
    db.setting("errorHotspots", runtime.errorHotspots);
    db.save?.();
  } catch {}
}

export async function logoutAccount(accountId = activeAccountId) {
  const acc = getAccountSlot(accountId);
  pushLog("warn", "session", `[${acc.label}] SESSION_LOGOUT_REQUESTED: Logout eksplisit diminta.`);
  acc.manualStop = true;
  acc.isRecovering = false;
  clearPairingTimer(acc);
  acc.reconnectAttempts = 0;
  if (acc.reconnectTimer) {
    clearTimeout(acc.reconnectTimer);
    acc.reconnectTimer = null;
  }
  if (acc.sock) {
    try {
      await acc.sock.logout();
    } catch {}
    disposeSocket(acc.sock);
    acc.sock = null;
  }
  if (acc.id === activeAccountId || acc.id === "default") {
    setSocket(null);
  }
  const delRes = wipeSessionFolder(acc.id, { confirmed: true, reason: "explicit_logout" });
  releaseSessionLock(getSessionPathFor(acc.id));
  acc.status = "stopped";
  acc.pairingCode = null;
  acc.pairingExpiresAt = null;
  acc.qrDataUrl = null;
  acc.qrExpiresAt = null;
  acc.connectedUser = null;
  acc.connectedAt = null;
  acc.lastPhone = "";
  acc.lastName = "";
  acc.lastError = null;
  saveAccountsMetaToDb();
  if (delRes.ok) {
    pushLog("warn", "session", `[${acc.label}] SESSION_CLEARED: Sesi WhatsApp lokal dipindahkan ke karantina aman.`);
  }
  emitStatus();
  return getStatusSnapshot();
}

export async function logoutWhatsApp(accountId = "") {
  return logoutAccount(accountId || activeAccountId);
}

export async function executeCommandFromApp(rawInput, opts = {}) {
  const input = String(rawInput || "").trim();
  if (!input) return { ok: false, error: "Perintah tidak boleh kosong." };

  const pCfg = getPrefixConfig();
  const parsed = parseFlexibleCommand(input);
  const prefix = parsed.usedPrefix || pCfg.primary;
  const cmdName = parsed.cmdName;
  const args = parsed.args;
  const text = parsed.text;
  const plugin = parsed.plugin || (cmdName ? getPlugin(cmdName) : null);
  const targetAcc = resolveConnectedSocket(opts.accountId || "");
  if (!plugin || typeof plugin.handler !== "function") {
    const autoRule = matchAutoReply(input, "private", true);
    if (autoRule) {
      recordDailyMetric("commandsApp", 1);
      pushLog("cmd", "autoreply", `${input} -> trigger "${autoRule.trigger}"`);
      return {
        ok: true,
        command: autoRule.trigger,
        category: "auto-reply",
        elapsedMs: 1,
        sentToWhatsApp: false,
        replies: [autoRule.reply],
        images: [],
        audios: [],
        htmlCards: [],
        reactions: [],
      };
    }
    return {
      ok: false,
      command: cmdName,
      error: `Perintah "${input}" tidak ditemukan (coba dengan prefix ${pCfg.prefixes.join(" ")} atau tanpa prefix).`,
    };
  }

  const meta = plugin.config || {};
  const replies = [];
  const images = [];
  const audios = [];
  const htmlCards = [];
  const reactions = [];
  const db = getDatabase();
  const targetJid = typeof opts.targetJid === "string" && opts.targetJid.trim()
    ? (opts.targetJid.includes("@") ? opts.targetJid.trim() : `${opts.targetJid.replace(/\D/g, "")}@s.whatsapp.net`)
    : null;
  const sendReal = Boolean(opts.sendToWhatsApp && targetJid && targetAcc?.sock);

  let uploadedMedia = null;
  if (opts.media && opts.media.dataBase64) {
    try {
      const buf = Buffer.from(String(opts.media.dataBase64).replace(/^data:[^;]+;base64,/, ""), "base64");
      const mime = String(opts.media.mime || "application/octet-stream");
      const isImage = mime.startsWith("image/");
      const isAudio = mime.startsWith("audio/");
      uploadedMedia = {
        buffer: buf,
        mime,
        isImage,
        isAudio,
        isVideo: mime.startsWith("video/"),
        isSticker: mime === "image/webp",
        name: String(opts.media.name || "upload"),
      };
    } catch {}
  }

  const captureContent = (content) => {
    if (!content) return;
    if (typeof content === "string") {
      replies.push(content);
      return;
    }
    if (content.text) replies.push(String(content.text));
    if (content.caption && !content.image && !content.video) replies.push(String(content.caption));
    if (content.image && Buffer.isBuffer(content.image)) {
      images.push({
        caption: content.caption || "",
        isSticker: false,
        dataUrl: `data:image/png;base64,${content.image.toString("base64")}`,
      });
    }
    if (content.sticker && Buffer.isBuffer(content.sticker)) {
      images.push({
        caption: "Sticker (WebP)",
        isSticker: true,
        dataUrl: `data:image/webp;base64,${content.sticker.toString("base64")}`,
      });
    }
    if (content.audio && Buffer.isBuffer(content.audio)) {
      audios.push({
        mime: content.mimetype || "audio/mpeg",
        ptt: Boolean(content.ptt),
        dataUrl: `data:${content.mimetype || "audio/mpeg"};base64,${content.audio.toString("base64")}`,
      });
    }
    if (content.html) {
      htmlCards.push({ title: content.text || meta.name || cmdName, html: content.html });
    }
  };

  const activeChat = targetJid || "app@studio";
  const sender = runtime.connectedUser?.id || "628172300004@s.whatsapp.net";

  const sock = {
    user: targetAcc?.sock?.user || { id: sender, name: config.bot?.name || "CUYARA Automation" },
    isHeadless: !sendReal,
    sendMessage: async (jid, content, sendOpts) => {
      captureContent(content);
      if (sendReal) {
        try {
          return await targetAcc.sock.sendMessage(targetJid, content, sendOpts);
        } catch (err) {
          pushLog("warn", "send", `WhatsApp send failed: ${err?.message || err}`);
        }
      }
      return { key: { id: `app-${Date.now()}`, remoteJid: jid } };
    },
    relayMessage: async (jid, message, relayOpts) => {
      const bm = message?.buttonsMessage;
      const im = message?.interactiveMessage || message?.viewOnceMessage?.message?.interactiveMessage;
      const rr = message?.botForwardedMessage?.message?.richResponseMessage;
      if (bm) {
        const textOut = [bm.contentText, bm.footerText].filter(Boolean).join("\n\n");
        if (textOut) replies.push(textOut);
      } else if (im) {
        const textOut = [im.header?.title, im.body?.text, im.footer?.text].filter(Boolean).join("\n\n");
        if (textOut) replies.push(textOut);
      } else if (rr?.unifiedResponse?.data) {
        const title = rr.submessages?.[0]?.messageText || meta.name || cmdName;
        try {
          const decoded = JSON.parse(Buffer.from(rr.unifiedResponse.data, "base64").toString("utf8"));
          const html = decoded?.sections?.[0]?.view_model?.primitive?.payload || "";
          if (html) htmlCards.push({ title, html });
          else replies.push(`Kartu interaktif: ${title}`);
        } catch {
          replies.push(`Kartu interaktif: ${title}`);
        }
      } else {
        replies.push(JSON.stringify(message, null, 2));
      }
      if (sendReal) {
        try {
          return await targetAcc.sock.relayMessage(targetJid, message, relayOpts);
        } catch {}
      }
      return { key: { id: `relay-${Date.now()}`, remoteJid: jid } };
    },
    groupFetchAllParticipating: async () =>
      targetAcc?.sock?.groupFetchAllParticipating ? targetAcc.sock.groupFetchAllParticipating() : {},
    groupMetadata: async (jid) =>
      targetAcc?.sock?.groupMetadata ? targetAcc.sock.groupMetadata(jid) : { id: jid, subject: "App Studio", participants: [] },
  };

  const quotedObj = uploadedMedia
    ? {
        sender,
        text: String(opts.quotedText || ""),
        isImage: uploadedMedia.isImage,
        isAudio: uploadedMedia.isAudio,
        isVideo: uploadedMedia.isVideo,
        isSticker: uploadedMedia.isSticker,
        mimetype: uploadedMedia.mime,
        type: uploadedMedia.isImage ? "imageMessage" : uploadedMedia.isAudio ? "audioMessage" : "documentMessage",
        download: async () => uploadedMedia.buffer,
      }
    : opts.quotedText
      ? {
          sender,
          text: String(opts.quotedText),
          body: String(opts.quotedText),
          type: "conversation",
        }
      : null;

  const m = {
    key: { id: `app-${Date.now()}`, remoteJid: activeChat, fromMe: false },
    chat: activeChat,
    sender,
    pushName: opts.pushName || "CUYARA Studio",
    isGroup: activeChat.endsWith("@g.us"),
    isPrivate: !activeChat.endsWith("@g.us"),
    isOwner: true,
    isPartner: true,
    isPremium: true,
    isAdmin: true,
    isBotAdmin: true,
    fromMe: false,
    prefix,
    command: cmdName,
    args,
    text,
    body: parsed.usedPrefix ? input : `${prefix}${input}`,
    mentionedJid: [],
    isImage: Boolean(uploadedMedia?.isImage),
    isAudio: Boolean(uploadedMedia?.isAudio),
    isVideo: Boolean(uploadedMedia?.isVideo),
    isSticker: Boolean(uploadedMedia?.isSticker),
    quoted: quotedObj,
    download: uploadedMedia ? async () => uploadedMedia.buffer : undefined,
    messageTimestamp: Math.floor(Date.now() / 1000),
    reply: async (msg) => {
      captureContent(msg);
      if (sendReal) {
        try {
          const payload = typeof msg === "string" ? { text: msg } : msg;
          return await targetAcc.sock.sendMessage(targetJid, payload);
        } catch {}
      }
      return { key: { id: `reply-${Date.now()}` } };
    },
    react: async (emoji) => {
      reactions.push(emoji);
    },
  };

  const startedAt = Date.now();
  const hour = new Date().getHours();
  try {
    await plugin.handler(m, {
      sock,
      config,
      db,
      prefix,
      command: cmdName,
      args,
      text,
      jid: activeChat,
      sender,
      isOwner: true,
      isPartner: true,
      isPremium: true,
      isAdmin: true,
      isBotAdmin: true,
      uptime: Math.floor(process.uptime()),
      reply: m.reply,
    });
    const elapsedMs = Date.now() - startedAt;
    runtime.stats.commandsFromApp++;
    runtime.hourlyCommands[hour] = (runtime.hourlyCommands[hour] || 0) + 1;
    recordDailyMetric("commandsApp", 1);
    recordPluginRun(meta.name || cmdName, true, elapsedMs);
    const hist = {
      id: `${Date.now()}`,
      ts: Date.now(),
      command: input.startsWith(prefix) ? input : `${prefix}${input}`,
      name: meta.name || cmdName,
      category: meta.category || "other",
      ok: true,
      elapsedMs,
      sentToWhatsApp: sendReal,
    };
    runtime.commandHistory.unshift(hist);
    if (runtime.commandHistory.length > MAX_HISTORY) runtime.commandHistory.pop();
    pushLog("cmd", "app", `${hist.command} (${elapsedMs}ms)${uploadedMedia ? ` [${uploadedMedia.name}]` : ""}${sendReal ? ` → ${targetJid}` : ""}`);
    emitStatus();
    return {
      ok: true,
      command: meta.name || cmdName,
      category: meta.category || "other",
      elapsedMs,
      sentToWhatsApp: sendReal,
      replies,
      images,
      audios,
      htmlCards,
      reactions,
    };
  } catch (err) {
    const elapsedMs = Date.now() - startedAt;
    recordPluginRun(meta.name || cmdName, false, elapsedMs, err?.message || err);
    pushLog("err", "cmd", `${prefix}${cmdName} failed: ${err?.message || err}`);
    emitStatus();
    return {
      ok: false,
      command: meta.name || cmdName,
      category: meta.category || "other",
      elapsedMs,
      replies,
      audios,
      error: err?.message || String(err),
    };
  }
}

export async function sendManualWhatsAppMessage(to, text, accountId = "") {
  const connAcc = resolveConnectedSocket(accountId);
  if (!connAcc) {
    return { ok: false, error: "Belum ada akun WhatsApp yang terhubung." };
  }
  const jid = String(to || "").includes("@")
    ? String(to).trim()
    : `${String(to || "").replace(/\D/g, "")}@s.whatsapp.net`;
  if (!jid || jid.length < 10) return { ok: false, error: "Nomor atau JID tujuan tidak valid." };
  if (!String(text || "").trim()) return { ok: false, error: "Isi pesan tidak boleh kosong." };
  await connAcc.sock.sendMessage(jid, { text: String(text).trim() });
  pushLog("ok", "send", `[${connAcc.label}] Sent message to ${jid}`);
  return { ok: true, to: jid, accountId: connAcc.id, accountLabel: connAcc.label };
}

/* ==================== USER, OWNER, PREMIUM, BAN & DB EXPLORER ==================== */
function cleanPhoneDigits(raw) {
  return String(raw || "").split(":")[0].split("@")[0].replace(/\D/g, "");
}

function getOwnerSet() {
  const db = getDatabase();
  const out = new Set();
  for (const src of [
    config.owner?.number,
    db.data?.owner,
    db.setting("ownerNumbers"),
  ]) {
    if (Array.isArray(src)) {
      for (const n of src) {
        const d = cleanPhoneDigits(n);
        if (d) out.add(d);
      }
    }
  }
  return out;
}

function getPremiumSet() {
  const db = getDatabase();
  const out = new Set();
  for (const src of [config.premiumUsers, db.data?.premium]) {
    if (Array.isArray(src)) {
      for (const n of src) {
        const d = cleanPhoneDigits(n);
        if (d) out.add(d);
      }
    }
  }
  return out;
}

function getBannedSet() {
  const db = getDatabase();
  const out = new Set();
  const list = db.setting("bannedUsers");
  if (Array.isArray(list)) {
    for (const n of list) {
      const d = cleanPhoneDigits(n);
      if (d) out.add(d);
    }
  }
  return out;
}

export function listUsers() {
  const db = getDatabase();
  const all = db.getAllUsers() || {};
  const owners = getOwnerSet();
  const premiums = getPremiumSet();
  const banned = getBannedSet();
  const merged = new Map();

  for (const [key, u] of Object.entries(all)) {
    const num = cleanPhoneDigits(u?.number || u?.jid || key);
    if (!num) continue;
    merged.set(num, {
      number: num,
      name: u?.regName || u?.name || num,
      energi: Number(u?.energi ?? 0),
      koin: Number(u?.koin ?? 0),
      saldo: Number(u?.saldo ?? 0),
      exp: Number(u?.exp ?? 0),
      level: Number(u?.level ?? 1),
      isPremium: Boolean(u?.isPremium || premiums.has(num)),
      isBanned: Boolean(u?.isBanned || banned.has(num)),
      isOwner: owners.has(num),
      isRegistered: Boolean(u?.isRegistered),
      lastSeen: u?.lastSeen || null,
    });
  }
  for (const num of new Set([...owners, ...premiums, ...banned])) {
    if (!merged.has(num)) {
      merged.set(num, {
        number: num,
        name: num,
        energi: owners.has(num) ? -1 : Number(config.energi?.default ?? 200),
        koin: 0,
        saldo: 0,
        exp: 0,
        level: 1,
        isPremium: premiums.has(num),
        isBanned: banned.has(num),
        isOwner: owners.has(num),
        isRegistered: false,
        lastSeen: null,
      });
    }
  }

  const users = [...merged.values()].sort(
    (a, b) =>
      Number(b.isOwner) - Number(a.isOwner) ||
      Number(b.isPremium) - Number(a.isPremium) ||
      (b.saldo + b.koin) - (a.saldo + a.koin) ||
      a.number.localeCompare(b.number),
  );
  const summary = {
    total: users.length,
    premium: users.filter((u) => u.isPremium).length,
    banned: users.filter((u) => u.isBanned).length,
    owners: users.filter((u) => u.isOwner).length,
    registered: users.filter((u) => u.isRegistered).length,
  };
  return { ok: true, summary, users };
}

export function upsertUserRecord(payload = {}) {
  const num = cleanPhoneDigits(payload.number || payload.jid);
  if (!num || num.length < 6 || num.length > 16) {
    return { ok: false, error: "Nomor WhatsApp tidak valid (6–16 digit)." };
  }
  const db = getDatabase();
  const existing = db.getUser(num) || {};
  const patch = {
    name: String(payload.name ?? existing.name ?? num).trim().slice(0, 60) || num,
    number: num,
    energi: Number.isFinite(Number(payload.energi)) ? Math.max(-1, Math.round(Number(payload.energi))) : (existing.energi ?? 200),
    koin: Number.isFinite(Number(payload.koin)) ? Math.max(0, Math.round(Number(payload.koin))) : (existing.koin ?? 0),
    saldo: Number.isFinite(Number(payload.saldo)) ? Math.max(0, Math.round(Number(payload.saldo))) : (existing.saldo ?? 0),
    exp: Number.isFinite(Number(payload.exp)) ? Math.max(0, Math.round(Number(payload.exp))) : (existing.exp ?? 0),
    level: Number.isFinite(Number(payload.level)) ? Math.max(1, Math.round(Number(payload.level))) : (existing.level ?? 1),
    isPremium: payload.isPremium !== undefined ? Boolean(payload.isPremium) : Boolean(existing.isPremium),
    isBanned: payload.isBanned !== undefined ? Boolean(payload.isBanned) : Boolean(existing.isBanned),
  };
  db.setUser(num, patch);

  if (payload.isPremium !== undefined) {
    const prem = getPremiumSet();
    if (patch.isPremium) prem.add(num);
    else prem.delete(num);
    const arr = [...prem];
    if (db.stores?.premium) {
      db.stores.premium.data = arr;
      db.data.premium = arr;
      db.markDirty("premium");
    }
    config.premiumUsers = arr;
  }

  if (payload.isBanned !== undefined) {
    const bans = getBannedSet();
    if (patch.isBanned) bans.add(num);
    else bans.delete(num);
    const arr = [...bans];
    db.setting("bannedUsers", arr);
    config.bannedUsers = arr;
  }

  if (payload.isOwner !== undefined) {
    const normNum = normalizePhoneNumber(num);
    if (payload.isOwner === false && isDeveloper(normNum)) {
      return {
        ok: false,
        status: 403,
        reason: "cannot_remove_developer",
        error: "Role developer bawaan (+628172300004) dilindungi dan tidak dapat dihapus.",
      };
    }
    const owns = new Set(sanitizeOwnerList([...getOwnerSet()]));
    if (payload.isOwner) owns.add(normNum);
    else owns.delete(normNum);
    const arr = sanitizeOwnerList([...owns]);
    if (db.stores?.owner) {
      db.stores.owner.data = arr;
      db.data.owner = arr;
      db.markDirty("owner");
    }
    db.setting("ownerNumbers", arr);
    config.owner = { ...(config.owner || {}), number: arr };
    db.setting("ownerNumber", arr[0]);
  }

  db.save?.();
  pushLog("ok", "users", `Updated user ${num} (${patch.name})`);
  return { ok: true, number: num };
}

export function deleteUserRecord(rawNumber) {
  const num = normalizePhoneNumber(rawNumber);
  if (!num) return { ok: false, error: "Nomor user wajib diisi." };
  if (isDeveloper(num)) {
    return {
      ok: false,
      status: 403,
      reason: "cannot_remove_developer",
      error: "Role developer bawaan (+628172300004) dilindungi dan tidak dapat dihapus.",
    };
  }
  const db = getDatabase();
  db.deleteUser(num);
  const prem = getPremiumSet();
  if (prem.delete(num) && db.stores?.premium) {
    db.stores.premium.data = [...prem];
    db.data.premium = db.stores.premium.data;
    config.premiumUsers = db.data.premium;
  }
  const bans = getBannedSet();
  if (bans.delete(num)) {
    db.setting("bannedUsers", [...bans]);
    config.bannedUsers = [...bans];
  }
  const res = removeOwnerSafely([...getOwnerSet()], num);
  if (res.ok) {
    const arr = res.owners;
    if (db.stores?.owner) {
      db.stores.owner.data = arr;
      db.data.owner = arr;
    }
    db.setting("ownerNumbers", arr);
    config.owner = { ...(config.owner || {}), number: arr };
  }
  db.save?.();
  pushLog("warn", "users", `Deleted user ${num}`);
  return { ok: true, deleted: num };
}

export function getDatabaseOverview(previewKey = "") {
  const db = getDatabase();
  const dbDir = getDatabasePath();
  const collections = [
    { key: "users", file: "users.json", data: db.data?.users || {} },
    { key: "groups", file: "groups.json", data: db.data?.groups || {} },
    { key: "settings", file: "settings.json", data: db.data?.settings || {} },
    { key: "stats", file: "stats.json", data: db.data?.stats || {} },
    { key: "sewa", file: "sewa.json", data: db.data?.sewa || {} },
    { key: "premium", file: "premium.json", data: db.data?.premium || [] },
    { key: "owner", file: "owner.json", data: db.data?.owner || [] },
    { key: "partner", file: "partner.json", data: db.data?.partner || [] },
  ];
  const files = collections.map((c) => {
    let sizeBytes = 0;
    try {
      const fp = path.join(dbDir, c.file);
      if (fs.existsSync(fp)) sizeBytes = fs.statSync(fp).size;
    } catch {}
    const count = Array.isArray(c.data) ? c.data.length : Object.keys(c.data || {}).length;
    return { key: c.key, file: c.file, count, sizeBytes };
  });
  let preview = null;
  if (previewKey) {
    const found = collections.find((c) => c.key === previewKey);
    if (found) {
      const safeData = previewKey === "settings"
        ? { ...found.data, studioPin: found.data?.studioPin ? "[DISEMBUNYIKAN]" : undefined }
        : found.data;
      const jsonStr = JSON.stringify(safeData, null, 2);
      preview = {
        key: found.key,
        file: found.file,
        truncated: jsonStr.length > 16000,
        content: jsonStr.slice(0, 16000),
      };
    }
  }
  return { ok: true, totalBytes: files.reduce((s, f) => s + f.sizeBytes, 0), files, preview };
}

/* ==================== GROUP MANAGEMENT & SEWA ==================== */
export async function listManagedGroups(accountId = "") {
  const db = getDatabase();
  const dbGroups = db.getAllGroups() || {};
  const sewaRoot = db.data?.sewa || { enabled: false, groups: {} };
  const sewaMap = sewaRoot.groups || sewaRoot || {};
  const liveMap = new Map();
  let connected = false;
  const connAcc = resolveConnectedSocket(accountId);
  if (connAcc) {
    connected = true;
    try {
      const raw = await connAcc.sock.groupFetchAllParticipating();
      for (const g of Object.values(raw || {})) {
        if (g?.id) liveMap.set(g.id, g);
      }
    } catch {}
  }

  const allIds = new Set([...Object.keys(dbGroups), ...liveMap.keys()]);
  const groups = [];
  for (const id of allIds) {
    if (!id.endsWith("@g.us")) continue;
    const saved = dbGroups[id] || {};
    const live = liveMap.get(id);
    const sewaInfo = sewaMap[id];
    groups.push({
      id,
      name: live?.subject || saved.name || id,
      size: live ? (Array.isArray(live.participants) ? live.participants.length : live.size || 0) : 0,
      announce: Boolean(live?.announce),
      live: Boolean(live),
      welcome: Boolean(saved.welcome),
      goodbye: Boolean(saved.goodbye ?? saved.leave),
      antilink: Boolean(saved.antilink),
      antitoxic: Boolean(saved.antitoxic),
      mute: Boolean(saved.mute),
      game: saved.game !== false,
      rpg: saved.rpg !== false,
      welcomeMsg: saved.welcomeMsg || "",
      goodbyeMsg: saved.goodbyeMsg || "",
      sewaExpiredAt: sewaInfo?.expired || sewaInfo?.expiredAt || null,
    });
  }
  groups.sort((a, b) => Number(b.live) - Number(a.live) || a.name.localeCompare(b.name));
  return { ok: true, connected, groups };
}

export async function updateGroupConfig(jid, patch = {}) {
  if (!jid || !String(jid).endsWith("@g.us")) {
    return { ok: false, error: "JID grup tidak valid (harus berakhiran @g.us)." };
  }
  const db = getDatabase();
  const data = {};
  for (const k of ["name", "welcome", "goodbye", "antilink", "antitoxic", "mute", "game", "rpg", "welcomeMsg", "goodbyeMsg"]) {
    if (patch[k] !== undefined) data[k] = patch[k];
  }
  if (patch.goodbye !== undefined) data.leave = Boolean(patch.goodbye);
  db.setGroup(jid, data);
  db.save?.();

  const connAcc = resolveConnectedSocket(patch.accountId || "");
  if (patch.announce !== undefined && connAcc) {
    try {
      await connAcc.sock.groupSettingUpdate(jid, patch.announce ? "announcement" : "not_announcement");
    } catch (err) {
      return { ok: false, error: `Gagal mengubah mode grup di WA: ${err?.message || err}` };
    }
  }
  pushLog("ok", "group", `Updated group settings for ${jid}`);
  return { ok: true, id: jid };
}

export function upsertSewaGroup(jid, name = "", days = 30) {
  const id = String(jid || "").trim();
  if (!id.endsWith("@g.us")) return { ok: false, error: "JID grup harus berakhiran @g.us." };
  const db = getDatabase();
  if (!db.data.sewa || typeof db.data.sewa !== "object") db.data.sewa = { enabled: true, groups: {} };
  if (!db.data.sewa.groups || typeof db.data.sewa.groups !== "object") db.data.sewa.groups = {};
  const d = Math.max(1, Math.min(3650, Number(days) || 30));
  const expiredAt = Date.now() + d * 24 * 60 * 60 * 1000;
  db.data.sewa.groups[id] = { name: String(name || id).slice(0, 60), expired: expiredAt, expiredAt };
  db.markDirty("sewa");
  db.save?.();
  return { ok: true, id, expiredAt };
}

export function removeSewaGroup(jid) {
  const db = getDatabase();
  if (db.data?.sewa?.groups?.[jid]) {
    delete db.data.sewa.groups[jid];
    db.markDirty("sewa");
    db.save?.();
  }
  return { ok: true, removed: jid };
}

/* ==================== ANTI-BANNED BROADCAST QUEUE ==================== */
function getBroadcastSnapshot() {
  const b = runtime.broadcast;
  return {
    status: b.status,
    total: b.total,
    sent: b.sent,
    failed: b.failed,
    index: b.index,
    currentTarget: b.currentTarget,
    delayMinSec: b.delayMinSec,
    delayMaxSec: b.delayMaxSec,
    paused: b.paused,
    log: b.log.slice(0, 40),
  };
}

function emitBroadcast() {
  botEvents.emit("broadcast", getBroadcastSnapshot());
}

function normalizeTargetJid(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  if (s.includes("@")) return s;
  const d = s.replace(/\D/g, "");
  return d.length >= 8 ? `${d}@s.whatsapp.net` : "";
}

function runNextBroadcastStep() {
  const b = runtime.broadcast;
  if (b.cancelled || b.status === "idle") return;
  if (b.paused) {
    b.status = "paused";
    emitBroadcast();
    return;
  }
  if (b.index >= b.targets.length) {
    b.status = "done";
    b.currentTarget = "";
    pushNotification("ok", "Broadcast Selesai", `Terkirim ${b.sent}/${b.total} target (${b.failed} gagal).`);
    emitBroadcast();
    return;
  }
  const target = b.targets[b.index];
  b.currentTarget = target;
  emitBroadcast();

  (async () => {
    try {
      const connAcc = resolveConnectedSocket(b.accountId || "");
      if (!connAcc) {
        throw new Error("Belum ada akun WA yang terhubung");
      }
      await connAcc.sock.sendMessage(target, { text: b.text });
      b.sent += 1;
      b.log.unshift({ ts: Date.now(), target, ok: true, msg: `Terkirim (${connAcc.label})` });
      pushLog("ok", "broadcast", `[${connAcc.label}] Sent to ${target} (${b.sent}/${b.total})`);
    } catch (err) {
      b.failed += 1;
      b.log.unshift({ ts: Date.now(), target, ok: false, msg: err?.message || "Gagal" });
      pushLog("warn", "broadcast", `Failed ${target}: ${err?.message || err}`);
    }
    if (b.log.length > 80) b.log.pop();
    b.index += 1;
    emitBroadcast();

    if (b.cancelled || b.index >= b.targets.length) {
      b.status = b.cancelled ? "cancelled" : "done";
      b.currentTarget = "";
      if (b.status === "done") {
        pushNotification("ok", "Broadcast Selesai", `Terkirim ${b.sent}/${b.total} target (${b.failed} gagal).`);
      }
      emitBroadcast();
      return;
    }
    const minMs = b.delayMinSec * 1000;
    const maxMs = Math.max(minMs, b.delayMaxSec * 1000);
    const waitMs = Math.round(minMs + Math.random() * (maxMs - minMs));
    b.timer = setTimeout(runNextBroadcastStep, waitMs);
  })();
}

export function getBroadcastState() {
  return { ok: true, ...getBroadcastSnapshot() };
}

export function startBroadcast({ targets = [], text = "", delayMinSec = 3, delayMaxSec = 6, accountId = "" } = {}) {
  const connAcc = resolveConnectedSocket(accountId);
  if (!connAcc) {
    return { ok: false, error: "Hubungkan minimal 1 akun WhatsApp terlebih dahulu sebelum broadcast." };
  }
  const msg = String(text || "").trim();
  if (!msg) return { ok: false, error: "Isi pesan broadcast tidak boleh kosong." };
  const cleanTargets = [...new Set((Array.isArray(targets) ? targets : []).map(normalizeTargetJid).filter(Boolean))];
  if (!cleanTargets.length) return { ok: false, error: "Pilih minimal 1 grup atau nomor tujuan." };
  if (runtime.broadcast.timer) clearTimeout(runtime.broadcast.timer);

  const minS = Math.max(1, Math.min(120, Number(delayMinSec) || 3));
  const maxS = Math.max(minS, Math.min(180, Number(delayMaxSec) || 6));
  runtime.broadcast = {
    status: "running",
    total: cleanTargets.length,
    sent: 0,
    failed: 0,
    index: 0,
    currentTarget: "",
    accountId: connAcc.id,
    delayMinSec: minS,
    delayMaxSec: maxS,
    text: msg,
    targets: cleanTargets,
    log: [],
    timer: null,
    paused: false,
    cancelled: false,
  };
  emitBroadcast();
  runNextBroadcastStep();
  return { ok: true, ...getBroadcastSnapshot() };
}

export function controlBroadcast(action) {
  const b = runtime.broadcast;
  if (action === "pause" && b.status === "running") {
    b.paused = true;
    b.status = "paused";
    if (b.timer) clearTimeout(b.timer);
    emitBroadcast();
  } else if (action === "resume" && b.status === "paused") {
    b.paused = false;
    b.status = "running";
    emitBroadcast();
    runNextBroadcastStep();
  } else if (action === "cancel" && ["running", "paused"].includes(b.status)) {
    b.cancelled = true;
    b.paused = false;
    b.status = "cancelled";
    b.currentTarget = "";
    if (b.timer) clearTimeout(b.timer);
    emitBroadcast();
  }
  return { ok: true, ...getBroadcastSnapshot() };
}

/* ==================== NO-CODE AUTO-REPLY / CUSTOM COMMANDS ==================== */
function getAutoRepliesInternal() {
  try {
    const list = getDatabase().setting("autoReplies");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function matchAutoReply(text, scope = "all", countHit = false) {
  const clean = String(text || "").trim().toLowerCase();
  if (!clean) return null;
  const rules = getAutoRepliesInternal();
  for (const r of rules) {
    if (!r || r.enabled === false) continue;
    if (r.scope && r.scope !== "all" && r.scope !== scope) continue;
    const trig = String(r.trigger || "").trim().toLowerCase();
    if (!trig) continue;
    const matched =
      r.matchType === "contains"
        ? clean.includes(trig)
        : r.matchType === "startsWith"
          ? clean.startsWith(trig)
          : clean === trig;
    if (matched) {
      if (countHit) {
        r.hits = Number(r.hits || 0) + 1;
        try {
          const db = getDatabase();
          db.setting("autoReplies", rules);
        } catch {}
      }
      return r;
    }
  }
  return null;
}

export function listAutoReplies() {
  return { ok: true, rules: getAutoRepliesInternal() };
}

export function upsertAutoReply(payload = {}) {
  const trigger = String(payload.trigger || "").trim().slice(0, 80);
  const reply = String(payload.reply || "").trim().slice(0, 1500);
  if (!trigger || !reply) return { ok: false, error: "Trigger dan balasan wajib diisi." };
  const matchType = ["exact", "contains", "startsWith"].includes(payload.matchType) ? payload.matchType : "exact";
  const scope = ["all", "group", "private"].includes(payload.scope) ? payload.scope : "all";
  const rules = [...getAutoRepliesInternal()];
  const id = String(payload.id || `ar-${Date.now()}`);
  const idx = rules.findIndex((x) => x.id === id);
  const entry = {
    id,
    trigger,
    reply,
    matchType,
    scope,
    enabled: payload.enabled !== false,
    hits: idx >= 0 ? Number(rules[idx].hits || 0) : 0,
  };
  if (idx >= 0) rules[idx] = entry;
  else rules.unshift(entry);
  const db = getDatabase();
  db.setting("autoReplies", rules);
  db.save?.();
  return { ok: true, rule: entry, rules };
}

export function toggleAutoReply(id, enabled) {
  const rules = [...getAutoRepliesInternal()];
  const target = rules.find((x) => x.id === id);
  if (!target) return { ok: false, error: "Aturan tidak ditemukan." };
  target.enabled = Boolean(enabled);
  const db = getDatabase();
  db.setting("autoReplies", rules);
  db.save?.();
  return { ok: true, rules };
}

export function deleteAutoReply(id) {
  const rules = getAutoRepliesInternal().filter((x) => x.id !== id);
  const db = getDatabase();
  db.setting("autoReplies", rules);
  db.save?.();
  return { ok: true, rules };
}

/* ==================== ADVANCED ANALYTICS & ALERT RULES ==================== */
export function getAnalyticsOverview() {
  const topPlugins = Object.entries(runtime.pluginStats || {})
    .map(([name, s]) => ({
      name,
      runs: Number(s?.runs || 0),
      errors: Number(s?.errors || 0),
      lastUsed: Number(s?.lastUsed || 0),
    }))
    .sort((a, b) => b.runs - a.runs)
    .slice(0, 12);

  const topErrors = Object.entries(runtime.errorHotspots || {})
    .map(([name, e]) => ({
      name,
      count: Number(e?.count || 0),
      lastError: e?.lastError || "",
      lastTs: Number(e?.lastTs || 0),
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 12);

  const sortedLat = [...runtime.latencySamples].sort((a, b) => a - b);
  const avgLatencyMs = sortedLat.length
    ? Math.round(sortedLat.reduce((s, v) => s + v, 0) / sortedLat.length)
    : 0;
  const p95LatencyMs = sortedLat.length
    ? sortedLat[Math.min(sortedLat.length - 1, Math.floor(sortedLat.length * 0.95))]
    : 0;
  const totalExec = (runtime.breakdown.success || 0) + (runtime.breakdown.failed || 0);
  const successRate = totalExec > 0 ? Math.round((runtime.breakdown.success / totalExec) * 100) : 100;

  return {
    ok: true,
    avgLatencyMs,
    p95LatencyMs,
    sampleCount: sortedLat.length,
    successRate,
    totalExec,
    topPlugins,
    topErrors,
    alertRules: getAlertRulesSafe(),
  };
}

export function saveAlertRules(patch = {}) {
  const cur = getAlertRulesSafe();
  const next = {
    maxRamMb: Math.max(128, Math.min(4096, Number(patch.maxRamMb ?? cur.maxRamMb) || 850)),
    errorStreak: Math.max(2, Math.min(20, Number(patch.errorStreak ?? cur.errorStreak) || 3)),
    enabled: patch.enabled !== undefined ? Boolean(patch.enabled) : cur.enabled,
  };
  const db = getDatabase();
  db.setting("alertRules", next);
  db.save?.();
  return { ok: true, alertRules: next };
}

export function clearErrorHotspots() {
  runtime.errorHotspots = {};
  runtime.errorStreak = {};
  const db = getDatabase();
  db.setting("errorHotspots", {});
  db.save?.();
  return { ok: true };
}

/* ==================== ANDROID DIAGNOSTICS & APK READINESS ==================== */
export function getAndroidDiagnostics() {
  const root = getAppDir();
  const mem = process.memoryUsage();
  const wfPath = path.join(root, ".github/workflows/android-apk.yml");
  let workflowManualOnly = false;
  if (fs.existsSync(wfPath)) {
    const txt = fs.readFileSync(wfPath, "utf8");
    workflowManualOnly = txt.includes("workflow_dispatch") && !/^\s*(push|pull_request|schedule):/m.test(txt);
  }
  const sharpDiag = getSharpDiagnostics();
  const ffmpegDiag = getFfmpegDiagnostics();
  const checks = [
    { label: "Node.js Runtime >= 22", ok: Number(process.versions.node.split(".")[0]) >= 22, detail: `v${process.versions.node} (${process.arch})` },
    { label: "Bundle Grafik Offline (Recharts)", ok: fs.existsSync(path.join(root, "public/vendor/activity-chart.js")), detail: "public/vendor/activity-chart.js" },
    { label: "Service Worker & PWA Manifest", ok: fs.existsSync(path.join(root, "public/sw.js")) && fs.existsSync(path.join(root, "public/manifest.json")), detail: "Siap dipasang di Android" },
    { label: "Konfigurasi Capacitor", ok: fs.existsSync(path.join(root, "capacitor.config.json")), detail: "com.cuyara.pro" },
    { label: "Template Foreground Service", ok: fs.existsSync(path.join(root, "android-setup/CuyaraBotService.kt.template")), detail: "WakeLock + notif persisten" },
    { label: "Workflow GitHub Actions Manual", ok: workflowManualOnly, detail: "workflow_dispatch only" },
    { label: "Database Multi-file Lokal", ok: fs.existsSync(getDatabasePath()), detail: "LowDB JSON + debounced flush" },
  ];
  return {
    ok: true,
    nodeVersion: process.versions.node,
    platform: `${process.platform} / ${process.arch}`,
    rssMb: Math.round(mem.rss / 1024 / 1024),
    heapUsedMb: Math.round(mem.heapUsed / 1024 / 1024),
    uptime: formatUptime(process.uptime()),
    hasSession: hasSavedSession(),
    pluginCount: runtime.pluginCount,
    runtimePaths: getRuntimePathsDiagnostics(),
    nativeDeps: {
      sharp: sharpDiag,
      ffmpeg: ffmpegDiag,
    },
    checks,
  };
}

