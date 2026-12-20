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
import ffmpegInstaller from "@ffmpeg-installer/ffmpeg";

const execFileAsync = promisify(execFile);
const FFMPEG = ffmpegInstaller?.path || "ffmpeg";

const pluginConfig = {
  name: "trim",
  alias: ["potong", "cutmedia"],
  category: "tools",
  description: "Potong durasi video atau audio/VN sesuai waktu mulai dan akhir",
  usage: ".trim <mulai> <akhir> (reply video/audio)",
  example: ".trim 00:05 00:20",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 1,
  isEnabled: true,
};

function parseSec(str) {
  if (!str) return NaN;
  const s = String(str).trim();
  if (/^\d+(\.\d+)?$/.test(s)) return parseFloat(s);
  const parts = s.split(":").map((x) => parseFloat(x));
  if (parts.some((n) => Number.isNaN(n) || n < 0)) return NaN;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return NaN;
}

function fmtSec(sec) {
  const m = Math.floor(sec / 60);
  const s = (sec % 60).toFixed(sec % 1 ? 1 : 0).padStart(2, "0");
  return `${String(m).padStart(2, "0")}:${s}`;
}

async function handler(m, { sock, args, prefix }) {
  const usedPrefix = prefix || ".";
  const isVid = m.isVideo || m.quoted?.isVideo;
  const isAud = m.isAudio || m.quoted?.isAudio;

  const start = parseSec(args[0]);
  const end = parseSec(args[1]);

  if ((!isVid && !isAud) || Number.isNaN(start) || Number.isNaN(end) || end <= start) {
    return m.reply(
      `✦ 「 ✂️ *TRIM VIDEO / AUDIO* 」\n\n` +
        `Reply video atau audio/VN dengan waktu mulai & akhir:\n` +
        `• *${usedPrefix}trim 00:05 00:25*\n` +
        `• *${usedPrefix}trim 5 20* (dalam detik)`,
    );
  }

  const dur = end - start;
  if (dur > 300) {
    return m.reply("⚠️ Maksimal durasi potongan adalah 5 menit (300 detik).");
  }

  await m.react("⏳").catch(() => {});
  const tempDir = path.join(process.cwd(), "storage", "temp");
  fs.mkdirSync(tempDir, { recursive: true });
  const id = crypto.randomBytes(6).toString("hex");
  const inFile = path.join(tempDir, `trim_in_${id}.${isVid ? "mp4" : "ogg"}`);
  const outFile = path.join(tempDir, `trim_out_${id}.${isVid ? "mp4" : "mp3"}`);

  try {
    const rawBuf = (m.isVideo || m.isAudio) ? await m.download() : await m.quoted.download();
    if (!rawBuf || !rawBuf.length) {
      await m.react("❌").catch(() => {});
      return m.reply("❌ Gagal mengunduh media.");
    }

    fs.writeFileSync(inFile, rawBuf);

    if (isVid) {
      await execFileAsync(
        FFMPEG,
        [
          "-y",
          "-ss",
          String(start),
          "-i",
          inFile,
          "-t",
          String(dur),
          "-c:v",
          "libx264",
          "-preset",
          "veryfast",
          "-crf",
          "24",
          "-c:a",
          "aac",
          "-b:a",
          "128k",
          "-movflags",
          "+faststart",
          outFile,
        ],
        { timeout: 120000 },
      );
      const outBuf = fs.readFileSync(outFile);
      await sock.sendMessage(
        m.chat,
        {
          video: outBuf,
          mimetype: "video/mp4",
          caption: `✂️ *VIDEO DIPOTONG*\n• Rentang: *${fmtSec(start)} – ${fmtSec(end)}* (${dur.toFixed(1)} dtk)`,
        },
        { quoted: m },
      );
    } else {
      await execFileAsync(
        FFMPEG,
        [
          "-y",
          "-ss",
          String(start),
          "-i",
          inFile,
          "-t",
          String(dur),
          "-vn",
          "-c:a",
          "libmp3lame",
          "-b:a",
          "128k",
          outFile,
        ],
        { timeout: 90000 },
      );
      const outBuf = fs.readFileSync(outFile);
      await sock.sendMessage(
        m.chat,
        {
          audio: outBuf,
          mimetype: "audio/mpeg",
          ptt: Boolean(m.quoted?.ptt || m.msg?.ptt),
        },
        { quoted: m },
      );
    }

    await m.react("✅").catch(() => {});
  } catch (err) {
    await m.react("❌").catch(() => {});
    return m.reply(`❌ Gagal memotong media: ${err?.message || err}`);
  } finally {
    try { fs.unlinkSync(inFile); } catch {}
    try { fs.unlinkSync(outFile); } catch {}
  }
}

export { pluginConfig as config, handler };
export default { config: pluginConfig, handler };
