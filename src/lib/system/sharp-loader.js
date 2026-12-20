/**
 * CUYARA Pro — Centralized Lazy Loader for `sharp`
 * Prevents boot-time crashes when native `sharp` (libvips) binaries are unavailable
 * (e.g., Android arm64-v8a embedded runtime).
 *
 * Rules:
 * - Loads `sharp` only when a function actually needs it.
 * - Never fakes resize/conversion outputs when unavailable.
 * - Provides explicit NativeDependencyError with clear guidance.
 */

export class NativeDependencyError extends Error {
  constructor(dependency, message, cause = null) {
    super(message);
    this.name = "NativeDependencyError";
    this.code = "NATIVE_DEPENDENCY_UNAVAILABLE";
    this.dependency = dependency;
    if (cause) this.cause = cause;
  }
}

let cachedSharp = null;
let loadAttempted = false;
let lastLoadError = null;
let customLoader = null;

function isDisabledByEnv() {
  const v = String(process.env.CUYARA_DISABLE_SHARP || "").trim().toLowerCase();
  return v === "1" || v === "true" || v === "yes";
}

/** Reset cached state (intended for automated tests only). */
export function resetSharpLoaderState() {
  cachedSharp = null;
  loadAttempted = false;
  lastLoadError = null;
}

/** Inject custom loader (intended for automated tests only). Pass null to restore default. */
export function setSharpLoaderOverride(loaderFn) {
  customLoader = typeof loaderFn === "function" ? loaderFn : null;
  resetSharpLoaderState();
}

/**
 * Attempt to lazily load `sharp`. Returns the sharp function or null if unavailable.
 * Never throws during import or probe.
 */
export async function tryGetSharp() {
  if (cachedSharp) return cachedSharp;
  if (loadAttempted) return null;
  loadAttempted = true;

  if (isDisabledByEnv()) {
    lastLoadError = new NativeDependencyError(
      "sharp",
      "Modul native 'sharp' dinonaktifkan melalui CUYARA_DISABLE_SHARP.",
    );
    return null;
  }

  try {
    const mod = customLoader ? await customLoader() : await import("sharp");
    const fn = mod?.default || mod;
    if (typeof fn !== "function") {
      throw new Error("Export default 'sharp' bukan fungsi yang valid.");
    }
    cachedSharp = fn;
    lastLoadError = null;
    return cachedSharp;
  } catch (err) {
    lastLoadError = new NativeDependencyError(
      "sharp",
      `Modul native 'sharp' tidak tersedia di lingkungan ${process.platform}/${process.arch}: ${err?.message || err}`,
      err,
    );
    return null;
  }
}

/**
 * Lazily load `sharp` and throw a clear NativeDependencyError when unavailable.
 * Use this for operations that MUST transform/convert an image and cannot pass through raw bytes.
 */
export async function getSharp() {
  const fn = await tryGetSharp();
  if (fn) return fn;
  throw (
    lastLoadError ||
    new NativeDependencyError(
      "sharp",
      `Modul native 'sharp' tidak tersedia di lingkungan ${process.platform}/${process.arch}.`,
    )
  );
}

/** Check if `sharp` is already loaded or loadable without throwing. */
export async function isSharpAvailable() {
  return Boolean(await tryGetSharp());
}

/** Non-throwing diagnostic snapshot for Android/runtime diagnostics. */
export function getSharpDiagnostics() {
  return {
    dependency: "sharp",
    loaded: Boolean(cachedSharp),
    attempted: loadAttempted,
    disabledByEnv: isDisabledByEnv(),
    available: loadAttempted ? Boolean(cachedSharp) : null,
    error: lastLoadError ? lastLoadError.message : null,
  };
}

/**
 * Safe pass-through helper for optional thumbnail optimization.
 * Returns { buffer, transformed: true } when sharp succeeds, or
 * { buffer: inputBuffer, transformed: false, reason } when sharp is unavailable.
 * Never claims transformation succeeded when returning unmodified bytes.
 */
export async function transformBufferOrPassThrough(inputBuffer, transformFn) {
  if (!Buffer.isBuffer(inputBuffer) || inputBuffer.length === 0) {
    throw new TypeError("Input buffer gambar tidak valid atau kosong.");
  }
  const sharp = await tryGetSharp();
  if (!sharp) {
    return {
      buffer: inputBuffer,
      transformed: false,
      reason: lastLoadError?.message || "sharp_unavailable",
    };
  }
  const out = await transformFn(sharp, inputBuffer);
  return { buffer: out, transformed: true, reason: null };
}
