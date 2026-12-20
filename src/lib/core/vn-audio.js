/**
———–·「 Information 」·–———
✧ bot name: github.com/itsme-cuya
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import fs from "fs";
import path from "path";
import { runFfmpeg } from "../system/ffmpeg-loader.js";
import { createHash } from "crypto";
import { getRuntimeTempDir } from "../system/runtime-env.js";

/** Convert a local audio asset to Opus so WhatsApp sends it as a Voice Note. */
export async function convertToVoiceNote(audioPath) {
  if (typeof audioPath !== "string" || !audioPath.trim()) {
    throw new Error("Path audio VN tidak valid");
  }

  const isUrl = /^https?:\/\//i.test(audioPath.trim());
  const inputPath = isUrl ? audioPath.trim() : path.resolve(audioPath);
  if (!isUrl && (!fs.existsSync(inputPath) || !fs.statSync(inputPath).isFile())) {
    throw new Error(`File audio tidak ditemukan: ${inputPath}`);
  }

  // Hash the source so a changed sound automatically gets a fresh VN cache.
  const sourceHash = createHash("sha256")
    .update(isUrl ? inputPath : fs.readFileSync(inputPath))
    .digest("hex")
    .slice(0, 16);
  const tempDir = getRuntimeTempDir("temp");
  const outputPath = path.join(tempDir, `vn-${sourceHash}.ogg`);
  if (fs.existsSync(outputPath) && fs.statSync(outputPath).size > 0) {
    return outputPath;
  }

  fs.mkdirSync(tempDir, { recursive: true });

  try {
    await runFfmpeg([
      "-hide_banner", "-loglevel", "error", "-y",
      "-i", inputPath,
      "-vn",
      "-c:a", "libopus",
      "-b:a", "256k",
      "-vbr", "on",
      "-compression_level", "10",
      "-ac", "2",
      "-ar", "48000",
      "-application", "voip",
      outputPath,
    ], { timeoutMs: 5 * 60 * 1000 });
    if (!fs.existsSync(outputPath) || fs.statSync(outputPath).size === 0) {
      throw new Error("FFmpeg selesai tanpa menghasilkan file VN.");
    }
    return outputPath;
  } catch (error) {
    try { if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath); } catch {}
    throw new Error(`Konversi VN gagal: ${error.message}`);
  }
}
