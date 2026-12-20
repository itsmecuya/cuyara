/**
 * CUYARA Pro — Centralized Runtime Environment, Directories & Internal IPC Auth
 * Backward-compatible with existing desktop/server deployments.
 *
 * Supported env vars:
 * - CUYARA_APP_DIR         (default: process.cwd())
 * - CUYARA_DB_DIR          (default: <appDir>/database)
 * - CUYARA_STORAGE_DIR     (default: <appDir>/storage)
 * - CUYARA_HOST            (default: "0.0.0.0"; use "127.0.0.1" on Android embedded mode)
 * - CUYARA_INTERNAL_TOKEN  (optional secret for local Kotlin Service -> Node.js IPC)
 * - CUYARA_FFMPEG_PATH     (optional explicit path to ffmpeg binary)
 *
 * Developer: SURYA ALFARIZKY — @ITSME.CUYA
 */

import crypto from "node:crypto";
import path from "node:path";

export const INTERNAL_TOKEN_HEADER = "x-cuyara-internal-token";
const MIN_INTERNAL_TOKEN_LENGTH = 16;

function cleanEnvPath(name) {
  const raw = String(process.env[name] || "").trim();
  return raw ? path.resolve(raw) : "";
}

/** Root directory of application assets/code. */
export function getAppDir() {
  return cleanEnvPath("CUYARA_APP_DIR") || path.resolve(process.cwd());
}

/** Base directory for database files (e.g. database/main, database/prefix.json). */
export function getDbBaseDir() {
  return cleanEnvPath("CUYARA_DB_DIR") || path.join(getAppDir(), "database");
}

/**
 * Directory for main LowDB JSON files.
 * If CUYARA_DB_DIR is set explicitly, use <CUYARA_DB_DIR>/main unless it already ends in "main".
 * Otherwise preserves legacy config.database.path (default "./database/main") relative to appDir.
 */
export function getDbMainDir(configDbPath = "./database/main") {
  const override = cleanEnvPath("CUYARA_DB_DIR");
  if (override) {
    return path.basename(override) === "main" ? override : path.join(override, "main");
  }
  const rel = String(configDbPath || "./database/main").trim() || "./database/main";
  return path.isAbsolute(rel) ? rel : path.resolve(getAppDir(), rel);
}

/** Base directory for persistent WhatsApp session & runtime storage. */
export function getStorageBaseDir() {
  return cleanEnvPath("CUYARA_STORAGE_DIR") || path.join(getAppDir(), "storage");
}

/** Base directory for standalone session folder (e.g. session/jadibot). */
export function getSessionBaseDir() {
  return cleanEnvPath("CUYARA_SESSION_DIR") || path.join(getAppDir(), "session");
}

/** Directory for temporary files (isolated inside storage/temp on override, or <appDir>/tmp legacy). */
export function getRuntimeTempDir(subdir = "tmp") {
  if (cleanEnvPath("CUYARA_STORAGE_DIR")) {
    return path.join(getStorageBaseDir(), subdir === "tmp" ? "temp" : subdir);
  }
  return path.join(getAppDir(), subdir);
}

/** Host binding address for HTTP server. Defaults to 0.0.0.0 for full backward compatibility. */
export function getServerHost() {
  const raw = String(process.env.CUYARA_HOST || "").trim();
  if (!raw) return "0.0.0.0";
  // Allow IPv4, IPv6, localhost, or safe hostname characters only
  if (/^[a-zA-Z0-9.:-]+$/.test(raw)) return raw;
  return "0.0.0.0";
}

/** Safe public snapshot of directory/host configuration (NEVER includes secrets/tokens). */
export function getRuntimePathsDiagnostics() {
  return {
    appDir: getAppDir(),
    dbDir: getDbBaseDir(),
    storageDir: getStorageBaseDir(),
    sessionDir: getSessionBaseDir(),
    host: getServerHost(),
    internalAuthConfigured: isInternalTokenConfigured(),
    ffmpegOverrideConfigured: Boolean(String(process.env.CUYARA_FFMPEG_PATH || "").trim()),
  };
}

function getConfiguredInternalToken() {
  const raw = String(process.env.CUYARA_INTERNAL_TOKEN || "").trim();
  return raw.length >= MIN_INTERNAL_TOKEN_LENGTH ? raw : "";
}

export function isInternalTokenConfigured() {
  return Boolean(getConfiguredInternalToken());
}

/**
 * Constant-time token comparison using SHA-256 digests so token length is never leaked.
 * Returns false if CUYARA_INTERNAL_TOKEN is unset or shorter than 16 chars.
 */
export function verifyInternalToken(candidate) {
  const expected = getConfiguredInternalToken();
  if (!expected) return false;
  const provided = typeof candidate === "string" ? candidate.trim() : "";
  if (!provided) return false;
  const a = crypto.createHash("sha256").update(expected, "utf8").digest();
  const b = crypto.createHash("sha256").update(provided, "utf8").digest();
  return crypto.timingSafeEqual(a, b);
}

/** Extract internal token strictly from dedicated header (never query string or cookie). */
export function extractInternalTokenFromRequest(req) {
  const headers = req?.headers || {};
  const val = headers[INTERNAL_TOKEN_HEADER];
  return typeof val === "string" ? val.trim() : "";
}

/**
 * True only when CUYARA_INTERNAL_TOKEN is configured (>= 16 chars) AND
 * request carries matching `x-cuyara-internal-token` header.
 * Never bypasses PIN auth when token is missing or unconfigured.
 */
export function isInternalServiceAuthorized(req) {
  return verifyInternalToken(extractInternalTokenFromRequest(req));
}
