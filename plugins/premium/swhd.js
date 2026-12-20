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
import ffmpegInstaller from "@ffmpeg-installer/ffmpeg";

const execFileAsync = promisify(execFile);
const FFMPEG_BIN = ffmpegInstaller?.path || "ffmpeg";

const pluginConfig = {
  name: "swhd",
  alias: ["swhdv3", "swhd3"],
  category: "premium",
  description: "Convert document video/image menjadi media HD (Ultra Fast & Zero Buffering)",
  usage: ".swhd [caption]",
  example: ".swhd (reply document video/gambar)",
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
  const hasDocOrMedia = m.isMedia || m.hasQuotedMedia || m.quoted?.isDocument || m.isDocument;

  if (!hasDocOrMedia) {
    return m.reply(
      `✦ 「 🎬 *SWHD / SWHDV3* 」\n\n` +
        `✧ Format: Reply document video/gambar dengan \`${usedPrefix}${command} [caption]\``
    );
  }

  await m.react("⏰").catch(() => {});

  let inputPath = null;
  let outputPath = null;

  try {
    const buffer = m.isQuoted ? await m.quoted.download() : await m.download();
    if (!buffer?.length) throw new Error("Gagal mengunduh media dari document.");

    const mimeType = m.isQuoted
      ? m.quoted.mimetype || m.quoted.message?.[m.quoted.type]?.mimetype || m.quoted.message?.documentMessage?.mimetype || ""
      : m.mimetype || m.message?.[m.type]?.mimetype || m.message?.documentMessage?.mimetype || "";

    if (!mimeType) {
      throw new Error("Mimetype tidak ditemukan dari document.");
    }

    const captionText = (text || m.text || "").trim();

    if (mimeType.startsWith("video/")) {
      const tmpDir = getWorkTempDir();
      const time = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      inputPath = path.join(tmpDir, `elysia_swhd_in_${time}.mp4`);
      outputPath = path.join(tmpDir, `elysia_swhd_out_${time}.mp4`);

      fs.writeFileSync(inputPath, buffer);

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
      await sock.sendMessage(
        m.chat,
        {
          image: buffer,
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
    console.error("[SWHD ERROR]", err);
    await m.react("❌").catch(() => {});
    await m.reply(`❌ *Gagal convert document*\n\n> ${err.message}`);
  } finally {
    try { if (inputPath && fs.existsSync(inputPath)) fs.unlinkSync(inputPath); } catch {}
    try { if (outputPath && fs.existsSync(outputPath)) fs.unlinkSync(outputPath); } catch {}
  }
}

export { pluginConfig as config, handler };
export default { config: pluginConfig, handler };
