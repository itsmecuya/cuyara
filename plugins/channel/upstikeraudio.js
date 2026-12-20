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
import { runFfmpeg } from "../../src/lib/system/ffmpeg-loader.js";
import { getRuntimeTempDir } from "../../src/lib/system/runtime-env.js";
import fs from "node:fs/promises";
import path from "node:path";
import config from "../../config.js";
import { getCurrent } from "./setch.js";
import { ensureAudioStickerProtoPatched } from "../../src/lib/core/audio-sticker-proto.js";

const {
  prepareWAMessageMedia,
  generateMessageIDV2,
  proto,
  downloadMediaMessage,
  downloadContentFromMessage,
} = baileys;

const pluginConfig = {
  name: "upstikeraudio",
  alias: ["upchsaudio", "upsaudio", "upstickeraudio"],
  category: "channel",
  description:
    "Upload Sticker / Audio Sticker ke WhatsApp Channel (reply Sticker atau Audio Sticker langsung kirim tanpa batas, atau reply/kirim video maks 30 detik)",
  usage: ".upchsaudio [id_channel@newsletter] (reply audio sticker / video)",
  example: ".upchsaudio | .upchsaudio 120363432723285710@newsletter",
  isOwner: true,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 0,
  isEnabled: true,
};

const MAX_DURATION = 30;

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
  ensureAudioStickerProtoPatched();
  patchProtoInstance(proto);
  if (baileys?.default?.proto) patchProtoInstance(baileys.default.proto);
}

function unwrapContainer(raw) {
  let cur = raw;
  for (let i = 0; i < 8 && cur; i++) {
    const next =
      cur.audioStickerMessage?.message ||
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

async function downloadFromMediaObj(mediaObj, dlType) {
  if (!mediaObj || !(mediaObj.mediaKey || mediaObj.directPath || mediaObj.url)) {
    return null;
  }
  try {
    const stream = await downloadContentFromMessage(mediaObj, dlType);
    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    const buf = Buffer.concat(chunks);
    return buf.length ? buf : null;
  } catch {
    return null;
  }
}

function extractAudioFromRaw(rawMsg) {
  if (!rawMsg || typeof rawMsg !== "object") return null;
  const c = unwrapContainer(rawMsg);
  return (
    rawMsg.audioStickerMessage?.message?.stickerMessage?.audioMessage ||
    rawMsg.stickerMessage?.audioMessage ||
    c.stickerMessage?.audioMessage ||
    c.audioMessage ||
    null
  );
}

function detectStickerNode(node) {
  if (!node) return null;
  const rawCandidate =
    (node.raw && typeof node.raw === "object"
      ? node.raw.message || node.raw
      : null) ||
    node.fakeObj?.message ||
    node.message ||
    {};
  const container = unwrapContainer(rawCandidate);
  const msgContainer = unwrapContainer(node.message || {});
  const mtype = String(node.mtype || node.type || "");
  const mime = String(node.mimetype || node.msg?.mimetype || "").toLowerCase();

  const stickerObj =
    container.stickerMessage ||
    msgContainer.stickerMessage ||
    (mtype === "stickerMessage" || /webp/i.test(mime) ? node.msg : null) ||
    null;

  if (
    !stickerObj &&
    !node.isSticker &&
    !/stickerMessage|audioStickerMessage/i.test(mtype) &&
    !/webp/i.test(mime)
  ) {
    return null;
  }

  const audioObj =
    extractAudioFromRaw(rawCandidate) ||
    extractAudioFromRaw(node.message) ||
    stickerObj?.audioMessage ||
    null;

  return {
    node,
    stanzaId: node.id || node.key?.id || node.stanzaId || "",
    stickerObj,
    audioObj,
    isAnimated: Boolean(stickerObj?.isAnimated),
  };
}

function detectVideoNode(node) {
  if (!node) return null;
  const container = unwrapContainer(
    node.message || node.fakeObj?.message || node.raw?.message || {}
  );
  const mtype =
    node.mtype ||
    node.type ||
    Object.keys(container).find((k) =>
      /videoMessage|documentMessage/i.test(k)
    ) ||
    "";
  const mediaObj =
    (node.msg && typeof node.msg === "object" && (node.msg.mediaKey || node.msg.url)
      ? node.msg
      : null) ||
    container[mtype] ||
    container.videoMessage ||
    container.documentMessage ||
    null;

  const mime = String(node.mimetype || mediaObj?.mimetype || "").toLowerCase();
  const isVideo =
    Boolean(node.isVideo) ||
    /videoMessage/i.test(mtype) ||
    /video\//i.test(mime);
  if (!isVideo) return null;

  return {
    node,
    mediaObj,
    dlType: /documentMessage/i.test(mtype) ? "document" : "video",
    seconds: Number(mediaObj?.seconds || node.seconds || 0),
  };
}

async function downloadNodeBuffer(node, mediaObj, dlType, sock) {
  const direct = await downloadFromMediaObj(mediaObj, dlType);
  if (direct?.length) return direct;

  if (node?.fakeObj?.message || node?.raw?.message || node?.message) {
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
          reuploadRequest: sock?.updateMediaMessage,
        }
      );
      if (buf?.length) return buf;
    } catch {}
  }

  if (typeof node?.download === "function") {
    try {
      const buf = await node.download();
      if (buf?.length) return buf;
    } catch {}
  }

  return null;
}

function isWebpAnimated(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 22) return false;
  if (buf.toString("ascii", 12, 16) === "VP8X" && (buf[20] & 0x02) !== 0) {
    return true;
  }
  return buf.includes(Buffer.from("ANIM"));
}

function buildExif(packname, author) {
  const json = {
    "sticker-pack-id": "com.elysia.assistant.ch.audiosticker",
    "sticker-pack-name": String(packname ?? ""),
    "sticker-pack-publisher": String(author ?? ""),
    emojis: ["🔊"],
  };
  const attr = Buffer.from([
    0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00,
    0x01, 0x00, 0x41, 0x57, 0x07, 0x00, 0x00, 0x00,
    0x00, 0x00, 0x16, 0x00, 0x00, 0x00,
  ]);
  const jsonBuff = Buffer.from(JSON.stringify(json), "utf-8");
  const exif = Buffer.concat([attr, jsonBuff]);
  exif.writeUIntLE(jsonBuff.length, 14, 4);
  return exif;
}

async function addExif(webpBuffer, packname, author) {
  const exifData = buildExif(packname, author);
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
  return webpBuffer;
}

async function videoToSquareWebp(inPath, outPath) {
  const profiles = [
    [12, 55],
    [10, 44],
    [8, 34],
    [6, 24],
    [5, 16],
  ];
  let webp = null;
  for (const [fps, qv] of profiles) {
    await runFfmpeg([
      "-y",
      "-i", inPath,
      "-t", String(MAX_DURATION),
      "-vf", `fps=${fps},scale=512:512:force_original_aspect_ratio=increase,crop=512:512,setsar=1`,
      "-c:v", "libwebp",
      "-lossless", "0",
      "-compression_level", "6",
      "-q:v", String(qv),
      "-loop", "0",
      "-preset", "picture",
      "-an",
      "-vsync", "0",
      outPath,
    ]);
    webp = await fs.readFile(outPath);
    if (webp.length <= 880 * 1024) break;
  }
  return webp;
}

async function extractOggOpus(inPath, outPath) {
  const { stderr } = await runFfmpeg([
    "-y",
    "-i", inPath,
    "-vn",
    "-map", "0:a:0",
    "-t", String(MAX_DURATION),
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
    throw new Error("Video tidak memiliki jalur audio yang valid.");
  }
  const matches = [...String(stderr || "").matchAll(/time=(\d+):(\d+):(\d+(?:\.\d+)?)/g)];
  const last = matches[matches.length - 1];
  const sec = last ? Number(last[1]) * 3600 + Number(last[2]) * 60 + Number(last[3]) : 5;
  return { oggBuffer, seconds: Math.max(1, Math.min(MAX_DURATION, Math.round(sec))) };
}

function makeWaveform(seedBuf, len = 64) {
  const wf = Buffer.alloc(len);
  for (let i = 0; i < len; i++) {
    const b = seedBuf?.length ? seedBuf[(i * 19 + 7) % seedBuf.length] : i * 11;
    wf[i] = 18 + (b % 76);
  }
  return wf;
}

async function sendPlainStickerToChannel(sock, target, stickerBuffer, isAnimated) {
  const prepared = await prepareWAMessageMedia(
    { sticker: stickerBuffer, isAnimated: Boolean(isAnimated) },
    { upload: sock.waUploadToServer, jid: "@newsletter" }
  );
  if (prepared.stickerMessage) {
    prepared.stickerMessage.isAnimated = Boolean(isAnimated);
  }
  try {
    await sock.relayMessage(target, prepared, {});
  } catch {
    const encoded = proto.Message.encode(proto.Message.fromObject(prepared)).finish();
    await sock.query({
      tag: "message",
      attrs: { to: target, id: generateMessageIDV2(), type: "media" },
      content: [
        { tag: "meta", attrs: { contenttype: "sticker" } },
        { tag: "plaintext", attrs: { mediatype: "sticker" }, content: encoded },
      ],
    });
  }
}

async function sendAudioStickerToChannel(sock, target, stickerBuffer, isAnimated, audioData, { clampDuration = false } = {}) {
  ensurePatched();

  // Upload media khusus bucket @newsletter agar bisa diputar publik oleh subscriber channel
  const [{ audioMessage }, prepared] = await Promise.all([
    prepareWAMessageMedia(
      {
        audio: audioData.oggBuffer,
        mimetype: "audio/ogg; codecs=opus",
        ptt: true,
      },
      { upload: sock.waUploadToServer, jid: "@newsletter" }
    ),
    prepareWAMessageMedia(
      { sticker: stickerBuffer, isAnimated: Boolean(isAnimated) },
      { upload: sock.waUploadToServer, jid: "@newsletter" }
    ),
  ]);

  const rawSec = Math.max(1, Math.round(audioData.seconds || 5));
  audioMessage.seconds = clampDuration ? Math.min(MAX_DURATION, rawSec) : rawSec;
  audioMessage.ptt = true;
  audioMessage.mimetype = "audio/ogg; codecs=opus";
  if (!audioMessage.waveform?.length) {
    audioMessage.waveform = makeWaveform(audioData.oggBuffer);
  }

  prepared.stickerMessage.isAnimated = Boolean(isAnimated);
  prepared.stickerMessage.audioMessage = audioMessage;

  const payload = {
    __proto__: prepared,
    audioStickerMessage: { message: prepared },
    messageContextInfo: { messageSecret: randomBytes(32) },
  };

  // Kirim via relayMessage terlebih dahulu (menjaga struktur FutureProofMessage 1074 + field 210),
  // fallback ke sock.query plaintext node jika relayMessage gagal.
  try {
    await sock.relayMessage(target, payload, {});
  } catch {
    const encoded = proto.Message.encode(proto.Message.fromObject(payload)).finish();
    await sock.query({
      tag: "message",
      attrs: { to: target, id: generateMessageIDV2(), type: "media" },
      content: [
        { tag: "meta", attrs: { contenttype: "sticker" } },
        { tag: "plaintext", attrs: { mediatype: "sticker" }, content: encoded },
      ],
    });
  }
}

async function handler(m, { sock, text, prefix, reply }) {
  const p = prefix || m.prefix || ".";
  const rawArg = String(text || "").trim();
  const explicitCh = rawArg.match(/(\d+@newsletter)/i)?.[1] || "";
  const target =
    explicitCh ||
    getCurrent()?.id ||
    global.idch ||
    config.saluran?.id ||
    "";

  if (!target || !target.endsWith("@newsletter")) {
    return reply(
      `❌ ID Channel tujuan belum diatur!\n> Gunakan \`${p}setch <link saluran>\` atau \`${p}upchsaudio <id@newsletter>\``
    );
  }

  const stickerInfo = detectStickerNode(m.quoted);
  const videoInfo = !stickerInfo ? detectVideoNode(m.quoted) || detectVideoNode(m) : null;

  if (!stickerInfo && !videoInfo) {
    return reply(
      `📢 *UP AUDIO STICKER KE CHANNEL*\n\n` +
        `• *Reply Sticker / Audio Sticker* → langsung kirim ke channel tanpa batas durasi!\n` +
        `• *Reply / Kirim Video* (maks ${MAX_DURATION} detik) → otomatis crop 1:1 + audio!\n\n` +
        `*Contoh:*\n` +
        `> \`${p}upchsaudio\`\n` +
        `> \`${p}upchsaudio 120363432723285710@newsletter\``
    );
  }

  await m.react?.("🕕").catch(() => {});

  // MODE 1: Reply Audio Sticker → ambil dari cache bot atau field audioMessage quoted
  if (stickerInfo) {
    try {
      const cached = stickerInfo.stanzaId
        ? globalThis.__recentAudioStickers?.get(stickerInfo.stanzaId)
        : null;

      if (cached?.stickerBuffer && cached?.oggBuffer) {
        await sendAudioStickerToChannel(
          sock,
          target,
          cached.stickerBuffer,
          cached.isAnimated,
          { oggBuffer: cached.oggBuffer, seconds: cached.seconds || 5 }
        );
        await m.react?.("✅").catch(() => {});
        return reply(`✅ Audio Sticker berhasil diupload ke channel!\n> Tujuan: \`${target}\``);
      }

      const stickerBuf =
        cached?.stickerBuffer ||
        (await downloadNodeBuffer(stickerInfo.node, stickerInfo.stickerObj, "sticker", sock));
      if (!stickerBuf?.length) {
        throw new Error("Gagal mengunduh stiker yang di-reply.");
      }

      let audioObj = stickerInfo.audioObj || cached?.audioMsg || null;
      if (!audioObj && stickerInfo.stanzaId && typeof sock.store?.loadMessage === "function") {
        try {
          const origMsg = await sock.store.loadMessage(m.chat, stickerInfo.stanzaId);
          if (origMsg?.message) {
            audioObj = extractAudioFromRaw(origMsg.message);
          }
        } catch {}
      }

      const audioBuf = audioObj ? await downloadFromMediaObj(audioObj, "audio") : null;
      const isAnim = stickerInfo.isAnimated || isWebpAnimated(stickerBuf);

      // Jika stiker biasa (tanpa audio), tetap langsung kirim sebagai stiker ke channel!
      if (!audioBuf?.length) {
        await sendPlainStickerToChannel(sock, target, stickerBuf, isAnim);
        await m.react?.("✅").catch(() => {});
        return reply(`✅ Sticker berhasil diupload ke channel!\n> Tujuan: \`${target}\``);
      }

      await sendAudioStickerToChannel(
        sock,
        target,
        stickerBuf,
        isAnim,
        {
          oggBuffer: audioBuf,
          seconds: Number(audioObj?.seconds || 5),
        },
        { clampDuration: false }
      );

      await m.react?.("✅").catch(() => {});
      return reply(`✅ Audio Sticker berhasil diupload ke channel!\n> Tujuan: \`${target}\``);
    } catch (err) {
      console.error("[upstikeraudio:sticker]", err);
      await m.react?.("❌").catch(() => {});
      return reply(`❌ Gagal upload Audio Sticker ke channel:\n> _${err.message}_`);
    }
  }

  // MODE 2: Reply / kirim video → konversi ke Audio Sticker kotak 1:1 lalu kirim ke channel
  if (videoInfo.seconds > MAX_DURATION + 0.5) {
    await m.react?.("❌").catch(() => {});
    return reply(`❌ Durasi video maksimal *${MAX_DURATION} detik*!`);
  }

  const tmpId = randomBytes(6).toString("hex");
  const tmpDir = getRuntimeTempDir("tmp");
  await fs.mkdir(tmpDir, { recursive: true });
  const inPath = path.join(tmpDir, `upch_as_${tmpId}.mp4`);
  const webpPath = path.join(tmpDir, `upch_as_${tmpId}.webp`);
  const oggPath = path.join(tmpDir, `upch_as_${tmpId}.ogg`);

  try {
    const buf = await downloadNodeBuffer(
      videoInfo.node,
      videoInfo.mediaObj,
      videoInfo.dlType,
      sock
    );
    if (!buf?.length) throw new Error("Gagal mengunduh video.");
    await fs.writeFile(inPath, buf);

    const [rawWebp, audioRes] = await Promise.all([
      videoToSquareWebp(inPath, webpPath),
      extractOggOpus(inPath, oggPath),
    ]);

    const packname = config.sticker?.packname || config.bot?.name || "CUYARA Assistant";
    const author = config.sticker?.author || config.owner?.name || "@ITSME.CUYA";
    const stickerBuffer = await addExif(rawWebp, packname, author);

    await sendAudioStickerToChannel(sock, target, stickerBuffer, true, audioRes, { clampDuration: true });
    await m.react?.("✅").catch(() => {});
    return reply(`✅ Audio Sticker dari video berhasil diupload ke channel!\n> Tujuan: \`${target}\``);
  } catch (err) {
    console.error("[upstikeraudio:video]", err);
    await m.react?.("❌").catch(() => {});
    return reply(`❌ Gagal upload Audio Sticker ke channel:\n> _${err.message}_`);
  } finally {
    await fs.unlink(inPath).catch(() => {});
    await fs.unlink(webpPath).catch(() => {});
    await fs.unlink(oggPath).catch(() => {});
  }
}

export { pluginConfig as config, handler };
