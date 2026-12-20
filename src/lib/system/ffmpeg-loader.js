/**
 * CUYARA Pro — Centralized Lazy FFmpeg Path Resolver
 * Supports explicit `CUYARA_FFMPEG_PATH` override (for Android JNI/custom binaries)
 * and falls back lazily to `@ffmpeg-installer/ffmpeg` on compatible desktop/server platforms.
 *
 * Rules:
 * - Never assumes a Linux x64 binary is usable on Android.
 * - Never executes incompatible binaries during discovery.
 * - Never fakes media conversion outputs when FFmpeg is unavailable.
 */

import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { NativeDependencyError } from "./sharp-loader.js";
import { executeNativeFfmpeg, isNativeMediaBridgeConfigured } from "./native-media-bridge.js";

const execFileAsync = promisify(execFile);

const X264_ONLY_OPTIONS = new Set(["-preset", "-crf", "-tune", "-x264-params", "-x264opts"]);

export function prepareAndroidFfmpegArgs(argumentsList) {
  const result = [];
  let hasVideoBitrate = false;
  for (let i = 0; i < argumentsList.length; i += 1) {
    const arg = argumentsList[i];
    if (X264_ONLY_OPTIONS.has(arg)) {
      i += 1;
      continue;
    }
    if (arg === "-b:v" || arg === "-b") hasVideoBitrate = true;
    result.push(arg === "libx264" ? "h264_mediacodec" : arg);
  }
  if (result.includes("h264_mediacodec") && !hasVideoBitrate) {
    const codecIndex = result.indexOf("h264_mediacodec");
    result.splice(codecIndex + 1, 0, "-b:v", "2M");
  }
  return result;
}

export function prepareAndroidMpeg4FallbackArgs(argumentsList) {
  const result = argumentsList.map((arg) => arg === "h264_mediacodec" ? "mpeg4" : arg);
  if (!result.includes("-b:v") && !result.includes("-b")) {
    const codecIndex = result.indexOf("mpeg4");
    if (codecIndex >= 0) result.splice(codecIndex + 1, 0, "-b:v", "2M");
  }
  return result;
}

function isAndroidHardwareEncoderUnavailable(error) {
  const detail = [
    error?.message,
    error?.session?.error,
    error?.session?.output,
    error?.session?.stderr,
  ].filter(Boolean).join("\\n");
  return /unknown encoder|no such encoder|encoder.{0,40}(not found|unavailable)|mediacodec.{0,80}(not found|unavailable|failed|error)|failed to create.{0,30}encoder|error while opening encoder/i.test(detail);
}

let cachedResult = null;
let lastError = null;
let customInstallerLoader = null;

function isDisabledByEnv() {
  const v = String(process.env.CUYARA_DISABLE_FFMPEG || "").trim().toLowerCase();
  return v === "1" || v === "true" || v === "yes";
}

function isUsableBinaryFile(filePath) {
  if (!filePath || typeof filePath !== "string") return false;
  const resolved = path.resolve(filePath.trim());
  try {
    const stat = fs.statSync(resolved);
    if (!stat.isFile()) return false;
    // Check execute bit on POSIX platforms
    if (process.platform !== "win32") {
      fs.accessSync(resolved, fs.constants.X_OK);
    }
    return true;
  } catch {
    return false;
  }
}

/** Reset cached state (intended for automated tests only). */
export function resetFfmpegLoaderState() {
  cachedResult = null;
  lastError = null;
}

/** Inject custom `@ffmpeg-installer/ffmpeg` loader (intended for automated tests only). */
export function setFfmpegInstallerOverride(loaderFn) {
  customInstallerLoader = typeof loaderFn === "function" ? loaderFn : null;
  resetFfmpegLoaderState();
}

/**
 * Lazily resolve FFmpeg executable path.
 * Priority:
 * 1. CUYARA_FFMPEG_PATH env var (must exist as executable file; never runs it)
 * 2. @ffmpeg-installer/ffmpeg (skipped on Android to avoid incompatible desktop binary assumptions)
 *
 * Returns { path, source } or null if unavailable.
 */
export async function resolveFfmpegInfo() {
  if (cachedResult) return cachedResult;

  if (isDisabledByEnv()) {
    lastError = new NativeDependencyError(
      "ffmpeg",
      "FFmpeg dinonaktifkan melalui CUYARA_DISABLE_FFMPEG.",
    );
    return null;
  }

  const override = String(process.env.CUYARA_FFMPEG_PATH || "").trim();
  if (override) {
    if (isUsableBinaryFile(override)) {
      cachedResult = { path: path.resolve(override), source: "CUYARA_FFMPEG_PATH" };
      lastError = null;
      return cachedResult;
    }
    lastError = new NativeDependencyError(
      "ffmpeg",
      `CUYARA_FFMPEG_PATH tidak ditemukan atau tidak dapat dieksekusi: ${override}`,
    );
    return null;
  }

  // On Android, do not assume npm desktop binary packages (@ffmpeg-installer/ffmpeg) work.
  if (process.platform === "android" && !customInstallerLoader) {
    lastError = new NativeDependencyError(
      "ffmpeg",
      "FFmpeg tidak tersedia untuk Android tanpa CUYARA_FFMPEG_PATH atau library native Android yang kompatibel.",
    );
    return null;
  }

  try {
    const mod = customInstallerLoader
      ? await customInstallerLoader()
      : await import("@ffmpeg-installer/ffmpeg");
    const candidate = mod?.default?.path || mod?.path || "";
    if (candidate && isUsableBinaryFile(candidate)) {
      cachedResult = { path: candidate, source: "@ffmpeg-installer/ffmpeg" };
      lastError = null;
      return cachedResult;
    }
    throw new Error(candidate ? `Binary FFmpeg tidak valid/executable: ${candidate}` : "Path FFmpeg kosong.");
  } catch (err) {
    lastError = new NativeDependencyError(
      "ffmpeg",
      `Dependency FFmpeg tidak tersedia di ${process.platform}/${process.arch}: ${err?.message || err}`,
      err,
    );
    return null;
  }
}

/** Lazily resolve FFmpeg path string or null if unavailable. */
export async function resolveFfmpegPath() {
  const info = await resolveFfmpegInfo();
  return info ? info.path : null;
}

/** Lazily resolve FFmpeg path or throw a clear NativeDependencyError. */
export async function requireFfmpegPath() {
  const info = await resolveFfmpegInfo();
  if (info?.path) return info.path;
  throw (
    lastError ||
    new NativeDependencyError(
      "ffmpeg",
      `FFmpeg tidak tersedia di ${process.platform}/${process.arch}. Set CUYARA_FFMPEG_PATH ke binary kompatibel.`,
    )
  );
}

/** Lazily configure a fluent-ffmpeg instance with the resolved binary path. */
export async function configureFluentFfmpeg(ffmpegInstance) {
  const binPath = await requireFfmpegPath();
  if (ffmpegInstance && typeof ffmpegInstance.setFfmpegPath === "function") {
    ffmpegInstance.setFfmpegPath(binPath);
  }
  return binPath;
}

/** Check availability without throwing. */
export async function isFfmpegAvailable() {
  return Boolean(await resolveFfmpegPath());
}

/** Non-throwing diagnostic snapshot for runtime checks. */
export function getFfmpegDiagnostics() {
  return {
    dependency: "ffmpeg",
    resolved: Boolean(cachedResult),
    source: cachedResult?.source || null,
    overrideConfigured: Boolean(String(process.env.CUYARA_FFMPEG_PATH || "").trim()),
    disabledByEnv: isDisabledByEnv(),
    available: cachedResult ? true : lastError ? false : null,
    error: lastError ? lastError.message : null,
  };
}

/**
 * Run FFmpeg through the authenticated Android FFmpegKitNext bridge or a
 * lazily-resolved desktop binary. Never invoke a shell or desktop binary on
 * Android. The return shape is compatible with execFile's stdout/stderr use.
 */
export async function runFfmpeg(argumentsList, {
  timeoutMs = 10 * 60 * 1000,
  maxBuffer = 32 * 1024 * 1024,
} = {}) {
  if (!Array.isArray(argumentsList) || argumentsList.length === 0 ||
      argumentsList.some((arg) => typeof arg !== "string")) {
    throw new TypeError("FFmpeg arguments harus berupa array string yang tidak kosong.");
  }

  if (isNativeMediaBridgeConfigured()) {
    let nativeArgs = argumentsList;
    let result;
    if (process.platform === "android" && argumentsList.includes("libx264")) {
      nativeArgs = prepareAndroidFfmpegArgs(argumentsList);
      try {
        result = await executeNativeFfmpeg(nativeArgs, { timeoutMs });
      } catch (error) {
        if (!isAndroidHardwareEncoderUnavailable(error)) throw error;
        const fallbackArgs = prepareAndroidMpeg4FallbackArgs(nativeArgs);
        result = await executeNativeFfmpeg(fallbackArgs, { timeoutMs });
      }
    } else {
      result = await executeNativeFfmpeg(nativeArgs, { timeoutMs });
    }
    return {
      stdout: String(result.stdout || ""),
      stderr: String(result.stderr || result.output || ""),
      code: 0,
      signal: null,
      native: true,
      sessionId: result.sessionId ?? null,
    };
  }

  if (process.platform === "android") {
    throw new NativeDependencyError(
      "ffmpeg",
      "FFmpegKitNext Native Media Bridge belum tersedia pada runtime Android ini.",
    );
  }

  const binaryPath = await requireFfmpegPath();
  const result = await execFileAsync(binaryPath, argumentsList, {
    timeout: timeoutMs,
    maxBuffer,
    windowsHide: true,
  });
  return {
    stdout: String(result.stdout || ""),
    stderr: String(result.stderr || ""),
    code: 0,
    signal: null,
    native: false,
  };
}
