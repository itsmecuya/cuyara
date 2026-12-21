/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import * as baileys from "@rexxhayanasi/elaina-baileys";
import { randomBytes } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import config from "../../config.js";
import { extractUrlFromMessage, fetchAudioFromUrl, fetchVideoFromUrl } from "../../src/lib/features/url-audio-fetcher.js";
import { runFfmpeg } from "../../src/lib/system/ffmpeg-loader.js";
import { processImageWithFfmpeg } from "../../src/lib/system/image-processor.js";
import { getRuntimeTempDir } from "../../src/lib/system/runtime-env.js";

const {
  prepareWAMessageMedia,
  proto,
  downloadMediaMessage,
  downloadContentFromMessage,
} = baileys;

const pluginConfig = {
  name: "sticker2",
  alias: ["s2", "stiker2"],
  category: "sticker",
  description:
    "Membuat stiker video kotak 1:1 langsung bersuara (khusus video maks 60 detik)",
  usage: ".s2 [detik, misal 15s] [pack|author]",
  example: ".s2\n.s2 15s\n.s2 10s Elysia|@ITSME.CUYA",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 1,
  isEnabled: true,
};

const MAX_DURATION = 60;

function patchProtoInstance(p) {
  const M = p?.Message;
  if (!M || M.__audioStickerPatchedV3) return;

  if (M.StickerMessage) {
    const prevStickerEncode = M.StickerMessage.encode;
    M.StickerMessage.encode = function (message, writer) {
      const audio = message?.audioMessage;
      if (
        audio &&
        Object.prototype.hasOwnProperty.call(message, "audioMessage")
      ) {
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
      if (
        Object.prototype.hasOwnProperty.call(message, "audioStickerMessage")
      ) {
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

  if (typeof M.fromObject === "function") {
    const prevMsgFromObj = M.fromObject;
    M.fromObject = function (object) {
      const msg = prevMsgFromObj.call(this, object);
      if (object?.audioStickerMessage) {
        const inner =
          object.audioStickerMessage.message || object.audioStickerMessage;
        if (
          inner?.stickerMessage &&
          object.audioStickerMessage.message?.stickerMessage?.audioMessage
        ) {
          inner.stickerMessage.audioMessage =
            object.audioStickerMessage.message.stickerMessage.audioMessage;
        }
        msg.audioStickerMessage = { message: inner };
        delete msg.stickerMessage;
        if (inner) {
          Object.setPrototypeOf(msg, inner);
        }
      }
      return msg;
    };
  }

  M.__audioStickerPatchedV3 = true;
}

function ensurePatched() {
  patchProtoInstance(proto);
  if (baileys?.default?.proto) patchProtoInstance(baileys.default.proto);
}

function unwrapMessageContainer(raw) {
  let cur = raw;
  for (let i = 0; i < 6 && cur; i++) {
    const next =
      cur.ephemeralMessage?.message ||
      cur.viewOnceMessageV2?.message ||
      cur.viewOnceMessageV2Extension?.message ||
      cur.viewOnceMessage?.message ||
      cur.documentWithCaptionMessage?.message ||
      cur.editedMessage?.message;
    if (!next) break;
    cur = next;
  }
  return cur || {};
}

function detectVideoNode(node) {
  if (!node) return null;

  const container = unwrapMessageContainer(
    node.message || node.fakeObj?.message || node.raw?.message || {}
  );
  const mtype =
    node.mtype ||
    node.type ||
    Object.keys(container).find((k) =>
      /videoMessage|documentMessage|imageMessage|stickerMessage|audioMessage/i.test(
        k
      )
    ) ||
    "";

  const directMsg =
    node.msg &&
    typeof node.msg === "object" &&
    (node.msg.mediaKey ||
      node.msg.url ||
      node.msg.directPath ||
      node.msg.mimetype)
      ? node.msg
      : null;

  const mediaObj =
    directMsg ||
    container[mtype] ||
    container.videoMessage ||
    container.documentMessage ||
    (node.mediaKey || node.url || node.directPath ? node : null);

  const mime = String(node.mimetype || mediaObj?.mimetype || "").toLowerCase();
  const isVideo =
    Boolean(node.isVideo) ||
    /videoMessage/i.test(mtype) ||
    /video\//i.test(mime);

  if (!isVideo) return null;

  const dlType = /documentMessage/i.test(mtype) ? "document" : "video";
  const seconds = Number(
    mediaObj?.seconds || node.seconds || node.msg?.seconds || 0
  );

  return { node, mediaObj, dlType, mime: mime || "video/mp4", seconds };
}

async function downloadVideoBuffer(videoInfo, client) {
  const { node, mediaObj, dlType } = videoInfo;

  if (mediaObj && dlType && (mediaObj.mediaKey || mediaObj.directPath || mediaObj.url)) {
    try {
      const stream = await downloadContentFromMessage(mediaObj, dlType);
      const chunks = [];
      for await (const chunk of stream) chunks.push(chunk);
      const buf = Buffer.concat(chunks);
      if (buf.length) return buf;
    } catch {}
  }

  if (node.fakeObj?.message || node.raw?.message || node.message) {
    try {
      const msgObj = node.fakeObj?.message
        ? node.fakeObj
        : node.raw?.message
          ? node.raw
          : node;
      const buf = await downloadMediaMessage(
        msgObj,
        "buffer",
        {},
        {
          logger: { info: () => {}, error: () => {}, warn: () => {} },
          reuploadRequest: client?.updateMediaMessage,
        }
      );
      if (buf?.length) return buf;
    } catch {}
  }

  if (typeof node.download === "function") {
    try {
      const buf = await node.download();
      if (buf?.length) return buf;
    } catch {}
  }

  return null;
}

function buildExifPayload(packname, author) {
  const json = {
    "sticker-pack-id": "com.elysia.assistant.sticker2",
    "sticker-pack-name": String(packname ?? ""),
    "sticker-pack-publisher": String(author ?? ""),
    emojis: ["🔊"],
  };
  const exifAttr = Buffer.from([
    0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00,
    0x01, 0x00, 0x41, 0x57, 0x07, 0x00, 0x00, 0x00,
    0x00, 0x00, 0x16, 0x00, 0x00, 0x00,
  ]);
  const jsonBuff = Buffer.from(JSON.stringify(json), "utf-8");
  const exif = Buffer.concat([exifAttr, jsonBuff]);
  exif.writeUIntLE(jsonBuff.length, 14, 4);
  return exif;
}

function injectExifRiffFallback(webpBuffer, exifData) {
  if (
    !Buffer.isBuffer(webpBuffer) ||
    webpBuffer.length < 16 ||
    webpBuffer.toString("ascii", 0, 4) !== "RIFF" ||
    webpBuffer.toString("ascii", 8, 12) !== "WEBP"
  ) {
    return webpBuffer;
  }

  const chunks = [];
  let offset = 12;
  let hasVp8x = false;
  let isAnim = false;

  while (offset + 8 <= webpBuffer.length) {
    const id = webpBuffer.toString("ascii", offset, offset + 4);
    const size = webpBuffer.readUInt32LE(offset + 4);
    const padded = size + (size % 2);
    const end = Math.min(webpBuffer.length, offset + 8 + padded);
    const rawChunk = Buffer.from(webpBuffer.subarray(offset, end));

    if (id === "VP8X") hasVp8x = true;
    if (id === "ANIM" || id === "ANMF") isAnim = true;
    if (id !== "EXIF") chunks.push({ id, rawChunk });

    offset = end;
  }

  if (!hasVp8x) {
    const vp8x = Buffer.alloc(18);
    vp8x.write("VP8X", 0, 4, "ascii");
    vp8x.writeUInt32LE(10, 4);
    vp8x[8] = 0x18;
    vp8x.writeUIntLE(511, 12, 3);
    vp8x.writeUIntLE(511, 15, 3);
    chunks.unshift({ id: "VP8X", rawChunk: vp8x });
  } else {
    const vp8xEntry = chunks.find((c) => c.id === "VP8X");
    if (vp8xEntry && vp8xEntry.rawChunk.length >= 18) {
      vp8xEntry.rawChunk[8] |= 0x08;
      if (isAnim) vp8xEntry.rawChunk[8] |= 0x02;
    }
  }

  const padByte =
    exifData.length % 2 === 1 ? Buffer.from([0x00]) : Buffer.alloc(0);
  const exifHeader = Buffer.alloc(8);
  exifHeader.write("EXIF", 0, 4, "ascii");
  exifHeader.writeUInt32LE(exifData.length, 4);
  chunks.push({
    id: "EXIF",
    rawChunk: Buffer.concat([exifHeader, exifData, padByte]),
  });

  const body = Buffer.concat(chunks.map((c) => c.rawChunk));
  const header = Buffer.alloc(12);
  header.write("RIFF", 0, 4, "ascii");
  header.writeUInt32LE(body.length + 4, 4);
  header.write("WEBP", 8, 4, "ascii");

  return Buffer.concat([header, body]);
}

async function addStickerExif(webpBuffer, packname, author) {
  const exifData = buildExifPayload(packname, author);
  try {
    const webpMod = await import("node-webpmux");
    const WebpImage = webpMod.default?.Image || webpMod.Image || webpMod.default;
    if (WebpImage) {
      const img = new WebpImage();
      await img.load(webpBuffer);
      img.exif = exifData;
      return await img.save(null);
    }
  } catch {}
  return injectExifRiffFallback(webpBuffer, exifData);
}

async function probeVideoMeta(inPath, fallbackSeconds = 0) {
  let duration = fallbackSeconds || 0;
  let hasAudio = true;
  let diagnostic = "";
  try {
    const result = await runFfmpeg([
      "-hide_banner", "-i", inPath, "-t", "0.001", "-f", "null", "-"
    ], { timeoutMs: 15000 });
    diagnostic = String(result.stderr || result.stdout || "");
  } catch (error) {
    diagnostic = String(error?.stderr || error?.session?.output || error?.message || "");
  }
  const match = diagnostic.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  if (match) {
    duration = Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]);
  }
  hasAudio = /Audio:/i.test(diagnostic);
  return { duration: duration || fallbackSeconds || 0, hasAudio };
}

function parseFfmpegDuration(stderrText) {
  const matches = [
    ...String(stderrText || "").matchAll(/time=(\d+):(\d+):(\d+(?:\.\d+)?)/g),
  ];
  if (!matches.length) return 0;
  const last = matches[matches.length - 1];
  const sec = Number(last[1]) * 3600 + Number(last[2]) * 60 + Number(last[3]);
  return Number.isFinite(sec) ? sec : 0;
}

function generateWaveform(seedBuf, length = 64) {
  const wf = Buffer.alloc(length);
  for (let i = 0; i < length; i++) {
    const b =
      seedBuf && seedBuf.length ? seedBuf[(i * 19 + 7) % seedBuf.length] : i * 11;
    wf[i] = 18 + (b % 76);
  }
  return wf;
}

async function convertVideoToSquareWebp(inPath, outPath, cutDuration = MAX_DURATION) {
  const encodeAttempt = async (fps, size, qv) => {
    const scaleChain =
      size < 512
        ? `scale=${size}:${size}:force_original_aspect_ratio=increase:flags=lanczos,crop=${size}:${size},scale=512:512:flags=fast_bilinear`
        : `scale=512:512:force_original_aspect_ratio=increase:flags=lanczos,crop=512:512`;
    await runFfmpeg([
      "-y",
      "-i", inPath,
      "-t", String(cutDuration),
      "-vf", `setpts=PTS-STARTPTS,fps=${fps},${scaleChain},setsar=1,format=yuv420p`,
      // FFmpeg 9 removed the legacy -vsync option. The fps filter above
      // already defines the constant frame rate for animated WebP output.
      "-c:v", "libwebp",
      "-lossless", "0",
      "-compression_level", "3",
      "-q:v", String(qv),
      "-loop", "0",
      "-preset", "default",
      "-an",
      outPath,
    ]);
    return await fs.readFile(outPath);
  };

  // Anti-lag: jaga ukuran <= 480 KB (batas resmi animasi WA 500 KB) & FPS stabil 15 -> 12 -> 10
  const profiles =
    cutDuration <= 10
      ? [
          [15, 512, 42],
          [15, 384, 34],
          [12, 320, 26],
          [10, 256, 20],
        ]
      : [
          [12, 384, 34],
          [12, 320, 26],
          [10, 256, 20],
          [8, 224, 16],
          [6, 192, 14],
        ];

  let webp = null;
  for (const [fps, size, qv] of profiles) {
    webp = await encodeAttempt(fps, size, qv);
    if (webp.length <= 480 * 1024) break;
  }
  return webp;
}

async function extractOggOpusFromVideo(inPath, outPath, cutDuration = MAX_DURATION) {
  const { stderr } = await runFfmpeg([
    "-y",
    "-i", inPath,
    "-vn",
    "-map", "0:a:0",
    "-t", String(cutDuration),
    "-af", "aresample=48000:async=1:first_pts=0",
    "-c:a", "libopus",
    "-b:a", "48k",
    "-vbr", "on",
    "-compression_level", "10",
    "-ac", "1",
    "-ar", "48000",
    "-application", "audio",
    "-avoid_negative_ts", "make_zero",
    "-f", "ogg",
    outPath,
  ]);

  const oggBuffer = await fs.readFile(outPath);
  if (!oggBuffer || oggBuffer.length < 200) {
    throw new Error("Video tidak memiliki suara yang valid.");
  }

  const realSeconds = parseFfmpegDuration(stderr);
  return { oggBuffer, realSeconds };
}

function parseDurationAndText(rawText) {
  const raw = String(rawText || "").trim();
  if (!raw) return { cutSeconds: null, restText: "" };
  const m = raw.match(/^(\d+(?:\.\d+)?)\s*(?:s|sec|dtk|detik)?(?:\s+|$)/i);
  if (!m) return { cutSeconds: null, restText: raw };
  const val = parseFloat(m[1]);
  if (!Number.isFinite(val) || val <= 0) return { cutSeconds: null, restText: raw };
  const cutSeconds = Math.max(1, Math.min(MAX_DURATION, Math.round(val)));
  const restText = raw.slice(m[0].length).trim();
  return { cutSeconds, restText };
}

function parsePackAuthor(text, botConfig) {
  const defaultPack =
    botConfig?.sticker?.packname ||
    config?.sticker?.packname ||
    botConfig?.bot?.name ||
    "CUYARA Assistant";
  const defaultAuthor =
    botConfig?.sticker?.author ||
    config?.sticker?.author ||
    botConfig?.owner?.name ||
    "@ITSME.CUYA";

  const raw = String(text || "").trim();
  if (!raw) return { packname: defaultPack, author: defaultAuthor };

  if (raw.includes("|")) {
    const [p, a] = raw.split("|");
    return {
      packname: (p || "").trim() || defaultPack,
      author: (a || "").trim() || defaultAuthor,
    };
  }

  return { packname: raw, author: defaultAuthor };
}

function detectImageOrStickerNode(node) {
  if (!node) return null;
  const raw = node.message || node.msg || {};
  const img = raw.imageMessage || (node.type === "imageMessage" ? node.msg : null);
  const stk = raw.stickerMessage || (node.type === "stickerMessage" ? node.msg : null);
  if (img) return { node, kind: "image", media: img };
  if (stk) return { node, kind: "sticker", media: stk };
  const mime = String(node.mimetype || node.mime || "");
  if (/^image\/webp/i.test(mime)) return { node, kind: "sticker", media: node.msg || raw };
  if (/^image\//i.test(mime)) return { node, kind: "image", media: node.msg || raw };
  return null;
}

async function downloadVisualGeneric(info) {
  if (typeof info.node?.download === "function") {
    try {
      const b = await info.node.download();
      if (Buffer.isBuffer(b) && b.length) return b;
    } catch {}
  }
  if (info.media) {
    const stream = await downloadContentFromMessage(
      info.media,
      info.kind === "sticker" ? "sticker" : "image"
    );
    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    return Buffer.concat(chunks);
  }
  return null;
}

function isWebpBufferAnimated(buf) {
  return Buffer.isBuffer(buf) && (buf.includes(Buffer.from("ANIM")) || buf.includes(Buffer.from("ANMF")));
}

async function handler(m, { sock, config: botConfig }) {
  const { url: audioLink, restText: textNoUrl } = extractUrlFromMessage(m, m.text);
  const videoInfo = detectVideoNode(m.quoted) || detectVideoNode(m);
  const imgStkInfo = !videoInfo
    ? detectImageOrStickerNode(m) || detectImageOrStickerNode(m.quoted)
    : null;

  // MODE FOTO/STIKER + LINK AUDIO (TikTok/YT/IG/FB/URL)
  if (!videoInfo && imgStkInfo && audioLink) {
    const { cutSeconds, restText } = parseDurationAndText(textNoUrl);
    await m.react("🕕");

    const tempDir = getRuntimeTempDir("tmp");
    await fs.mkdir(tempDir, { recursive: true });
    const tmpId = randomBytes(6).toString("hex");
    const audInPath = path.join(tempDir, `s2_url_${tmpId}.bin`);
    const oggPath = path.join(tempDir, `s2_aud_${tmpId}.ogg`);

    try {
      const [rawVisual, fetched] = await Promise.all([
        downloadVisualGeneric(imgStkInfo),
        fetchAudioFromUrl(audioLink),
      ]);
      if (!rawVisual || !rawVisual.length) {
        await m.react("❌");
        return m.reply("❌ Gagal mengunduh gambar/stiker.");
      }

      await fs.writeFile(audInPath, fetched.buffer);
      const targetDuration = cutSeconds || MAX_DURATION;
      const { packname, author } = parsePackAuthor(restText, botConfig);

      let rawWebp = rawVisual;
      if (imgStkInfo.kind !== "sticker") {
        rawWebp = await processImageWithFfmpeg(rawVisual, [
          "-vf", "scale=512:512:force_original_aspect_ratio=increase:flags=lanczos,crop=512:512",
          "-c:v", "libwebp", "-quality", "82"
        ], { format: "webp" });
      }
      const isAnim = isWebpBufferAnimated(rawWebp);
      const [stickerBuffer, audioResult] = await Promise.all([
        addStickerExif(rawWebp, packname, author),
        extractOggOpusFromVideo(audInPath, oggPath, targetDuration),
      ]);

      ensurePatched();
      const [{ audioMessage }, prepared] = await Promise.all([
        prepareWAMessageMedia(
          { audio: audioResult.oggBuffer, mimetype: "audio/ogg; codecs=opus", ptt: true },
          { upload: sock.waUploadToServer }
        ),
        prepareWAMessageMedia(
          { sticker: stickerBuffer, isAnimated: isAnim },
          { upload: sock.waUploadToServer }
        ),
      ]);

      audioMessage.seconds = Math.max(
        1,
        Math.min(MAX_DURATION, Math.round(audioResult.realSeconds || 5))
      );
      audioMessage.ptt = true;
      audioMessage.mimetype = "audio/ogg; codecs=opus";
      if (!audioMessage.waveform || !audioMessage.waveform.length) {
        audioMessage.waveform = generateWaveform(audioResult.oggBuffer);
      }

      prepared.stickerMessage.isAnimated = isAnim;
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
          isAnimated: isAnim,
          oggBuffer: audioResult.oggBuffer,
          seconds: audioMessage.seconds,
        });
        if (globalThis.__recentAudioStickers.size > 40) {
          globalThis.__recentAudioStickers.delete(
            globalThis.__recentAudioStickers.keys().next().value
          );
        }
      }
      await m.react("✅");
      return;
    } catch (err) {
      console.error("[sticker2 url]", err);
      await m.react("❌");
      return m.reply(`❌ Gagal membuat stiker bersuara dari link: ${err?.message || err}`);
    } finally {
      await fs.unlink(audInPath).catch(() => {});
      await fs.unlink(oggPath).catch(() => {});
    }
  }

  const isLinkOnlyVideo = !videoInfo && !imgStkInfo && Boolean(audioLink);

  if (!videoInfo && !isLinkOnlyVideo) {
    return m.reply(
      `🎬 *sᴛɪᴄᴋᴇʀ ᴀᴜᴅɪᴏ (.s2)*\n\n` +
        `*ᴄᴀʀᴀ ᴘᴀᴋᴀɪ:*\n` +
        `> Langsung kirim link TikTok/YT/IG: \`${m.prefix}s2 https://vt.tiktok.com/...\`\n` +
        `> Kirim/Reply *video* (maks ${MAX_DURATION} detik) dengan \`${m.prefix}s2\` atau \`${m.prefix}s2 15s\`\n` +
        `> Kirim/Reply *foto/stiker* + link: \`${m.prefix}s2 https://vt.tiktok.com/...\`\n` +
        `> Custom watermark: \`${m.prefix}s2 PackName|Author\`\n\n` +
        `_Kalau mau stiker gambar tanpa suara, pakai \`${m.prefix}s\` aja._`
    );
  }

  const { cutSeconds, restText } = parseDurationAndText(textNoUrl);

  if (!isLinkOnlyVideo && !cutSeconds && videoInfo.seconds && videoInfo.seconds > MAX_DURATION + 0.5) {
    return m.reply(
      `❌ *ᴠɪᴅᴇᴏ ᴛᴇʀʟᴀʟᴜ ᴘᴀɴᴊᴀɴɢ*\n\n` +
        `> Durasi video: *${Math.round(videoInfo.seconds)} detik*\n` +
        `> Maksimal: *${MAX_DURATION} detik*\n` +
        `> Tips: Ketik \`${m.prefix}s2 15s\` untuk langsung potong 15 detik pertama!`
    );
  }

  await m.react("🕕");

  const tempDir = getRuntimeTempDir("tmp");
  await fs.mkdir(tempDir, { recursive: true });
  const tmpId = randomBytes(6).toString("hex");
  const inPath = path.join(tempDir, `s2_in_${tmpId}.mp4`);
  const webpPath = path.join(tempDir, `s2_out_${tmpId}.webp`);
  const oggPath = path.join(tempDir, `s2_aud_${tmpId}.ogg`);

  try {
    let buffer = null;
    if (isLinkOnlyVideo) {
      const fetchedVid = await fetchVideoFromUrl(audioLink);
      buffer = fetchedVid?.buffer || null;
    } else {
      buffer = await downloadVideoBuffer(videoInfo, sock);
    }
    if (!buffer || !buffer.length) {
      await m.react("❌");
      return m.reply("❌ Gagal mengunduh video. Coba kirim atau reply ulang videonya.");
    }

    await fs.writeFile(inPath, buffer);

    const { duration, hasAudio } = await probeVideoMeta(inPath, videoInfo?.seconds || 0);

    if (!isLinkOnlyVideo && !cutSeconds && duration > MAX_DURATION + 0.5) {
      await m.react("❌");
      return m.reply(
        `❌ *ᴠɪᴅᴇᴏ ᴛᴇʀʟᴀʟᴜ ᴘᴀɴᴊᴀɴɢ*\n\n` +
          `> Durasi video: *${duration.toFixed(1)} detik*\n` +
          `> Maksimal: *${MAX_DURATION} detik*\n` +
          `> Tips: Ketik \`${m.prefix}s2 15s\` untuk langsung potong 15 detik pertama!`
      );
    }

    if (!hasAudio && !audioLink) {
      await m.react("❌");
      return m.reply(
        `❌ Video ini tidak memiliki suara/audio!\n> Tambahkan link TikTok/YT/IG atau gunakan \`${m.prefix}s\` untuk stiker tanpa suara.`
      );
    }

    const targetDuration = cutSeconds || MAX_DURATION;
    const { packname, author } = parsePackAuthor(restText, botConfig);

    let audioSourcePath = inPath;
    const urlAudTmp = path.join(tempDir, `s2_vaud_${tmpId}.bin`);
    if (audioLink && !isLinkOnlyVideo) {
      const fetched = await fetchAudioFromUrl(audioLink);
      await fs.writeFile(urlAudTmp, fetched.buffer);
      audioSourcePath = urlAudTmp;
    }

    const [rawWebp, audioResult] = await Promise.all([
      convertVideoToSquareWebp(inPath, webpPath, targetDuration),
      extractOggOpusFromVideo(audioSourcePath, oggPath, targetDuration),
    ]);
    await fs.unlink(urlAudTmp).catch(() => {});

    const stickerBuffer = await addStickerExif(rawWebp, packname, author);

    ensurePatched();

    const [{ audioMessage }, prepared] = await Promise.all([
      prepareWAMessageMedia(
        {
          audio: audioResult.oggBuffer,
          mimetype: "audio/ogg; codecs=opus",
          ptt: true,
        },
        { upload: sock.waUploadToServer }
      ),
      prepareWAMessageMedia(
        { sticker: stickerBuffer, isAnimated: true },
        { upload: sock.waUploadToServer }
      ),
    ]);

    const chosenSec =
      audioResult.realSeconds > 0
        ? audioResult.realSeconds
        : duration > 0
          ? duration
          : 5;
    audioMessage.seconds = Math.max(
      1,
      Math.min(MAX_DURATION, Math.round(chosenSec))
    );
    audioMessage.ptt = true;
    audioMessage.mimetype = "audio/ogg; codecs=opus";
    if (!audioMessage.waveform || !audioMessage.waveform.length) {
      audioMessage.waveform = generateWaveform(audioResult.oggBuffer);
    }

    prepared.stickerMessage.isAnimated = true;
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
        isAnimated: true,
        oggBuffer: audioResult.oggBuffer,
        seconds: audioMessage.seconds,
      });
      if (globalThis.__recentAudioStickers.size > 40) {
        globalThis.__recentAudioStickers.delete(globalThis.__recentAudioStickers.keys().next().value);
      }
    }
    await m.react("✅");
  } catch (err) {
    console.error("[sticker2]", err);
    await m.react("❌");
    const msg = String(err?.message || "");
    if (/stream specifier|does not contain any stream|tidak memiliki suara/i.test(msg)) {
      return m.reply(
        `❌ Video ini tidak memiliki jalur audio.\n> Gunakan \`${m.prefix}s\` untuk stiker video tanpa suara.`
      );
    }
    return m.reply(
      `❌ Gagal membuat stiker video bersuara.\n> _${msg || "Terjadi kesalahan saat memproses video."}_`
    );
  } finally {
    await fs.unlink(inPath).catch(() => {});
    await fs.unlink(webpPath).catch(() => {});
    await fs.unlink(oggPath).catch(() => {});
  }
}

export { pluginConfig as config, handler };
