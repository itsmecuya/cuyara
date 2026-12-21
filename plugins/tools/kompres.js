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
import { runFfmpeg } from "../../src/lib/system/ffmpeg-loader.js";
import { processImageWithFfmpeg, probeImageWithFfmpeg } from "../../src/lib/system/image-processor.js";
import { getRuntimeTempDir } from "../../src/lib/system/runtime-env.js";

const pluginConfig = {
  name: "kompres",
  alias: ["compress", "compressimg", "compressvid"],
  category: "tools",
  description: "Kompres ukuran foto atau video biar ringan dikirim (100% lokal)",
  usage: ".kompres [target_kb untuk foto] (reply/kirim foto atau video)",
  example: ".kompres 150",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 1,
  isEnabled: true,
};

const MAX_IMAGE_INPUT_BYTES = 20 * 1024 * 1024;
const MAX_VIDEO_INPUT_BYTES = 50 * 1024 * 1024;
const MAX_OUTPUT_BYTES = 50 * 1024 * 1024;

function declaredMediaSize(message) {
  const candidates = [
    message?.msg?.fileLength, message?.message?.imageMessage?.fileLength,
    message?.message?.videoMessage?.fileLength, message?.quoted?.msg?.fileLength,
    message?.quoted?.message?.imageMessage?.fileLength, message?.quoted?.message?.videoMessage?.fileLength,
  ];
  for (const value of candidates) {
    const size = Number(value);
    if (Number.isFinite(size) && size > 0) return size;
  }
  return 0;
}

function fmtSize(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

async function compressImage(buf, targetKb = 0) {
  const meta = await probeImageWithFfmpeg(buf);
  const maxW = meta.width && meta.width > 1600 ? 1600 : meta.width || 1280;
  const targetBytes = targetKb > 0 ? Math.max(15, Math.min(targetKb, 5000)) * 1024 : 0;
  const qualities = targetBytes > 0 ? [8, 13, 18, 23, 28, 31] : [15];
  let out = buf;

  for (let step = 0; step < qualities.length; step++) {
    const width = Math.max(320, Math.round(maxW * Math.pow(0.88, step)));
    const scale = `scale='min(${width},iw)':-2:flags=lanczos`;
    out = await processImageWithFfmpeg(buf, ["-vf", scale, "-q:v", String(qualities[step]), "-fs", String(MAX_OUTPUT_BYTES)]);
    if (out.length > MAX_OUTPUT_BYTES) throw new Error("Hasil foto melebihi batas 50 MB.");
    if (!targetBytes || out.length <= targetBytes) return out;
  }
  return out;
}

async function compressVideo(buf) {
  const tempDir = getRuntimeTempDir("tmp");
  fs.mkdirSync(tempDir, { recursive: true });
  const id = crypto.randomBytes(6).toString("hex");
  const inFile = path.join(tempDir, `cmp_in_${id}.mp4`);
  const outFile = path.join(tempDir, `cmp_out_${id}.mp4`);

  fs.writeFileSync(inFile, buf);
  try {
    await runFfmpeg([
      "-y", "-i", inFile,
      "-vf", "scale='min(720,iw)':-2",
      "-c:v", "libx264", "-preset", "veryfast", "-crf", "30",
      "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart",
      "-fs", String(MAX_OUTPUT_BYTES),
      outFile,
    ], { timeoutMs: 120000 });
    const outputStat = fs.statSync(outFile);
    if (!outputStat.isFile() || outputStat.size <= 0 || outputStat.size > MAX_OUTPUT_BYTES) {
      throw new Error("Hasil video melebihi batas 50 MB atau kosong.");
    }
    return fs.readFileSync(outFile);
  } finally {
    try { fs.unlinkSync(inFile); } catch {}
    try { fs.unlinkSync(outFile); } catch {}
  }
}

async function handler(m, { sock, args, prefix }) {
  const usedPrefix = prefix || ".";
  const isImg = m.isImage || m.quoted?.isImage;
  const isVid = m.isVideo || m.quoted?.isVideo;

  if (!isImg && !isVid) {
    return m.reply(
      `✦ 「 🗜️ *KOMPRES MEDIA* 」\n\n` +
        `• Kompres foto otomatis: reply/kirim foto dengan *${usedPrefix}kompres*\n` +
        `• Kompres foto target KB: *${usedPrefix}kompres 150* (target ≤150 KB)\n` +
        `• Kompres video ringan: reply/kirim video dengan *${usedPrefix}kompres*`,
    );
  }

  const maxInputBytes = isImg ? MAX_IMAGE_INPUT_BYTES : MAX_VIDEO_INPUT_BYTES;
  const sourceMessage = (m.isImage || m.isVideo) ? m : m.quoted;
  const declaredSize = declaredMediaSize(sourceMessage);
  if (declaredSize > maxInputBytes) {
    return m.reply(`❌ Media melebihi batas input ${isImg ? "20 MB" : "50 MB"}.`);
  }

  await m.react("⏳").catch(() => {});
  try {
    const rawBuf = (m.isImage || m.isVideo) ? await m.download() : await m.quoted.download();
    if (!rawBuf || !rawBuf.length) {
      await m.react("❌").catch(() => {});
      return m.reply("❌ Gagal mengunduh media.");
    }

    if (rawBuf.length > maxInputBytes) {
      await m.react("❌").catch(() => {});
      return m.reply(`❌ Media melebihi batas input ${isImg ? "20 MB" : "50 MB"}.`);
    }
    const origSize = rawBuf.length;

    if (isImg) {
      const targetKb = parseInt(args[0], 10) || 0;
      const outBuf = await compressImage(rawBuf, targetKb);
      const savedPct = Math.max(0, Math.round((1 - outBuf.length / origSize) * 100));
      await sock.sendMessage(
        m.chat,
        {
          document: outBuf,
          mimetype: "image/jpeg",
          fileName: `compressed_${Date.now()}.jpg`,
          caption: `🗜️ *FOTO BERHASIL DIKOMPRES*\n\n• Awal: *${fmtSize(origSize)}*\n• Hasil: *${fmtSize(outBuf.length)}*\n• Hemat: *${savedPct}%*`,
        },
        { quoted: m },
      );
    } else {
      const outBuf = await compressVideo(rawBuf);
      const savedPct = Math.max(0, Math.round((1 - outBuf.length / origSize) * 100));
      await sock.sendMessage(
        m.chat,
        {
          video: outBuf,
          mimetype: "video/mp4",
          caption: `🗜️ *VIDEO BERHASIL DIKOMPRES*\n\n• Awal: *${fmtSize(origSize)}*\n• Hasil: *${fmtSize(outBuf.length)}*\n• Hemat: *${savedPct}%*`,
        },
        { quoted: m },
      );
    }

    await m.react("✅").catch(() => {});
  } catch (err) {
    await m.react("❌").catch(() => {});
    return m.reply(`❌ Gagal mengompres media: ${err?.message || err}`);
  }
}

export { pluginConfig as config, handler };
export default { config: pluginConfig, handler };
