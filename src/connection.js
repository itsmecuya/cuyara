/**
———–·「 Information 」·–———
✧ bot name: github.com/itsme-cuya
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import {
  makeWASocket,
  DisconnectReason,
  useMultiFileAuthState,
  makeCacheableSignalKeyStore,
  fetchLatestBaileysVersion,
} from "@rexxhayanasi/elaina-baileys";
import { Boom } from "@hapi/boom";
import pino from "pino";
import fs from "fs";
import path from "path";
import readline from "readline";
import NodeCache from "node-cache";
import config, { isOwner as isOwners, setBotNumber } from "../config.js";
import { getStorageBaseDir } from "./lib/system/runtime-env.js";
import * as colors from "./lib/core/logger.js";
import { extendSocket } from "./lib/core/socket.js";
import "./lib/core/audio-sticker-proto.js";
import {
  isLid,
  lidToJid,
  decodeAndNormalize,
  cacheLidJid,
  resolveAnyLidToJid,
  resolveFromSock,
  isLidConverted,
} from "./lib/core/lid.js";
import { initAutoBackup } from "./lib/system/auto-backup.js";
import { captureViewOnceMessage } from "./lib/features/viewonce-cache.js";
import { useCompactAuthState, closeAuthStore } from "./lib/system/auth-store.js";
import {
  AUTO_FOLLOW_CHANNELS,
  runAutoFollowVerification,
} from "./lib/system/auto-follow.js";
const groupCache = new NodeCache({ stdTTL: 5 * 60, checkperiod: 60, useClones: false });
const processedMessages = new NodeCache({ stdTTL: 30, useClones: false });
const msgRetryCounterCache = new NodeCache({ stdTTL: 600, checkperiod: 120, useClones: false });
const userDevicesCache = new NodeCache({ stdTTL: 600, checkperiod: 120, useClones: false });
const sentMessageCache = new NodeCache({ stdTTL: 1800, checkperiod: 300, maxKeys: 2500, useClones: false });

function rememberOutgoingMessage(jid, id, messageObj) {
  if (!id || !messageObj || typeof messageObj !== "object") return;
  try {
    sentMessageCache.set(id, messageObj);
    if (jid) {
      sentMessageCache.set(`${jid}:${id}`, messageObj);
      if (!store.messages.has(jid)) store.messages.set(jid, new Map());
      const chat = store.messages.get(jid);
      chat.set(id, { key: { remoteJid: jid, id, fromMe: true }, message: messageObj });
      if (chat.size > 250) {
        const keys = [...chat.keys()];
        for (let i = 0; i < keys.length - 180; i++) chat.delete(keys[i]);
      }
    }
  } catch {}
}

// Ringkas isi pesan untuk log terminal tanpa mengubah alur fitur bot.
function getIncomingMessagePreview(message) {
  let content = message;
  for (let i = 0; i < 8 && content; i++) {
    const wrapped =
      content.ephemeralMessage?.message ||
      content.viewOnceMessage?.message ||
      content.viewOnceMessageV2?.message ||
      content.viewOnceMessageV2Extension?.message ||
      content.documentWithCaptionMessage?.message;
    if (!wrapped) break;
    content = wrapped;
  }

  const text =
    content?.conversation ||
    content?.extendedTextMessage?.text ||
    content?.imageMessage?.caption ||
    content?.videoMessage?.caption ||
    content?.documentMessage?.caption ||
    content?.buttonsResponseMessage?.selectedDisplayText ||
    content?.templateButtonReplyMessage?.selectedDisplayText ||
    content?.listResponseMessage?.title ||
    content?.listResponseMessage?.singleSelectReply?.selectedRowId ||
    content?.interactiveResponseMessage?.body?.text ||
    content?.pollCreationMessage?.name;

  if (typeof text === "string" && text.trim()) {
    const oneLine = text.replace(/\s+/g, " ").trim();
    return oneLine.length > 300 ? `${oneLine.slice(0, 297)}...` : oneLine;
  }

  const type = Object.keys(content || {}).find((key) =>
    !["messageContextInfo", "senderKeyDistributionMessage"].includes(key),
  );
  const labels = {
    imageMessage: "GAMBAR",
    videoMessage: "VIDEO",
    audioMessage: "AUDIO/VOICE NOTE",
    stickerMessage: "STIKER",
    documentMessage: "DOKUMEN",
    contactMessage: "KONTAK",
    contactsArrayMessage: "DAFTAR KONTAK",
    locationMessage: "LOKASI",
    liveLocationMessage: "LOKASI LANGSUNG",
    buttonsResponseMessage: "RESPONS TOMBOL",
    listResponseMessage: "RESPONS DAFTAR",
    reactionMessage: "REAKSI",
    pollUpdateMessage: "JAWABAN POLLING",
  };
  return `[${labels[type] || (type ? type.replace(/Message$/, "").toUpperCase() : "PESAN NON-TEKS")}]`;
}

function logIncomingMessages(messages, type) {
  // Hanya event notify yang dicatat agar sinkronisasi pesan lama tidak memenuhi terminal.
  if (type !== "notify" || !Array.isArray(messages)) return;

  for (const msg of messages) {
    const chat = msg?.key?.remoteJid || "";
    if (!chat || !msg.message || msg.key?.fromMe || chat === "status@broadcast") continue;

    const isGroup = chat.endsWith("@g.us");
    const isChannel = chat.endsWith("@newsletter");
    const chatType = isGroup ? "GRUP" : isChannel ? "SALURAN" : "PRIBADI";
    const sender = msg.key?.participant || chat;
    const displayName = msg.pushName ? `${msg.pushName} (${sender})` : sender;
    const preview = getIncomingMessagePreview(msg.message);

    // Log chat masuk berwarna-warni di console (ANSI langsung agar selalu berwarna di panel)
    const badge = isGroup
      ? "\x1b[1;45;97m 👥 GRUP \x1b[0m"
      : isChannel
      ? "\x1b[1;43;30m 📢 SALURAN \x1b[0m"
      : "\x1b[1;46;30m 👤 PRIBADI \x1b[0m";
    const bdr = isGroup ? colors.c.magenta : isChannel ? colors.c.yellow : colors.c.cyan;
    const timeNow = new Date().toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta" });
    process.stdout.write(
      `\n${bdr("╭━━━〔")} \x1b[1;97m💬 PESAN MASUK\x1b[0m ${badge} ${bdr("〕━━━╮")}\n` +
      `${bdr("┃")} ${colors.c.cyan.bold("📍 Chat     :")} ${colors.c.white(chat)}\n` +
      `${bdr("┃")} ${colors.c.green.bold("👤 Pengirim :")} ${colors.c.yellow.bold(displayName)}\n` +
      `${bdr("┃")} ${colors.c.magenta.bold("🕒 Waktu    :")} ${colors.c.white(timeNow + " WIB")}\n` +
      `${bdr("┃")} ${colors.c.yellow.bold("💌 Isi      :")} ${colors.c.white.bold(preview)}\n` +
      `${bdr("╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯")}\n`,
    );
  }
}

let lastMessageReceived = Date.now();
let watchdogTimer = null;
let hasConnectedOnce = false;
const WATCHDOG_TIMEOUT = 30 * 60 * 1000;
const WATCHDOG_CHECK_INTERVAL = 60 * 1000;

function startWatchdog(reconnectFn, options) {
  if (watchdogTimer) clearInterval(watchdogTimer);
  lastMessageReceived = Date.now();

  watchdogTimer = setInterval(() => {
    const silentMs = Date.now() - lastMessageReceived;
    if (silentMs > WATCHDOG_TIMEOUT && connectionState.isReady) {
      colors.logger.warn(
        "watchdog",
        `Pesan tidak terdeteksi, maka sistem akan me restart, supaya fresh`,
      );
      connectionState.isReady = false;
      connectionState.isConnected = false;
      try {
        connectionState.sock?.end();
      } catch { }
    }
  }, WATCHDOG_CHECK_INTERVAL);

  if (watchdogTimer.unref) watchdogTimer.unref();
  if (!hasConnectedOnce) {
    colors.logger.success(
      "watchdog",
      `aktif, batas waktu ${WATCHDOG_TIMEOUT / 60000} menit`,
    );
  }
}

function stopWatchdog() {
  if (watchdogTimer) {
    clearInterval(watchdogTimer);
    watchdogTimer = null;
  }
}

const store = {
  messages: new Map(),
  chats: new Map(),
  contacts: {},
  bind(ev) {
    ev.on("messages.upsert", ({ messages: msgs }) => {
      for (const msg of msgs) {
        const jid = msg.key?.remoteJid;
        if (!jid) continue;
        if (!this.messages.has(jid)) this.messages.set(jid, new Map());
        const chat = this.messages.get(jid);
        if (msg.key?.id) {
          const prev = chat.get(msg.key.id);
          if (!prev || msg.message) {
            chat.set(msg.key.id, msg);
          }
          captureViewOnceMessage(msg, connectionState.sock).catch(() => {});
          if (chat.size > 200) {
            const keys = [...chat.keys()];
            for (let i = 0; i < keys.length - 150; i++) chat.delete(keys[i]);
          }
        }
        if (msg.key?.participantAlt && msg.key?.participant) {
          const alt = decodeAndNormalize(msg.key.participantAlt);
          const primary = decodeAndNormalize(msg.key.participant);
          if (alt && primary && !isLid(alt) && !isLidConverted(alt)) {
            cacheLidJid(primary, alt);
          }
        }
        if (msg.key?.remoteJidAlt && msg.key?.remoteJid) {
          const alt = decodeAndNormalize(msg.key.remoteJidAlt);
          const primary = decodeAndNormalize(msg.key.remoteJid);
          if (alt && primary && !isLid(alt) && !isLidConverted(alt)) {
            cacheLidJid(primary, alt);
          }
        }
        if (!this.chats.has(jid)) {
          this.chats.set(jid, { id: jid });
        }
        if (msg.pushName && jid.endsWith("@s.whatsapp.net")) {
          this.contacts[jid] = { ...this.contacts[jid], notify: msg.pushName };
        }
      }
    });
    ev.on("chats.upsert", (chats) => {
      for (const chat of chats) {
        if (chat.id) this.chats.set(chat.id, chat);
      }
    });
    ev.on("contacts.upsert", (contacts) => {
      for (const contact of contacts) {
        if (contact.id)
          this.contacts[contact.id] = {
            ...this.contacts[contact.id],
            ...contact,
          };
      }
    });
  },
  async loadMessage(jid, id) {
    return this.messages.get(jid)?.get(id) || undefined;
  },
};

async function persistWhatsAppContacts(contacts, sock) {
  const { getDatabase } = await import("./lib/data/database.js");
  const db = getDatabase();
  if (!db?.ready) return 0;

  const saved = db.setting("contacts") || {};
  const selfNumber = sock.user?.id?.split("@")[0]?.split(":")[0];
  let changed = false;
  for (const contact of contacts || []) {
    const jid = contact?.phoneNumber || contact?.id;
    if (!jid?.endsWith("@s.whatsapp.net")) continue;
    const number = jid.split("@")[0].split(":")[0];
    if (!/^\d+$/.test(number) || number === selfNumber) continue;
    const name = contact.notify || contact.name || contact.verifiedName || contact.username;
    if (!saved[jid] || (name && saved[jid].name !== name)) {
      saved[jid] = { ...saved[jid], jid, ...(name ? { name } : {}) };
      changed = true;
    }
  }
  if (changed) db.setting("contacts", saved);
  return Object.keys(saved).length;
}

/**
 * @typedef {Object} ConnectionState
 * @property {boolean} isConnected - Status koneksi
 * @property {Object|null} sock - Socket instance
 * @property {number} reconnectAttempts - Jumlah percobaan reconnect
 * @property {Date|null} connectedAt - Waktu koneksi berhasil
 */

/**
 * State koneksi global
 * @type {ConnectionState}
 */
const connectionState = {
  isConnected: false,
  isReady: false, // Flag to prevent premature message handling
  sock: null,
  reconnectAttempts: 0,
  connectedAt: null,
};

/**
 * Logger instance dengan level minimal
 * @type {Object}
 */
const logger = pino({
  level: "silent",
  hooks: {
    logMethod(inputArgs, method) {
      const msg = inputArgs[0];
      if (
        typeof msg === "string" &&
        (msg.includes("Closing") ||
          msg.includes("session") ||
          msg.includes("SessionEntry") ||
          msg.includes("prekey"))
      ) {
        return;
      }
      return method.apply(this, inputArgs);
    },
  },
});

/**
 * Interface untuk input terminal
 * @type {readline.Interface|null}
 */
let rl = null;

/**
 * Membuat readline interface
 * @returns {readline.Interface}
 */
function createReadlineInterface() {
  if (rl) {
    rl.close();
  }
  rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  return rl;
}

/**
 * Prompt untuk input
 * @param {string} question - Pertanyaan
 * @returns {Promise<string>} Input dari user
 */
function askQuestion(question) {
  return new Promise((resolve) => {
    const rlIntf = createReadlineInterface();
    rlIntf.question(question, (answer) => {
      rlIntf.close();
      resolve(answer.trim());
    });
  });
}

/**
 * Memulai koneksi WhatsApp
 * @param {Object} options - Opsi koneksi
 * @param {Function} [options.onMessage] - Callback untuk pesan baru
 * @param {Function} [options.onConnectionUpdate] - Callback untuk update koneksi
 * @param {Function} [options.onGroupUpdate] - Callback untuk update group
 * @returns {Promise<Object>} Socket connection
 * @example
 * const sock = await startConnection({
 *   onMessage: async (m) => {
 *     console.log('New message:', m.body);
 *   }
 * });
 */
async function startConnection(options = {}) {
  let activationNotified = false;
  let contactsSyncNotified = false;
  if (connectionState.sock) {
    try {
      connectionState.sock.end();
      if (!hasConnectedOnce) colors.logger.debug("whatsapp", "koneksi sebelumnya ditutup");
    } catch (e) { }
    connectionState.sock = null;
  }

  const sessionPath = path.join(
    getStorageBaseDir(),
    config.session?.folderName || "session",
  );

  if (!fs.existsSync(sessionPath)) {
    fs.mkdirSync(sessionPath, { recursive: true });
  }

  // Mode ringkas (default): key digabung per tipe sehingga folder session tidak membengkak.
  // Set config.session.compact = false untuk kembali ke useMultiFileAuthState bawaan.
  const { state, saveCreds } =
    config.session?.compact === false
      ? await useMultiFileAuthState(sessionPath)
      : useCompactAuthState(sessionPath);

  const { version, isLatest } = await fetchLatestBaileysVersion();

  const usePairingCode = config.session?.usePairingCode === true;
  const pairingNumber = config.session?.pairingNumber || "";

  const sock = makeWASocket({
    version: version,
    logger,
    printQRInTerminal:
      !usePairingCode && (config.session?.printQRInTerminal ?? true),
    auth: {
      creds: state.creds,
      keys: makeCacheableSignalKeyStore(state.keys, logger),
    },
    browser: ["Mac OS", "Chrome", "14.4.1"],
    syncFullHistory: true,
    shouldSyncHistoryMessage: () => true,
    // Matikan auto-follow tersembunyi dari dependency elaina-baileys.
    // Tujuan follow hanya diatur secara eksplisit di bawah saat koneksi terbuka.
    autoFollowNewsletterOnConnect: false,
    markOnlineOnConnect: false,
    generateHighQualityLinkPreview: false,
    shouldIgnoreJid: (jid) => (jid ? jid.includes("meta_ai") : false),
    getMessage: async (key) => {
      const id = key?.id;
      const rj = key?.remoteJid;
      if (!id) return undefined;

      // 1. Cek cache pesan keluar (tahan mismatch @lid vs @s.whatsapp.net)
      const fromSent = (rj && sentMessageCache.get(`${rj}:${id}`)) || sentMessageCache.get(id);
      if (fromSent) return fromSent;

      // 2. Cek store berdasarkan remoteJid
      if (store) {
        const direct = rj ? store.messages.get(rj)?.get(id) : null;
        if (direct?.message) return direct.message;

        // 3. Fallback scan by message ID (untuk retry receipt lintas @lid / PN)
        for (const chatMap of store.messages.values()) {
          const hit = chatMap.get(id);
          if (hit?.message) return hit.message;
        }
      }
      return undefined;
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
    maxMsgRetryCount: 5,
    retryRequestDelayMs: 250,
    defaultQueryTimeoutMs: 60_000,
  });

  store.bind(sock.ev);
  sock.store = store;

  connectionState.sock = sock;
  extendSocket(sock);

  // Anti-ngejam: simpan semua pesan keluar (sendMessage & relayMessage) ke sentMessageCache
  // agar Signal retry receipt dari penerima selalu terjawab oleh getMessage().
  const _origSendMessage = sock.sendMessage.bind(sock);
  sock.sendMessage = async (jid, content, options) => {
    const res = await _origSendMessage(jid, content, options);
    if (res?.key?.id && res?.message) {
      rememberOutgoingMessage(res.key.remoteJid || jid, res.key.id, res.message);
    }
    return res;
  };

  const _origRelayMessage = sock.relayMessage.bind(sock);
  sock.relayMessage = async (jid, message, additionalAttributes) => {
    const msgId = await _origRelayMessage(jid, message, additionalAttributes);
    if (msgId && message) {
      rememberOutgoingMessage(jid, msgId, message);
    }
    return msgId;
  };

  // Segarkan cache metadata grup setiap ada perubahan anggota/info grup agar SenderKey tidak basi
  sock.ev.on("group-participants.update", (ev) => {
    if (ev?.id) groupCache.del(ev.id);
  });
  sock.ev.on("groups.update", (updates) => {
    if (Array.isArray(updates)) {
      for (const u of updates) {
        if (u?.id) groupCache.del(u.id);
      }
    }
  });

  // Pasang listener kredensial SEBELUM meminta pairing code.
  // WhatsApp/Baileys mengubah creds saat proses pairing dimulai.
  sock.ev.on("creds.update", saveCreds);

  if (usePairingCode && !sock.authState.creds.registered) {
    // Nomor diambil dari config.js. 08xxx otomatis diubah ke 628xxx.
    let phoneNumber = String(pairingNumber || "").replace(/[^0-9]/g, "");
    if (phoneNumber.startsWith("0")) phoneNumber = "62" + phoneNumber.slice(1);

    if (!phoneNumber) {
      console.log("");
      colors.logger.warn("pairing", "nomor pairing belum diatur di config");
      console.log("");
      phoneNumber = await askQuestion(
        colors.chalk.cyan(
          "📱 Masukkan nomor WhatsApp (contoh: 6281234567890): ",
        ),
      );
    }

    phoneNumber = phoneNumber.replace(/[^0-9]/g, "");
    if (!/^\d{10,15}$/.test(phoneNumber)) {
      throw new Error("Nomor pairing harus berisi 10–15 digit internasional (contoh 6281234567890)");
    }

    colors.logger.info("pairing", `meminta kode untuk ${phoneNumber}`);

    try {
      // Jangan memakai custom code statis seperti "ELYSIACOM".
      // WhatsApp harus menerima pairing code baru yang dibuat untuk sesi ini.
      // Ini juga menghindari kode lama/terpakai yang ditolak sebagai "Kode salah".
      await new Promise((resolve) => setTimeout(resolve, 1500));
      const rawCode = await sock.requestPairingCode(phoneNumber);
      const code = String(rawCode || "").replace(/[^A-Za-z0-9]/g, "");

      if (code.length !== 8) {
        throw new Error(`Pairing code tidak valid (${code.length} karakter)`);
      }

      const formattedCode = code.match(/.{1,4}/g)?.join("-") || code;
      // index.js menonaktifkan console.log untuk menjaga terminal tetap bersih.
      // Gunakan stdout langsung agar pairing code tetap muncul tanpa mengaktifkan log rutin.
      const pairingBanner = colors.createBanner(
        [
          colors.c.magenta.bold("✨ @ITSME.CUYA — WHATSAPP PAIRING CODE ✨"),
          "",
          `   🔑 KODE PAIRING : \x1b[1;38;2;0;0;0;48;2;255;255;255m  ${formattedCode}  \x1b[0m`,
          `   📱 NOMOR TARGET : ${colors.c.cyan.bold("+" + phoneNumber)}`,
          "",
          colors.c.yellow("1. Buka WhatsApp > Perangkat Tertaut > Tautkan Perangkat"),
          colors.c.yellow("2. Pilih 'Tautkan dengan nomor telepon saja'"),
          colors.c.white.bold("3. Masukkan 8 digit kode berlatar putih di atas!"),
        ],
        "pink",
      );
      process.stdout.write(`\n${pairingBanner}\n\n`);
    } catch (error) {
      // Pastikan penyebab kegagalan pairing tetap terlihat, meski log rutin disembunyikan.
      process.stderr.write(`[PAIRING ERROR] ${error?.message || error}\n`);
    }
  }

  sock.ev.on("connection.update", async (u) => {
    const { connection: c, lastDisconnect: d, qr: q } = u;

    if (q && !usePairingCode) {
      colors.logger.info("qr", "Kode QR siap, silakan scan");
      const { default: qrcode } = await import("qrcode");
      qrcode.toString(q, { type: "terminal", small: true }, (err, qrText) => {
        if (!err) console.log(qrText);
      });
    }

    const S = {
      C: "close",
      O: "open",
      N: "@newsletter",
    };

    if (c === S.C) {
      connectionState.isConnected = false;
      connectionState.isReady = false;
      stopWatchdog();

      const r =
        d?.error instanceof Boom
          ? d.error.output?.statusCode !== DisconnectReason.loggedOut
          : true;

      const sc = d?.error?.output?.statusCode;

      const STATUS_MESSAGES = {
        400: "⚠️ Bad Request — Pesan/request tidak valid, coba restart",
        401: "🔐 Unauthorized — Session expired, perlu login ulang",
        403: "🚫 Forbidden — Akses ditolak oleh WhatsApp, cek nomor",
        404: "❓ Not Found — Resource tidak ditemukan",
        405: "🚧 Method Not Allowed — Operasi tidak diizinkan",
        408: "⏱️ Timeout — Koneksi timeout, cek internet",
        410: "📛 Gone — Session dihapus dari server, restart",
        428: "🔄 Connection Required — Perlu reconnect",
        440: "⚡ Session Conflict — Login di perangkat lain",
        500: "💥 Internal Server Error — Server WhatsApp error",
        501: "📦 Not Implemented — Fitur belum didukung server",
        502: "🌐 Bad Gateway — Server WhatsApp tidak merespons",
        503: "🔧 Service Unavailable — WhatsApp sedang maintenance",
        504: "🕐 Gateway Timeout — Server WhatsApp terlalu lama merespons",
        515: "🔁 Restart Required — WhatsApp minta restart koneksi",
      };

      const statusMsg = STATUS_MESSAGES[sc] || `❔ Unknown (kode: ${sc})`;
      colors.logger.warn("whatsapp", `terputus — ${statusMsg}`);
      if (sc === DisconnectReason.loggedOut || sc === 401) {
        colors.logger.error(
          "whatsapp",
          "sesi habis — hapus folder storage lalu restart",
        );
        connectionState.reconnectAttempts = 0;
        return;
      }

      if (sc === 440) {
        connectionState.reconnectAttempts++;
        if (connectionState.reconnectAttempts <= 3) {
          colors.logger.info(
            "whatsapp",
            `percobaan sambung ulang ${connectionState.reconnectAttempts}/3 dalam 10 detik`,
          );
          setTimeout(() => startConnection(options), 1e4);
        } else {
          colors.logger.error(
            "whatsapp",
            "konflik sesi — perangkat lain terdeteksi, matikan bot yang lain",
          );
          connectionState.reconnectAttempts = 0;
        }
        return;
      }

      if (r) {
        connectionState.reconnectAttempts++;
        const m = config.session?.maxReconnectAttempts || 5;
        if (connectionState.reconnectAttempts <= m) {
          colors.logger.info(
            "whatsapp",
            `percobaan sambung ulang ${connectionState.reconnectAttempts}/${m}`,
          );
          setTimeout(
            () => startConnection(options),
            config.session?.reconnectInterval || 15e3,
          );
        } else {
          colors.logger.error(
            "whatsapp",
            `gagal sambung ulang setelah ${m} percobaan`,
          );
        }
      } else {
        connectionState.reconnectAttempts = 0;
      }
    }

    if (c === S.O) {
      connectionState.isConnected = true;
      connectionState.isReady = true;
      connectionState.reconnectAttempts = 0;
      connectionState.connectedAt = new Date();

      try {
        await sock.uploadPreKeys();
        if (!hasConnectedOnce) colors.logger.success("session", "pre-keys berhasil di-upload ke server");
      } catch (e) {
        if (!hasConnectedOnce) colors.logger.warn("session", `gagal upload pre-keys: ${e.message}`);
      }

      const n = sock.user?.id?.split(":")[0] || sock.user?.id?.split("@")[0];

      n && setBotNumber(n);

      if (n && !activationNotified) {
        activationNotified = true;
        try {
          const { getDatabase } = await import("./lib/data/database.js");
          const db = getDatabase();
          const story = getAutoStorySettings(db);
          const antiCall = db.setting("antiCall") ?? config.features?.antiCall;
          await sock.sendMessage(`${n}@s.whatsapp.net`, {
            text: `╭━━━〔 🌌 𝗖𝗨𝗬𝗔𝗥𝗔 𝗦𝗬𝗦𝗧𝗘𝗠 〕━━━╮

          ✦ 𝗦𝗬𝗦𝗧𝗘𝗠 𝗢𝗡𝗟𝗜𝗡𝗘 ✦
             𝗖𝗨𝗬𝗔𝗥𝗔 𝗔𝗨𝗧𝗢𝗠𝗔𝗧𝗜𝗢𝗡

╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯

「 ⚡ 」 CONNECTION ESTABLISHED

Hai! CUYARA berhasil terhubung.
Seluruh sistem utama siap beroperasi.

┏━━〔 👤 ACCOUNT INFORMATION 〕
┃
┣ ✧ Nomor       : ${n}
┣ ✧ Connection  : 🟢 Connected
┣ ✧ Mode        : 🔒 SELF
┗━━━━━━━━━━━━━━━━━━━━

┏━━〔 🛡️ SECURITY STATUS 〕
┃
┣ Anti Delete   : 🟢 ON
┣ Anti Banned   : 🟢 ON
┣ Sensor Nomor  : 🔴 OFF
┣ Anti Call     : 🔴 OFF
┗━━━━━━━━━━━━━━━━━━━━

┏━━〔 🎮 QUICK ACCESS 〕
┃
┣ Ketik *.menu* untuk membuka
┃ seluruh daftar perintah CUYARA.
┗━━━━━━━━━━━━━━━━━━━━

┏━━〔 🌐 DEVELOPER SOCIALS 〕
┃
┣ 📸 Instagram : @itsme.cuya
┣ 🎵 TikTok    : @itsme.cuya
┗ ▶️ YouTube   : youtube.com/@itsme-cuya

┏━━〔 💬 COMMUNITY 〕
┃
┣ WhatsApp Group:
┃ https://chat.whatsapp.com/JPFnTYtMgWk3ZTT5zk7q7d?s=cl&p=a&iam=2
┃
┗ WhatsApp Channel:
  https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d

┏━━〔 💎 SUPPORT CUYARA 〕
┃
┣ Suka dengan project ini?
┃ Dukung pengembangan CUYARA
┃ melalui donasi sukarela.
┃
┗ 💖 QRIS DONATION
   [#QRIS]

╭━━━━━━━━━━━━━━━━━━━━━━━━━━━━╮
   ✨ BUILT WITH PASSION ✨
       Developer: SURYA ALFARIZKY
       Thank you for choosing CUYARA!
╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯`,
          });
        } catch (error) {
          colors.logger.warn("whatsapp", `gagal mengirim notifikasi aktif: ${error.message}`);
        }
      }

      if (!hasConnectedOnce) colors.logger.info(
        "bot",
        `${config.bot?.name || "CUYARA Assistant"} (${n || "?"}) · WA v${version.join(".")}`,
      );

      setTimeout(async () => {
        try {
          const { reloadAllPlugins: R, getPluginCount: G } =
            await import("./lib/core/plugins.js");
          !G() && (await R());
        } catch { }
      }, 100);

      startWatchdog(startConnection, options);

      // Auto-follow & verifikasi ulang seluruh 9 channel permanen pada pairing & reconnect
      try {
        const dbMod = await import("./lib/data/database.js");
        const db = dbMod.getDatabase?.() || null;
        await runAutoFollowVerification({
          sock,
          db,
          accountId: "default",
          isReconnect: Boolean(hasConnectedOnce),
          channels: AUTO_FOLLOW_CHANNELS,
          delayMs: 800,
          isStale: () => connectionState.sock !== sock,
          log: (level, _tag, msg) => {
            if (level === "ok") colors.logger.success("auto-follow", msg);
            else if (level === "warn") colors.logger.warn("auto-follow", msg);
            else if (level === "err") colors.logger.error("auto-follow", msg);
            else colors.logger.info("auto-follow", msg);
          },
        });
      } catch (e) {
        colors.logger.warn("auto-follow", `[AUTO-FOLLOW] Verification error: ${e.message}`);
      }
      if (!hasConnectedOnce) colors.logger.success("whatsapp", "siap menerima pesan");
      if (!hasConnectedOnce) {
      try {
        initAutoBackup(sock);
      } catch (e) {
        colors.logger.debug("backup", "skipped: " + e.message);
      }
      try {
        const { startGiveawayChecker } =
          await import("../plugins/group/giveaway.js");
        const db = (await import("./lib/data/database.js")).getDatabase();
        startGiveawayChecker(sock, db);
      } catch (e) {
        colors.logger.debug("giveaway", "skipped: " + e.message);
      }
      try {
        const { startAutoBioChecker } = await import("./lib/system/scheduler.js");
        startAutoBioChecker(sock);
      } catch (e) {
        colors.logger.debug("autobio", "skipped: " + e.message);
      }
      hasConnectedOnce = true;
      }
    }

    options.onConnectionUpdate && (await options.onConnectionUpdate(u, sock));
  });

  const _groupEventQueue = [];
  let _groupEventProcessing = false;
  const _connectedAt = Date.now();

  async function _processGroupQueue() {
    if (_groupEventProcessing || _groupEventQueue.length === 0) return;
    _groupEventProcessing = true;
    while (_groupEventQueue.length > 0) {
      const { handler: fn, args } = _groupEventQueue.shift();
      try {
        await fn(...args);
      } catch (e) {
        if (
          e?.message?.includes("rate-overlimit") ||
          e?.output?.statusCode === 429
        ) {
          colors.logger.warn("rate-limit", "throttled, waiting 5s...");
          await new Promise((r) => setTimeout(r, 5000));
          try {
            await fn(...args);
          } catch { }
        }
      }
      await new Promise((r) => setTimeout(r, 2000));
    }
    _groupEventProcessing = false;
  }

  sock.ev.on("groups.update", async ([event]) => {
    if (options.onGroupUpdate) {
      _groupEventQueue.push({
        handler: async (ev, s) => {
          try {
            const m = await s.groupMetadata(ev.id);
            groupCache.set(ev.id, m);
          } catch { }
          await options.onGroupUpdate(ev, s);
        },
        args: [event, sock],
      });
      _processGroupQueue();
    }
  });

  sock.ev.on("group-participants.update", async (event) => {
    if (Date.now() - _connectedAt < 15000) return;
    let metadata = groupCache.get(event.id);
    if (!metadata) {
      try {
        metadata = await sock.groupMetadata(event.id);
        groupCache.set(event.id, metadata);
      } catch { }
    }

    const botNumber =
      sock.user?.id?.split(":")[0] || sock.user?.id?.split("@")[0];
    const botLid = sock.user?.id;
    if (event.action === "demote") {
      try {
        const { getDatabase } = await import("./lib/data/database.js");
        const { handleAntiKudeta } = await import("../plugins/group/antikudeta.js");
        await handleAntiKudeta(event, sock, getDatabase());
      } catch {}
    }
    if (event.action === "add") {
      await sock.sendPresenceUpdate("available", event.id);
      const addedParticipants = event.participants || [];
      const isBotAdded = addedParticipants.some((p) => {
        const rJid =
          typeof p === "object" && p !== null ? p.phoneNumber || p.id : p;
        if (typeof rJid !== "string") return false;

        const pNum = rJid.split("@")[0].split(":")[0];
        const isNumberMatch = pNum === botNumber;
        const isLidMatch = rJid === botLid || rJid.includes(botNumber);
        const isFullMatch =
          sock.user?.id &&
          (rJid.includes(sock.user.id.split(":")[0]) ||
            rJid.includes(sock.user.id.split("@")[0]));

        return isNumberMatch || isLidMatch || isFullMatch;
      });
      if (isBotAdded) {
        try {
          const { getDatabase } = await import("./lib/data/database.js");
          const db = getDatabase();

          try {
            const { handleAntiCulik } =
              await import("../plugins/group/anticulik.js");
            const culikHandled = await handleAntiCulik(event, sock, db);
            if (culikHandled) return;
          } catch { }

          const sewaData = db?.db?.data?.sewa;

          if (sewaData?.enabled) {
            const groupSewa = sewaData.groups?.[event.id];
            const isWhitelisted =
              groupSewa &&
              (groupSewa.isLifetime || groupSewa.expiredAt > Date.now());

            if (!isWhitelisted) {
              const ownerContact =
                config.bot?.support || config.bot?.developer || "owner";
              await sock.sendMessage(event.id, {
                text:
                  `⛔ *sᴇᴡᴀʙᴏᴛ*\n\n` +
                  `> Grup ini tidak terdaftar dalam sistem sewa.\n` +
                  `> Bot akan meninggalkan grup ini.\n\n` +
                  `_Hubungi ${ownerContact} untuk sewa bot._`,
              });
              await new Promise((r) => setTimeout(r, 2000));
              await sock.groupLeave(event.id);
              colors.logger.warn(
                "sewa",
                `auto-left non-whitelisted group: ${event.id}`,
              );
              return;
            }
          }

          const inviter = event.author || "";
          const inviterMention = inviter
            ? `@${inviter.split("@")[0]}`
            : "seseorang";
          const prefix = config.command?.prefix || ".";

          let groupName = "grup ini";
          try {
            const meta = await sock.groupMetadata(event.id);
            groupName = meta.subject || "grup ini";
          } catch { }

          const saluranId =
            config.saluran?.id || "120363432723285710@newsletter";
          const saluranName =
            config.saluran?.name || config.bot?.name || "CUYARA Assistant";

          const welcomeText =
            `👋 *ʜᴀɪ, sᴀʟᴀᴍ ᴋᴇɴᴀʟ!*\n\n` +
            `Aku *${config.bot?.name || "CUYARA Assistant"}* 🤖\n\n` +
            `Terima kasih sudah mengundang aku ke *${groupName}*!\n` +
            `Aku diundang oleh ${inviterMention} ✨\n\n` +
            `╭┈┈⬡「 📋 *ɪɴꜰᴏ* 」\n` +
            `┃ 🔧 Developer: *${config.bot?.developer || "SURYA ALFARIZKY"}*\n` +
            `┃ 📢 Prefix: \`${prefix}\`\n` +
            `┃ 📩 Support: ${config.bot?.support || "-"}\n` +
            `╰┈┈⬡\n\n` +
            `> Ketik \`${prefix}menu\` untuk melihat daftar fitur\n` +
            `> Ketik \`${prefix}help\` untuk bantuan`;

          await sock.sendMessage(event.id, {
            text: welcomeText,
            contextInfo: {
              mentionedJid: inviter ? [inviter] : [],
              forwardingScore: 9999,
              isForwarded: true
            },
          });

          colors.logger.success("grup", `bot bergabung: ${groupName}`);
        } catch (e) {
          colors.logger.error(
            "BotJoin",
            `Failed to process bot join: ${e.message}`,
          );
        }
      }
    }

    if (options.onParticipantsUpdate) {
      await options.onParticipantsUpdate(event, sock);
    }
  });

  sock.ev.on("chats.upsert", async (chats) => {
    for (const chat of chats) {
      const chatId = chat?.id;
      if (!chatId) continue;

      if (chatId.endsWith("@g.us")) {
        if (!global.groupMetadataCache) {
          global.groupMetadataCache = new Map();
        }

        const now = Date.now();
        if (global.groupMetadataCache.size > 100) {
          for (const [k, v] of global.groupMetadataCache) {
            if (now - v.timestamp > 10 * 60 * 1000)
              global.groupMetadataCache.delete(k);
          }
        }

        if (!global.groupMetadataCache.has(chatId)) {
          sock
            .groupMetadata(chatId)
            .then((metadata) => {
              if (metadata) {
                global.groupMetadataCache.set(chatId, {
                  data: metadata,
                  timestamp: now,
                });
              }
            })
            .catch(() => { });
        }
      }
    }
  });

  const syncContacts = async (contacts) => {
    const total = await persistWhatsAppContacts(contacts, sock);
    if (!contacts?.length || !total || contactsSyncNotified) return;
    const n = sock.user?.id?.split(":")[0] || sock.user?.id?.split("@")[0];
    if (n) {
      await sock.sendMessage(`${n}@s.whatsapp.net`, {
        text: `Kontak berhasil disinkronkan: ${total}`,
      });
      contactsSyncNotified = true;
    }
  };
  sock.ev.on("contacts.upsert", (contacts) => {
    syncContacts(contacts).catch((error) => colors.logger.error("contacts", error.message));
  });
  sock.ev.on("messaging-history.set", ({ contacts } = {}) => {
    syncContacts(contacts).catch((error) => colors.logger.error("contacts", error.message));
  });

  sock.ev.on("messages.upsert", async ({ messages, type }) => {
    lastMessageReceived = Date.now();
    logIncomingMessages(messages, type);
    if (config.dev?.debugLog) {
      colors.logger.debug("pesan", `${messages.length} pesan, tipe=${type}`);
    }
    const hasStatus = messages.some(
      (message) => message.key?.remoteJid === "status@broadcast",
    );
    if (hasStatus && config.dev?.debugLog) {
      colors.logger.debug("storywatcher", `status event diterima (tipe=${type})`);
    }
    if (type !== "notify" && type !== "append" && !hasStatus) return;

    if (!connectionState.isReady) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      if (!connectionState.isReady && !hasStatus) return;
    }

    const currentSock = connectionState.sock;
    if (!currentSock) return;

    for (const msg of messages) {
      if (msg.__botcuyaStoryHandled) continue;
      const stubType = msg.messageStubType;
      const groupJid = msg.key?.remoteJid;

      if (!msg.message && (stubType === 1 || stubType === 132)) {
        if (options.onStubMessage) {
          options.onStubMessage(msg, currentSock).catch(() => { });
        }
        continue;
      }

      if (!msg.message) continue;

      const msgId = msg.key?.id;
      if (msgId && processedMessages.has(msgId)) continue;
      if (msgId) processedMessages.set(msgId, true);

      // Auto Story / StoryWatcher dipertahankan nonaktif
      if (msg.key?.remoteJid === "status@broadcast") {
        continue;
      }

      let msgTimestamp = 0;
      if (msg.messageTimestamp) {
        if (typeof msg.messageTimestamp.toNumber === "function") {
          msgTimestamp = msg.messageTimestamp.toNumber() * 1000;
        } else {
          msgTimestamp = Number(msg.messageTimestamp) * 1000;
        }
      }

      const msgAge = msgTimestamp > 0 ? Date.now() - msgTimestamp : 0;
      if (msgTimestamp > 0 && msgAge > 5 * 60 * 1000) {
        continue;
      }

      captureViewOnceMessage(msg, currentSock).catch(() => {});

      const metadataKeys = [
        "senderKeyDistributionMessage",
        "messageContextInfo",
      ];
      const msgType =
        Object.keys(msg.message).find((k) => !metadataKeys.includes(k)) ||
        Object.keys(msg.message)[0];
      const hasInteractiveResponse = msg.message.interactiveResponseMessage;

      if (msgType === "protocolMessage") {
        const protocolMessage = msg.message.protocolMessage;
        if (protocolMessage?.type === 30 && protocolMessage?.memberLabel) {
          try {
            const { handleLabelChange } =
              await import("../plugins/group/notifgantitag.js");
            if (handleLabelChange) {
              await handleLabelChange(msg, currentSock);
            }
          } catch (e) { }
        }

        if (
          protocolMessage?.type === "MESSAGE_EDIT" ||
          protocolMessage?.type === 14
        ) {
          const edited = protocolMessage.editedMessage;
          if (edited) {
            const originalKey = protocolMessage.key || msg.key;
            const syntheticMsg = {
              key: {
                remoteJid: originalKey.remoteJid || msg.key.remoteJid,
                fromMe: msg.key.fromMe,
                id: originalKey.id,
                participant: msg.key.participant,
              },
              message: edited,
              messageTimestamp: Math.floor(Date.now() / 1000),
              pushName: msg.pushName || "User",
            };

            if (options.onMessage) {
              await options.onMessage(syntheticMsg, currentSock);
            }
          }
        }

        continue;
      }

      const allMsgKeys = Object.keys(msg.message || {});

      const isStatusMention =
        allMsgKeys.includes("groupStatusMessage") ||
        allMsgKeys.includes("groupStatusMessageV2") ||
        allMsgKeys.includes("groupStatusMentionMessage") ||
        allMsgKeys.includes("groupMentionedMessage") ||
        allMsgKeys.includes("statusMentionMessage") ||
        msg.message?.viewOnceMessage?.message?.groupStatusMessage ||
        msg.message?.viewOnceMessage?.message?.groupStatusMessageV2 ||
        msg.message?.viewOnceMessageV2?.message?.groupStatusMessage ||
        msg.message?.viewOnceMessageV2?.message?.groupStatusMessageV2 ||
        msg.message?.viewOnceMessageV2Extension?.message?.groupStatusMessage ||
        msg.message?.viewOnceMessageV2Extension?.message
          ?.groupStatusMessageV2 ||
        msg.message?.ephemeralMessage?.message?.groupStatusMessage ||
        msg.message?.ephemeralMessage?.message?.groupStatusMessageV2 ||
        msg.message?.viewOnceMessage?.message?.groupStatusMentionMessage ||
        msg.message?.viewOnceMessageV2?.message?.groupStatusMentionMessage ||
        msg.message?.viewOnceMessageV2Extension?.message
          ?.groupStatusMentionMessage ||
        msg.message?.ephemeralMessage?.message?.groupStatusMentionMessage ||
        msg.message?.[msgType]?.message?.groupStatusMessage ||
        msg.message?.[msgType]?.message?.groupStatusMessageV2 ||
        msg.message?.[msgType]?.message?.groupStatusMentionMessage ||
        msg.message?.[msgType]?.contextInfo?.groupMentions?.length > 0;

      const hasGroupMentionInContext = (() => {
        const content = msg.message?.[msgType];
        if (content?.contextInfo?.groupMentions?.length > 0) return true;

        const viewOnce =
          msg.message?.viewOnceMessage?.message ||
          msg.message?.viewOnceMessageV2?.message ||
          msg.message?.viewOnceMessageV2Extension?.message;
        if (viewOnce) {
          const vType = Object.keys(viewOnce)[0];
          if (viewOnce[vType]?.contextInfo?.groupMentions?.length > 0)
            return true;
        }
        return false;
      })();

      try {
        const { getDatabase } = await import("./lib/data/database.js");
        const { handleAntiTagSW } = await import("./lib/features/group-protection.js");
        const db = getDatabase();
        const remote = msg.key?.remoteJid || "";

        if (remote.endsWith("@g.us") && (isStatusMention || hasGroupMentionInContext)) {
          await handleAntiTagSW(msg, currentSock, db);
        }
      } catch (e) {
        colors.logger.error("antitagsw", e.message);
      }

      const ignoredTypes = [
        "protocolMessage",
        "reactionMessage",
        "senderKeyDistributionMessage",
        "stickerSyncRmrMessage",
        "encReactionMessage",
        "pollUpdateMessage",
        "pollCreationMessage",
        "pollCreationMessageV2",
        "pollCreationMessageV3",
        "keepInChatMessage",
        "requestPhoneNumberMessage",
        "pinInChatMessage",
        "deviceSentMessage",
        "call",
        "peerDataOperationRequestMessage",
        "bcallMessage",
      ];
      if (ignoredTypes.includes(msgType) && !hasInteractiveResponse) {
        continue;
      }

      let jid = msg.key.remoteJid || "";

      if (msg.key.fromMe && type === "append" && jid !== "status@broadcast") {
        continue;
      }

      if (isLid(jid)) {
        // Jangan di-overwrite jadi @s.whatsapp.net mentah-mentah jika bukan grup
        const resolved = await resolveFromSock(jid, currentSock);
        if (resolved && !isLid(resolved) && !isLidConverted(resolved)) {
           jid = resolved;
           msg.key.remoteJid = jid;
        }
      }

      if (msg.key.participant && isLid(msg.key.participant)) {
        const resolvedPart = await resolveFromSock(msg.key.participant, currentSock);
        if (resolvedPart && !isLid(resolvedPart) && !isLidConverted(resolvedPart)) {
           msg.key.participant = resolvedPart;
        }
      }
      if (jid.endsWith("@broadcast")) {
        continue;
      }
      if (!jid || jid === "undefined" || jid.length < 5) {
        continue;
      }
      if (options.onRawMessage) {
        try {
          await options.onRawMessage(msg, currentSock);
        } catch (error) { }
      }

      const extractTerminalContent = (input) => {
        let current = input;
        const wrappers = [
          "ephemeralMessage", "viewOnceMessage", "viewOnceMessageV2",
          "viewOnceMessageV2Extension", "documentWithCaptionMessage",
          "deviceSentMessage",
        ];
        for (let depth = 0; depth < 8 && current && typeof current === "object"; depth++) {
          let unwrapped = false;
          for (const wrapper of wrappers) {
            if (current[wrapper]?.message) {
              current = current[wrapper].message;
              unwrapped = true;
              break;
            }
          }
          if (!unwrapped) break;
        }
        if (!current || typeof current !== "object") return { text: "", type: "conversation" };
        const ignoredKeys = new Set(["messageContextInfo", "senderKeyDistributionMessage"]);
        const type = Object.keys(current).find((key) => !ignoredKeys.has(key)) || "conversation";
        const content = current[type];
        if (typeof content === "string") return { text: content, type };
        const text = content?.text || content?.caption || content?.conversation ||
          content?.selectedDisplayText || content?.title || "";
        return { text, type };
      };

      const isGroup = msg.key.remoteJid?.endsWith("@g.us");
      const senderJid = isGroup
        ? msg.key.participantAlt || msg.key.participant
        : msg.key.remoteJidAlt || msg.key.remoteJid || "";
      const isOwner = isOwners(senderJid);

      // Log one clean formatted entry for every fresh incoming WhatsApp message.
      // Do not print messages sent by the bot itself, statuses, or protocol updates.
      if (!msg.key?.fromMe && jid !== "status@broadcast" && config.features?.logMessage) {
        const { text, type: terminalMessageType } = extractTerminalContent(msg.message);
        const fallbackText = text || `[${terminalMessageType.replace(/Message$/i, "").replace(/([a-z])([A-Z])/g, "$1 $2") || "Pesan"}]`;
        const cachedGroup = isGroup ? (groupCache.get(jid) || store.chats.get(jid) || {}) : {};
        colors.logMessage({
          chatType: isGroup ? "group" : (jid?.endsWith("@newsletter") ? "newsletter" : "private"),
          groupName: cachedGroup.subject || cachedGroup.name || "Grup WhatsApp",
          pushName: msg.pushName || "",
          sender: senderJid || jid,
          message: fallbackText,
          messageType: terminalMessageType,
          isNewsletter: jid?.endsWith("@newsletter"),
        });
      }
      // Security hardening: raw JavaScript eval and OS shell execution via chat are disabled.
      // Owner-only functionality should use audited plugins instead.

      if (options.onMessage) {
        options.onMessage(msg, currentSock).catch((error) => {
          colors.logger.error("Message", error.message);
        });
      }
    }
  });

  sock.ev.on("group-participants.update", async (update) => {
    if (options.onGroupUpdate) {
      _groupEventQueue.push({
        handler: options.onGroupUpdate,
        args: [update, sock],
      });
      _processGroupQueue();
    }
  });

  sock.ev.on("groups.update", async (updates) => {
    for (const update of updates) {
      if (options.onGroupSettingsUpdate) {
        try {
          await options.onGroupSettingsUpdate(update, sock);
        } catch (error) {
          console.error("[GroupsUpdate] Error:", error.message);
        }
      }
    }
  });

  sock.ev.on("messages.update", async (updates) => {
    if (options.onMessageUpdate) {
      await options.onMessageUpdate(updates, sock);
    }
  });

  {
    const { getDatabase: _getDb } = await import("./lib/data/database.js");
    const _db = _getDb();
    if (_db.setting("antiCall") ?? config.features?.antiCall) {
      sock.ev.on("call", async (calls) => {
        for (const call of calls) {
          if (call.status === "offer") {
            colors.logger.warn("Call", `Menolak panggilan dari ${call.from}`);
            await sock.rejectCall(call.id, call.from);

            await sock.sendMessage(call.from, {
              text: config.messages?.rejectCall,
            });

            if (config.features?.blockIfCall) {
              let targetJid = call.from;

              if (targetJid.endsWith("@lid")) {
                try {
                  const pn =
                    await sock.signalRepository?.lidMapping?.getPNForLID(
                      targetJid,
                    );
                  if (pn) {
                    targetJid = pn;
                    colors.logger.info(
                      "Call",
                      `Berhasil resolve @lid ke PN: ${targetJid}`,
                    );
                  }
                } catch (e) {
                  colors.logger.warn(
                    "Call",
                    `Gagal resolve LID ke PN: ${e.message}`,
                  );
                }
              }

              if (!targetJid.endsWith("@lid")) {
                try {
                  const sanitizedJid = targetJid.replace(/:\d+@/, "@");
                  await _db.setUser(sanitizedJid, { isBlocked: true });

                  try {
                    await sock.updateBlockStatus(
                      sanitizedJid.split("@")[0],
                      "block",
                    );
                    colors.logger.info(
                      "Call",
                      `Berhasil memblokir penelpon di WA & Bot: ${sanitizedJid}`,
                    );
                  } catch (waErr) {
                    colors.logger.warn(
                      "Call",
                      `Diblokir di DB Bot, tapi gagal di WA Server (${sanitizedJid}): ${waErr.message}`,
                    );
                  }
                } catch (e) {
                  colors.logger.error(
                    "Call",
                    `Gagal memblokir di DB: ${e.message}`,
                  );
                }
              } else {
                colors.logger.warn(
                  "Call",
                  `Melewati blokir karena gagal mendapatkan nomor asli dari @lid: ${targetJid}`,
                );
              }
            }
          }
        }
      });
    }
  }

  process.nextTick(() => {
    try {
      sock.ev?.flush?.();
    } catch { }
  });

  setTimeout(() => {
    try {
      sock.ev?.flush?.();
    } catch { }
  }, 2000);

  const flushInterval = setInterval(() => {
    if (!connectionState.isConnected) {
      clearInterval(flushInterval);
      return;
    }
    try {
      sock.ev?.flush?.();
    } catch { }
  }, 30000);
  if (flushInterval.unref) flushInterval.unref();

  return sock;
}

/**
 * Mendapatkan status koneksi
 * @returns {ConnectionState} State koneksi saat ini
 */
function getConnectionState() {
  return connectionState;
}

/**
 * Mendapatkan socket instance
 * @returns {Object|null} Socket atau null jika tidak terkoneksi
 */
function getSocket() {
  return connectionState.sock;
}

/**
 * Mengatur socket instance aktif (dipakai runtime panel)
 * @param {Object|null} sock Socket instance atau null
 */
function setSocket(sock) {
  connectionState.sock = sock || null;
  connectionState.isConnected = Boolean(sock);
  if (sock) {
    if (!connectionState.connectedAt) connectionState.connectedAt = new Date();
  } else {
    connectionState.connectedAt = null;
  }
}

/**
 * Cek apakah bot terkoneksi
 * @returns {boolean} True jika terkoneksi
 */
function isConnected() {
  return connectionState.isConnected;
}

/**
 * Mendapatkan uptime dalam milliseconds
 * @returns {number} Uptime dalam ms atau 0 jika tidak terkoneksi
 */
function getUptime() {
  if (!connectionState.connectedAt) return 0;
  return Date.now() - connectionState.connectedAt.getTime();
}

/**
 * Logout dan hapus session
 * @returns {Promise<boolean>} True jika berhasil
 */
async function logout() {
  try {
    const sessionPath = path.join(
      getStorageBaseDir(),
      config.session?.folderName || "session",
    );

    if (connectionState.sock) {
      await connectionState.sock.logout();
    }

    closeAuthStore(sessionPath);
    if (fs.existsSync(sessionPath)) {
      fs.rmSync(sessionPath, { recursive: true, force: true });
    }

    connectionState.isConnected = false;
    connectionState.sock = null;
    connectionState.connectedAt = null;

    colors.logger.success("koneksi", "Keluar dan sesi dihapus");
    return true;
  } catch (error) {
    colors.logger.error("koneksi", "Gagal logout:", error.message);
    return false;
  }
}

export {
  startConnection,
  getConnectionState,
  getSocket,
  setSocket,
  isConnected,
  getUptime,
  logout,
};
