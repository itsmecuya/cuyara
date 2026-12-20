/**
———–·「 Information 」·–———
✧ bot name: github.com/itsme-cuya
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { getThumb, getJpegThumb } from "./media.js";
import {
  downloadContentFromMessage,
  downloadMediaMessage,
  getContentType,
  jidDecode,
  proto,
  generateWAMessageFromContent,
  generateWAMessage,
  areJidsSameUser,
  normalizeMessageContent,
} from "@rexxhayanasi/elaina-baileys";
import pino from "pino";
import { sendReplyCard } from "./reply-rich.js";
import {
  captureViewOnce,
  captureViewOnceRaw,
  viewOnceGet,
  viewOnceStatus,
} from "../features/viewonce-cache.js";
import { writeFileSync, mkdirSync, existsSync, unlinkSync } from "fs";
import { join } from "path";
import { parseFlexibleCommand, SUPPORTED_PREFIXES } from "./prefix.js";
import { getAllCommandNames } from "./plugins.js";
import config, {
  isBanned,
  isOwner,
  isPartner,
  isPremium,
} from "../../../config.js";
import {
  isLid,
  isLidConverted,
  lidToJid,
  convertLidArray,
  decodeAndNormalize,
  resolveLidFromParticipants,
  resolveAnyLidToJid,
  getCachedJid,
  cacheParticipantLids,
  cacheLidJid,
  resolveFromSock,
  setBotIdentity,
  isBotParticipant,
  participantNumbers,
} from "./lid.js";

const _adminRefreshAt = new Map();
import util from "util";
import axios from "axios";
import { tryGetSharp } from "../system/sharp-loader.js";
import { getAppDir, getDbBaseDir, getStorageBaseDir } from "../system/runtime-env.js";
import fsc from "fs";
import { getDatabase } from "../data/database.js";
import { saluranCtx } from "./context.js";
import { getAssetBuffer } from "./media.js";
let _prefixCache = null;
let _prefixCacheTime = 0;
const PREFIX_CACHE_TTL = 30000;

function getCachedPrefixes() {
  const now = Date.now();
  if (_prefixCache && now - _prefixCacheTime < PREFIX_CACHE_TTL)
    return _prefixCache;
  const configPrefix = config.command?.prefix || ".";
  let prefixList = [configPrefix, ".", "#", "@", "!"];
  let isNoPrefix = false;
  try {
    const prefixDbPath = join(getDbBaseDir(), "prefix.json");
    if (existsSync(prefixDbPath)) {
      const prefixData = JSON.parse(fsc.readFileSync(prefixDbPath, "utf8"));
      prefixList = [configPrefix, ".", "#", "@", "!", ...(prefixData.prefixes || [])];
      isNoPrefix = prefixData.noprefix === true;
    }
  } catch { }
  _prefixCache = { list: [...new Set(prefixList)], noprefix: isNoPrefix };
  _prefixCacheTime = now;
  return _prefixCache;
}

function invalidatePrefixCache() {
  _prefixCache = null;
  _prefixCacheTime = 0;
}

const _thumbCache = {};
async function getCachedThumb(filePath) {
  if (_thumbCache[filePath] !== undefined) return _thumbCache[filePath];

  // Try AssetManager first if it's a known file name
  const basename = filePath ? filePath.split('/').pop().split('.')[0] : null;
  if (basename) {
    const assetBuf = getAssetBuffer(basename);
    if (assetBuf) return assetBuf;
  }

  try {
    if (filePath && filePath.startsWith("http")) {
      const res = await axios.get(filePath, { responseType: "arraybuffer", timeout: 5000 });
      _thumbCache[filePath] = Buffer.from(res.data);
    } else if (fsc.existsSync(filePath)) {
      _thumbCache[filePath] = fsc.readFileSync(filePath);
    } else {
      _thumbCache[filePath] = null;
    }
  } catch {
    _thumbCache[filePath] = null;
  }
  return _thumbCache[filePath];
}

let _sharpThumbCache = {};
async function getCachedSharpThumb(filePath, w, h) {
  const key = `${filePath}_${w}x${h}`;
  if (_sharpThumbCache[key] !== undefined) return _sharpThumbCache[key];
  try {
    const raw = await getCachedThumb(filePath);
    if (!raw) {
      _sharpThumbCache[key] = null;
      return null;
    }
    const sharp = await tryGetSharp();
    if (!sharp) {
      // Safe fallback: pass through original Buffer without claiming resize occurred
      return raw;
    }
    _sharpThumbCache[key] = await sharp(raw).resize(w, h).toBuffer();
  } catch {
    _sharpThumbCache[key] = null;
  }
  return _sharpThumbCache[key];
}

const _ppCache = new Map();
const PP_CACHE_TTL = 5 * 60 * 1000;

/**
 * @typedef {Object} ContextInfo
 * @property {string} stanzaId - ID pesan yang di-quote
 * @property {string} participant - JID participant yang di-quote
 * @property {Object} quotedMessage - Pesan yang di-quote
 * @property {string[]} mentionedJid - Array JID yang di-mention
 * @property {boolean} isForwarded - Apakah pesan forwarded
 * @property {number} forwardingScore - Skor forwarding
 * @property {Object} externalAdReply - External ad reply (thumbnail)
 */

/**
 * @typedef {Object} SerializedMessage
 * @property {string} id - ID unik pesan
 * @property {string} chat - JID chat/group
 * @property {string} sender - JID pengirim
 * @property {string} senderNumber - Nomor pengirim tanpa @s.whatsapp.net
 * @property {string} pushName - Nama display pengirim
 * @property {boolean} fromMe - Apakah pesan dari bot sendiri
 * @property {boolean} isGroup - Apakah pesan dari group
 * @property {boolean} isOwner - Apakah pengirim adalah owner
 * @property {boolean} isPremium - Apakah pengirim adalah premium user
 * @property {boolean} isBanned - Apakah pengirim dibanned
 * @property {boolean} isBot - Apakah pengirim adalah bot
 * @property {string} type - Tipe pesan
 * @property {string} body - Isi pesan text
 * @property {string} command - Command tanpa prefix
 * @property {string} prefix - Prefix yang digunakan
 * @property {string[]} args - Array argumen
 * @property {string} text - Text setelah command
 * @property {boolean} isCommand - Apakah pesan adalah command
 * @property {boolean} isMedia - Apakah ada media
 * @property {boolean} isImage - Apakah gambar
 * @property {boolean} isVideo - Apakah video
 * @property {boolean} isAudio - Apakah audio
 * @property {boolean} isSticker - Apakah sticker
 * @property {boolean} isDocument - Apakah dokumen
 * @property {boolean} isContact - Apakah kontak
 * @property {boolean} isLocation - Apakah lokasi
 * @property {boolean} isQuoted - Apakah ada pesan yang di-quote
 * @property {Object} quoted - Objek pesan yang di-quote
 * @property {string[]} mentionedJid - Array JID yang di-mention
 * @property {Object} groupMetadata - Metadata group (jika di group)
 * @property {boolean} isAdmin - Apakah pengirim admin group
 * @property {boolean} isBotAdmin - Apakah bot adalah admin
 * @property {Function} reply - Fungsi reply text
 * @property {Function} replyWithMentions - Fungsi reply dengan mentions
 * @property {Function} replyImage - Fungsi reply gambar
 * @property {Function} replyVideo - Fungsi reply video
 * @property {Function} replyAudio - Fungsi reply audio
 * @property {Function} replySticker - Fungsi reply sticker
 * @property {Function} replyDocument - Fungsi reply dokumen
 * @property {Function} replyContact - Fungsi reply kontak
 * @property {Function} replyLocation - Fungsi reply lokasi
 * @property {Function} replyWithQuote - Fungsi reply dengan fake quote
 * @property {Function} react - Fungsi react emoji
 * @property {Function} download - Fungsi download media
 * @property {Function} delete - Fungsi delete pesan
 * @property {Function} forward - Fungsi forward pesan
 */

/**
 * Decode JID menjadi format yang lebih bersih
 * @param {string} jid - JID yang akan di-decode
 * @returns {string|null} JID yang sudah di-decode atau null
 */
function decodeJid(jid) {
  if (!jid) return null;
  if (/:\d+@/gi.test(jid)) {
    const decoded = jidDecode(jid) || {};
    return (
      (decoded.user && decoded.server && decoded.user + "@" + decoded.server) ||
      jid
    );
  }
  return jid;
}

const WRAPPER_TYPES = [
  "documentWithCaptionMessage",
  "viewOnceMessage",
  "viewOnceMessageV2",
  "viewOnceMessageV2Extension",
  "ephemeralMessage",
  "deviceSentMessage",
  "futureProofMessage",
  "editedMessage",
  "botInvokeMessage",
  "associatedChildMessage",
  "groupMentionedMessage",
];

const VIEWONCE_KEYS = [
  "viewOnceMessage",
  "viewOnceMessageV2",
  "viewOnceMessageV2Extension",
];

function unwrap(message) {
  if (!message) return { mtype: undefined, msg: undefined, unwrappedMessage: message };
  let cur = message;
  let mtype = getMessageType(cur);
  let depth = 0;
  while (mtype && WRAPPER_TYPES.includes(mtype) && cur[mtype]?.message && depth < 6) {
    cur = cur[mtype].message;
    mtype = cur ? getMessageType(cur) : undefined;
    depth++;
  }
  return { mtype, msg: mtype ? cur[mtype] : undefined, unwrappedMessage: cur };
}

function isViewOnce(rawOrM) {
  if (!rawOrM) return false;
  const raw = rawOrM.raw?.message || rawOrM.message || rawOrM;
  if (rawOrM.msg?.viewOnce) return true;
  let cur = raw;
  for (let i = 0; i < 6 && cur && typeof cur === "object"; i++) {
    if (VIEWONCE_KEYS.some((k) => cur[k])) return true;
    if (["imageMessage", "videoMessage", "audioMessage"].some((t) => cur[t]?.viewOnce)) {
      return true;
    }
    const nextKey = WRAPPER_TYPES.find((k) => cur[k]?.message);
    if (!nextKey) break;
    cur = cur[nextKey].message;
  }
  return false;
}

const _silentDownloadLog = pino({ level: "silent" });
const _sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function _mediaTypeOf(mtype = "") {
  if (!mtype) return "document";
  const type = mtype.replace(/Message$/, "").toLowerCase();
  if (!["image", "video", "audio", "sticker"].includes(type)) return "document";
  return type;
}

async function _downloadNode(node, mtype, tries = 2) {
  if (!node) return null;
  const type = _mediaTypeOf(mtype || node.mtype);
  let lastErr;
  for (let i = 0; i < tries; i++) {
    try {
      const stream = await downloadContentFromMessage(node, type);
      const chunks = [];
      for await (const chunk of stream) chunks.push(chunk);
      const buf = Buffer.concat(chunks);
      if (buf.length) return buf;
      lastErr = new Error("media kosong");
    } catch (e) {
      lastErr = e;
    }
    if (i < tries - 1) await _sleep(700);
  }
  throw lastErr;
}

async function _fetchMedia(sock, node, mtype, full) {
  try {
    return await _downloadNode(node, mtype);
  } catch (e) {
    if (full) {
      try {
        const buf = await downloadMediaMessage(
          full,
          "buffer",
          {},
          { logger: _silentDownloadLog, reuploadRequest: sock?.updateMediaMessage },
        );
        if (buf?.length) return buf;
      } catch {}
    }
    throw e;
  }
}

async function downloadSmart(sock, id, node, mtype, full) {
  try {
    const hit = await viewOnceGet(id);
    if (hit?.buf?.length) return hit.buf;
  } catch {}
  return _fetchMedia(sock, node, mtype, full);
}

const BUTTON_RESPONSE_TYPES = new Set([
  "interactiveResponseMessage",
  "buttonsResponseMessage",
  "listResponseMessage",
  "templateButtonReplyMessage",
]);

function safeJson(v) {
  if (v && typeof v === "object") return v;
  try {
    let out = JSON.parse(v);
    if (typeof out === "string") out = JSON.parse(out);
    return out && typeof out === "object" ? out : {};
  } catch {
    return {};
  }
}

const _stripZeroWidth = (t) =>
  String(t || "").replace(/[\u200b-\u200f\u2060\ufeff]/g, "");

// Emoji/icon prefix pada judul row menu (mis. "🤖 AI") dilepas untuk pencocokan longgar
const _coreLabel = (t) =>
  _normLabel(_stripZeroWidth(t).replace(/^[^\p{L}\p{N}]+/gu, ""));

/**
 * Ambil command yang di-encode dalam teks display (mis. "Ketik .allmenu ai"
 * atau ".allmenu ai"). Hanya mengembalikan hasil jika format command valid —
 * payload sembarang tidak pernah langsung dieksekusi sebagai command.
 */
function extractCommandFromText(text) {
  const t = _stripZeroWidth(text).trim();
  if (!t) return "";
  // Bentuk eksplisit "<prefix><cmd> [args...]"
  const direct = parseCommand(t, config.command?.prefix || ".");
  if (direct.isCommand && direct.command) {
    return [direct.prefix + direct.command, ...(direct.args || [])]
      .join(" ")
      .trim();
  }
  // Bentuk tertanam "... ketik .allmenu ai ..."
  const prefixes = getCachedPrefixes().list.join("\\s");
  const re = new RegExp(
    `[${prefixes.replace(/[.*+?^${}()|[\\]\\\\]/g, "\\$&")}][a-zA-Z][a-zA-Z0-9_-]{0,48}(?:\\s+[^\\s]+){0,3}`,
  );
  const hit = t.match(re);
  if (hit) {
    const cand = parseCommand(hit[0].trim(), config.command?.prefix || ".");
    if (cand.isCommand && cand.command) {
      return [cand.prefix + cand.command, ...(cand.args || [])].join(" ").trim();
    }
  }
  return "";
}

/**
 * Validasi aman ID pilihan dari payload interaktif: hanya menerima string
 * pendek tanpa karakter kontrol. TIDAK mengaktifkan eksekusi command dari
 * payload sembarang — pengembalian hanya dipakai bila cocok dengan tombol
 * yang benar-benar pernah dikirim bot (whitelist stanzaId sentButtonStore).
 */
function sanitizeSelectedId(v) {
  if (v == null) return "";
  const s = _stripZeroWidth(String(v)).trim();
  if (!s || s.length > 256 || /[\u0000-\u001f\u007f]/.test(s)) return "";
  return s;
}

function collectRowCandidates(parsed, extra = {}) {
  const out = [];
  const push = (id, title) => {
    const sid = sanitizeSelectedId(id);
    const stitle = _stripZeroWidth(title || "");
    if (sid || stitle) out.push({ id: sid, title: stitle });
  };
  if (!parsed || typeof parsed !== "object") return out;
  try {
    for (const sec of Array.isArray(parsed.sections) ? parsed.sections : []) {
      for (const r of Array.isArray(sec?.rows) ? sec.rows : []) {
        push(r?.id ?? r?.rowId ?? r?.row_id, r?.title ?? r?.display_text);
      }
    }
    if (Array.isArray(parsed.buttons)) {
      for (const b of parsed.buttons) {
        const bp = safeJson(b?.buttonParamsJson ?? b?.paramsJson);
        push(bp?.id ?? b?.id, bp?.display_text ?? bp?.title ?? b?.title);
      }
    }
  } catch {}
  push(extra.id, extra.title);
  return out;
}

function buttonReplyInfo(msg, mtype) {
  if (!msg) return { id: "", label: "" };
  try {
    switch (mtype) {
      case "interactiveResponseMessage": {
        const nf = msg.nativeFlowResponseMessage;
        const parsed = safeJson(nf?.paramsJson);
        const nested = parsed.response_json ? safeJson(parsed.response_json) : {};
        const deep =
          nested.flow_completion_status === "SUCCESS" &&
          nested.response_json
            ? safeJson(nested.response_json)
            : {};
        const sd = parsed.selectionDetails || nested.selectionDetails || {};
        const sdReply = sd?.single_select?.reply || sd?.single_select || {};
        // Native Flow often puts the selected row in selectionDetails while
        // paramsJson.title is only the generic picker heading ("Menu").
        const label = String(
          sdReply.title ??
            sdReply.display_text ??
            sdReply.name ??
            nested.display_text ??
            nested.title ??
            parsed.display_text ??
            msg.body?.text ??
            parsed.title ??
            "",
        );
        const rawId =
          parsed.id ??
          nested.id ??
          deep.id ??
          parsed.selectedId ??
          parsed.selected_id ??
          parsed.selectedRowId ??
          parsed.selected_row_id ??
          nested.selectedRowId ??
          nested.selected_row_id ??
          parsed.row_id ??
          parsed.rowId ??
          sdReply.id ??
          sdReply.rowId ??
          sdReply.row_id;
        const candidates = collectRowCandidates(parsed, {
          id: rawId,
          title: label,
        });
        return {
          id: sanitizeSelectedId(rawId),
          label,
          candidates,
        };
      }
      case "buttonsResponseMessage":
        return {
          id: sanitizeSelectedId(msg.selectedButtonId),
          label: msg.selectedDisplayText || "",
          candidates: collectRowCandidates(null, {
            id: msg.selectedButtonId,
            title: msg.selectedDisplayText,
          }),
        };
      case "listResponseMessage": {
        const rid = msg.singleSelectReply?.selectedRowId;
        return {
          id: sanitizeSelectedId(rid),
          label: msg.title || "",
          candidates: collectRowCandidates(null, {
            id: rid,
            title: msg.title,
          }),
        };
      }
      case "templateButtonReplyMessage":
        return {
          id: sanitizeSelectedId(msg.selectedId),
          label: msg.selectedDisplayText || "",
          candidates: collectRowCandidates(null, {
            id: msg.selectedId,
            title: msg.selectedDisplayText,
          }),
        };
      default:
        return { id: "", label: "", candidates: [] };
    }
  } catch {
    return { id: "", label: "", candidates: [] };
  }
}

function buttonReplyId(msg, mtype) {
  const { id, label } = buttonReplyInfo(msg, mtype);
  return id || label;
}

const _normLabel = (t) => String(t || "").replace(/\s+/g, " ").trim().toLowerCase();

function quotedButtons(quotedMessage) {
  const list = [];
  if (!quotedMessage) return list;
  const { mtype, msg } = unwrap(quotedMessage);
  if (!msg) return list;
  try {
    if (mtype === "interactiveMessage") {
      for (const b of msg.nativeFlowMessage?.buttons || []) {
        const p = safeJson(b.buttonParamsJson);
        if (b.name === "single_select") {
          for (const sec of p.sections || []) {
            for (const r of sec.rows || []) {
              list.push({ label: r.title, id: r.id || r.title });
            }
          }
        } else if (p.id || p.display_text) {
          list.push({ label: p.display_text || p.title, id: p.id });
        }
      }
    } else if (mtype === "buttonsMessage") {
      for (const b of msg.buttons || []) {
        if (b.nativeFlowInfo?.name === "single_select") {
          const p = safeJson(b.nativeFlowInfo.paramsJson);
          for (const sec of p.sections || []) {
            for (const r of sec.rows || []) {
              list.push({ label: r.title, id: r.id || r.title });
            }
          }
        } else {
          list.push({ label: b.buttonText?.displayText, id: b.buttonId });
        }
      }
    } else if (mtype === "templateMessage") {
      const t = msg.hydratedTemplate || msg.hydratedFourRowTemplate || msg.fourRowTemplate;
      for (const b of t?.hydratedButtons || []) {
        const q = b.quickReplyButton;
        if (q) list.push({ label: q.displayText, id: q.id });
      }
    } else if (mtype === "listMessage") {
      for (const sec of msg.sections || []) {
        for (const r of sec.rows || []) {
          list.push({ label: r.title, id: r.rowId });
        }
      }
    }
  } catch {}
  return list.filter((b) => b.label && b.id);
}

const sentButtonStore = new Map();
function rememberButtons(messageId, buttons) {
  if (!messageId || !Array.isArray(buttons) || !buttons.length) return;
  sentButtonStore.set(messageId, buttons);
  if (sentButtonStore.size > 500) {
    sentButtonStore.delete(sentButtonStore.keys().next().value);
  }
}

function resolveButtonFromQuote(contextInfo, selectedValue) {
  const raw = sanitizeSelectedId(selectedValue);
  if (!raw || !contextInfo) return "";
  const want = _normLabel(raw);
  const coreWant = _coreLabel(raw);
  const pools = [
    quotedButtons(contextInfo.quotedMessage),
    sentButtonStore.get(contextInfo.stanzaId) || [],
  ];
  for (const pool of pools) {
    const hit = pool.find((b) => {
      const id = sanitizeSelectedId(b?.id);
      const label = String(b?.label || "");
      return (id && id === raw) ||
        (_normLabel(label) && _normLabel(label) === want) ||
        (_coreLabel(label) && coreWant && _coreLabel(label) === coreWant);
    });
    if (hit?.id) return String(hit.id);
  }
  return "";
}

function isIosId(id) {
  return /^3A.{18}$/.test(String(id || ""));
}
const iosChats = new Map();
function chatIsIos(jid) {
  return iosChats.get(jid) === true;
}

function _rcEnabled() {
  return global.replyCardOn === true && process.env.REPLY_CARD !== "off";
}

function getMessageType(message) {
  if (!message) return null;
  const contentType = getContentType(message);
  if (
    contentType === "messageContextInfo" &&
    message.interactiveResponseMessage
  ) {
    return "interactiveResponseMessage";
  }
  return contentType;
}

/**
 * Mendapatkan text/body dari berbagai tipe pesan
 * @param {Object} message - Objek pesan WhatsApp
 * @param {string} type - Tipe pesan
 * @returns {string} Text/body pesan
 */
function getMessageBody(message, type) {
  if (!message || !type) return "";

  const messageContent = message[type];
  if (!messageContent) return "";

  switch (type) {
    case "conversation":
      return message.conversation || "";
    case "extendedTextMessage":
      return messageContent.text || "";
    case "imageMessage":
    case "videoMessage":
    case "documentMessage":
      return messageContent.caption || "";
    case "buttonsResponseMessage":
    case "listResponseMessage":
    case "templateButtonReplyMessage":
    case "interactiveResponseMessage":
      return buttonReplyId(messageContent, type);
    case "pollCreationMessage":
      return messageContent.name || "";
    default:
      return messageContent.text || messageContent.caption || "";
  }
}

/**
 * Parse command dan argumen dari body pesan
 * @param {string} body - Body pesan
 * @param {string} prefix - Prefix command
 * @returns {Object} Command info
 */
function parseCommand(body, prefix) {
  const cached = getCachedPrefixes();
  const list = Array.isArray(cached.list) && cached.list.length
    ? cached.list
    : [...SUPPORTED_PREFIXES];

  let registeredCommands = null;
  if (cached.noprefix) {
    try {
      const names = getAllCommandNames();
      if (Array.isArray(names) && names.length) {
        registeredCommands = new Set(names.map((n) => String(n || "").toLowerCase()));
      }
    } catch {}
  }

  const parsed = parseFlexibleCommand(body, {
    prefixes: list,
    noPrefix: Boolean(cached.noprefix),
    registeredCommands,
  });

  return {
    isCommand: parsed.isCommand,
    command: parsed.command,
    prefix: parsed.prefix,
    args: parsed.args,
    text: parsed.text,
    fullArgs: parsed.fullArgs,
    matchedNoPrefix: parsed.matchedNoPrefix,
  };
}

/**
 * Serialize quoted message dengan full context
 * @param {Object} message - Objek pesan utama
 * @param {string} type - Tipe pesan
 * @param {Object} sock - Socket connection
 * @param {Object[]} participants - Group participants for LID resolution
 * @param {Object} originalMsgKey - Original message key containing participantAlt
 * @returns {Promise<Object|null>} Quoted message object
 */
async function serializeQuotedMessage(
  message,
  type,
  sock,
  participants = [],
  originalMsgKey = {},
) {
  if (!message || !type) return null;

  const messageContent = message[type];
  if (!messageContent) return null;

  const contextInfo = messageContent.contextInfo;
  if (!contextInfo || !contextInfo.quotedMessage) return null;

  const rawQuotedMessage = contextInfo.quotedMessage;
  const normQuoted =
    normalizeMessageContent(rawQuotedMessage) || rawQuotedMessage;
  const unwrappedQ = unwrap(normQuoted);
  const quotedMessage = unwrappedQ.unwrappedMessage || normQuoted;
  const quotedType = unwrappedQ.mtype || getMessageType(quotedMessage);
  const quotedNode = quotedType ? quotedMessage[quotedType] : undefined;
  const quotedIsViewOnce = isViewOnce({ message: rawQuotedMessage, msg: quotedNode });

  const quotedSenderRaw = decodeJid(contextInfo.participant || "");
  let quotedParticipant = contextInfo.participant || "";

  if (isLid(quotedParticipant) || isLidConverted(quotedParticipant)) {
    const cached = getCachedJid(quotedParticipant);
    if (cached && !isLidConverted(cached)) {
      quotedParticipant = cached;
    } else if (participants && participants.length > 0) {
      quotedParticipant = resolveAnyLidToJid(quotedParticipant, participants);
    } else {
      quotedParticipant = lidToJid(quotedParticipant);
    }
  }

  quotedParticipant = decodeJid(quotedParticipant);

  const db = getDatabase();
  const contacts = db.setting("contacts") || {};
  let qPushName = "~ User";

  if (sock?.store) {
    try {
      const jid = originalMsgKey?.remoteJid || message.key?.remoteJid;
      const stanzaId = contextInfo.stanzaId;
      if (jid && stanzaId) {
        const rawMsg = await sock.store.loadMessage(jid, stanzaId);
        if (rawMsg && rawMsg.pushName) {
          qPushName = rawMsg.pushName;
        }
      }
    } catch (e) { }
  }

  if (qPushName === "~ User" && contacts[quotedParticipant]) {
    qPushName = contacts[quotedParticipant].name;
  }

  const quotedChat = contextInfo.remoteJid || originalMsgKey?.remoteJid || message.key?.remoteJid || "";
  const selfIds = [sock?.user?.id, sock?.user?.lid].filter(Boolean).map((j) => decodeJid(j));
  const quotedFromMe =
    selfIds.includes(quotedParticipant) || selfIds.includes(quotedSenderRaw);
  const quotedId = contextInfo.stanzaId || "";
  const quotedBody =
    getMessageBody(quotedMessage, quotedType) ||
    quotedNode?.selectedDisplayText ||
    "";
  const quotedFakeKey = {
    remoteJid: quotedChat,
    fromMe: quotedFromMe,
    id: quotedId,
    participant: quotedSenderRaw || quotedParticipant,
  };

  const quoted = {
    pushName: qPushName,
    key: {
      remoteJid: quotedChat,
      fromMe: quotedFromMe,
      id: quotedId,
      participant: quotedParticipant,
    },
    fakeKey: quotedFakeKey,
    forwardable: {
      key: {
        remoteJid: quotedChat,
        id: quotedId,
        participant: quotedParticipant,
      },
      message: rawQuotedMessage,
    },
    id: quotedId,
    chat: quotedChat,
    fromMe: quotedFromMe,
    isBaileys: quotedId ? quotedId.startsWith("BAE5") && quotedId.length === 16 : false,
    sender: quotedParticipant,
    senderRaw: quotedSenderRaw,
    senderNumber: (quotedParticipant || "").replace(/@.+/g, ""),
    type: quotedType,
    mtype: quotedType,
    msg: quotedNode,
    mimetype: quotedNode?.mimetype || "",
    fileLength: quotedNode?.fileLength || 0,
    fileName: quotedNode?.fileName || "",
    seconds: quotedNode?.seconds || 0,
    ptt: Boolean(quotedNode?.ptt),
    isAnimated: Boolean(quotedNode?.isAnimated),
    body: quotedBody,
    text: quotedBody,
    message: quotedMessage,
    raw: rawQuotedMessage,
    mentionedRaw: contextInfo.mentionedJid || [],
    mentionedJid: convertLidArray(contextInfo.mentionedJid || [], participants),
    isMedia:
      [
        "imageMessage",
        "videoMessage",
        "audioMessage",
        "stickerMessage",
        "documentMessage",
      ].includes(quotedType) || !!quotedNode?.mimetype,
    isImage: quotedType === "imageMessage",
    isVideo: quotedType === "videoMessage",
    isAudio: quotedType === "audioMessage",
    isSticker: quotedType === "stickerMessage",
    isDocument: quotedType === "documentMessage",
    isViewOnce: quotedIsViewOnce,
  };

  quoted.download = async (filename = null) => {
    if (!quoted.isMedia) return null;

    const buffer = await downloadSmart(
      sock,
      quoted.id,
      quotedMessage[quotedType],
      quotedType,
      { key: quoted.fakeKey, message: rawQuotedMessage },
    );

    if (filename) {
      const tempDir = join(getStorageBaseDir(), "temp");
      if (!existsSync(tempDir)) {
        mkdirSync(tempDir, { recursive: true });
      }
      const filepath = join(tempDir, filename);
      writeFileSync(filepath, buffer);
      return filepath;
    }

    return buffer;
  };

  quoted.delete = () => sock.sendMessage(quoted.chat, { delete: quoted.fakeKey });

  return quoted;
}

/**
 * Membuat context info untuk fake reply
 * @param {string} jid - JID pengirim palsu
 * @param {string} text - Text pesan palsu
 * @param {string} [title] - Title/judul
 * @param {string} [body] - Body tambahan
 * @param {Buffer} [thumbnail] - Thumbnail gambar
 * @returns {Object} Context info object
 */
function createContextInfo(jid, text, title = "", body = "", thumbnail = null) {
  const contextInfo = {
    mentionedJid: [],
    forwardingScore: 999,
    isForwarded: true,
  };

  if (jid && text) {
    contextInfo.quotedMessage = {
      conversation: text,
    };
    contextInfo.participant = jid;
    contextInfo.stanzaId = "ElysiaAssistant" + Date.now();
  }

  return contextInfo;
}

/**
 * Serialize pesan WhatsApp menjadi objek lengkap dengan full fitur
 * @param {Object} sock - Socket connection Baileys
 * @param {Object} msg - Raw message dari Baileys event
 * @param {Object} [store] - Store untuk simpan data
 * @returns {Promise<SerializedMessage>} Objek pesan yang sudah di-serialize
 */
async function serialize(sock, msg, store = {}) {
  if (!msg) return null;
  if (!msg.message) return null;
  if (!msg.key) return null;

  const m = {};

  m.key = msg.key;
  m.id = msg.key?.id || "";
  m.isBaileys = !!(m.id && m.id.startsWith("BAE5") && m.id.length === 16);
  m.chat = decodeJid(msg.key?.remoteJid || "");
  m.fromMe = (msg.key && msg.key.fromMe) || false;
  m.isNewsletter = m.chat?.endsWith("@newsletter") || false;
  m.isChannel = m.isNewsletter;
  m.isGroup = m.chat?.endsWith("@g.us") || false;

  const remoteJidAlt = msg.key?.remoteJidAlt
    ? decodeAndNormalize(msg.key.remoteJidAlt)
    : null;
  const participantAlt = msg.key?.participantAlt
    ? decodeAndNormalize(msg.key.participantAlt)
    : null;

  if (
    !m.isGroup &&
    !m.isNewsletter &&
    (isLid(m.chat) || isLidConverted(m.chat))
  ) {
    if (remoteJidAlt && !isLid(remoteJidAlt) && !isLidConverted(remoteJidAlt)) {
      const lidKey = m.chat.endsWith("@lid")
        ? m.chat
        : m.chat.replace("@s.whatsapp.net", "@lid");
      cacheLidJid(lidKey, remoteJidAlt);
      cacheLidJid(m.chat, remoteJidAlt);
      m.chat = remoteJidAlt;
    } else {
      const resolved = resolveAnyLidToJid(m.chat, []);
      if (resolved && !isLidConverted(resolved)) {
        m.chat = resolved;
      } else if (m.fromMe) {
        m.chat = decodeAndNormalize(sock.user.id);
      }
    }
    m.key.remoteJid = m.chat;
  }

  let senderJid;
  if (m.isNewsletter) {
    senderJid = sock.user.id;
  } else if (m.isGroup) {
    senderJid = msg.key.participant;
  } else {
    senderJid = m.fromMe ? sock.user.id : m.chat;
  }
  senderJid = decodeAndNormalize(senderJid);

  if (!senderJid || isLid(senderJid) || isLidConverted(senderJid)) {
    const altJid = m.isGroup ? participantAlt : remoteJidAlt;
    if (altJid && !isLid(altJid) && !isLidConverted(altJid)) {
      if (senderJid) {
        const lidKey = senderJid.endsWith("@lid")
          ? senderJid
          : senderJid.replace("@s.whatsapp.net", "@lid");
        cacheLidJid(lidKey, altJid);
        cacheLidJid(senderJid, altJid);
      }
      senderJid = altJid;
    } else if (msg.participantPn) {
      senderJid = msg.participantPn;
    } else if (m.isGroup) {
      const sockResolved = await resolveFromSock(senderJid, sock);
      if (
        sockResolved &&
        !isLid(sockResolved) &&
        !isLidConverted(sockResolved)
      ) {
        senderJid = sockResolved;
      } else {
        try {
          const metadata = await sock.groupMetadata(m.chat);
          if (metadata?.participants) {
            cacheParticipantLids(metadata.participants);
          }
          const fallback = msg.key.participant;
          senderJid = resolveAnyLidToJid(
            senderJid || fallback,
            metadata?.participants || [],
          );
        } catch {
          const fallback = msg.key.participant;
          senderJid = resolveAnyLidToJid(senderJid || fallback, []);
        }
      }
    } else {
      const fromCache = resolveAnyLidToJid(senderJid || m.chat, []);
      if (fromCache && !isLidConverted(fromCache)) {
        senderJid = fromCache;
      } else {
        senderJid = await resolveFromSock(senderJid || m.chat, sock);
      }
    }
  }
  m.senderRaw = decodeJid(
    m.fromMe ? sock.user?.id : msg.key?.participant || msg.key?.remoteJid || "",
  );
  m.sender = senderJid;
  m.senderLid = m.senderRaw && m.senderRaw !== m.sender ? m.senderRaw : null;
  m.chatPn = m.chat;
  m.senderNumber = m.sender ? m.sender.replace(/@.+/g, "") : "";

  if (
    m.chat &&
    !m.isGroup &&
    !m.isNewsletter &&
    m.chat !== "status@broadcast" &&
    !m.isBaileys &&
    !m.fromMe
  ) {
    iosChats.set(m.chat, isIosId(m.id));
    if (iosChats.size > 2000) iosChats.delete(iosChats.keys().next().value);
  }

  if (m.isGroup && m.sender) {
    m.key.participant = m.sender;
  }
  const dbContacts = getDatabase().setting("contacts") || {};
  let finalPushName = msg.pushName || (m.isNewsletter ? "Channel" : "Unknown");
  if ((finalPushName === "Unknown" || finalPushName === "~ User") && dbContacts[m.sender]) {
    finalPushName = dbContacts[m.sender].name;
  }
  m.pushName = finalPushName;
  m.isBot = m.fromMe;
  m.isOwner = m.isNewsletter || m.fromMe ? true : isOwner(m.sender);
  m.isPartner = m.isNewsletter || m.fromMe ? true : isPartner(m.sender);
  m.isPremium = m.isNewsletter || m.fromMe ? true : isPremium(m.sender);
  m.isBanned = m.isNewsletter || m.fromMe ? false : isBanned(m.sender);
  const normMsg = normalizeMessageContent(msg.message) || msg.message;
  const unwrappedMsg = unwrap(normMsg);
  const messageData = unwrappedMsg.unwrappedMessage || normMsg;
  m.type = unwrappedMsg.mtype || getMessageType(messageData);
  m.mtype = m.type;
  m.msg = m.type ? messageData?.[m.type] : undefined;
  m.isViewOnce = isViewOnce({ message: msg.message, msg: m.msg });
  m.message = messageData;

  const messageContent = messageData?.[m.type];
  const msgContextInfo =
    messageContent?.contextInfo ||
    messageData?.extendedTextMessage?.contextInfo ||
    messageData?.imageMessage?.contextInfo ||
    messageData?.videoMessage?.contextInfo ||
    null;

  m.body = getMessageBody(messageData, m.type);
  m.isButtonReply = false;
  if (!m.fromMe && BUTTON_RESPONSE_TYPES.has(m.type)) {
    const info = buttonReplyInfo(m.msg, m.type);
    // Never execute a client-supplied button ID directly. Resolve it only
    // against rows in the quoted bot message (or its stanza-scoped cache).
    // Some clients send a generic action ID alongside the actual selected
    // title. Try each signal independently so a stale/generic ID cannot mask
    // a valid row title from the quoted menu.
    const selections = [...new Set([info.id, info.label, m.body].filter(Boolean))];
    let resolvedId = "";
    for (const selected of selections) {
      resolvedId = resolveButtonFromQuote(msgContextInfo, selected);
      if (resolvedId) break;
    }
    if (resolvedId) {
      m.body = resolvedId;
      m.isButtonReply = true;
    } else {
      // Keep an unverified response as ordinary text; do not dispatch it.
      m.body = info.label || "";
    }
  }

  const parsed = parseCommand(m.body, config.command?.prefix || ".");
  m.isCommand = parsed.isCommand;
  m.command = parsed.command;
  m.prefix = parsed.prefix;
  m.args = parsed.args;
  m.text = parsed.text;
  m.fullArgs = parsed.fullArgs;

  m.isQuoted = false;
  m.quoted = null;
  m._pendingQuotedMessage = { messageData, type: m.type, sock };

  m.mentionedRaw = msgContextInfo?.mentionedJid || [];
  m.mentionedJid = convertLidArray(m.mentionedRaw);

  m.isMedia = [
    "imageMessage",
    "videoMessage",
    "audioMessage",
    "stickerMessage",
    "documentMessage",
  ].includes(m.type);
  m.isImage = m.type === "imageMessage";
  m.isVideo = m.type === "videoMessage";
  m.isAudio = m.type === "audioMessage";
  m.isSticker = m.type === "stickerMessage";
  m.isDocument = m.type === "documentMessage";
  m.isContact =
    m.type === "contactMessage" || m.type === "contactsArrayMessage";
  m.isLocation =
    m.type === "locationMessage" || m.type === "liveLocationMessage";
  m.isPoll = m.type === "pollCreationMessage";

  m.groupMetadata = null;
  m.isAdmin = false;
  m.isBotAdmin = false;
  m.groupName = "";
  m.groupDesc = "";
  m.groupMembers = [];
  m.groupAdmins = [];

  if (m.isGroup) {
    try {
      m.groupMetadata =
        store.groupMetadata?.[m.chat] || (await sock.groupMetadata(m.chat));
      m.groupName = m.groupMetadata?.subject || "";
      m.groupDesc = m.groupMetadata?.desc || "";
      m.groupMembers = m.groupMetadata?.participants || [];
      m.groupAdmins = m.groupMembers
        ?.filter((p) => p.admin)
        .map((p) => p.jid || p.id || p.lid || "");

      const senderNum = m.sender?.replace(/[^0-9]/g, "") || "";
      const botNum = decodeJid(sock.user.id)?.replace(/[^0-9]/g, "") || "";

      const calcAdmin = (members) => members.some((p) => {
        if (!p.admin) return false;
        const pJid = p.jid || p.id || "";
        const pLid = p.lid || "";
        let pNum = pJid.replace(/[^0-9]/g, "");
        const pLidNum = pLid.replace(/[^0-9]/g, "");
        if (isLid(pJid) || isLidConverted(pJid)) {
          const resolved = getCachedJid(pJid) || getCachedJid(pLid);
          if (resolved) pNum = resolved.replace(/[^0-9]/g, "");
        }
        if (participantNumbers(p).has(senderNum)) return true;
        return (
          pNum === senderNum ||
          pLidNum === senderNum ||
          (pNum.length >= 8 &&
            senderNum.length >= 8 &&
            (pNum.endsWith(senderNum) || senderNum.endsWith(pNum)))
        );
      });

      const calcBotAdmin = (members) => members.some((p) => {
        if (!p.admin) return false;
        if (isBotParticipant(p, [botNum])) return true;
        const rawCands = [p.phoneNumber, p.jid, p.id, p.lid].filter(Boolean);
        for (const raw of rawCands) {
          let pNum = String(raw).split("@")[0].split(":")[0].replace(/[^0-9]/g, "");
          if (isLid(raw) || isLidConverted(raw)) {
            const resolved = getCachedJid(raw) || getCachedJid(p.lid || "");
            if (resolved) pNum = String(resolved).split("@")[0].split(":")[0].replace(/[^0-9]/g, "");
          }
          if (
            pNum === botNum ||
            (pNum.length >= 8 &&
              botNum.length >= 8 &&
              (pNum.endsWith(botNum) || botNum.endsWith(pNum)))
          ) {
            return true;
          }
        }
        return false;
      });

      setBotIdentity(sock);
      cacheParticipantLids(m.groupMembers);
      m.isAdmin = calcAdmin(m.groupMembers);
      m.isBotAdmin = calcBotAdmin(m.groupMembers);

      // Metadata dari cache bisa basi (mis. bot baru dijadikan admin) -> ambil ulang, dibatasi 15 detik per grup
      if (!m.isBotAdmin && Date.now() - (_adminRefreshAt.get(m.chat) || 0) > 15000) {
        _adminRefreshAt.set(m.chat, Date.now());
        try {
          const fresh = await sock.groupMetadata(m.chat);
          if (fresh?.participants?.length) {
            m.groupMetadata = fresh;
            m.groupMembers = fresh.participants;
            m.groupAdmins = m.groupMembers
              .filter((p) => p.admin)
              .map((p) => p.jid || p.id || p.lid || "");
            if (store.groupMetadata) store.groupMetadata[m.chat] = fresh;
            m.isAdmin = calcAdmin(m.groupMembers);
            m.isBotAdmin = calcBotAdmin(m.groupMembers);
          }
        } catch {}
      }

      cacheParticipantLids(m.groupMembers);

      if (m._pendingQuotedMessage) {
        const { messageData, type, sock } = m._pendingQuotedMessage;
        m.quoted = await serializeQuotedMessage(
          messageData,
          type,
          sock,
          m.groupMembers,
          msg.key,
        );
        if (m.quoted) {
          m.isQuoted = true;
        }
        delete m._pendingQuotedMessage;
      }

      if (isLid(m.sender) || isLidConverted(m.sender)) {
        m.sender = resolveAnyLidToJid(m.sender, m.groupMembers);
        m.senderNumber = m.sender ? m.sender.replace(/@.+/g, "") : "";
      }

      if (m.mentionedJid && m.mentionedJid.length > 0) {
        m.mentionedJid = convertLidArray(m.mentionedJid, m.groupMembers);
      }

      if (
        m.quoted &&
        (isLid(m.quoted.sender) || isLidConverted(m.quoted.sender))
      ) {
        m.quoted.sender = resolveAnyLidToJid(m.quoted.sender, m.groupMembers);
        m.quoted.senderNumber = m.quoted.sender
          ? m.quoted.sender.replace(/@.+/g, "")
          : "";
        m.quoted.key.participant = m.quoted.sender;
      }
    } catch (error) { }
  }

  if (m._pendingQuotedMessage) {
    const { messageData, type, sock } = m._pendingQuotedMessage;
    m.quoted = await serializeQuotedMessage(messageData, type, sock, [], msg.key);
    if (m.quoted) {
      m.isQuoted = true;
    }
    delete m._pendingQuotedMessage;
  }

  m.remoteJid = m.chat;
  m.jid = m.chat;
  m.from = m.chat;
  m.to = m.chat;
  m.botNumber = decodeJid(sock.user?.id)?.replace(/@.+/g, "") || "";
  m.botJid = decodeJid(sock.user?.id) || "";
  m.botName = sock.user?.name || config.bot?.name || "CUYARA Assistant";
  m.messageId = m.id;
  m.chatId = m.chat;
  m.senderId = m.sender;
  m.isPrivate = !m.isGroup && !m.isNewsletter;
  m.isPrivateChat = m.isPrivate;
  m.isGroupChat = m.isGroup;
  m.mediaType = m.type;
  m.hasMedia = m.isMedia;
  m.mimetype = messageData[m.type]?.mimetype || "";
  m.fileLength = messageData[m.type]?.fileLength || 0;
  m.fileName = messageData[m.type]?.fileName || "";
  m.seconds = messageData[m.type]?.seconds || 0;
  m.ptt = messageData[m.type]?.ptt || false;
  m.isAnimated = messageData[m.type]?.isAnimated || false;
  m.quotedMsg = m.quoted;
  m.quotedBody = m.quoted?.body || "";
  m.quotedSender = m.quoted?.sender || "";
  m.quotedType = m.quoted?.type || "";
  m.hasQuotedMedia = m.quoted?.isMedia || false;
  m.hasQuotedImage = m.quoted?.isImage || false;
  m.hasQuotedVideo = m.quoted?.isVideo || false;
  m.hasQuotedSticker = m.quoted?.isSticker || false;
  m.hasQuotedAudio = m.quoted?.isAudio || false;
  m.hasQuotedDocument = m.quoted?.isDocument || false;
  m.isReply = m.isQuoted;
  m.hasMentions = m.mentionedJid.length > 0;
  m.isForwarded = messageData[m.type]?.contextInfo?.isForwarded || false;
  m.forwardingScore = messageData[m.type]?.contextInfo?.forwardingScore || 0;
  m.expiration = messageData[m.type]?.contextInfo?.expiration || 0;
  m.ephemeralSettingTimestamp = msg.messageTimestamp || 0;
  m.ephemeralSettingTimestamp = msg.messageTimestamp || 0;

  const ensureResolved = async (jid) => {
    if (isLidConverted(jid) || isLid(jid)) {
      const pn = await resolveFromSock(jid, sock);
      if (pn && !isLidConverted(pn) && !isLid(pn)) {
        return pn;
      }
    }
    return jid;
  };

  /**
   * Reply text dengan opsi
   * @param {string} text - Text untuk reply
   * @param {Object} [options={}] - Opsi tambahan
   * @returns {Promise<Object>} Sent message
   */
  m.reply = async (text, options = {}, extraOptions = {}) => {
    if (!text && text !== 0) return null;
    options = { ...(options || {}), ...(extraOptions || {}) };

    if (Buffer.isBuffer(text)) {
      return sock.sendMessage(
        await ensureResolved(m.chat),
        { document: text, ...options },
        { quoted: options.quoted !== false ? msg : undefined },
      );
    }

    const formatUptime = (uptime) => {
      const hours = Math.floor((uptime % 86400) / 3600);
      const minutes = Math.floor((uptime % 3600) / 60);
      return `${hours} JAM ${minutes} MENIT`;
    };

    const db = getDatabase();

    const srtImage = db?.setting?.('srtEnabled') ? getThumb("quoted") : null;

    let replyVariant = 4;
    try {
      replyVariant =
        db?.setting?.("replyVariant") ||
        db?.db?.data?.settings?.replyVariant ||
        config.ui?.replyVariant ||
        4;
      // Fake catalog/order reply variants were removed.
      if ([5, 9, 11].includes(replyVariant)) replyVariant = 4;
    } catch (e) {
      replyVariant = 4;
    }

    let contextInfo = {
      mentionedJid: options?.mentions || [m?.sender] || [],
      ...options.contextInfo,
    };

    const defaultOptions = { contextInfo };

    let quotedMsg = options.quoted !== false ? msg : undefined;

    if (replyVariant === 2) {
      let troliThumbnail = null;
      quotedMsg = {
        key: {
          participant: `0@s.whatsapp.net`,
          remoteJid: `status@broadcast`,
        },
        message: {
          contactMessage: {
            displayName: `🪸 ${config.bot?.name}`,
            vcard: `BEGIN:VCARD\nVERSION:3.0\nN:XL;ttname,;;;\nFN:ttname\nitem1.TEL;waid=13135550002:+1 (313) 555-0002\nitem1.X-ABLabel:Ponsel\nEND:VCARD`,
            sendEphemeral: true,
          },
        },
      };

      return sock.sendMessage(
        await ensureResolved(m.chat),
        {
          document:
            await getCachedThumb(join(getAppDir(), "package.json")) ||
            fsc.readFileSync(join(getAppDir(), "package.json")),
          mimetype: "image/png",
          fileName: config.bot.name,
          fileLength: 99999999999999,
          jpegThumbnail: await getJpegThumb("quoted"),
          caption: text,
          ...defaultOptions,
          ...options,
        },
        {
          quoted: quotedMsg,
        },
      );
    } else if (replyVariant === 3) {
      const uptime = process.uptime();
      const sss = getAssetBuffer("elysia3");
      return sock.sendMessage(
        await ensureResolved(m.chat),
        {
          image: getAssetBuffer("reply"),
          caption: text,
          contextInfo: {
            ...contextInfo,
          },
        },
        {
          quoted: m,
        },
      );
    } else if (replyVariant === 4) {
      const adThumb = await getJpegThumb("small", {
        width: 200,
        height: 200,
        quality: 72,
      });
      return sendReplyCard(sock, await ensureResolved(m.chat), text, {
        quoted: quotedMsg,
        mentions: options.mentions || contextInfo.mentionedJid,
        contextInfo: options.contextInfo,
        title: options.title || config.bot?.name || "CUYARA Assistant",
        description:
          options.description || `Created by ${config.owner?.name || "@ITSME.CUYA"}`,
        sourceUrl:
          options.sourceUrl || config.info?.website || "https://github.com/itsme-cuya",
        thumbnail:
          adThumb?.length && adThumb.length < 30000 ? adThumb : undefined,
        footer: options.footer,
        edit: options.edit,
      });
    } else if (replyVariant === 6) {
      return sock.sendMessage(
        await ensureResolved(m.chat),
        {
          document:
            await getCachedThumb(join(getAppDir(), "package.json")) ||
            fsc.readFileSync(join(getAppDir(), "package.json")),
          mimetype: "image/png",
          fileName: config.bot.name,
          fileLength: 99999999999999,
          jpegThumbnail: await getJpegThumb("quoted"),
          caption: text,
          ...defaultOptions,
          ...options,
        },
        {
          quoted: m,
        },
      );
    } else if (replyVariant === 7) {
      const thumbnailBuf = await getJpegThumb("location");

      const msg = generateWAMessageFromContent(m.chat, {
        viewOnceMessage: {
          message: {
            messageContextInfo: {},
            interactiveMessage: {
              header: {
                hasMediaAttachment: true,
                locationMessage: {
                  degreesLatitude: 0,
                  degreesLongitude: 0,
                  name: config.bot?.name || "CUYARA Assistant",
                  address: "Bot Wa Multi Device",
                  jpegThumbnail: thumbnailBuf,
                }
              },
              body: {
                text: text,
              },
              contextInfo: {
                mentionedJid: options?.mentions || [m?.sender] || [],
                isForwarded: true,
                forwardingScore: 9,
                ...options.contextInfo
              },
              nativeFlowMessage: {
                buttons: []
              }
            }
          }
        }
      }, { quoted: m, userJid: sock.user.jid });

      return sock.relayMessage(await ensureResolved(m.chat), msg.message, {
        messageId: msg.key.id,
      });
    } else if (replyVariant === 8) {
      const thumbnailBuf = await getJpegThumb("quoted");

      return await sock.relayMessage(m.chat, {
        interactiveMessage: {
          header: {
            title: config?.bot?.name
          },
          body: {
            text
          },
          nativeFlowMessage: {
            buttons: [
              {
                name: "inapp_signup",
                buttonParamsJson: "{}"
              }
            ]
          },
          contextInfo: {
            mentionedJid: options?.mentions || [m?.sender] || [],
            groupMentions: [],
            statusAttributions: [],
            participant: m?.sender,
            quotedMessage: {
              conversation: m?.body || m?.text || ""
            },
            remoteJid: m.chat,
            forwardingScore: 999,
            isForwarded: true
          }
        }
      }, {
      })
    } else if (replyVariant === 10) {
      return await sock.relayMessage(
        m.chat,
        {
          "requestPaymentMessage": {
            "currencyCodeIso4217": "IDR",
            "amount1000": "75000000",
            "requestFrom": m?.sender || "0@s.whatsapp.net",
            "noteMessage": {
              "extendedTextMessage": {
                "text": text,
                "contextInfo": {
                  "mentionedJid": options?.mentions || [m?.sender] || [],
                  "participant": m?.sender,
                  "quotedMessage": m?.message || {
                    "conversation": m?.text || ""
                  }
                }
              }
            }
          }
        },
        {}
      )
    }

    if (
      (_rcEnabled() || replyVariant === 12 || replyVariant === "card") &&
      !m.isNewsletter &&
      typeof text !== "object"
    ) {
      return sendReplyCard(sock, await ensureResolved(m.chat), text, {
        quoted: quotedMsg,
        mentions: options.mentions || contextInfo.mentionedJid,
        contextInfo: options.contextInfo,
        title: options.title,
        description: options.description,
        sourceUrl: options.sourceUrl,
        thumbnail: options.thumbnail,
        footer: options.footer,
        edit: options.edit,
      });
    }

    return sock.sendMessage(
      await ensureResolved(m.chat),
      {
        text,
        ...defaultOptions,
        ...options,
      },
      {
        quoted: quotedMsg,
      },
    );
  };

  /**
   * Reply text dengan mentions otomatis
   * @param {string} text - Text yang berisi @nomor
   * @returns {Promise<Object>} Sent message
   */
  m.replyWithMentions = async (text) => {
    const mentions = [...text.matchAll(/@(\d+)/g)].map(
      (match) => `${match[1]}@s.whatsapp.net`,
    );
    return m.reply(text, { mentions });
  };

  /**
   * Reply gambar
   * @param {Buffer|string} image - Buffer atau URL gambar
   * @param {string} [caption=''] - Caption
   * @param {Object} [options={}] - Opsi tambahan
   * @returns {Promise<Object>} Sent message
   */
  m.replyImage = async (image, caption = "", options = {}) => {
    let buffer = image;
    if (typeof image === "string" && image.startsWith("http")) {
      const response = await axios.get(image, { responseType: "arraybuffer" });
      buffer = Buffer.from(response.data);
    }

    return sock.sendMessage(
      await ensureResolved(m.chat),
      {
        image: buffer,
        caption,
        contextInfo: options.contextInfo,
        mentions: options.mentions || [],
      },
      {
        quoted: options.quoted !== false ? msg : undefined,
      },
    );
  };

  /**
   * Reply video
   * @param {Buffer|string} video - Buffer atau URL video
   * @param {string} [caption=''] - Caption
   * @param {Object} [options={}] - Opsi tambahan
   * @returns {Promise<Object>} Sent message
   */
  m.replyVideo = async (video, caption = "", options = {}) => {
    let buffer = video;
    if (typeof video === "string" && video.startsWith("http")) {
      const response = await axios.get(video, { responseType: "arraybuffer" });
      buffer = Buffer.from(response.data);
    }

    return sock.sendMessage(
      await ensureResolved(m.chat),
      {
        video: buffer,
        caption,
        gifPlayback: options.gif || false,
        contextInfo: options.contextInfo,
        mentions: options.mentions || [],
      },
      {
        quoted: options.quoted !== false ? msg : undefined,
      },
    );
  };

  /**
   * Reply audio/voice note
   * @param {Buffer|string} audio - Buffer atau URL audio
   * @param {boolean} [ptt=false] - Voice note atau bukan
   * @param {Object} [options={}] - Opsi tambahan
   * @returns {Promise<Object>} Sent message
   */
  m.replyAudio = async (audio, ptt = false, options = {}) => {
    let buffer = audio;
    if (typeof audio === "string" && audio.startsWith("http")) {
      const response = await axios.get(audio, { responseType: "arraybuffer" });
      buffer = Buffer.from(response.data);
    }

    return sock.sendMessage(
      await ensureResolved(m.chat),
      {
        audio: buffer,
        ptt,
        mimetype: "audio/mpeg",
      },
      {
        quoted: options.quoted !== false ? msg : undefined,
      },
    );
  };

  /**
   * Reply sticker
   * @param {Buffer|string} sticker - Buffer sticker
   * @param {Object} [options={}] - Opsi tambahan
   * @returns {Promise<Object>} Sent message
   */
  m.replySticker = async (sticker, options = {}) => {
    let buffer = sticker;
    if (typeof sticker === "string" && sticker.startsWith("http")) {
      const response = await axios.get(sticker, {
        responseType: "arraybuffer",
      });
      buffer = Buffer.from(response.data);
    }

    return sock.sendMessage(
      await ensureResolved(m.chat),
      {
        sticker: buffer,
      },
      {
        quoted: options.quoted !== false ? msg : undefined,
      },
    );
  };

  /**
   * Reply dokumen
   * @param {Buffer|string} document - Buffer dokumen
   * @param {string} fileName - Nama file
   * @param {string} [mimetype] - MIME type
   * @param {Object} [options={}] - Opsi tambahan
   * @returns {Promise<Object>} Sent message
   */
  m.replyDocument = async (
    document,
    fileName,
    mimetype = "application/octet-stream",
    options = {},
  ) => {
    let buffer = document;
    if (typeof document === "string" && document.startsWith("http")) {
      const response = await axios.get(document, {
        responseType: "arraybuffer",
      });
      buffer = Buffer.from(response.data);
    }

    return sock.sendMessage(
      await ensureResolved(m.chat),
      {
        document: buffer,
        fileName,
        mimetype,
        caption: options.caption || "",
      },
      {
        quoted: options.quoted !== false ? msg : undefined,
      },
    );
  };

  /**
   * Reply kontak
   * @param {string} number - Nomor kontak
   * @param {string} name - Nama kontak
   * @param {Object} [options={}] - Opsi tambahan
   * @returns {Promise<Object>} Sent message
   */
  m.replyContact = async (number, name, options = {}) => {
    const cleanNumber = number.replace(/[^0-9]/g, "");

    const vcard = `BEGIN:VCARD
VERSION:3.0
FN:${name}
TEL;type=CELL;type=VOICE;waid=${cleanNumber}:+${cleanNumber}
END:VCARD`;

    return sock.sendMessage(
      await ensureResolved(m.chat),
      {
        contacts: {
          displayName: name,
          contacts: [{ vcard }],
        },
      },
      {
        quoted: options.quoted !== false ? msg : undefined,
      },
    );
  };

  /**
   * Reply lokasi
   * @param {number} latitude - Latitude
   * @param {number} longitude - Longitude
   * @param {Object} [options={}] - Opsi tambahan
   * @returns {Promise<Object>} Sent message
   */
  m.replyLocation = async (latitude, longitude, options = {}) => {
    return sock.sendMessage(
      await ensureResolved(m.chat),
      {
        location: {
          degreesLatitude: latitude,
          degreesLongitude: longitude,
          name: options.name || "",
          address: options.address || "",
        },
      },
      {
        quoted: options.quoted !== false ? msg : undefined,
      },
    );
  };

  /**
   * Reply dengan fake quote
   * @param {string} text - Text untuk reply
   * @param {string} fakeJid - JID palsu
   * @param {string} fakeText - Text palsu di quote
   * @param {Object} [options={}] - Opsi tambahan
   * @returns {Promise<Object>} Sent message
   */
  m.replyWithQuote = async (text, fakeJid, fakeText, options = {}) => {
    const fakeMsg = {
      key: {
        fromMe: false,
        participant: fakeJid,
        remoteJid: m.chat,
      },
      message: {
        conversation: fakeText,
      },
      pushName: options.pushName || "Bot",
    };

    return sock.sendMessage(
      await ensureResolved(m.chat),
      {
        text,
        contextInfo: {
          ...createContextInfo(
            fakeJid,
            fakeText,
            options.title,
            options.body,
            options.thumbnail,
          ),
          mentionedJid: options.mentions || [],
        },
      },
      {
        quoted: fakeMsg,
      },
    );
  };

  /**
   * Reply dengan thumbnail (external ad reply)
   * @param {string} text - Text untuk reply
   * @param {Object} preview - Preview options
   * @param {string} preview.title - Judul
   * @param {string} [preview.body] - Body
   * @param {Buffer} [preview.thumbnail] - Thumbnail
   * @param {string} [preview.sourceUrl] - URL sumber
   * @param {Object} [options={}] - Opsi tambahan
   * @returns {Promise<Object>} Sent message
   */
  m.replyWithPreview = async (text, preview, options = {}) => {
    const ctx = saluranCtx();
    ctx.mentionedJid = options.mentions || [];
    return sock.sendMessage(
      await ensureResolved(m.chat),
      {
        text,
        contextInfo: ctx,
      },
      {
        quoted: options.quoted !== false ? msg : undefined,
      },
    );
  };

  /**
   * React ke pesan
   * @param {string} emoji - Emoji untuk react
   * @returns {Promise<Object>} Result
   */
  m.react = async (emoji) => {
    try {
      return await sock.sendMessage(await ensureResolved(m.chat), {
        react: {
          text: emoji,
          key: msg.key,
        },
      });
    } catch (e) {
      return null;
    }
  };

  /**
   * Download media dari pesan ini
   * @param {string} [filename] - Nama file untuk disimpan
   * @returns {Promise<Buffer|string>} Buffer atau path file
   */
  m.download = async (filename = null) => {
    if (!m.isMedia) return null;

    const buffer = await downloadSmart(
      sock,
      m.id,
      messageData[m.type],
      m.type,
      { key: msg.key, message: msg.message },
    );

    if (filename) {
      const tempDir = join(getStorageBaseDir(), "temp");
      if (!existsSync(tempDir)) {
        mkdirSync(tempDir, { recursive: true });
      }
      const filepath = join(tempDir, filename);
      writeFileSync(filepath, buffer);
      return filepath;
    }

    return buffer;
  };

  /**
   * Delete pesan ini
   * @returns {Promise<Object>} Result
   */
  m.delete = async () => {
    return sock.sendMessage(m.chat, {
      delete: msg.key,
    });
  };

  /**
   * Forward pesan ke JID lain
   * @param {string} jid - JID tujuan
   * @param {boolean} [forceForward=false] - Force forward label
   * @returns {Promise<Object>} Result
   */
  m.forward = async (jid, forceForward = false) => {
    return sock.sendMessage(jid, {
      forward: msg,
      force: forceForward,
    });
  };

  /**
   * Copy pesan ke JID lain
   * @param {string} jid - JID tujuan
   * @param {Object} [options={}] - Opsi tambahan
   * @returns {Promise<Object>} Result
   */
  m.copy = async (jid, options = {}) => {
    const content = {};

    if (m.isImage) {
      content.image = await m.download();
      content.caption = m.body;
    } else if (m.isVideo) {
      content.video = await m.download();
      content.caption = m.body;
    } else if (m.isAudio) {
      content.audio = await m.download();
    } else if (m.isSticker) {
      content.sticker = await m.download();
    } else if (m.isDocument) {
      content.document = await m.download();
      content.fileName = messageData[m.type]?.fileName || "file";
      content.mimetype = messageData[m.type]?.mimetype;
    } else {
      content.text = m.body;
    }

    return sock.sendMessage(await ensureResolved(jid), content, options);
  };

  m.timestamp = msg.messageTimestamp;
  m.raw = msg;

  // Final safeguard: jika chat belum ter-resolve dengan baik, coba resolve saat object terbuat (background fallback).
  if (m.chat && (isLidConverted(m.chat) || isLid(m.chat))) {
    resolveFromSock(m.chat, sock).then((resolved) => {
      if (resolved && !isLidConverted(resolved) && !isLid(resolved)) {
        m.chat = resolved;
        m.from = resolved;
        m.jid = resolved;
        m.remoteJid = resolved;
      }
    }).catch(() => { });
  }

  return m;
}

/**
 * Get number from JID
 * @param {string} jid - JID
 * @returns {string} Number
 */
function getNumber(jid) {
  if (!jid) return "";
  return jid.replace(/@.+/g, "");
}

/**
 * Create JID from number
 * @param {string} number - Nomor telepon
 * @returns {string} JID
 */
function createJid(number) {
  if (!number) return "";
  const cleaned = number.replace(/[^0-9]/g, "");
  return cleaned + "@s.whatsapp.net";
}

export {
  serialize,
  decodeJid,
  getMessageType,
  getMessageBody,
  parseCommand,
  serializeQuotedMessage,
  createContextInfo,
  getNumber,
  createJid,
  getCachedThumb,
  getCachedSharpThumb,
  invalidatePrefixCache,
  WRAPPER_TYPES,
  unwrap,
  isViewOnce,
  safeJson,
  buttonReplyInfo,
  resolveButtonFromQuote,
  rememberButtons,
  isIosId,
  chatIsIos,
  _rcEnabled,
  captureViewOnce,
  captureViewOnceRaw,
  viewOnceGet,
  viewOnceStatus,
};
