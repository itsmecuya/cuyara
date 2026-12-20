/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import * as baileys from "@rexxhayanasi/elaina-baileys";
import fs from "node:fs/promises";
import fsc from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import axios from "axios";
import webp from "node-webpmux";
import { createCanvas, loadImage, GlobalFonts } from "@napi-rs/canvas";
import { runFfmpeg } from "../../src/lib/system/ffmpeg-loader.js";
import config from "../../config.js";
import { ElysiaRuntime } from "../../src/lib/system/bridge.js";
import { getRuntimeTempDir } from "../../src/lib/system/runtime-env.js";

const webp2mp4 = ElysiaRuntime.webp2mp4;
const { prepareWAMessageMedia, proto, downloadContentFromMessage } = baileys;

const pluginConfig = {
  name: "smeme",
  alias: ["stickermeme", "stikermeme"],
  category: "sticker",
  description:
    "Buat stiker meme support all emoji (foto, video, stiker gambar, stiker gerak, dan stiker audio gerak/diam)",
  usage: ".smeme <teks atas>|<teks bawah> (reply foto/video/stiker)",
  example: ".smeme KETIKA BOT|LANGSUNG WORK",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 1,
  isEnabled: true,
};

const MAX_DURATION = 60;

let _fontLoaded = false;
function ensureFonts() {
  if (_fontLoaded) return;
  _fontLoaded = true;
  const fp = path.join(process.cwd(), "src/assets/fonts/Inter-ExtraBold.otf");
  try {
    if (fsc.existsSync(fp)) GlobalFonts.registerFromPath(fp, "InterExtraBold");
  } catch {}
}

function patchProtoInstance(p) {
  const M = p?.Message;
  if (!M || M.__audioStickerPatchedV3) return;

  if (M.StickerMessage) {
    const prevStickerEncode = M.StickerMessage.encode;
    M.StickerMessage.encode = function (message, writer) {
      const audio = message?.audioMessage;
      if (audio && Object.prototype.hasOwnProperty.call(message, "audioMessage")) {
        delete message.audioMessage;
      }
      const w = prevStickerEncode.call(this, message, writer);
      if (audio && M.AudioMessage) {
        message.audioMessage = audio;
        M.AudioMessage.encode(audio, w.uint32(210).fork()).ldelim();
      }
      return w;
    };

    if (typeof M.StickerMessage.fromObject === "function") {
      const prevStickerFromObj = M.StickerMessage.fromObject;
      M.StickerMessage.fromObject = function (object) {
        const msg = prevStickerFromObj.call(this, object);
        if (object?.audioMessage) {
          msg.audioMessage = M.AudioMessage?.fromObject
            ? M.AudioMessage.fromObject(object.audioMessage)
            : object.audioMessage;
        }
        return msg;
      };
    }
  }

  const prevMsgEncode = M.encode;
  M.encode = function (message, writer) {
    const asm = message?.audioStickerMessage;
    if (asm) {
      if (Object.prototype.hasOwnProperty.call(message, "stickerMessage")) {
        delete message.stickerMessage;
      }
      if (Object.prototype.hasOwnProperty.call(message, "audioStickerMessage")) {
        delete message.audioStickerMessage;
      }
    }
    const w = prevMsgEncode.call(this, message, writer);
    if (asm && M.FutureProofMessage) {
      message.audioStickerMessage = asm;
      M.FutureProofMessage.encode(asm, w.uint32(1074).fork()).ldelim();
    }
    return w;
  };

  M.__audioStickerPatchedV3 = true;
}

function ensurePatched() {
  patchProtoInstance(proto);
  if (baileys?.WAProto && baileys.WAProto !== proto) {
    patchProtoInstance(baileys.WAProto);
  }
}

function generateWaveform(seedBuf, length = 64) {
  const wf = Buffer.alloc(length);
  for (let i = 0; i < length; i++) {
    const b = seedBuf?.length ? seedBuf[(i * 19 + 7) % seedBuf.length] : i * 11;
    wf[i] = 18 + (b % 76);
  }
  return wf;
}

async function addStickerExif(webpBuffer, packname, author) {
  const img = new webp.Image();
  await img.load(webpBuffer);
  const exifAttr = Buffer.from([
    0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00, 0x01, 0x00, 0x41, 0x57,
    0x07, 0x00, 0x00, 0x00, 0x00, 0x00, 0x16, 0x00, 0x00, 0x00,
  ]);
  const json = Buffer.from(
    JSON.stringify({
      "sticker-pack-id": `elysia-smeme-${Date.now()}`,
      "sticker-pack-name": packname,
      "sticker-pack-publisher": author,
      emojis: ["😂"],
    }),
    "utf8",
  );
  const exif = Buffer.concat([exifAttr, json]);
  exif.writeUIntLE(json.length, 14, 4);
  img.exif = exif;
  return await img.save(null);
}

const EMOJI_RE = /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20E3/u;
const _segmenter = new Intl.Segmenter("en", { granularity: "grapheme" });
const _emojiImgCache = new Map();
const EMOJI_CACHE_DIR = path.join(getRuntimeTempDir("tmp"), "emoji-cache");

function isEmojiGrapheme(g) {
  return Boolean(g && EMOJI_RE.test(g));
}

function emojiToCodepoints(emoji) {
  const cps = [];
  for (const ch of emoji) {
    cps.push(ch.codePointAt(0).toString(16).toLowerCase());
  }
  const hasZwj = cps.includes("200d");
  const fullDash = cps.join("-");
  const noFe0fDash = cps.filter((cp) => cp !== "fe0f").join("-");
  const twemojiPrimary = hasZwj ? fullDash : noFe0fDash;
  const notoPrimary = cps.filter((cp) => cp !== "fe0f").join("_");
  const notoFull = cps.join("_");
  return { twemojiPrimary, fullDash, noFe0fDash, notoPrimary, notoFull };
}

async function fetchEmojiImage(emoji) {
  if (_emojiImgCache.has(emoji)) return _emojiImgCache.get(emoji);

  const { twemojiPrimary, fullDash, noFe0fDash, notoPrimary, notoFull } =
    emojiToCodepoints(emoji);
  const cacheFile = path.join(EMOJI_CACHE_DIR, `${fullDash}.png`);

  try {
    if (fsc.existsSync(cacheFile)) {
      const buf = await fs.readFile(cacheFile);
      if (buf.length > 0) {
        const img = await loadImage(buf);
        _emojiImgCache.set(emoji, img);
        return img;
      }
    }
  } catch {}

  const urls = [
    `https://cdn.jsdelivr.net/gh/jdecked/twemoji@latest/assets/72x72/${twemojiPrimary}.png`,
    ...(fullDash !== twemojiPrimary
      ? [`https://cdn.jsdelivr.net/gh/jdecked/twemoji@latest/assets/72x72/${fullDash}.png`]
      : []),
    ...(noFe0fDash !== twemojiPrimary
      ? [`https://cdn.jsdelivr.net/gh/jdecked/twemoji@latest/assets/72x72/${noFe0fDash}.png`]
      : []),
    `https://raw.githubusercontent.com/googlefonts/noto-emoji/main/png/128/emoji_u${notoPrimary}.png`,
    ...(notoFull !== notoPrimary
      ? [`https://raw.githubusercontent.com/googlefonts/noto-emoji/main/png/128/emoji_u${notoFull}.png`]
      : []),
    `https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/${twemojiPrimary}.png`,
  ];

  for (const url of urls) {
    try {
      const res = await axios.get(url, {
        responseType: "arraybuffer",
        timeout: 6000,
        headers: { "User-Agent": "Mozilla/5.0" },
      });
      const buf = Buffer.from(res.data);
      if (buf.length > 100) {
        await fs.mkdir(EMOJI_CACHE_DIR, { recursive: true }).catch(() => {});
        await fs.writeFile(cacheFile, buf).catch(() => {});
        const img = await loadImage(buf);
        _emojiImgCache.set(emoji, img);
        return img;
      }
    } catch {}
  }

  _emojiImgCache.set(emoji, null);
  return null;
}

function tokenizeMixed(str) {
  const tokens = [];
  let textBuf = "";
  for (const { segment } of _segmenter.segment(String(str || ""))) {
    if (isEmojiGrapheme(segment)) {
      if (textBuf) {
        tokens.push({ type: "text", value: textBuf.toUpperCase() });
        textBuf = "";
      }
      tokens.push({ type: "emoji", value: segment });
    } else {
      textBuf += segment;
    }
  }
  if (textBuf) {
    tokens.push({ type: "text", value: textBuf.toUpperCase() });
  }
  return tokens;
}

function measureMixedWidth(ctx, tokens, fontSize) {
  const emojiW = Math.round(fontSize * 1.08);
  let w = 0;
  for (const tk of tokens) {
    if (tk.type === "emoji") {
      w += emojiW;
    } else {
      w += ctx.measureText(tk.value).width;
    }
  }
  return w;
}

function splitUnitsForWrap(rawText) {
  // Pisah kata biasa per spasi, dan pecah deretan emoji panjang agar tidak meluber keluar kanvas
  const words = String(rawText || "").trim().split(/\s+/).filter(Boolean);
  const units = [];
  for (const word of words) {
    const tks = tokenizeMixed(word);
    if (tks.length > 1 && tks.every((t) => t.type === "emoji")) {
      for (const et of tks) units.push({ tokens: [et], noLeadingSpace: true });
    } else {
      units.push({ tokens: tks, noLeadingSpace: false });
    }
  }
  return units;
}

function wrapMixedLines(ctx, rawText, maxWidth, fontSize) {
  const units = splitUnitsForWrap(rawText);
  if (!units.length) return [];

  const spaceToken = { type: "text", value: " " };
  const lines = [];
  let curTokens = [...units[0].tokens];

  for (let i = 1; i < units.length; i++) {
    const u = units[i];
    const prevWasEmojiOnly =
      curTokens.length > 0 && curTokens[curTokens.length - 1].type === "emoji" && u.noLeadingSpace;
    const candidate = prevWasEmojiOnly
      ? [...curTokens, ...u.tokens]
      : [...curTokens, spaceToken, ...u.tokens];

    if (measureMixedWidth(ctx, candidate, fontSize) <= maxWidth) {
      curTokens = candidate;
    } else {
      lines.push(curTokens);
      curTokens = [...u.tokens];
    }
  }
  lines.push(curTokens);
  return lines;
}

async function drawMemeBlock(ctx, rawText, isTop, W, H) {
  const txt = String(rawText || "").trim();
  if (!txt) return;

  // Pre-fetch semua emoji unik secara paralel
  const uniqueEmojis = new Set();
  for (const { segment } of _segmenter.segment(txt)) {
    if (isEmojiGrapheme(segment)) uniqueEmojis.add(segment);
  }
  const emojiMap = new Map();
  if (uniqueEmojis.size > 0) {
    const entries = await Promise.all(
      [...uniqueEmojis].map(async (em) => [em, await fetchEmojiImage(em)])
    );
    for (const [em, img] of entries) emojiMap.set(em, img);
  }

  const maxW = W - 44;
  let fontSize = 54;
  let lines = [];

  while (fontSize >= 24) {
    ctx.font = `900 ${fontSize}px "InterExtraBold", Impact, sans-serif`;
    lines = wrapMixedLines(ctx, txt, maxW, fontSize);
    const widest = Math.max(
      ...lines.map((l) => measureMixedWidth(ctx, l, fontSize)),
      0
    );
    if (lines.length <= 3 && widest <= maxW) break;
    fontSize -= 3;
  }

  const lineH = Math.round(fontSize * 1.18);
  const emojiSize = Math.round(fontSize * 1.02);
  const emojiSlotW = Math.round(fontSize * 1.08);
  ctx.font = `900 ${fontSize}px "InterExtraBold", Impact, sans-serif`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.miterLimit = 2;
  ctx.lineWidth = Math.max(6, Math.round(fontSize * 0.19));
  ctx.strokeStyle = "#000000";
  ctx.fillStyle = "#ffffff";

  const totalH = lines.length * lineH;
  const startY = isTop ? 18 : H - totalH - 18;

  lines.forEach((lineTokens, idx) => {
    const lineW = measureMixedWidth(ctx, lineTokens, fontSize);
    let drawX = (W - lineW) / 2;
    const midY = startY + idx * lineH + lineH / 2;

    for (const tk of lineTokens) {
      if (tk.type === "emoji") {
        const img = emojiMap.get(tk.value);
        if (img) {
          ctx.save();
          ctx.shadowColor = "rgba(0,0,0,0.85)";
          ctx.shadowBlur = 4;
          ctx.shadowOffsetX = 0;
          ctx.shadowOffsetY = 2;
          ctx.drawImage(
            img,
            drawX + (emojiSlotW - emojiSize) / 2,
            midY - emojiSize / 2,
            emojiSize,
            emojiSize
          );
          ctx.restore();
        } else {
          ctx.strokeText(tk.value, drawX, midY);
          ctx.fillText(tk.value, drawX, midY);
        }
        drawX += emojiSlotW;
      } else {
        ctx.strokeText(tk.value, drawX, midY);
        ctx.fillText(tk.value, drawX, midY);
        drawX += ctx.measureText(tk.value).width;
      }
    }
  });
}

async function renderTextOverlayPng(topText, bottomText, size = 512) {
  ensureFonts();
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext("2d");
  if (topText) await drawMemeBlock(ctx, topText, true, size, size);
  if (bottomText) await drawMemeBlock(ctx, bottomText, false, size, size);
  return canvas.toBuffer("image/png");
}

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

async function extractStickerAudio(target, sock, chatId) {
  if (!target) return null;
  if (target.id && globalThis.__recentAudioStickers?.has(target.id)) {
    const c = globalThis.__recentAudioStickers.get(target.id);
    if (c?.oggBuffer?.length) {
      return { oggBuffer: c.oggBuffer, seconds: c.seconds || 5 };
    }
  }

  let audioNode =
    findAudioNodeInMessage(target.raw) ||
    findAudioNodeInMessage(target.message) ||
    target.msg?.audioMessage ||
    null;

  if (!audioNode && sock?.store?.messages && target.id) {
    const stored =
      sock.store.messages.get(chatId)?.get(target.id) ||
      [...sock.store.messages.values()].map((cm) => cm.get(target.id)).find(Boolean);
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
    if (buf.length > 100) {
      return { oggBuffer: buf, seconds: Number(audioNode.seconds || 5) };
    }
  } catch {}
  return null;
}

async function fetchBufferIfUrl(out) {
  if (Buffer.isBuffer(out)) return out;
  if (typeof out === "string" && /^https?:\/\//i.test(out)) {
    const res = await fetch(out, { signal: AbortSignal.timeout(30000) });
    if (!res.ok) throw new Error(`Gagal unduh MP4 sementara (${res.status})`);
    return Buffer.from(await res.arrayBuffer());
  }
  return null;
}

function isAnimatedWebpBuffer(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 20 || buffer.toString("ascii", 0, 4) !== "RIFF" || buffer.toString("ascii", 8, 12) !== "WEBP") return false;
  let offset = 12;
  while (offset + 8 <= buffer.length) {
    const chunk = buffer.toString("ascii", offset, offset + 4);
    const size = buffer.readUInt32LE(offset + 4);
    if (chunk === "ANIM" || chunk === "ANMF") return true;
    const next = offset + 8 + size + (size & 1);
    if (next <= offset || next > buffer.length) break;
    offset = next;
  }
  return false;
}

async function makeStaticMemeWebp(imgBuf, overlayPng) {
  const image = await loadImage(imgBuf);
  const overlay = await loadImage(overlayPng);
  const canvas = createCanvas(512, 512);
  const ctx = canvas.getContext("2d");
  const scale = Math.min(512 / image.width, 512 / image.height);
  const width = image.width * scale;
  const height = image.height * scale;
  ctx.clearRect(0, 0, 512, 512);
  ctx.drawImage(image, (512 - width) / 2, (512 - height) / 2, width, height);
  ctx.drawImage(overlay, 0, 0, 512, 512);
  return canvas.toBuffer("image/webp", { quality: 88 });
}

async function makeAnimatedMemeWebp(mp4Buf, overlayPng, tempDir, tmpId) {
  const inVid = path.join(tempDir, `smeme_in_${tmpId}.mp4`);
  const inOvl = path.join(tempDir, `smeme_ovl_${tmpId}.png`);
  const outWebp = path.join(tempDir, `smeme_out_${tmpId}.webp`);

  await fs.writeFile(inVid, mp4Buf);
  await fs.writeFile(inOvl, overlayPng);

  try {
    const encode = async (fps, size, qv) => {
      const scaleChain =
        size < 512
          ? `scale=${size}:${size}:force_original_aspect_ratio=increase:flags=lanczos,crop=${size}:${size},scale=512:512:flags=bilinear`
          : `scale=512:512:force_original_aspect_ratio=increase:flags=lanczos,crop=512:512`;
      const fc = `[0:v]setpts=PTS-STARTPTS,fps=${fps},${scaleChain},setsar=1[bg];[bg][1:v]overlay=0:0:format=auto[v]`;
      await runFfmpeg([
          "-y",
          "-i",
          inVid,
          "-i",
          inOvl,
          "-t",
          String(MAX_DURATION),
          "-filter_complex",
          fc,
          "-map",
          "[v]",
          "-vsync",
          "1",
          "-c:v",
          "libwebp",
          "-lossless",
          "0",
          "-compression_level",
          "4",
          "-q:v",
          String(qv),
          "-loop",
          "0",
          "-preset",
          "default",
          "-an",
          outWebp,
        ], { timeoutMs: 120000 });
      return await fs.readFile(outWebp);
    };

    const profiles = [
      [20, 512, 48],
      [15, 384, 38],
      [15, 300, 30],
      [12, 240, 22],
      [10, 200, 18],
    ];

    let result = null;
    for (const [fps, size, qv] of profiles) {
      result = await encode(fps, size, qv);
      if (result.length <= 920 * 1024) break;
    }
    return result;
  } finally {
    await fs.unlink(inVid).catch(() => {});
    await fs.unlink(inOvl).catch(() => {});
    await fs.unlink(outWebp).catch(() => {});
  }
}

async function extractOggFromVideo(mp4Buf, tempDir, tmpId) {
  const inVid = path.join(tempDir, `smeme_va_${tmpId}.mp4`);
  const outOgg = path.join(tempDir, `smeme_ao_${tmpId}.ogg`);
  await fs.writeFile(inVid, mp4Buf);
  try {
    await runFfmpeg([
        "-y",
        "-i",
        inVid,
        "-vn",
        "-map",
        "0:a:0",
        "-t",
        String(MAX_DURATION),
        "-c:a",
        "libopus",
        "-b:a",
        "48k",
        "-ac",
        "1",
        "-ar",
        "48000",
        "-f",
        "ogg",
        outOgg,
      ], { timeoutMs: 60000 });
    const buf = await fs.readFile(outOgg);
    return buf.length > 200 ? buf : null;
  } catch {
    return null;
  } finally {
    await fs.unlink(inVid).catch(() => {});
    await fs.unlink(outOgg).catch(() => {});
  }
}

async function handler(m, { sock, text, prefix, command }) {
  const p = prefix || ".";
  const rawText = String(text || "").trim();

  const q = m.quoted;
  const target =
    q && (q.isImage || q.isVideo || q.isSticker || q.type === "audioStickerMessage" || q.raw?.audioStickerMessage)
      ? q
      : m.isImage || m.isVideo || m.isSticker
        ? m
        : null;

  if (!target || !rawText) {
    return m.reply(
      `✦ 「 😂 *STICKER MEME* 」\n\n` +
        `Reply atau kirim *foto, video, stiker gambar, stiker gerak, atau stiker bersuara* dengan teks:\n` +
        `• Atas & bawah: \`${p}${command || "smeme"} teks atas|teks bawah\`\n` +
        `• Bawah saja: \`${p}${command || "smeme"} teks bawah\`\n` +
        `• Atas saja: \`${p}${command || "smeme"} teks atas|\``,
    );
  }

  let topText = "";
  let bottomText = "";
  if (rawText.includes("|")) {
    const idx = rawText.indexOf("|");
    topText = rawText.slice(0, idx).trim();
    bottomText = rawText.slice(idx + 1).trim();
  } else {
    bottomText = rawText;
  }

  if (!topText && !bottomText) {
    return m.reply(`⚠️ Isi teks meme-nya dulu ya. Contoh: \`${p}smeme HALO|DUNIA\``);
  }

  await m.react("⏳").catch(() => {});
  const tempDir = getRuntimeTempDir("tmp");
  await fs.mkdir(tempDir, { recursive: true });
  const tmpId = randomBytes(6).toString("hex");

  try {
    let mediaBuf = await target.download().catch(() => null);
    if (!mediaBuf?.length && target.id && globalThis.__recentAudioStickers?.has(target.id)) {
      mediaBuf = globalThis.__recentAudioStickers.get(target.id)?.stickerBuffer || null;
    }
    if (!mediaBuf?.length) {
      await m.react("❌").catch(() => {});
      return m.reply("❌ Gagal mengunduh media. Coba kirim atau reply ulang.");
    }

    const mime = String(target.mimetype || target.msg?.mimetype || "").toLowerCase();
    const isSticker = Boolean(
      target.isSticker ||
        target.type === "stickerMessage" ||
        target.type === "audioStickerMessage" ||
        /webp/i.test(mime) ||
        Boolean(target.raw?.audioStickerMessage),
    );
    const isVideo = Boolean(!isSticker && (target.isVideo || target.type === "videoMessage" || /video|gif/i.test(mime)));

    // WebP animation uses ANIM/ANMF RIFF chunks; detect without a desktop image addon.
    let isAnimated = Boolean(isVideo || target.isAnimated || target.msg?.isAnimated);
    if (isSticker && !isAnimated) isAnimated = isAnimatedWebpBuffer(mediaBuf);

    // Ambil audio jika stiker bersuara
    const stickerAudio = isSticker ? await extractStickerAudio(target, sock, m.chat) : null;

    const overlayPng = await renderTextOverlayPng(topText, bottomText, 512);
    let rawWebp = null;
    let audioPayload = stickerAudio;

    if (isAnimated) {
      let mp4Buf = mediaBuf;
      if (isSticker) {
        const converted = await webp2mp4(mediaBuf);
        mp4Buf = await fetchBufferIfUrl(converted);
        if (!mp4Buf?.length) throw new Error("Gagal mengonversi stiker animasi.");
      }
      rawWebp = await makeAnimatedMemeWebp(mp4Buf, overlayPng, tempDir, tmpId);
      // Jika sumbernya video dan tidak ada audio dari stiker, tetap kirim stiker animasi biasa (non-audio)
      // kecuali kalau asalnya memang stiker bersuara
    } else {
      rawWebp = await makeStaticMemeWebp(mediaBuf, overlayPng);
    }

    const packname = config.sticker?.packname || config.bot?.name || "CUYARA Assistant";
    const author = config.sticker?.author || config.owner?.name || "@ITSME.CUYA";
    const stickerBuffer = await addStickerExif(rawWebp, packname, author);

    if (audioPayload?.oggBuffer?.length) {
      ensurePatched();
      const [{ audioMessage }, prepared] = await Promise.all([
        prepareWAMessageMedia(
          {
            audio: audioPayload.oggBuffer,
            mimetype: "audio/ogg; codecs=opus",
            ptt: true,
          },
          { upload: sock.waUploadToServer },
        ),
        prepareWAMessageMedia(
          { sticker: stickerBuffer, isAnimated },
          { upload: sock.waUploadToServer },
        ),
      ]);

      audioMessage.seconds = Math.max(1, Math.min(MAX_DURATION, Math.round(audioPayload.seconds || 5)));
      audioMessage.ptt = true;
      audioMessage.mimetype = "audio/ogg; codecs=opus";
      if (!audioMessage.waveform?.length) {
        audioMessage.waveform = generateWaveform(audioPayload.oggBuffer);
      }

      prepared.stickerMessage.isAnimated = isAnimated;
      prepared.stickerMessage.audioMessage = audioMessage;

      if (m.key?.id && m.message) {
        prepared.stickerMessage.contextInfo = {
          stanzaId: m.key.id,
          participant: m.key.participant || m.sender,
          quotedMessage: m.message,
        };
      }

      const payload = {
        __proto__: prepared,
        audioStickerMessage: { message: prepared },
        messageContextInfo: { messageSecret: randomBytes(32) },
      };

      const sentId = await sock.relayMessage(m.chat, payload, {});
      if (!globalThis.__recentAudioStickers) globalThis.__recentAudioStickers = new Map();
      if (sentId) {
        globalThis.__recentAudioStickers.set(sentId, {
          stickerBuffer,
          isAnimated,
          oggBuffer: audioPayload.oggBuffer,
          seconds: audioMessage.seconds,
        });
      }
    } else {
      await sock.sendMessage(m.chat, { sticker: stickerBuffer }, { quoted: m });
    }

    await m.react("✅").catch(() => {});
  } catch (err) {
    console.error("[smeme]", err);
    await m.react("❌").catch(() => {});
    return m.reply(`❌ Gagal membuat stiker meme: ${err?.message || err}`);
  }
}

export { pluginConfig as config, handler };
export default { config: pluginConfig, handler };
