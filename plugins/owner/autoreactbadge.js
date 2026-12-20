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
import * as baileys from "@rexxhayanasi/elaina-baileys";
import { getSocket } from "../../src/connection.js";

const BADGE_FILE = path.join(process.cwd(), "database", "badge.json");
const POLL_MS = 3000;
const CACHE_TTL_MS = 20 * 60 * 1000;
const DEDUPE_TTL_MS = 60 * 1000;
const MAX_MSG_AGE_SEC = 120;

const pluginConfig = {
  name: "autoreactbadge",
  alias: ["autoreactstiker", "arbadge"],
  category: "owner",
  description: "Status & statistik auto react stiker badge",
  usage: ".autoreactbadge",
  example: ".autoreactbadge",
  isOwner: true,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 3,
  energi: 0,
  isEnabled: true,
};

// State global aman dari reload plugin
const G = (global.__autoreactbadge ||= {});
G.stats ||= { react: 0, fail: 0, uploads: 0 };
if (G.timer) clearInterval(G.timer);
if (G.sock && G.listener) {
  try {
    (G.sock.ev.off || G.sock.ev.removeListener).call(
      G.sock.ev,
      "messages.upsert",
      G.listener
    );
  } catch {}
}
G.sock = null;
G.listener = null;

let uploadCache = { sig: "", sticker: null, at: 0, promise: null };
let fileCache = { mtimeMs: 0, size: 0, data: null };
const seen = new Map();
let lastErrLog = 0;

const readBadgeData = () => {
  try {
    const st = fs.statSync(BADGE_FILE);
    if (fileCache.data && fileCache.mtimeMs === st.mtimeMs && fileCache.size === st.size) {
      return fileCache.data;
    }
    const raw = JSON.parse(fs.readFileSync(BADGE_FILE, "utf8"));
    const data = {
      autobadge: raw?.autobadge !== false,
      badge: raw?.badge && raw.badge.buffer ? raw.badge : null,
    };
    fileCache = { mtimeMs: st.mtimeMs, size: st.size, data };
    return data;
  } catch {
    fileCache = { mtimeMs: 0, size: 0, data: null };
    return null;
  }
};

const logRateLimited = (msg) => {
  const now = Date.now();
  if (now - lastErrLog < 60000) return;
  lastErrLog = now;
  console.warn(`[autoreactbadge] ${msg}`);
};

const getStickerMessage = (sock, badge) => {
  const sig = `${badge.buffer.length}:${badge.isAnimated ? 1 : 0}:${badge.updatedAt || ""}`;
  const fresh = uploadCache.sticker && Date.now() - uploadCache.at < CACHE_TTL_MS;

  if (fresh && uploadCache.sig === sig) return Promise.resolve(uploadCache.sticker);
  if (uploadCache.promise) return uploadCache.promise;

  uploadCache.promise = (async () => {
    const buffer = Buffer.from(badge.buffer, "base64");
    if (!buffer.length) throw new Error("buffer badge kosong");
    const prepared = await baileys.prepareWAMessageMedia(
      { sticker: buffer, isAnimated: !!badge.isAnimated, mimetype: "image/webp" },
      { upload: sock.waUploadToServer }
    );
    const sm = prepared?.stickerMessage;
    if (!sm?.url || !sm?.mediaKey) throw new Error("upload badge gagal");
    uploadCache = { sig, sticker: sm, at: Date.now(), promise: null };
    G.stats.uploads++;
    return sm;
  })().catch((e) => {
    uploadCache.promise = null;
    uploadCache.sticker = null;
    throw e;
  });

  return uploadCache.promise;
};

const invalidateStickerCache = () => {
  if (!uploadCache.sticker || Date.now() - uploadCache.at > 30000) {
    uploadCache.sticker = null;
    uploadCache.promise = null;
  }
};

const WRAPPERS = [
  "ephemeralMessage",
  "viewOnceMessage",
  "viewOnceMessageV2",
  "viewOnceMessageV2Extension",
  "documentWithCaptionMessage",
];
const unwrapContent = (c) => {
  for (let depth = 0; c && depth < 5; depth++) {
    const k = WRAPPERS.find((w) => c[w]?.message);
    if (!k) break;
    c = c[k].message;
  }
  return c;
};

const dedupe = (jid, id) => {
  const k = `${jid}_${id}`;
  if (seen.has(k)) return true;
  seen.set(k, Date.now());
  if (seen.size > 800) {
    const now = Date.now();
    for (const [key, ts] of seen) if (now - ts > DEDUPE_TTL_MS) seen.delete(key);
    if (seen.size > 2000) seen.clear();
  }
  return false;
};

const toSec = (t) => Number(t?.low ?? t?.toNumber?.() ?? t ?? 0);

const reactWithBadge = async (sock, msg) => {
  const key = msg?.key;
  if (!key?.id || key.fromMe) return;

  const jid = key.remoteJid || "";
  if (!jid || jid.endsWith("@broadcast") || jid.endsWith("@newsletter")) return;

  const ts = toSec(msg.messageTimestamp);
  if (ts && Math.floor(Date.now() / 1000) - ts > MAX_MSG_AGE_SEC) return;

  if (dedupe(jid, key.id)) return;

  const content = unwrapContent(msg.message);
  if (!content) return;
  const ctype = Object.keys(content)[0];
  if (
    ctype === "protocolMessage" ||
    ctype === "senderKeyDistributionMessage" ||
    ctype === "reactionMessage"
  ) {
    return;
  }

  const data = readBadgeData();
  if (!data || data.autobadge === false || !data.badge?.buffer) return;

  const stickerMessage = await getStickerMessage(sock, data.badge);
  await sock.relayMessage(
    jid,
    {
      messageContextInfo: {
        messageAssociation: {
          associationType: 11, // STICKER_ANNOTATION (stiker reaction)
          parentMessageKey: key,
        },
      },
      stickerMessage,
    },
    {}
  );
  G.stats.react++;
};

const onUpsert = async (upsert) => {
  try {
    const sock = G.sock;
    if (!sock || upsert?.type !== "notify" || !Array.isArray(upsert?.messages)) return;
    for (const msg of upsert.messages) {
      try {
        await reactWithBadge(sock, msg);
      } catch (e) {
        G.stats.fail++;
        invalidateStickerCache();
        logRateLimited(`react gagal: ${e.message}`);
      }
    }
  } catch (e) {
    logRateLimited(`upsert error: ${e.message}`);
  }
};

const waSock = () => {
  const s = getSocket() || global.sock || global.conn;
  if (!s || !s.ev || typeof s.relayMessage !== "function") return null;
  return s;
};

const ensureHook = () => {
  try {
    const sock = waSock();
    if (!sock || G.sock === sock) return;
    if (G.sock && G.listener) {
      try {
        (G.sock.ev.off || G.sock.ev.removeListener).call(
          G.sock.ev,
          "messages.upsert",
          G.listener
        );
      } catch {}
    }
    sock.ev.on("messages.upsert", onUpsert);
    G.sock = sock;
    G.listener = onUpsert;
  } catch {}
};

ensureHook();
G.timer = setInterval(ensureHook, POLL_MS);
G.timer.unref?.();

async function handler(m, { prefix }) {
  ensureHook();
  const pfx = prefix || m.prefix || ".";
  const data = readBadgeData();
  const enabled = data ? data.autobadge !== false : true;
  const hasBadge = !!data?.badge?.buffer;
  const sizeKb = hasBadge
    ? (Buffer.from(data.badge.buffer, "base64").length / 1024).toFixed(1)
    : 0;
  const cacheAge = uploadCache.sticker
    ? Math.round((Date.now() - uploadCache.at) / 1000)
    : 0;

  return m.reply(
    `🎯 *ᴀᴜᴛᴏ ʀᴇᴀᴄᴛ sᴛɪᴋᴇʀ ʙᴀᴅɢᴇ*\n\n` +
      `> Hook: *${G.sock ? "aktif ✅" : "nunggu koneksi ⏳"}*\n` +
      `> Auto React: *${enabled ? "ON ✅" : "OFF ❌"}* (set via \`${pfx}badge on/off\`)\n` +
      `> Badge: *${hasBadge ? `ada (${sizeKb} KB${data.badge.isAnimated ? ", animasi" : ""})` : "belum diset"}*\n` +
      `> Metadata upload: *${uploadCache.sticker ? `cache ${cacheAge}s lalu` : "belum ada"}*\n` +
      `> Statistik: *${G.stats.react}* react, *${G.stats.fail}* gagal, *${G.stats.uploads}*x upload\n\n` +
      `_Stiker badge di-set lewat \`${pfx}badge on\` (reply stiker)._`
  );
}

export { pluginConfig as config, handler };
export default { config: pluginConfig, handler };
