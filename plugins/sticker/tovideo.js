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
import crypto from "crypto";
import { execFile } from "child_process";
import { promisify } from "util";
import { downloadContentFromMessage } from "@rexxhayanasi/elaina-baileys";
import ffmpegInstaller from "@ffmpeg-installer/ffmpeg";
import { ElysiaRuntime } from "../../src/lib/system/bridge.js";

const execFileAsync = promisify(execFile);
const FFMPEG = ffmpegInstaller?.path || "ffmpeg";
const webp2mp4 = ElysiaRuntime.webp2mp4;
const ffmpeg = ElysiaRuntime.ffmpeg;

const pluginConfig = {
  name: "tovideo",
  alias: ["tovid", "s2vid"],
  category: "sticker",
  description: "Ubah stiker animasi (termasuk stiker bersuara) atau audio menjadi video MP4",
  usage: ".tovid (reply stiker/stiker bersuara/audio)",
  example: ".tovid",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 0,
  isEnabled: true,
};

function findAudioNodeInMessage(obj, depth = 0) {
  if (!obj || typeof obj !== "object" || depth > 8) return null;
  if (obj.stickerMessage?.audioMessage) return obj.stickerMessage.audioMessage;
  if (obj.audioStickerMessage?.message) {
    const hit = findAudioNodeInMessage(obj.audioStickerMessage.message, depth + 1);
    if (hit) return hit;
  }
  const wrappers = [
    "ephemeralMessage",
    "viewOnceMessage",
    "viewOnceMessageV2",
    "viewOnceMessageV2Extension",
    "documentWithCaptionMessage",
    "deviceSentMessage",
    "futureProofMessage",
  ];
  for (const w of wrappers) {
    if (obj[w]?.message) {
      const hit = findAudioNodeInMessage(obj[w].message, depth + 1);
      if (hit) return hit;
    }
  }
  return null;
}

async function extractStickerAudioBuffer(q, sock, chatId) {
  // 1. Cek cache stiker bersuara terbaru dari .s2 / .audiosticker2
  if (q.id && globalThis.__recentAudioStickers?.has(q.id)) {
    const cached = globalThis.__recentAudioStickers.get(q.id);
    if (cached?.oggBuffer?.length) return cached.oggBuffer;
  }

  // 2. Cari audioMessage di dalam raw quoted message atau sock.store.messages
  let audioNode =
    findAudioNodeInMessage(q.raw) ||
    findAudioNodeInMessage(q.message) ||
    q.msg?.audioMessage ||
    null;

  if (!audioNode && sock?.store?.messages && q.id) {
    const stored =
      sock.store.messages.get(chatId)?.get(q.id) ||
      [...sock.store.messages.values()].map((cm) => cm.get(q.id)).find(Boolean);
    if (stored?.message) {
      audioNode = findAudioNodeInMessage(stored.message);
    }
  }

  if (!audioNode || (!audioNode.url && !audioNode.directPath && !audioNode.mediaKey)) {
    return null;
  }

  try {
    const stream = await downloadContentFromMessage(audioNode, "audio");
    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    const buf = Buffer.concat(chunks);
    return buf.length > 100 ? buf : null;
  } catch {
    return null;
  }
}

async function fetchBufferIfUrl(out) {
  if (Buffer.isBuffer(out)) return out;
  if (typeof out === "string" && /^https?:\/\//i.test(out)) {
    const res = await fetch(out, { signal: AbortSignal.timeout(30000) });
    if (!res.ok) throw new Error(`Gagal unduh MP4 hasil konversi (${res.status})`);
    return Buffer.from(await res.arrayBuffer());
  }
  return null;
}

async function muxVideoWithAudio(videoBuf, audioBuf) {
  const tempDir = path.join(process.cwd(), "storage", "temp");
  fs.mkdirSync(tempDir, { recursive: true });
  const id = crypto.randomBytes(6).toString("hex");
  const vidIn = path.join(tempDir, `tovid_v_${id}.mp4`);
  const audIn = path.join(tempDir, `tovid_a_${id}.ogg`);
  const outMp4 = path.join(tempDir, `tovid_out_${id}.mp4`);

  fs.writeFileSync(vidIn, videoBuf);
  fs.writeFileSync(audIn, audioBuf);

  try {
    await execFileAsync(
      FFMPEG,
      [
        "-y",
        "-stream_loop",
        "-1",
        "-i",
        vidIn,
        "-i",
        audIn,
        "-map",
        "0:v:0",
        "-map",
        "1:a:0",
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        "-b:a",
        "128k",
        "-shortest",
        "-movflags",
        "+faststart",
        outMp4,
      ],
      { timeout: 120000 },
    );
    return fs.readFileSync(outMp4);
  } finally {
    try { fs.unlinkSync(vidIn); } catch {}
    try { fs.unlinkSync(audIn); } catch {}
    try { fs.unlinkSync(outMp4); } catch {}
  }
}

async function handler(m, { sock, conn, usedPrefix = ".", command = "tovideo" }) {
  const client = sock || conn;
  const help = `Balas stiker (termasuk stiker bersuara) atau audio dengan perintah *${usedPrefix + command}*`;
  if (!m.quoted) return m.reply(help);

  const q = m.quoted;
  const mime = String(q.mimetype || q.msg?.mimetype || q.message?.[q.type]?.mimetype || "");
  const isSticker = Boolean(
    q.isSticker ||
      q.type === "stickerMessage" ||
      q.type === "audioStickerMessage" ||
      /webp/i.test(mime) ||
      Boolean(q.raw?.audioStickerMessage),
  );
  const isAudio = Boolean(!isSticker && (q.isAudio || q.type === "audioMessage" || /audio/i.test(mime)));

  if (!isSticker && !isAudio) return m.reply(help);

  await m.react("⏳").catch(() => {});
  try {
    let media = await q.download().catch(() => null);
    if (!media?.length && q.id && globalThis.__recentAudioStickers?.has(q.id)) {
      media = globalThis.__recentAudioStickers.get(q.id)?.stickerBuffer || null;
    }
    if (!media?.length) throw new Error("Gagal mengunduh media");

    let out = null;
    let hasStickerAudio = false;

    if (isSticker) {
      const [mp4Raw, audioBuf] = await Promise.all([
        webp2mp4(media),
        extractStickerAudioBuffer(q, client, m.chat),
      ]);
      if (!mp4Raw?.length) throw new Error("Hasil konversi stiker kosong");

      if (audioBuf?.length) {
        const videoBuf = await fetchBufferIfUrl(mp4Raw);
        if (videoBuf?.length) {
          out = await muxVideoWithAudio(videoBuf, audioBuf);
          hasStickerAudio = true;
        } else {
          out = mp4Raw;
        }
      } else {
        out = mp4Raw;
      }
    } else if (isAudio) {
      out = await ffmpeg(
        media,
        ["-filter_complex", "color", "-pix_fmt", "yuv420p", "-crf", "51", "-c:a", "copy", "-shortest"],
        "mp3",
        "mp4",
      );
    }

    if (!out?.length) throw new Error("Hasil konversi kosong");
    const videoPayload = typeof out === "string" && /^https?:\/\//i.test(out) ? { url: out } : out;
    await client.sendMessage(
      m.chat,
      {
        video: videoPayload,
        caption: hasStickerAudio ? "✅ *DONE* (Stiker video + audio berhasil digabung)" : "✅ *DONE*",
        mimetype: "video/mp4",
      },
      { quoted: m },
    );
    await m.react("✅").catch(() => {});
  } catch (e) {
    console.error("[tovideo]", e);
    await m.react("❌").catch(() => {});
    return m.reply(`❌ Gagal mengubah ke video: ${e?.message || e}`);
  }
}

export { pluginConfig as config, handler };
export default { config: pluginConfig, handler };
