/**
———–·「 Information 」·–———
✧ bot name: @ITSME.CUYA
✧ getsc & website: @ITSME.CUYAspace.my.id
✧ creator/dev: @ITSME.CUYA
✧ channel: Insstagram.com/Itsme.Cuya
————–· 「 YT : @ITSME.CUYA 」·–————
 */
import * as baileys from "@rexxhayanasi/elaina-baileys";
import { randomBytes } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs/promises";
import fsSync from "node:fs";
import path from "node:path";
import {
  isNativeMediaBridgeConfigured,
  renderNativeStickerCanvas,
  executeNativeFfmpeg,
} from "../../src/lib/system/native-media-bridge.js";
import config from "../../config.js";
import { getRuntimeTempDir } from "../../src/lib/system/runtime-env.js";
import { renderBratAnimation, hasEmoji } from "../../src/lib/core/brat-emoji.js";
import { fetchFaaMediaBuffer, fetchTtsOpusBuffer } from "../../src/lib/features/faa-api.js";

const execFileAsync = promisify(execFile);
async function resolveDesktopFfmpegBin() {
  if (process.platform === "android") {
    throw new Error("FFmpegKitNext Android bridge belum tersedia; proses media dihentikan dengan aman.");
  }

  try {
    const mod = await import("ffmpeg-static");
    const candidate = mod?.default || mod;
    if (candidate && fsSync.existsSync(candidate)) return candidate;
  } catch {}

  try {
    const mod = await import("@ffmpeg-installer/ffmpeg");
    const candidate = mod?.default?.path || mod?.path;
    if (candidate && fsSync.existsSync(candidate)) return candidate;
  } catch {}

  return "ffmpeg";
}

async function runFfmpeg(args, options = {}) {
  if (isNativeMediaBridgeConfigured()) {
    return executeNativeFfmpeg(args, {
      timeoutMs: Number(options.timeout || 120000),
      pollIntervalMs: 300,
    });
  }
  const ffmpegBin = await resolveDesktopFfmpegBin();
  return execFileAsync(ffmpegBin, args, options);
}

function wrapBratText(value, maxChars = 16, maxLines = 6) {
  const words = String(value || "").trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (next.length > maxChars && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
    if (lines.length >= maxLines) break;
  }
  if (line && lines.length < maxLines) lines.push(line);
  return lines.join("\n").slice(0, 96);
}

const { prepareWAMessageMedia, proto } = baileys;

const pluginConfig = {
  name: "bratvidaudio",
  alias: ["bvidaudio", "bratvoice", "brataudio"],
  category: "sticker",
  description: "Membuat Brat Video animasi bersuara TTS (Stiker Video Bersuara / MP4)",
  usage: ".bratvidaudio <teks> [--mp4]",
  example: ".bratvidaudio yanto nih bos",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 8,
  energi: 2,
  isEnabled: true,
};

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

  if (typeof M.fromObject === "function") {
    const prevMsgFromObj = M.fromObject;
    M.fromObject = function (object) {
      const msg = prevMsgFromObj.call(this, object);
      if (object?.audioStickerMessage) {
        const inner = object.audioStickerMessage.message || object.audioStickerMessage;
        if (
          inner?.stickerMessage &&
          object.audioStickerMessage.message?.stickerMessage?.audioMessage
        ) {
          inner.stickerMessage.audioMessage =
            object.audioStickerMessage.message.stickerMessage.audioMessage;
        }
        msg.audioStickerMessage = { message: inner };
        delete msg.stickerMessage;
        if (inner) Object.setPrototypeOf(msg, inner);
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

function buildExifPayload(packname, author) {
  const json = {
    "sticker-pack-id": "com.elysia.assistant.bratvidaudio",
    "sticker-pack-name": String(packname ?? "Elysia Assistant"),
    "sticker-pack-publisher": String(author ?? "@ITSME.CUYA"),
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
  return webpBuffer;
}

function generateWaveform(seedBuf, length = 64) {
  const wf = Buffer.alloc(length);
  for (let i = 0; i < length; i++) {
    const b = seedBuf && seedBuf.length ? seedBuf[(i * 19 + 7) % seedBuf.length] : i * 11;
    wf[i] = 18 + (b % 76);
  }
  return wf;
}

function isValidMediaMagic(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 32) return false;
  const ascii4 = buf.subarray(0, 4).toString("ascii");
  const ascii8_12 = buf.subarray(8, 12).toString("ascii");
  const ftyp = buf.subarray(4, 8).toString("ascii");
  if (ascii4 === "RIFF" && ascii8_12 === "WEBP") return true;
  if (ascii4 === "GIF8") return true;
  if (ftyp === "ftyp") return true;
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) return true;
  return false;
}

/**
 * Render animasi Brat secara lokal (canvas + FFmpeg) dengan emoji iPhone.
 * Dipakai bila teks mengandung emoji atau API bratvid gagal.
 */
async function renderLocalBratAnimatedWebp(text, outWebpPath, outMp4Path = null) {
  if (isNativeMediaBridgeConfigured()) {
    const framePath = await renderNativeStickerCanvas({
      width: 512,
      height: 512,
      text: wrapBratText(text),
      backgroundColor: -1,
      textColor: -16777216,
      fontSizePx: 48,
    });
    const outputPath = outMp4Path || outWebpPath;
    try {
      const common = [
        "-y",
        "-loop", "1",
        "-i", framePath,
        "-t", "3",
        "-vf", "zoompan=z='min(zoom+0.0015,1.08)':d=45:s=512x512:fps=15,format=yuv420p",
      ];
      const codec = outMp4Path
        ? ["-an", "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p"]
        : ["-an", "-c:v", "libwebp_anim", "-loop", "0", "-q:v", "80"];
      await executeNativeFfmpeg([...common, ...codec, outputPath], { timeoutMs: 120000 });
      return await fs.readFile(outputPath);
    } finally {
      await fs.unlink(framePath).catch(() => {});
    }
  }

  const buf = await renderBratAnimation(text, {
    format: outMp4Path ? "mp4" : "webp",
    ffmpegBin: await resolveDesktopFfmpegBin(),
  });
  await fs.writeFile(outMp4Path || outWebpPath, buf);
  return buf;
}

async function fetchBratVideoBuffer(text) {
  try {
    const url = `https://api-faa.my.id/faa/bratvid?text=${encodeURIComponent(text)}`;
    const buf = await fetchFaaMediaBuffer(url, 35000, 2);
    if (isValidMediaMagic(buf)) return buf;
  } catch {}

  try {
    const mod = await import("brat-canvas/video");
    const bratVid = mod.bratVid || mod.default?.bratVid;
    if (typeof bratVid === "function") {
      const res = await bratVid(text, { outputFormat: "mp4" });
      if (Buffer.isBuffer(res) && isValidMediaMagic(res)) return res;
      if (typeof res === "string" && fsSync.existsSync(res)) {
        const b = await fs.readFile(res);
        await fs.unlink(res).catch(() => {});
        if (isValidMediaMagic(b)) return b;
      }
    }
  } catch {}

  return null;
}

async function handler(m, { sock, text, args }) {
  let rawText = (text || (args || []).join(" ") || m.quoted?.text || "").trim();
  const asMp4 = /--(mp4|vid|video)\b/i.test(rawText);
  rawText = rawText.replace(/--(mp4|vid|video)\b/gi, "").trim();

  if (!rawText) {
    return m.reply(
      `🎬🔊 *ʙʀᴀᴛ ᴠɪᴅᴇᴏ ᴀᴜᴅɪᴏ (ᴛᴛs)*\n\n` +
        `> Stiker Bersuara: \`${m.prefix}bratvidaudio yanto nih bos\`\n` +
        `> Video MP4 Bersuara: \`${m.prefix}bratvidaudio --mp4 yanto nih bos\``
    );
  }

  await m.react("🕕");

  const tempDir = getRuntimeTempDir("tmp");
  await fs.mkdir(tempDir, { recursive: true });
  const uid = randomBytes(6).toString("hex");
  const vidInPath = path.join(tempDir, `bva_vid_${uid}.bin`);
  const audInPath = path.join(tempDir, `bva_aud_${uid}.ogg`);
  const webpOutPath = path.join(tempDir, `bva_out_${uid}.webp`);
  const mp4BasePath = path.join(tempDir, `bva_base_${uid}.mp4`);
  const mp4OutPath = path.join(tempDir, `bva_out_${uid}.mp4`);

  try {
    // Ada emoji -> lewati API, render lokal supaya emoji tampil gaya iPhone
    const vidBuf = hasEmoji(rawText) ? null : await fetchBratVideoBuffer(rawText);
    const oggBuffer = await fetchTtsOpusBuffer(rawText);

    await fs.writeFile(audInPath, oggBuffer);

    if (asMp4) {
      let videoSourcePath = vidInPath;
      if (vidBuf) {
        await fs.writeFile(vidInPath, vidBuf);
      } else {
        await renderLocalBratAnimatedWebp(rawText, webpOutPath, mp4BasePath);
        videoSourcePath = mp4BasePath;
      }

      try {
        await runFfmpeg(
          [
            "-y",
            "-stream_loop", "-1",
            "-i", videoSourcePath,
            "-i", audInPath,
            "-shortest",
            "-map", "0:v:0",
            "-map", "1:a:0",
            "-vf", "scale=720:720:force_original_aspect_ratio=decrease,pad=720:720:(ow-iw)/2:(oh-ih)/2:white,format=yuv420p",
            "-c:v", "libx264",
            "-preset", "veryfast",
            "-c:a", "aac",
            "-b:a", "128k",
            "-movflags", "+faststart",
            mp4OutPath,
          ],
          { maxBuffer: 32 * 1024 * 1024, timeout: 120000 }
        );
      } catch {
        await renderLocalBratAnimatedWebp(rawText, webpOutPath, mp4BasePath);
        await runFfmpeg(
          [
            "-y",
            "-stream_loop", "-1",
            "-i", mp4BasePath,
            "-i", audInPath,
            "-shortest",
            "-map", "0:v:0",
            "-map", "1:a:0",
            "-c:v", "copy",
            "-c:a", "aac",
            "-b:a", "128k",
            "-movflags", "+faststart",
            mp4OutPath,
          ],
          { maxBuffer: 32 * 1024 * 1024, timeout: 120000 }
        );
      }

      const finalMp4 = await fs.readFile(mp4OutPath);
      await sock.sendMessage(
        m.chat,
        {
          video: finalMp4,
          mimetype: "video/mp4",
          caption: `🎬🔊 *Brat Video Audio*\n> 💬 _"${rawText}"_`,
        },
        { quoted: m }
      );
      await m.react("✅");
      return;
    }

    let rawWebp = null;
    if (vidBuf) {
      const isAlreadyWebp =
        vidBuf.length > 12 &&
        vidBuf.toString("ascii", 0, 4) === "RIFF" &&
        vidBuf.toString("ascii", 8, 12) === "WEBP";

      if (isAlreadyWebp) {
        rawWebp = vidBuf;
      } else {
        await fs.writeFile(vidInPath, vidBuf);
        try {
          await runFfmpeg(
            [
              "-y",
              "-i", vidInPath,
              "-t", "15",
              "-vf", "fps=24,scale=512:512:force_original_aspect_ratio=increase,crop=512:512,setsar=1,format=yuv420p",
              "-c:v", "libwebp",
              "-lossless", "0",
              "-compression_level", "3",
              "-q:v", "42",
              "-loop", "0",
              "-an",
              webpOutPath,
            ],
            { maxBuffer: 32 * 1024 * 1024, timeout: 120000 }
          );
          rawWebp = await fs.readFile(webpOutPath);
        } catch {
          rawWebp = null;
        }
      }
    }

    if (!rawWebp || !rawWebp.length) {
      rawWebp = await renderLocalBratAnimatedWebp(rawText, webpOutPath, null);
    }

    const stickerBuffer = await addStickerExif(
      rawWebp,
      config.sticker?.packname || "Elysia Assistant",
      config.sticker?.author || "@ITSME.CUYA"
    );

    ensurePatched();

    const [{ audioMessage }, prepared] = await Promise.all([
      prepareWAMessageMedia(
        { audio: oggBuffer, mimetype: "audio/ogg; codecs=opus", ptt: true },
        { upload: sock.waUploadToServer }
      ),
      prepareWAMessageMedia(
        { sticker: stickerBuffer, isAnimated: true },
        { upload: sock.waUploadToServer }
      ),
    ]);

    audioMessage.seconds = Math.max(1, Math.min(60, Math.ceil(rawText.split(/\s+/).length * 0.6) + 1));
    audioMessage.ptt = true;
    audioMessage.mimetype = "audio/ogg; codecs=opus";
    if (!audioMessage.waveform || !audioMessage.waveform.length) {
      audioMessage.waveform = generateWaveform(oggBuffer);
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

    await sock.relayMessage(m.chat, payload, {});
    await m.react("✅");
  } catch (err) {
    await m.react("❌");
    return m.reply(`❌ Gagal membuat BratVidAudio: ${err?.message || err}`);
  } finally {
    await fs.unlink(vidInPath).catch(() => {});
    await fs.unlink(audInPath).catch(() => {});
    await fs.unlink(webpOutPath).catch(() => {});
    await fs.unlink(mp4BasePath).catch(() => {});
    await fs.unlink(mp4OutPath).catch(() => {});
  }
}

export { pluginConfig as config, handler };
