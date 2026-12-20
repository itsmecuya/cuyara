/**
 * CUYARA Pro — Centralized Lazy Loader for `@napi-rs/canvas`
 * Prevents boot-time crashes when native Skia/canvas binaries are unavailable
 * (e.g., Android ARM64 builds without prebuilt `@napi-rs/canvas-android-arm64`).
 *
 * Rules:
 * - Loads `@napi-rs/canvas` only when a canvas rendering function actually needs it.
 * - Throws NativeDependencyError when required and unavailable (never fakes rendered images).
 * - Supports `CUYARA_DISABLE_CANVAS=1` for safe compatibility testing.
 *
 * Developer: SURYA ALFARIZKY — @ITSME.CUYA
 */

import { NativeDependencyError } from "./sharp-loader.js";

let cachedModule = null;
let lastLoadError = null;
let loadAttempted = false;
let customLoader = null;

function isDisabledByEnv() {
  return process.env.CUYARA_DISABLE_CANVAS === "1" || process.env.CUYARA_DISABLE_CANVAS === "true";
}

/** Reset cached loader state (intended for automated tests only). */
export function resetCanvasLoaderState() {
  cachedModule = null;
  lastLoadError = null;
  loadAttempted = false;
  customLoader = null;
}

/** Inject custom `@napi-rs/canvas` loader (intended for automated tests only). */
export function setCanvasLoaderOverride(loaderFn) {
  cachedModule = null;
  lastLoadError = null;
  loadAttempted = false;
  customLoader = typeof loaderFn === "function" ? loaderFn : null;
}

/**
 * Attempt to lazily load `@napi-rs/canvas`.
 * Returns the module object ({ createCanvas, loadImage, GlobalFonts, ... }) or null if unavailable.
 */
export async function tryGetCanvas() {
  if (cachedModule) return cachedModule;
  if (loadAttempted) return null;

  if (isDisabledByEnv()) {
    loadAttempted = true;
    lastLoadError = new NativeDependencyError(
      "@napi-rs/canvas",
      "Modul native '@napi-rs/canvas' dinonaktifkan melalui CUYARA_DISABLE_CANVAS.",
    );
    return null;
  }

  loadAttempted = true;
  try {
    const mod = customLoader ? await customLoader() : await import("@napi-rs/canvas");
    if (!mod || typeof mod.createCanvas !== "function") {
      throw new Error("Export 'createCanvas' dari '@napi-rs/canvas' tidak valid.");
    }
    cachedModule = mod;
    lastLoadError = null;
    return cachedModule;
  } catch (err) {
    lastLoadError = new NativeDependencyError(
      "@napi-rs/canvas",
      `Modul native '@napi-rs/canvas' tidak tersedia di lingkungan ${process.platform}/${process.arch}: ${err?.message || err}`,
      err,
    );
    return null;
  }
}

/**
 * Lazily load `@napi-rs/canvas` and throw NativeDependencyError when unavailable.
 */
export async function getCanvas() {
  const mod = await tryGetCanvas();
  if (mod) return mod;
  throw (
    lastLoadError ||
    new NativeDependencyError(
      "@napi-rs/canvas",
      `Modul native '@napi-rs/canvas' tidak tersedia di lingkungan ${process.platform}/${process.arch}.`,
    )
  );
}

/**
 * Backward-compatible required Canvas loader used by existing core renderers.
 * Kept async so native modules are loaded lazily and failures stay explicit.
 */
export async function requireCanvas() {
  return getCanvas();
}

/** Check whether `@napi-rs/canvas` can be loaded without throwing. */
export async function isCanvasAvailable() {
  return Boolean(await tryGetCanvas());
}

/** Safe public snapshot of canvas loader status (no secrets). */
export function getCanvasDiagnostics() {
  return {
    dependency: "@napi-rs/canvas",
    loaded: Boolean(cachedModule),
    attempted: loadAttempted,
    disabledByEnv: isDisabledByEnv(),
    available: cachedModule ? true : loadAttempted ? false : null,
    error: lastLoadError ? lastLoadError.message : null,
  };
}
