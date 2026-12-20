import http from "http";
import fs from "fs";
import path from "path";
import { getPluginLoadDiagnostics } from "./src/lib/core/plugins.js";
import {
  bootRuntime,
  botEvents,
  getStatusSnapshot,
  getLogs,
  getLogsAsText,
  clearLogs,
  getRecentMessages,
  getCommandHistory,
  getNotifications,
  markNotificationsRead,
  listPlugins,
  togglePlugin,
  toggleFavoritePlugin,
  bulkToggleCategory,
  executeCommandFromApp,
  listAccounts,
  setActiveAccount,
  createAccount,
  renameAccount,
  deleteAccount,
  startWhatsApp,
  stopWhatsApp,
  restartWhatsApp,
  logoutWhatsApp,
  flushDatabase,
  recordBrowserRefresh,
  updateSettings,
  listGroups,
  listManagedGroups,
  updateGroupConfig,
  upsertSewaGroup,
  removeSewaGroup,
  getSchedulerOverview,
  addScheduledTask,
  removeScheduledTask,
  toggleSchedulerJob,
  sendManualWhatsAppMessage,
  listUsers,
  upsertUserRecord,
  deleteUserRecord,
  getDatabaseOverview,
  getBroadcastState,
  startBroadcast,
  controlBroadcast,
  listAutoReplies,
  upsertAutoReply,
  toggleAutoReply,
  deleteAutoReply,
  getAnalyticsOverview,
  saveAlertRules,
  clearErrorHotspots,
  exportBackupZip,
  restoreBackupZip,
  getAndroidDiagnostics,
  isPinEnabled,
  verifyPin,
  createSessionToken,
  isTokenValid,
  configurePin,
  reportDeviceTelemetry,
  getDeviceTelemetry,
} from "./bot-runtime.js";
import { checkLatestRelease } from "./src/lib/system/app-updater.js";
import {
  getClientIp,
  checkLoginLockout,
  recordLoginFailure,
  clearLoginFailure,
  issuePersistentToken,
  verifyPersistentToken,
  revokeAllPersistentTokens,
  getSecurityHeaders,
  getSecurityStatus,
  isSameOriginAllowed,
  checkCommandRateLimit,
  recordAudit,
  getAuditLog,
  encryptBufferAesGcm,
  decryptBufferAesGcm,
  isEncryptedBackup,
} from "./src/lib/system/security-guard.js";
import {
  getFallbackStatus,
  probeAllProviders,
  resetProviderCircuit,
  getCacheStats,
  clearResponseCache,
  fetchWithFallback,
} from "./src/lib/system/fallback-router.js";
import { getMediaQueueStatus, runWithMediaLimit } from "./src/lib/system/media-queue.js";
import {
  getAntiSpamConfig,
  updateAntiSpamConfig,
  classifyMessageRisk,
} from "./src/lib/system/anti-spam.js";
import {
  listWebhooks,
  upsertWebhook,
  deleteWebhook,
  dispatchWebhook,
} from "./src/lib/system/webhook-notifier.js";
import {
  auditPluginsStatic,
  listPluginPresets,
  applyPluginPreset,
} from "./src/lib/system/plugin-health.js";
import {
  previewSpintax,
  expandSpintax,
  saveBroadcastCheckpoint,
  loadBroadcastCheckpoint,
  clearBroadcastCheckpoint,
} from "./src/lib/system/broadcast-store.js";

import {
  getAppDir,
  getServerHost,
  isInternalServiceAuthorized,
} from "./src/lib/system/runtime-env.js";

const PORT = Number(process.env.PORT) || 3000;
const HOST = getServerHost();
const PUBLIC_DIR = path.join(getAppDir(), "public");
const SECURITY_HEADERS = getSecurityHeaders();

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".webmanifest": "application/manifest+json",
};

const DANGEROUS_CMDS = new Set(["eval", "exec", "$", "ev", "evaluate", "=>", ">", "callmp3"]);
const HEAVY_CMDS = new Set(["hd", "bratvid", "bratvid2", "removebg", "compressvid", "tomp3", "tovn", "pdftools", "bass", "nightcore", "audio8d", "robot", "echo", "reverb"]);

function sendJson(res, status, payload, extraHeaders = {}, headOnly = false) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store",
    ...SECURITY_HEADERS,
    ...extraHeaders,
  });
  res.end(headOnly ? undefined : body);
}

function parseCookies(req) {
  const header = req.headers.cookie || "";
  const out = {};
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    try { out[k] = decodeURIComponent(v); } catch { out[k] = v; }
  }
  return out;
}

function getAuthToken(req) {
  const auth = String(req.headers.authorization || "");
  if (auth.startsWith("Bearer ")) return auth.slice(7).trim();
  return String(
    req.headers["x-studio-token"] ||
    parseCookies(req).studio_token ||
    "",
  );
}

function isAuthenticated(req) {
  if (!isPinEnabled()) return true;
  const token = getAuthToken(req);
  if (!token) return false;
  return Boolean(verifyPersistentToken(token)) || isTokenValid(token);
}

function requireAuth(req, res) {
  if (isAuthenticated(req)) return true;
  sendJson(res, 401, {
    ok: false,
    locked: true,
    errorCode: "unauthorized_api_request",
    error: "Studio terkunci (HTTP 401 API Panel). Masukkan PIN terlebih dahulu — sesi WhatsApp tetap aman.",
  });
  return false;
}

/**
 * Strictly scoped auth helper for local Android Service <-> Node.js IPC routes.
 * Accepts either normal Studio PIN auth OR a matching `x-cuyara-internal-token` header
 * (constant-time SHA-256 comparison). Never bypasses auth when token is unset or wrong.
 */
function requireAuthOrInternal(req, res) {
  if (isAuthenticated(req) || isInternalServiceAuthorized(req)) return true;
  sendJson(res, 401, {
    ok: false,
    locked: true,
    errorCode: "unauthorized_api_request",
    error: "Studio terkunci (HTTP 401 API Panel). Masukkan PIN terlebih dahulu — sesi WhatsApp tetap aman.",
  });
  return false;
}

function readBodyBuffer(req, maxBytes = 25 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error("Payload too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

async function readBody(req, maxBytes = 25 * 1024 * 1024) {
  const buf = await readBodyBuffer(req, maxBytes);
  const data = buf.toString("utf8");
  if (!data) return {};
  try {
    return JSON.parse(data);
  } catch {
    throw new Error("Invalid JSON body");
  }
}

function buildSessionCookie(req, token, maxAge = 43200) {
  const isHttps =
    String(req?.headers?.["x-forwarded-proto"] || "").split(",")[0].trim() === "https" ||
    Boolean(req?.socket?.encrypted);
  const attrs = isHttps
    ? `Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=${maxAge}`
    : `Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`;
  return `studio_token=${encodeURIComponent(token || "")}; ${attrs}`;
}

function serveStatic(res, relPath, headOnly = false) {
  let decoded = relPath;
  try { decoded = decodeURIComponent(relPath); } catch {}
  if (decoded.includes("\0")) return false;
  const baseDir = path.resolve(PUBLIC_DIR);
  const fullPath = path.resolve(baseDir, decoded.replace(/^(\.\.(\/|\\|$))+/, ""));
  if (!fullPath.startsWith(baseDir + path.sep) || !fs.existsSync(fullPath)) {
    return false;
  }
  let realBase;
  let realTarget;
  try {
    realBase = fs.realpathSync(baseDir);
    realTarget = fs.realpathSync(fullPath);
  } catch {
    return false;
  }
  if (!realTarget.startsWith(realBase + path.sep)) {
    return false;
  }
  const safePath = path.relative(realBase, realTarget);
  const stat = fs.statSync(realTarget);
  if (stat.isDirectory()) return false;
  const ext = path.extname(realTarget).toLowerCase();
  const contentType = MIME_TYPES[ext] || "application/octet-stream";
  const isVendor = safePath.startsWith(`vendor${path.sep}`);
  const cache =
    safePath === "sw.js"
      ? "no-store, max-age=0"
      : !isVendor && [".html", ".js", ".css"].includes(ext)
        ? "no-cache, must-revalidate"
        : "public, max-age=3600";
  res.writeHead(200, {
    "Content-Type": contentType,
    "Content-Length": stat.size,
    "Cache-Control": cache,
    ...SECURITY_HEADERS,
  });
  if (headOnly) {
    res.end();
    return true;
  }
  fs.createReadStream(fullPath).pipe(res);
  return true;
}

// Forward critical runtime events to external webhooks (non-blocking)
botEvents.on("notification", (n) => {
  if (!n) return;
  const t = String(n.title || "").toLowerCase();
  if (n.level === "err") {
    dispatchWebhook("error", n.title, n.detail).catch(() => {});
  } else if (t.includes("memori tinggi")) {
    dispatchWebhook("high_ram", n.title, n.detail).catch(() => {});
  } else if (t.includes("broadcast selesai")) {
    dispatchWebhook("broadcast_done", n.title, n.detail).catch(() => {});
  }
});

let lastWaStatus = "stopped";
botEvents.on("status", (s) => {
  if (lastWaStatus === "connected" && s.status !== "connected") {
    dispatchWebhook("disconnect", "WhatsApp Terputus", `Status berubah ke: ${s.status}. ${s.lastError || ""}`).catch(() => {});
  }
  lastWaStatus = s.status;
});

botEvents.on("broadcast", (b) => {
  if (b && ["running", "paused"].includes(b.status)) {
    saveBroadcastCheckpoint({
      status: b.status,
      index: b.index,
      total: b.total,
      sent: b.sent,
      failed: b.failed,
      delayMinSec: b.delayMinSec,
      delayMaxSec: b.delayMaxSec,
      targets: b.targets || [],
    });
  } else if (b && b.status === "done") {
    clearBroadcastCheckpoint();
  }
});

async function runCommandSafe(req, body) {
  const ip = getClientIp(req);
  const rl = checkCommandRateLimit(`studio:${ip}`, 15, 10_000);
  if (!rl.allowed) {
    return { status: 429, body: { ok: false, error: `Terlalu cepat. Coba lagi dalam ${Math.ceil(rl.retryAfterMs / 1000)} detik.` } };
  }
  const rawCmd = String(body.command || "").trim();
  const cmdToken = rawCmd.replace(/^[.!#/@]+/, "").split(/\s+/)[0].toLowerCase();
  if (DANGEROUS_CMDS.has(cmdToken) && process.env.ALLOW_DANGEROUS_PLUGINS !== "true") {
    recordAudit("blocked_dangerous_cmd", rawCmd, { ip });
    return {
      status: 403,
      body: {
        ok: false,
        error: `Command ".${cmdToken}" dinonaktifkan demi keamanan. Set ALLOW_DANGEROUS_PLUGINS=true jika benar-benar diperlukan.`,
      },
    };
  }

  const execFn = () =>
    executeCommandFromApp(rawCmd, {
      accountId: body.accountId || "",
      sendToWhatsApp: Boolean(body.sendToWhatsApp),
      targetJid: body.targetJid || "",
      quotedText: body.quotedText || "",
      media: body.media || null,
    });

  const result = HEAVY_CMDS.has(cmdToken) ? await runWithMediaLimit(execFn, cmdToken) : await execFn();
  return { status: 200, body: result };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const p = url.pathname;
  const ip = getClientIp(req);

  try {
    // CSRF Origin protection on mutating API endpoints
    if (p.startsWith("/api/") && ["POST", "PUT", "DELETE", "PATCH"].includes(req.method || "") && !isSameOriginAllowed(req)) {
      return sendJson(res, 403, { ok: false, error: "Cross-origin request ditolak." });
    }

    // Health
    if ((req.method === "GET" || req.method === "HEAD") && p === "/api/health") {
      return sendJson(
        res,
        200,
        {
          ok: true,
          status: "running",
          uptime: Math.round(process.uptime()),
          queue: getMediaQueueStatus(),
          cache: getCacheStats(),
        },
        {},
        req.method === "HEAD",
      );
    }

    // Auth (supports both original /api/auth/state + /unlock + /pin AND /status + /login)
    if (req.method === "GET" && (p === "/api/auth/state" || p === "/api/auth/status")) {
      const pinEnabled = isPinEnabled();
      const unlocked = isAuthenticated(req);
      return sendJson(res, 200, { ok: true, pinEnabled, unlocked, authenticated: unlocked });
    }

    if (req.method === "POST" && (p === "/api/auth/unlock" || p === "/api/auth/login")) {
      const lock = checkLoginLockout(ip);
      if (lock.locked) {
        return sendJson(res, 429, {
          ok: false,
          error: `Terlalu banyak percobaan salah. Coba lagi dalam ${lock.retryAfterSec} detik.`,
          retryAfterSec: lock.retryAfterSec,
        });
      }
      const body = await readBody(req, 64 * 1024);
      if (!verifyPin(String(body.pin || ""))) {
        const fail = recordLoginFailure(ip);
        recordAudit("pin_failed", "PIN login gagal", { ip });
        const msg = fail.lockedUntil && fail.lockedUntil > Date.now()
          ? `PIN salah 5x. Akun dikunci sementara ${Math.ceil((fail.lockedUntil - Date.now()) / 1000)} detik.`
          : "PIN salah.";
        return sendJson(res, 401, {
          ok: false,
          errorCode: "unauthorized_api_request",
          error: msg,
        });
      }
      clearLoginFailure(ip);
      const token = issuePersistentToken("owner", "Web Studio");
      createSessionToken(); // keep runtime state compatible
      recordAudit("pin_unlocked", "Berhasil login ke Studio", { ip });
      return sendJson(
        res,
        200,
        { ok: true, token },
        { "Set-Cookie": buildSessionCookie(req, token, 43200) },
      );
    }

    if (req.method === "POST" && (p === "/api/auth/pin" || p === "/api/security/pin")) {
      if (!requireAuth(req, res)) return;
      const body = await readBody(req, 64 * 1024);
      const result = configurePin(body.newPin || "", body.currentPin || "");
      if (!result.ok) return sendJson(res, 400, result);
      revokeAllPersistentTokens();
      let cookieToken = "";
      if (result.pinEnabled) {
        cookieToken = issuePersistentToken("owner", "PIN Updated");
        result.token = cookieToken;
      }
      recordAudit("pin_updated", result.pinEnabled ? "PIN diperbarui" : "PIN dinonaktifkan", { ip });
      const headers = cookieToken
        ? { "Set-Cookie": buildSessionCookie(req, cookieToken, 43200) }
        : { "Set-Cookie": buildSessionCookie(req, "", 0) };
      return sendJson(res, 200, result, headers);
    }

    // Live SSE stream (Cookie / Header auth — no query token leakage!)
    if (req.method === "GET" && (p === "/api/events" || p === "/api/stream")) {
      if (!requireAuth(req, res)) return;
      res.writeHead(200, {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
        ...SECURITY_HEADERS,
      });
      res.flushHeaders?.();
      res.write(": stream-open\n\n");
      const sendEvent = (event, data) => {
        try { res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`); } catch {}
      };
      sendEvent("status", getStatusSnapshot());
      sendEvent("init", {
        logs: getLogs(),
        messages: getRecentMessages(),
        history: getCommandHistory(),
        notifications: getNotifications(),
        broadcast: getBroadcastState(),
      });
      const onStatus = (s) => sendEvent("status", s);
      const onLog = (l) => sendEvent("log", l);
      const onMessage = (m) => sendEvent("message", m);
      const onNotif = (n) => sendEvent("notification", n);
      const onBroadcast = (b) => sendEvent("broadcast", b);
      const onCleared = () => sendEvent("logs_cleared", {});
      botEvents.on("status", onStatus);
      botEvents.on("log", onLog);
      botEvents.on("message", onMessage);
      botEvents.on("notification", onNotif);
      botEvents.on("broadcast", onBroadcast);
      botEvents.on("logs_cleared", onCleared);
      const keepAlive = setInterval(() => {
        try { res.write(": ping\n\n"); } catch { clearInterval(keepAlive); }
      }, 20000);
      req.on("close", () => {
        clearInterval(keepAlive);
        botEvents.off("status", onStatus);
        botEvents.off("log", onLog);
        botEvents.off("message", onMessage);
        botEvents.off("notification", onNotif);
        botEvents.off("broadcast", onBroadcast);
        botEvents.off("logs_cleared", onCleared);
      });
      return;
    }

    // Core status & plugins
    if (req.method === "GET" && p === "/api/status") {
      if (!requireAuthOrInternal(req, res)) return;
      if (req.headers["x-cuyara-refresh"] === "1" || url.searchParams.get("refresh") === "1") {
        recordBrowserRefresh({ ip });
      }
      return sendJson(res, 200, {
        ...getStatusSnapshot(),
        queue: getMediaQueueStatus(),
        cache: getCacheStats(),
      });
    }
    if (req.method === "GET" && p === "/api/plugins") {
      if (!requireAuth(req, res)) return;
      return sendJson(res, 200, { ok: true, plugins: listPlugins() });
    }
    if (req.method === "GET" && p === "/api/plugins/diagnostics") {
      if (!requireAuth(req, res)) return;
      const diagnostics = getPluginLoadDiagnostics();
      return sendJson(res, 200, {
        ok: true,
        scannedFiles: diagnostics.scannedFiles,
        loadedFiles: diagnostics.loadedFiles,
        failedFiles: diagnostics.failedFiles.map((item) => ({
          file: path.relative(process.cwd(), item.file),
          reason: item.reason,
        })),
        commandCollisions: diagnostics.commandCollisions,
        aliasCollisions: diagnostics.aliasCollisions,
      });
    }

    if (req.method === "POST" && p === "/api/plugins/toggle") {
      if (!requireAuth(req, res)) return;
      const body = await readBody(req, 64 * 1024);
      if (!body.name) return sendJson(res, 400, { ok: false, error: "Plugin name required." });
      return sendJson(res, 200, togglePlugin(String(body.name), Boolean(body.enabled)));
    }
    if (req.method === "POST" && p === "/api/plugins/favorite") {
      if (!requireAuth(req, res)) return;
      const body = await readBody(req, 64 * 1024);
      return sendJson(res, 200, toggleFavoritePlugin(String(body.name || ""), Boolean(body.favorite)));
    }
    if (req.method === "POST" && (p === "/api/plugins/bulk-toggle" || p === "/api/plugins/bulk-category")) {
      if (!requireAuth(req, res)) return;
      const body = await readBody(req, 64 * 1024);
      const resBulk = bulkToggleCategory(String(body.category || ""), Boolean(body.enabled));
      return sendJson(res, resBulk.ok ? 200 : 400, resBulk);
    }

    // Plugin audit & one-click presets
    if (req.method === "GET" && p === "/api/plugins/audit") {
      if (!requireAuth(req, res)) return;
      return sendJson(res, 200, auditPluginsStatic());
    }
    if (req.method === "GET" && p === "/api/plugins/presets") {
      if (!requireAuth(req, res)) return;
      return sendJson(res, 200, listPluginPresets());
    }
    if (req.method === "POST" && p === "/api/plugins/preset") {
      if (!requireAuth(req, res)) return;
      const body = await readBody(req, 64 * 1024);
      const result = applyPluginPreset(String(body.presetId || ""), listPlugins(), togglePlugin);
      if (result.ok) recordAudit("plugin_preset", `Menerapkan preset ${result.name}`, { ip });
      return sendJson(res, result.ok ? 200 : 400, result);
    }

    // Notifications
    if (req.method === "GET" && p === "/api/notifications") {
      if (!requireAuth(req, res)) return;
      return sendJson(res, 200, { ok: true, notifications: getNotifications() });
    }
    if (req.method === "POST" && p === "/api/notifications/read") {
      if (!requireAuth(req, res)) return;
      return sendJson(res, 200, markNotificationsRead());
    }

    // Accounts
    if (req.method === "GET" && p === "/api/accounts") {
      if (!requireAuth(req, res)) return;
      return sendJson(res, 200, listAccounts());
    }
    if (req.method === "POST" && (p === "/api/accounts" || p === "/api/accounts/create")) {
      if (!requireAuth(req, res)) return;
      const body = await readBody(req, 64 * 1024);
      return sendJson(res, 200, createAccount(body.label));
    }
    if (req.method === "POST" && p === "/api/accounts/active") {
      if (!requireAuth(req, res)) return;
      const body = await readBody(req, 64 * 1024);
      return sendJson(res, 200, setActiveAccount(body.id));
    }
    if (req.method === "POST" && p === "/api/accounts/rename") {
      if (!requireAuth(req, res)) return;
      const body = await readBody(req, 64 * 1024);
      return sendJson(res, 200, renameAccount(body.id, body.label));
    }
    if (req.method === "POST" && p === "/api/accounts/delete") {
      if (!requireAuth(req, res)) return;
      const body = await readBody(req, 64 * 1024);
      return sendJson(res, 200, await deleteAccount(body.id));
    }

    // Groups & Sewa
    if (req.method === "GET" && p === "/api/groups") {
      if (!requireAuth(req, res)) return;
      return sendJson(res, 200, await listGroups(url.searchParams.get("accountId") || ""));
    }
    if (req.method === "GET" && p === "/api/groups/managed") {
      if (!requireAuth(req, res)) return;
      return sendJson(res, 200, await listManagedGroups(url.searchParams.get("accountId") || ""));
    }
    if (req.method === "POST" && p === "/api/groups/update") {
      if (!requireAuth(req, res)) return;
      const body = await readBody(req, 64 * 1024);
      return sendJson(res, 200, await updateGroupConfig(body.jid, body));
    }
    if (req.method === "POST" && p === "/api/sewa") {
      if (!requireAuth(req, res)) return;
      const body = await readBody(req, 64 * 1024);
      return sendJson(res, 200, upsertSewaGroup(body.jid, body.name, body.days));
    }
    if (req.method === "POST" && p === "/api/sewa/remove") {
      if (!requireAuth(req, res)) return;
      const body = await readBody(req, 64 * 1024);
      return sendJson(res, 200, removeSewaGroup(body.jid));
    }

    // Users & DB
    if (req.method === "GET" && p === "/api/users") {
      if (!requireAuth(req, res)) return;
      return sendJson(res, 200, listUsers());
    }
    if (req.method === "POST" && p === "/api/users") {
      if (!requireAuth(req, res)) return;
      const body = await readBody(req, 64 * 1024);
      const out = upsertUserRecord(body);
      return sendJson(res, out.status || (out.ok ? 200 : 400), out);
    }
    if (req.method === "POST" && p === "/api/users/delete") {
      if (!requireAuth(req, res)) return;
      const body = await readBody(req, 64 * 1024);
      const out = deleteUserRecord(body.number);
      return sendJson(res, out.status || (out.ok ? 200 : 400), out);
    }
    if (req.method === "GET" && p === "/api/device/telemetry") {
      if (!requireAuth(req, res)) return;
      return sendJson(res, 200, { ok: true, telemetry: getDeviceTelemetry() });
    }
    if (req.method === "POST" && p === "/api/device/telemetry") {
      if (!requireAuthOrInternal(req, res)) return;
      const body = await readBody(req, 32 * 1024);
      const result = await reportDeviceTelemetry(body || {});
      return sendJson(res, 200, { ok: true, ...result });
    }
    if (req.method === "GET" && p === "/api/app/update-check") {
      if (!requireAuth(req, res)) return;
      const snap = getStatusSnapshot();
      const result = await checkLatestRelease({ currentVersion: snap.version || "1.0.0" });
      return sendJson(res, 200, result);
    }
    if (req.method === "GET" && p === "/api/database") {
      if (!requireAuth(req, res)) return;
      return sendJson(res, 200, getDatabaseOverview(url.searchParams.get("preview") || ""));
    }

    // Broadcast v2 (Spintax + Checkpoint)
    if (req.method === "GET" && (p === "/api/broadcast/state" || p === "/api/broadcast")) {
      if (!requireAuth(req, res)) return;
      return sendJson(res, 200, { ...getBroadcastState(), checkpoint: loadBroadcastCheckpoint() });
    }
    if (req.method === "POST" && p === "/api/broadcast/spintax-preview") {
      if (!requireAuth(req, res)) return;
      const body = await readBody(req, 64 * 1024);
      return sendJson(res, 200, previewSpintax(body.text || "", body.count || 4));
    }
    if (req.method === "POST" && p === "/api/broadcast/start") {
      if (!requireAuth(req, res)) return;
      const body = await readBody(req, 256 * 1024);
      const text = body.useSpintax !== false ? expandSpintax(body.text || "") : String(body.text || "");
      const r = startBroadcast({ ...body, text });
      if (r.ok) recordAudit("broadcast_start", `Target: ${r.total}`, { ip });
      return sendJson(res, r.ok ? 200 : 400, r);
    }
    if (req.method === "POST" && p === "/api/broadcast/control") {
      if (!requireAuth(req, res)) return;
      const body = await readBody(req, 64 * 1024);
      const action = String(body.action || "");
      if (action === "cancel") clearBroadcastCheckpoint();
      return sendJson(res, 200, controlBroadcast(action));
    }
    if (req.method === "POST" && p === "/api/broadcast/checkpoint/clear") {
      if (!requireAuth(req, res)) return;
      clearBroadcastCheckpoint();
      return sendJson(res, 200, { ok: true });
    }

    // Auto-reply
    if (req.method === "GET" && p === "/api/autoreply") {
      if (!requireAuth(req, res)) return;
      return sendJson(res, 200, listAutoReplies());
    }
    if (req.method === "POST" && (p === "/api/autoreply/upsert" || p === "/api/autoreply")) {
      if (!requireAuth(req, res)) return;
      const body = await readBody(req, 64 * 1024);
      const r = upsertAutoReply(body);
      return sendJson(res, r.ok ? 200 : 400, r);
    }
    if (req.method === "POST" && p === "/api/autoreply/toggle") {
      if (!requireAuth(req, res)) return;
      const body = await readBody(req, 64 * 1024);
      const r = toggleAutoReply(String(body.id || ""), Boolean(body.enabled));
      return sendJson(res, r.ok ? 200 : 400, r);
    }
    if (req.method === "POST" && p === "/api/autoreply/delete") {
      if (!requireAuth(req, res)) return;
      const body = await readBody(req, 64 * 1024);
      return sendJson(res, 200, deleteAutoReply(String(body.id || "")));
    }

    // Analytics & Diagnostics
    if (req.method === "GET" && p === "/api/analytics") {
      if (!requireAuth(req, res)) return;
      return sendJson(res, 200, getAnalyticsOverview());
    }
    if (req.method === "POST" && p === "/api/analytics/alerts") {
      if (!requireAuth(req, res)) return;
      const body = await readBody(req, 64 * 1024);
      return sendJson(res, 200, saveAlertRules(body));
    }
    if (req.method === "POST" && (p === "/api/analytics/clear-errors" || p === "/api/analytics/hotspots/clear")) {
      if (!requireAuth(req, res)) return;
      return sendJson(res, 200, clearErrorHotspots());
    }
    if (req.method === "GET" && (p === "/api/diagnostics" || p === "/api/android/diagnostics")) {
      if (!requireAuth(req, res)) return;
      return sendJson(res, 200, {
        ...getAndroidDiagnostics(),
        security: getSecurityStatus(),
        queue: getMediaQueueStatus(),
        cache: getCacheStats(),
      });
    }

    // Scheduler
    if (req.method === "GET" && p === "/api/scheduler") {
      if (!requireAuth(req, res)) return;
      return sendJson(res, 200, { ok: true, ...getSchedulerOverview() });
    }
    if (req.method === "POST" && (p === "/api/scheduler/add" || p === "/api/scheduler/task")) {
      if (!requireAuth(req, res)) return;
      const body = await readBody(req, 128 * 1024);
      const result = await addScheduledTask(body);
      return sendJson(res, result.ok ? 200 : 400, result);
    }
    if (req.method === "POST" && (p === "/api/scheduler/remove" || p === "/api/scheduler/task/remove")) {
      if (!requireAuth(req, res)) return;
      const body = await readBody(req, 64 * 1024);
      const result = removeScheduledTask(String(body.id || ""));
      return sendJson(res, result.ok ? 200 : 400, result);
    }
    if (req.method === "POST" && p === "/api/scheduler/toggle") {
      if (!requireAuth(req, res)) return;
      const body = await readBody(req, 64 * 1024);
      const result = toggleSchedulerJob(String(body.key || ""), Boolean(body.start));
      return sendJson(res, result.ok ? 200 : 400, result);
    }

    // WhatsApp lifecycle
    if (req.method === "POST" && (p === "/api/bot/start" || p === "/api/wa/start")) {
      if (!requireAuthOrInternal(req, res)) return;
      const body = await readBody(req, 64 * 1024);
      const status = await startWhatsApp({
        accountId: body.accountId || "",
        method: body.method === "qr" ? "qr" : "pairing",
        phoneNumber: body.phoneNumber || "",
        resetSession: Boolean(body.resetSession),
      });
      recordAudit("wa_start", `method=${body.method || "pairing"}`, { ip });
      return sendJson(res, status.status === "error" ? 400 : 200, { ok: status.status !== "error", status });
    }
    if (req.method === "POST" && (p === "/api/bot/stop" || p === "/api/wa/stop")) {
      if (!requireAuthOrInternal(req, res)) return;
      const body = await readBody(req, 64 * 1024).catch(() => ({}));
      const status = await stopWhatsApp(body.accountId || "");
      recordAudit("wa_stop", `account=${body.accountId || "active"}`, { ip });
      return sendJson(res, 200, { ok: true, status });
    }
    if (req.method === "POST" && (p === "/api/bot/restart" || p === "/api/wa/restart")) {
      if (!requireAuthOrInternal(req, res)) return;
      const body = await readBody(req, 64 * 1024).catch(() => ({}));
      const status = await restartWhatsApp(body.accountId || "", {
        method: body.method === "qr" ? "qr" : body.method === "pairing" ? "pairing" : undefined,
        phoneNumber: body.phoneNumber || "",
      });
      recordAudit("wa_restart", `account=${body.accountId || "active"}`, { ip });
      return sendJson(res, status.status === "error" ? 400 : 200, { ok: status.status !== "error", status });
    }
    if (req.method === "POST" && (p === "/api/bot/logout" || p === "/api/wa/logout")) {
      if (!requireAuth(req, res)) return;
      const body = await readBody(req, 64 * 1024).catch(() => ({}));
      const status = await logoutWhatsApp(body.accountId || "");
      recordAudit("wa_logout", `account=${body.accountId || "active"}`, { ip });
      return sendJson(res, 200, { ok: true, status });
    }

    // Settings
    if (req.method === "POST" && p === "/api/settings") {
      if (!requireAuth(req, res)) return;
      const body = await readBody(req, 128 * 1024);
      const status = updateSettings(body);
      recordAudit("settings_updated", `mode=${status.mode} prefix=${status.prefix}`, { ip });
      return sendJson(res, 200, { ok: true, status });
    }

    // Execute command (rate-limited + dangerous plugin guard + media queue)
    if (req.method === "POST" && (p === "/api/execute" || p === "/api/command/run")) {
      if (!requireAuth(req, res)) return;
      const body = await readBody(req, 15 * 1024 * 1024);
      const out = await runCommandSafe(req, body);
      return sendJson(res, out.status, out.body);
    }

    // Manual send / Inbox reply
    if (req.method === "POST" && (p === "/api/send" || p === "/api/wa/send" || p === "/api/inbox/reply")) {
      if (!requireAuth(req, res)) return;
      const body = await readBody(req, 256 * 1024);
      const result = await sendManualWhatsAppMessage(body.to || "", body.text || "", body.accountId || "");
      return sendJson(res, result.ok ? 200 : 400, result);
    }

    // Fallback Router & LRU Cache
    if (req.method === "GET" && p === "/api/fallback/status") {
      if (!requireAuth(req, res)) return;
      return sendJson(res, 200, getFallbackStatus());
    }
    if (req.method === "POST" && p === "/api/fallback/probe") {
      if (!requireAuth(req, res)) return;
      const result = await probeAllProviders();
      return sendJson(res, 200, result);
    }
    if (req.method === "POST" && p === "/api/fallback/reset") {
      if (!requireAuth(req, res)) return;
      const body = await readBody(req, 64 * 1024).catch(() => ({}));
      return sendJson(res, 200, resetProviderCircuit(body.group || "", body.name || ""));
    }
    if (req.method === "POST" && p === "/api/fallback/fetch") {
      if (!requireAuth(req, res)) return;
      const body = await readBody(req, 64 * 1024);
      const out = await fetchWithFallback(String(body.group || ""), body.params || {}, { skipCache: Boolean(body.skipCache) });
      return sendJson(res, out.ok ? 200 : 502, out);
    }
    if (req.method === "GET" && p === "/api/cache/stats") {
      if (!requireAuth(req, res)) return;
      return sendJson(res, 200, getCacheStats());
    }
    if (req.method === "POST" && p === "/api/cache/clear") {
      if (!requireAuth(req, res)) return;
      return sendJson(res, 200, clearResponseCache());
    }
    if (req.method === "GET" && p === "/api/queue/status") {
      if (!requireAuth(req, res)) return;
      return sendJson(res, 200, getMediaQueueStatus());
    }

    // Security, Audit, Anti-Spam, Webhooks
    if (req.method === "GET" && p === "/api/security/status") {
      if (!requireAuth(req, res)) return;
      return sendJson(res, 200, { ok: true, ...getSecurityStatus() });
    }
    if (req.method === "GET" && p === "/api/security/audit") {
      if (!requireAuth(req, res)) return;
      return sendJson(res, 200, { ok: true, entries: getAuditLog(url.searchParams.get("limit") || 60) });
    }
    if (req.method === "GET" && p === "/api/antispam/config") {
      if (!requireAuth(req, res)) return;
      return sendJson(res, 200, { ok: true, config: getAntiSpamConfig() });
    }
    if (req.method === "POST" && p === "/api/antispam/config") {
      if (!requireAuth(req, res)) return;
      const body = await readBody(req, 64 * 1024);
      return sendJson(res, 200, { ok: true, config: updateAntiSpamConfig(body) });
    }
    if (req.method === "POST" && p === "/api/antispam/test") {
      if (!requireAuth(req, res)) return;
      const body = await readBody(req, 64 * 1024);
      return sendJson(res, 200, { ok: true, ...classifyMessageRisk(body.text || "", body.sender || "") });
    }
    if (req.method === "GET" && p === "/api/webhooks") {
      if (!requireAuth(req, res)) return;
      return sendJson(res, 200, { ok: true, webhooks: listWebhooks() });
    }
    if (req.method === "POST" && p === "/api/webhooks/upsert") {
      if (!requireAuth(req, res)) return;
      const body = await readBody(req, 64 * 1024);
      const r = upsertWebhook(body);
      if (r.ok) recordAudit("webhook_upsert", `${r.webhook.name} (${r.webhook.type})`, { ip });
      return sendJson(res, r.ok ? 200 : 400, r);
    }
    if (req.method === "POST" && p === "/api/webhooks/delete") {
      if (!requireAuth(req, res)) return;
      const body = await readBody(req, 64 * 1024);
      return sendJson(res, 200, deleteWebhook(String(body.id || "")));
    }
    if (req.method === "POST" && p === "/api/webhooks/test") {
      if (!requireAuth(req, res)) return;
      const out = await dispatchWebhook("error", "Test Notifikasi Webhook", "Koneksi webhook dari CUYARA Studio aktif.");
      return sendJson(res, 200, out);
    }

    // Logs
    if (req.method === "GET" && p === "/api/logs") {
      if (!requireAuth(req, res)) return;
      if (url.searchParams.get("format") === "text") {
        const text = getLogsAsText();
        res.writeHead(200, {
          "Content-Type": "text/plain; charset=utf-8",
          "Content-Disposition": `attachment; filename="cuyara-logs-${Date.now()}.txt"`,
          ...SECURITY_HEADERS,
        });
        return res.end(text || "No logs recorded.");
      }
      return sendJson(res, 200, { ok: true, logs: getLogs() });
    }
    if (req.method === "GET" && p === "/api/logs/export") {
      if (!requireAuth(req, res)) return;
      const text = getLogsAsText();
      res.writeHead(200, {
        "Content-Type": "text/plain; charset=utf-8",
        "Content-Disposition": `attachment; filename="cuyara-logs-${Date.now()}.txt"`,
        ...SECURITY_HEADERS,
      });
      return res.end(text || "No logs recorded.");
    }
    if (req.method === "POST" && p === "/api/logs/clear") {
      if (!requireAuth(req, res)) return;
      clearLogs();
      return sendJson(res, 200, { ok: true });
    }

    // Backups (standard ZIP + AES-256-GCM encrypted backup)
    if (req.method === "GET" && p === "/api/backup/export") {
      if (!requireAuth(req, res)) return;
      const scopeParam = url.searchParams.get("scope") || "all";
      const scope = ["all", "database", "session"].includes(scopeParam) ? scopeParam : "all";
      const zipBuf = exportBackupZip(scope);
      recordAudit("backup_export", `scope=${scope}`, { ip });
      res.writeHead(200, {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="cuyara-backup-${scope}-${Date.now()}.zip"`,
        "Content-Length": zipBuf.length,
        ...SECURITY_HEADERS,
      });
      return res.end(zipBuf);
    }
    if (req.method === "POST" && p === "/api/backup/export-encrypted") {
      if (!requireAuth(req, res)) return;
      const body = await readBody(req, 64 * 1024);
      const scope = ["all", "database", "session"].includes(body.scope) ? body.scope : "all";
      const zipBuf = exportBackupZip(scope);
      const encBuf = encryptBufferAesGcm(zipBuf, body.passphrase || "");
      recordAudit("backup_export_encrypted", `scope=${scope}`, { ip });
      res.writeHead(200, {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": `attachment; filename="cuyara-backup-${scope}-${Date.now()}.cyrbak"`,
        "Content-Length": encBuf.length,
        ...SECURITY_HEADERS,
      });
      return res.end(encBuf);
    }
    if (req.method === "POST" && p === "/api/backup/restore") {
      if (!requireAuth(req, res)) return;
      const rawBuf = await readBodyBuffer(req, 50 * 1024 * 1024);
      let zipBuf = rawBuf;
      const ct = String(req.headers["content-type"] || "");
      if (ct.includes("application/json")) {
        const parsed = JSON.parse(rawBuf.toString("utf8"));
        const raw = String(parsed.dataBase64 || "").replace(/^data:[^;]+;base64,/, "");
        zipBuf = Buffer.from(raw, "base64");
        if (isEncryptedBackup(zipBuf)) {
          zipBuf = decryptBufferAesGcm(zipBuf, parsed.passphrase || "");
        }
      }
      const result = restoreBackupZip(zipBuf);
      if (result.ok) recordAudit("backup_restore", `restored=${result.restored}`, { ip });
      return sendJson(res, result.ok ? 200 : 400, result);
    }

    if (req.method === "GET" && p === "/api/messages") {
      if (!requireAuth(req, res)) return;
      return sendJson(res, 200, { ok: true, messages: getRecentMessages() });
    }
    if (req.method === "GET" && p === "/api/history") {
      if (!requireAuth(req, res)) return;
      return sendJson(res, 200, { ok: true, history: getCommandHistory() });
    }

    if ((req.method === "GET" || req.method === "HEAD") && !p.startsWith("/api/")) {
      const headOnly = req.method === "HEAD";
      const target = p === "/" ? "index.html" : p.slice(1);
      if (serveStatic(res, target, headOnly)) return;
      if (serveStatic(res, "index.html", headOnly)) return;
    }

    sendJson(res, 404, { ok: false, error: "Not found" });
  } catch (err) {
    sendJson(res, 500, { ok: false, error: err?.message || "Internal server error" });
  }
});

// Graceful shutdown
function handleShutdown(sig) {
  console.log(`\n[shutdown] Received ${sig}, closing server safely...`);
  flushDatabase();
  stopWhatsApp().catch(() => {}).finally(() => {
    server.close(() => {
      process.exit(0);
    });
  });
  setTimeout(() => process.exit(0), 3000).unref();
}
process.on("SIGINT", () => handleShutdown("SIGINT"));
process.on("SIGTERM", () => handleShutdown("SIGTERM"));
process.on("unhandledRejection", (reason) => console.error("[unhandledRejection]", reason));
process.on("uncaughtException", (err) => {
  const ignored = ["ECONNRESET", "EPIPE", "ETIMEDOUT", "ENOTFOUND", "ECONNREFUSED"];
  if (ignored.includes(err?.code)) return;
  console.error("[uncaughtException]", err?.message || err);
});

server.listen(PORT, HOST, () => {
  console.log(`CUYARA Bot Studio listening on http://${HOST}:${PORT}`);
  bootRuntime().catch((err) => {
    console.error("Boot error:", err?.message || err);
  });
});
