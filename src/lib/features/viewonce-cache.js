/**
———–·「 Information 」·–———
✧ bot name: github.com/itsme-cuya
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import pino from "pino";
import {
  downloadContentFromMessage,
  downloadMediaMessage,
  normalizeMessageContent,
} from "@rexxhayanasi/elaina-baileys";

const TTL_MS = 6 * 60 * 60 * 1000; // 6 jam
const MAX_ITEMS = 200;
const SUPPORTED = ["imageMessage", "videoMessage", "audioMessage"];

const silentLogger = pino({ level: "silent" });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const cache = new Map();
const rawNodeCache = new Map();
const statusMap = new Map();
const pendingDownloads = new Map();

function pruneExpired() {
  const now = Date.now();
  for (const [id, entry] of cache.entries()) {
    if (now - entry.savedAt > TTL_MS) {
      cache.delete(id);
      statusMap.set(id, "menyimpan lalu kedaluwarsa (>6 jam)");
    }
  }
  for (const [id, entry] of rawNodeCache.entries()) {
    if (now - entry.savedAt > TTL_MS) {
      rawNodeCache.delete(id);
    }
  }
  while (cache.size > MAX_ITEMS) {
    const oldestKey = cache.keys().next().value;
    if (!oldestKey) break;
    cache.delete(oldestKey);
    statusMap.set(oldestKey, "menghapus dari cache karena batas kapasitas");
  }
  while (rawNodeCache.size > MAX_ITEMS * 2) {
    const oldestKey = rawNodeCache.keys().next().value;
    if (!oldestKey) break;
    rawNodeCache.delete(oldestKey);
  }
  while (statusMap.size > MAX_ITEMS * 3) {
    const first = statusMap.keys().next().value;
    if (!first) break;
    statusMap.delete(first);
  }
}

function toBufferField(val) {
  if (!val) return val;
  if (Buffer.isBuffer(val) || val instanceof Uint8Array) return val;
  if (typeof val === "string") {
    try {
      return Buffer.from(val, "base64");
    } catch {
      return val;
    }
  }
  if (typeof val === "object") {
    if (val.type === "Buffer" && Array.isArray(val.data)) {
      return Buffer.from(val.data);
    }
    const keys = Object.keys(val);
    if (keys.length > 0 && keys.every((k) => /^\d+$/.test(k))) {
      const arr = new Uint8Array(keys.length);
      for (let i = 0; i < keys.length; i++) {
        arr[i] = Number(val[i] ?? 0);
      }
      return Buffer.from(arr);
    }
  }
  return val;
}

function normalizeMediaNode(node) {
  if (!node || typeof node !== "object") return node;
  const copy = { ...node };
  if (copy.mediaKey) copy.mediaKey = toBufferField(copy.mediaKey);
  if (copy.fileEncSha256) copy.fileEncSha256 = toBufferField(copy.fileEncSha256);
  if (copy.fileSha256) copy.fileSha256 = toBufferField(copy.fileSha256);
  return copy;
}

export function extractMediaNodeFromMessage(rawMsg, requireViewOnce = true) {
  if (!rawMsg || typeof rawMsg !== "object") return null;

  function walk(obj, inViewOnce, seen = new WeakSet()) {
    if (!obj || typeof obj !== "object" || seen.has(obj)) return null;
    seen.add(obj);

    for (const mtype of SUPPORTED) {
      const node = obj[mtype];
      if (node && typeof node === "object") {
        const isVo = inViewOnce || node.viewOnce === true;
        if (!requireViewOnce || isVo) {
          if (node.mediaKey || node.url || node.directPath) {
            return { mtype, node, isViewOnce: isVo };
          }
        }
      }
    }

    const voKeys = [
      "viewOnceMessage",
      "viewOnceMessageV2",
      "viewOnceMessageV2Extension",
    ];
    for (const k of voKeys) {
      if (obj[k]?.message) {
        const hit = walk(obj[k].message, true, seen);
        if (hit) return hit;
      }
    }

    const wrapKeys = [
      "ephemeralMessage",
      "deviceSentMessage",
      "documentWithCaptionMessage",
      "associatedChildMessage",
      "editedMessage",
      "futureProofMessage",
      "botInvokeMessage",
      "groupMentionedMessage",
    ];
    for (const k of wrapKeys) {
      if (obj[k]?.message) {
        const hit = walk(obj[k].message, inViewOnce, seen);
        if (hit) return hit;
      }
    }

    return null;
  }

  const direct = walk(rawMsg, false);
  if (direct) return direct;

  try {
    const norm = normalizeMessageContent(rawMsg);
    if (norm && norm !== rawMsg) {
      return walk(norm, false);
    }
  } catch {}

  return null;
}

export async function downloadMediaNode(mtype, node, options = {}) {
  const { sock = null, fullMsg = null, retries = 3 } = options || {};
  const mediaType = String(mtype || "").replace("Message", "").toLowerCase();
  const safeNode = normalizeMediaNode(node);

  let lastErr = null;
  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      const stream = await downloadContentFromMessage(safeNode, mediaType);
      const chunks = [];
      for await (const chunk of stream) chunks.push(chunk);
      const buf = Buffer.concat(chunks);
      if (buf.length > 0) return buf;
      lastErr = new Error("media buffer kosong");
    } catch (err) {
      lastErr = err;
    }
    if (attempt < retries - 1) {
      await sleep(attempt === 0 ? 600 : 1500);
    }
  }

  // Fallback ke downloadMediaMessage dengan reuploadRequest agar media expired/belum siap bisa diminta ulang
  const targetMsg = fullMsg?.message
    ? fullMsg
    : fullMsg?.key
      ? { key: fullMsg.key, message: { [mtype]: safeNode } }
      : null;

  if (targetMsg) {
    try {
      const buf = await downloadMediaMessage(
        targetMsg,
        "buffer",
        {},
        {
          logger: silentLogger,
          reuploadRequest: sock?.updateMediaMessage,
        },
      );
      if (buf?.length > 0) return buf;
    } catch (err) {
      lastErr = lastErr || err;
    }
  }

  throw lastErr || new Error("gagal mengunduh media");
}

export async function captureViewOnceRaw(msg, sock = null) {
  const msgId = msg?.key?.id;
  if (!msgId || !msg?.message) return false;
  if (cache.has(msgId) || pendingDownloads.has(msgId)) return true;

  const found = extractMediaNodeFromMessage(msg.message, true);
  if (!found) return false;

  pruneExpired();
  const { mtype, node } = found;

  // Simpan node mentah & objek pesan asli lebih dulu sebagai cadangan jika unduhan awal gagal
  rawNodeCache.set(msgId, {
    mtype,
    node: normalizeMediaNode(node),
    rawMsg: msg,
    savedAt: Date.now(),
    meta: {
      mtype,
      caption: node.caption || "",
      mimetype: node.mimetype || "",
      ptt: !!node.ptt,
    },
  });

  statusMap.set(msgId, "sedang mengunduh media sekali lihat");

  const job = (async () => {
    try {
      const buf = await downloadMediaNode(mtype, node, {
        sock,
        fullMsg: msg,
        retries: 3,
      });
      if (!buf.length) {
        statusMap.set(msgId, "gagal mengunduh (buffer kosong)");
        return null;
      }

      const entry = {
        buf,
        savedAt: Date.now(),
        meta: {
          mtype,
          caption: node.caption || "",
          mimetype: node.mimetype || "",
          ptt: !!node.ptt,
        },
      };
      cache.set(msgId, entry);
      statusMap.set(msgId, "berhasil menyimpan media sekali lihat");
      return entry;
    } catch (err) {
      statusMap.set(
        msgId,
        `gagal menyimpan awal (${String(err?.message || err).slice(0, 60)})`,
      );
      return null;
    } finally {
      pendingDownloads.delete(msgId);
    }
  })();

  pendingDownloads.set(msgId, job);
  const res = await job;
  return !!res;
}

export const captureViewOnce = captureViewOnceRaw;
export const captureViewOnceMessage = captureViewOnceRaw;

export async function viewOnceGet(msgId) {
  if (!msgId) return null;
  if (pendingDownloads.has(msgId)) {
    await pendingDownloads.get(msgId).catch(() => null);
  }
  pruneExpired();
  const entry = cache.get(msgId);
  if (!entry) return null;
  if (Date.now() - entry.savedAt > TTL_MS) {
    cache.delete(msgId);
    statusMap.set(msgId, "menyimpan lalu kedaluwarsa (>6 jam)");
    return null;
  }
  return entry;
}

export function viewOnceGetRaw(msgId) {
  if (!msgId) return null;
  pruneExpired();
  const entry = rawNodeCache.get(msgId);
  if (!entry) return null;
  if (Date.now() - entry.savedAt > TTL_MS) {
    rawNodeCache.delete(msgId);
    return null;
  }
  return entry;
}

export function viewOnceStatus(msgId) {
  if (!msgId) return null;
  return statusMap.get(msgId) || null;
}
