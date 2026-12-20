import crypto from "crypto";
import fs from "fs";
import path from "path";
import { getDbMainDir } from "./runtime-env.js";

const getSessionsFile = () => path.join(getDbMainDir(), "studio-sessions.json");
const getAuditFile = () => path.join(getDbMainDir(), "studio-audit.json");
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;
const MAX_AUDIT = 200;

// IP -> { fails, lockedUntil, lastFailAt }
const loginAttempts = new Map();
// sha256(token) -> { createdAt, expiresAt, role, label }
const persistentSessions = new Map();
let sessionsLoaded = false;

// userKey -> timestamp[]
const commandWindows = new Map();
const auditEntries = [];
let auditLoaded = false;

function hashToken(token) {
  return crypto.createHash("sha256").update(String(token || "")).digest("hex");
}

function loadSessions() {
  if (sessionsLoaded) return;
  sessionsLoaded = true;
  try {
    const sessionsFile = getSessionsFile();
    if (!fs.existsSync(sessionsFile)) return;
    const raw = JSON.parse(fs.readFileSync(sessionsFile, "utf8"));
    const now = Date.now();
    for (const [k, v] of Object.entries(raw || {})) {
      if (v && Number(v.expiresAt) > now) persistentSessions.set(k, v);
    }
  } catch {}
}

function saveSessions() {
  try {
    const sessionsFile = getSessionsFile();
    fs.mkdirSync(path.dirname(sessionsFile), { recursive: true });
    const obj = Object.fromEntries(persistentSessions.entries());
    fs.writeFileSync(sessionsFile, JSON.stringify(obj, null, 2), "utf8");
  } catch {}
}

function loadAudit() {
  if (auditLoaded) return;
  auditLoaded = true;
  try {
    const auditFile = getAuditFile();
    if (!fs.existsSync(auditFile)) return;
    const raw = JSON.parse(fs.readFileSync(auditFile, "utf8"));
    if (Array.isArray(raw)) auditEntries.push(...raw.slice(0, MAX_AUDIT));
  } catch {}
}

export function recordAudit(action, detail = "", meta = {}) {
  loadAudit();
  const entry = {
    id: `${Date.now()}-${crypto.randomBytes(3).toString("hex")}`,
    ts: Date.now(),
    action: String(action || "event"),
    detail: String(detail || "").slice(0, 300),
    ip: String(meta.ip || ""),
    role: String(meta.role || "owner"),
  };
  auditEntries.unshift(entry);
  if (auditEntries.length > MAX_AUDIT) auditEntries.length = MAX_AUDIT;
  try {
    const auditFile = getAuditFile();
    fs.mkdirSync(path.dirname(auditFile), { recursive: true });
    fs.writeFileSync(auditFile, JSON.stringify(auditEntries, null, 2), "utf8");
  } catch {}
  return entry;
}

export function getAuditLog(limit = 60) {
  loadAudit();
  return auditEntries.slice(0, Math.max(1, Math.min(200, Number(limit) || 60)));
}

export function getClientIp(req) {
  const fwd = String(req?.headers?.["x-forwarded-for"] || "").split(",")[0].trim();
  return fwd || req?.socket?.remoteAddress || "unknown";
}

export function checkLoginLockout(ip) {
  const rec = loginAttempts.get(ip);
  if (!rec) return { locked: false, retryAfterSec: 0, remaining: 5 };
  const now = Date.now();
  if (rec.lockedUntil && now < rec.lockedUntil) {
    return {
      locked: true,
      retryAfterSec: Math.ceil((rec.lockedUntil - now) / 1000),
      remaining: 0,
    };
  }
  if (rec.lastFailAt && now - rec.lastFailAt > 15 * 60 * 1000) {
    loginAttempts.delete(ip);
    return { locked: false, retryAfterSec: 0, remaining: 5 };
  }
  return { locked: false, retryAfterSec: 0, remaining: Math.max(0, 5 - rec.fails) };
}

export function recordLoginFailure(ip) {
  const now = Date.now();
  const rec = loginAttempts.get(ip) || { fails: 0, lockedUntil: 0, lockCount: 0, lastFailAt: 0 };
  rec.fails += 1;
  rec.lastFailAt = now;
  if (rec.fails >= 5) {
    rec.lockCount = (rec.lockCount || 0) + 1;
    const durations = [30_000, 120_000, 600_000, 1_800_000];
    const waitMs = durations[Math.min(durations.length - 1, rec.lockCount - 1)];
    rec.lockedUntil = now + waitMs;
    rec.fails = 0;
  }
  loginAttempts.set(ip, rec);
  return rec;
}

export function clearLoginFailure(ip) {
  loginAttempts.delete(ip);
}

export function issuePersistentToken(role = "owner", label = "Studio Session") {
  loadSessions();
  const token = crypto.randomBytes(32).toString("hex");
  const now = Date.now();
  persistentSessions.set(hashToken(token), {
    createdAt: now,
    expiresAt: now + TOKEN_TTL_MS,
    role,
    label,
  });
  saveSessions();
  return token;
}

export function verifyPersistentToken(token) {
  if (!token) return null;
  loadSessions();
  const key = hashToken(token);
  const rec = persistentSessions.get(key);
  if (!rec) return null;
  if (Date.now() > rec.expiresAt) {
    persistentSessions.delete(key);
    saveSessions();
    return null;
  }
  return rec;
}

export function revokeAllPersistentTokens() {
  loadSessions();
  persistentSessions.clear();
  saveSessions();
}

export function getSecurityStatus() {
  loadSessions();
  const activeLockouts = [];
  const now = Date.now();
  for (const [ip, rec] of loginAttempts.entries()) {
    if (rec.lockedUntil && now < rec.lockedUntil) {
      activeLockouts.push({ ip, retryAfterSec: Math.ceil((rec.lockedUntil - now) / 1000) });
    }
  }
  return {
    activeSessions: persistentSessions.size,
    activeLockouts,
    allowDangerousPlugins: process.env.ALLOW_DANGEROUS_PLUGINS === "true",
    headersHardened: true,
    csrfOriginCheck: true,
    backupEncryptionAvailable: true,
  };
}

export function getSecurityHeaders() {
  return {
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    "X-XSS-Protection": "0",
    "Content-Security-Policy":
      "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data: https: blob:; media-src 'self' data: https: blob:; connect-src 'self' https:; frame-ancestors 'self' https://aistudio.google.com https://*.google.com https://*.googleusercontent.com https://*.run.app; base-uri 'self'",
  };
}

export function isSameOriginAllowed(req) {
  const secFetchSite = String(req?.headers?.["sec-fetch-site"] || "").toLowerCase();
  if (secFetchSite === "same-origin") return true;

  const origin = req?.headers?.origin;
  if (!origin) return true; // non-browser / same-origin fetch without Origin header
  if (origin === "null") return false;

  try {
    const oUrl = new URL(origin);
    const originHost = oUrl.host.toLowerCase();
    const candidates = new Set();

    const addHostHeader = (val) => {
      if (!val) return;
      for (const part of String(val).split(",")) {
        const clean = part.trim().toLowerCase();
        if (clean) candidates.add(clean);
      }
    };

    addHostHeader(req.headers["x-forwarded-host"]);
    addHostHeader(req.headers["x-original-host"]);
    addHostHeader(req.headers.host);
    if (process.env.APP_URL) {
      try {
        candidates.add(new URL(process.env.APP_URL).host.toLowerCase());
      } catch {}
    }

    if (candidates.size === 0) return true;
    if (candidates.has(originHost)) return true;

    // Also compare hostname without default port (e.g. :443 / :80)
    const originName = oUrl.hostname.toLowerCase();
    for (const c of candidates) {
      const cName = c.split(":")[0];
      if (cName === originName && (originHost === c || originHost === originName)) {
        return true;
      }
    }

    // Check Referer fallback only when reverse proxy rewrites Host completely
    const referer = req?.headers?.referer;
    if (referer) {
      try {
        const rHost = new URL(referer).host.toLowerCase();
        if (rHost === originHost && secFetchSite !== "cross-site") return true;
      } catch {}
    }

    return false;
  } catch {
    return false;
  }
}

export function checkCommandRateLimit(key, maxPerWindow = 12, windowMs = 10_000) {
  const now = Date.now();
  const arr = (commandWindows.get(key) || []).filter((ts) => now - ts < windowMs);
  if (arr.length >= maxPerWindow) {
    commandWindows.set(key, arr);
    return { allowed: false, retryAfterMs: Math.max(200, windowMs - (now - arr[0])) };
  }
  arr.push(now);
  commandWindows.set(key, arr);
  if (commandWindows.size > 5000) {
    for (const [k, v] of commandWindows.entries()) {
      if (!v.length || now - v[v.length - 1] > windowMs * 2) commandWindows.delete(k);
    }
  }
  return { allowed: true, retryAfterMs: 0 };
}

export function encryptBufferAesGcm(plainBuffer, passphrase) {
  const pass = String(passphrase || "");
  if (pass.length < 4) throw new Error("Passphrase minimal 4 karakter.");
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const key = crypto.scryptSync(pass, salt, 32);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plainBuffer), cipher.final()]);
  const tag = cipher.getAuthTag();
  // Format: "CYRBK1" (6 bytes) + salt(16) + iv(12) + tag(16) + ciphertext
  return Buffer.concat([Buffer.from("CYRBK1"), salt, iv, tag, encrypted]);
}

export function decryptBufferAesGcm(encBuffer, passphrase) {
  const buf = Buffer.isBuffer(encBuffer) ? encBuffer : Buffer.from(encBuffer || []);
  if (buf.length < 51 || buf.subarray(0, 6).toString("utf8") !== "CYRBK1") {
    throw new Error("Format file backup terenkripsi tidak valid.");
  }
  const salt = buf.subarray(6, 22);
  const iv = buf.subarray(22, 34);
  const tag = buf.subarray(34, 50);
  const ciphertext = buf.subarray(50);
  const key = crypto.scryptSync(String(passphrase || ""), salt, 32);
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

export function isEncryptedBackup(buf) {
  return Buffer.isBuffer(buf) && buf.length >= 6 && buf.subarray(0, 6).toString("utf8") === "CYRBK1";
}
