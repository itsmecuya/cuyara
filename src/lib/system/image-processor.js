/**
 * CUYARA Pro — image operations backed by the shared FFmpeg runtime.
 * Uses the authenticated FFmpegKitNext bridge on Android and the lazy desktop
 * resolver elsewhere. Temporary files are isolated and always cleaned up.
 */
import fs from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { runFfmpeg } from "./ffmpeg-loader.js";
import { getRuntimeTempDir } from "./runtime-env.js";

async function withImageTempFiles(inputBuffer, operation) {
  if (!Buffer.isBuffer(inputBuffer) || inputBuffer.length === 0) {
    throw new TypeError("Buffer gambar kosong atau tidak valid.");
  }
  const tempRoot = getRuntimeTempDir("tmp");
  await fs.mkdir(tempRoot, { recursive: true });
  const dir = await fs.mkdtemp(path.join(tempRoot, "cuyara-image-"));
  const inputPath = path.join(dir, randomBytes(8).toString("hex") + ".img");
  const outputPath = path.join(dir, "output.jpg");
  try {
    await fs.writeFile(inputPath, inputBuffer);
    return await operation({ inputPath, outputPath });
  } finally {
    await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

export async function processImageWithFfmpeg(inputBuffer, argumentsList, { timeoutMs = 120000, format = "jpg", inputArgs = [] } = {}) {
  if (!Array.isArray(argumentsList) || argumentsList.some((arg) => typeof arg !== "string")) {
    throw new TypeError("Argumen image processor harus berupa array string.");
  }
  if (!Array.isArray(inputArgs) || inputArgs.some((arg) => typeof arg !== "string")) {
    throw new TypeError("Input options image processor harus berupa array string.");
  }
  return withImageTempFiles(inputBuffer, async ({ inputPath, outputPath: defaultOutputPath }) => {
    const outputPath = path.join(path.dirname(defaultOutputPath), "output." + (format === "png" ? "png" : format === "webp" ? "webp" : "jpg"));
    await runFfmpeg([
      "-y", "-hide_banner", "-loglevel", "error",
      ...inputArgs, "-i", inputPath, ...argumentsList, "-map_metadata", "-1",
      "-frames:v", "1", outputPath
    ], { timeoutMs });
    const result = await fs.readFile(outputPath);
    if (!result.length) throw new Error("FFmpeg tidak menghasilkan gambar.");
    return result;
  });
}

export async function probeImageWithFfmpeg(inputBuffer, { maxPixels = 0 } = {}) {
  if (!Number.isFinite(maxPixels) || maxPixels < 0) {
    throw new TypeError("Batas piksel gambar tidak valid.");
  }
  return withImageTempFiles(inputBuffer, async ({ inputPath }) => {
    let diagnostic = "";
    const inputArgs = maxPixels > 0 ? ["-max_pixels", String(Math.floor(maxPixels))] : [];
    try {
      const result = await runFfmpeg([
        "-hide_banner", ...inputArgs, "-i", inputPath, "-frames:v", "1", "-f", "null", "-"
      ], { timeoutMs: 60000, maxBuffer: 10 * 1024 * 1024 });
      diagnostic = String(result.stderr || result.stdout || "");
    } catch (error) {
      diagnostic = String(error?.stderr || error?.message || "");
      if (!diagnostic.includes("Video:")) throw error;
    }
    const match = diagnostic.match(/Video:[^\n]*?(\d{2,5})x(\d{2,5})/);
    if (!match) throw new Error("Dimensi gambar tidak dapat dibaca oleh FFmpeg.");
    return { width: Number(match[1]), height: Number(match[2]), diagnostic };
  });
}

/** Convert an animated image/video stream to animated WebP without truncating to one frame. */
export async function processAnimatedWebpWithFfmpeg(inputBuffer, argumentsList, { timeoutMs = 120000 } = {}) {
  if (!Array.isArray(argumentsList) || argumentsList.some((arg) => typeof arg !== "string")) {
    throw new TypeError("Argumen animated image processor harus berupa array string.");
  }
  return withImageTempFiles(inputBuffer, async ({ inputPath, outputPath }) => {
    const webpPath = path.join(path.dirname(outputPath), "animated.webp");
    await runFfmpeg([
      "-y", "-hide_banner", "-loglevel", "error",
      "-i", inputPath, ...argumentsList, "-map_metadata", "-1", "-an", "-loop", "0", webpPath
    ], { timeoutMs });
    const result = await fs.readFile(webpPath);
    if (!result.length) throw new Error("FFmpeg tidak menghasilkan animated WebP.");
    return result;
  });
}
