/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { execFile } from "child_process";
import { promisify } from "util";
import fs from "fs";
import path from "path";
import axios from "axios";
import ffmpegInstaller from "@ffmpeg-installer/ffmpeg";

const execFileAsync = promisify(execFile);
const FFMPEG_BIN = ffmpegInstaller?.path || "ffmpeg";

const pluginConfig = {
  name: "swhdv2",
  alias: ["swhd2"],
  category: "premium",
  description: "Convert document atau URL tourl menjadi image/video HD (Anti-Buffering & Heavy File)",
  usage: ".swhdv2 [caption] atau .swhdv2 <link_tourl>",
  example: ".swhdv2 https://qu.ax/xxx.mp4 [caption]",
  isOwner: false,
  isPremium: true,
  isGroup: false,
  isPrivate: false,
  cooldown: 10,
  energi: 10,
  isEnabled: true,
};

function getWorkTempDir() {
  const dir = path.join(process.cwd(), "storage", "temp");
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

async function handler(m, { sock, text, command, prefix }) {
  const usedPrefix = prefix || ".";
  const fullText = (text || m.text || "").trim();

  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const urlMatch = fullText.match(urlRegex);
  const hasMedia = m.isMedia || m.hasQuotedMedia || m.quoted?.isDocument || m.isDocument || !!urlMatch;

  if (!hasMedia) {
    return m.reply(
      `✦ 「 🎬 *SWHD V2 (HD & HEAVY FILE)* 」\n\n` +
        `✧ *Contoh 1 (Reply Document):*\n  Reply document video/image dengan \`${usedPrefix}${command} [caption]\`\n\n` +
        `✧ *Contoh 2 (Link Tourl untuk file >30MB):*\n  \`${usedPrefix}${command} https://qu.ax/xxx.mp4 [caption]\``
    );
  }

  await m.react("⏰").catch(() => {});

  let inputPath = null;
  let outputPath = null;

  try {
    const tmpDir = getWorkTempDir();
    const time = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    let buffer = null;
    let mimeType = "";
    let captionText = fullText;

    if (urlMatch) {
      const mediaUrl = urlMatch[0];
      captionText = fullText.replace(mediaUrl, "").trim();

      inputPath = path.join(tmpDir, `elysia_swhdv2_url_${time}.bin`);

      const response = await axios({
        method: "get",
        url: mediaUrl,
        responseType: "stream",
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
        },
        timeout: 120000,
      });

      const writer = fs.createWriteStream(inputPath);
      response.data.pipe(writer);

      await new Promise((resolve, reject) => {
        writer.on("finish", resolve);
        writer.on("error", reject);
      });

      mimeType = response.headers["content-type"] || "";
      if (!mimeType || mimeType.includes("octet-stream")) {
        if (/\.(mp4|mkv|mov|avi|webm)/i.test(mediaUrl)) mimeType = "video/mp4";
        else if (/\.(jpg|jpeg|png|webp)/i.test(mediaUrl)) mimeType = "image/jpeg";
      }
    } else {
      buffer = m.isQuoted ? await m.quoted.download() : await m.download();
      if (!buffer?.length) throw new Error("Gagal mengunduh media dari document.");

      mimeType = m.isQuoted
        ? m.quoted.mimetype || m.quoted.message?.[m.quoted.type]?.mimetype || m.quoted.message?.documentMessage?.mimetype || ""
        : m.mimetype || m.message?.[m.type]?.mimetype || m.message?.documentMessage?.mimetype || "";

      if (!mimeType) {
        throw new Error("Mimetype tidak ditemukan dari document.");
      }
    }

    if (mimeType.startsWith("video/") || (inputPath && !mimeType.startsWith("image/"))) {
      if (!inputPath) {
        inputPath = path.join(tmpDir, `elysia_swhdv2_in_${time}.mp4`);
        fs.writeFileSync(inputPath, buffer);
        buffer = null; // Lepas RAM lebih awal
      }

      outputPath = path.join(tmpDir, `elysia_swhdv2_out_${time}.mp4`);

      try {
        await execFileAsync(FFMPEG_BIN, [
          "-y",
          "-i", inputPath,
          "-c", "copy",
          "-movflags", "+faststart",
          "-map_metadata", "-1",
          outputPath,
        ]);
      } catch {
        await execFileAsync(FFMPEG_BIN, [
          "-y",
          "-i", inputPath,
          "-vcodec", "libx264",
          "-preset", "veryfast",
          "-pix_fmt", "yuv420p",
          "-acodec", "aac",
          "-movflags", "+faststart",
          "-map_metadata", "-1",
          outputPath,
        ]);
      }

      // Hapus file input lebih awal untuk hemat ruang disk
      if (fs.existsSync(inputPath)) {
        fs.unlinkSync(inputPath);
        inputPath = null;
      }

      await sock.sendMessage(
        m.chat,
        {
          video: { url: outputPath },
          mimetype: "video/mp4",
          caption: captionText,
          ptv: false,
        },
        { quoted: m }
      );
    } else if (mimeType.startsWith("image/")) {
      const imgPayload = buffer ? buffer : { url: inputPath };
      await sock.sendMessage(
        m.chat,
        {
          image: imgPayload,
          mimetype: mimeType,
          caption: captionText,
        },
        { quoted: m }
      );
    } else {
      throw new Error(`Tipe media tidak didukung: ${mimeType}`);
    }

    await m.react("✅").catch(() => {});
  } catch (err) {
    console.error("[SWHDV2 ERROR]", err);
    await m.react("❌").catch(() => {});
    await m.reply(`❌ *Gagal convert document (V2)*\n\n> ${err.message}`);
  } finally {
    try { if (inputPath && fs.existsSync(inputPath)) fs.unlinkSync(inputPath); } catch {}
    try { if (outputPath && fs.existsSync(outputPath)) fs.unlinkSync(outputPath); } catch {}
  }
}

export { pluginConfig as config, handler };
export default { config: pluginConfig, handler };
