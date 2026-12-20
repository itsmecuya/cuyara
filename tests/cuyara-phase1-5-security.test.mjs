/**
 * CUYARA Pro — Phase 1.5 End-to-End HTTP Internal IPC Security Validation
 *
 * Spawns isolated server.js subprocesses bound to CUYARA_HOST=127.0.0.1 with
 * isolated temporary CUYARA_DB_DIR and CUYARA_STORAGE_DIR (never touches real
 * session/, storage/, or database/).
 *
 * Validates all 7 required scenarios + unconfigured token behavior + secret
 * leakage across API responses, diagnostics, logs, and query/cookie attempts.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";

const APP_DIR = path.resolve(".");
const SERVER_ENTRY = path.join(APP_DIR, "server.js");

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const addr = srv.address();
      const port = addr.port;
      srv.close(() => resolve(port));
    });
  });
}

async function waitForHealth(baseUrl, timeoutMs = 25000) {
  const deadline = Date.now() + timeoutMs;
  let lastErr;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${baseUrl}/api/health`);
      if (res.ok) return;
      lastErr = new Error(`HTTP ${res.status}`);
    } catch (err) {
      lastErr = err;
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Server failed to become healthy: ${lastErr?.message}`);
}

async function waitForRuntimeReady(baseUrl, headers = {}, timeoutMs = 25000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${baseUrl}/api/status`, { headers });
      if (res.ok) {
        const body = await res.json();
        if (body && body.pluginCount > 0) return body;
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error("Runtime did not finish booting plugins within timeout");
}

async function startIsolatedServer({ internalToken = undefined } = {}) {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "cuyara-p15-sec-"));
  const dbDir = path.join(tmpRoot, "database");
  const storageDir = path.join(tmpRoot, "storage");
  fs.mkdirSync(dbDir, { recursive: true });
  fs.mkdirSync(storageDir, { recursive: true });

  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  let combinedLogs = "";

  const env = {
    ...process.env,
    PORT: String(port),
    CUYARA_HOST: "127.0.0.1",
    CUYARA_APP_DIR: APP_DIR,
    CUYARA_DB_DIR: dbDir,
    CUYARA_STORAGE_DIR: storageDir,
    CUYARA_DISABLE_SHARP: "1",
    CUYARA_DISABLE_FFMPEG: "1",
  };
  if (internalToken === undefined) {
    delete env.CUYARA_INTERNAL_TOKEN;
  } else {
    env.CUYARA_INTERNAL_TOKEN = internalToken;
  }

  const child = spawn(process.execPath, [SERVER_ENTRY], {
    cwd: APP_DIR,
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.on("data", (d) => { combinedLogs += d.toString("utf8"); });
  child.stderr.on("data", (d) => { combinedLogs += d.toString("utf8"); });

  try {
    await waitForHealth(baseUrl);
    // Wait briefly for bootRuntime() to initialize LowDB & plugins
    await waitForRuntimeReady(
      baseUrl,
      internalToken && internalToken.length >= 16
        ? { "x-cuyara-internal-token": internalToken }
        : {},
    );
  } catch (error) {
    if (child.exitCode === null) {
      child.kill("SIGTERM");
      await new Promise((resolve) => {
        const timer = setTimeout(() => {
          try { child.kill("SIGKILL"); } catch {}
          resolve();
        }, 4000);
        child.once("exit", () => { clearTimeout(timer); resolve(); });
      });
    }
    try { fs.rmSync(tmpRoot, { recursive: true, force: true }); } catch {}
    const logs = combinedLogs.slice(-12000);
    throw new Error(
      `Isolated server startup failed (exitCode=${child.exitCode}, signal=${child.signalCode}): ${error?.message || error}\\n--- server logs (tail) ---\\n${logs}`,
      { cause: error },
    );
  }

  async function stop() {
    if (child.exitCode === null) {
      child.kill("SIGTERM");
      await new Promise((resolve) => {
        const timer = setTimeout(() => {
          try { child.kill("SIGKILL"); } catch {}
          resolve();
        }, 4000);
        child.once("exit", () => { clearTimeout(timer); resolve(); });
      });
    }
    try { fs.rmSync(tmpRoot, { recursive: true, force: true }); } catch {}
  }

  return { baseUrl, port, dbDir, storageDir, getLogs: () => combinedLogs, stop };
}

test("Phase 1.5 HTTP IPC security E2E — all 7 scenarios + leakage checks (PIN enabled, token configured)", async () => {
  const secretToken = crypto.randomBytes(32).toString("hex");
  const wrongToken = crypto.randomBytes(32).toString("hex");
  const testPin = "246810";

  const srv = await startIsolatedServer({ internalToken: secretToken });
  try {
    // Enable Studio PIN on fresh isolated database
    const setPinRes = await fetch(`${srv.baseUrl}/api/auth/pin`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ newPin: testPin }),
    });
    assert.equal(setPinRes.status, 200, "Setting initial Studio PIN should succeed");
    const setPinBody = await setPinRes.json();
    assert.equal(setPinBody.ok, true);
    assert.equal(setPinBody.pinEnabled, true);

    // Confirm PIN is enforced
    const authStateRes = await fetch(`${srv.baseUrl}/api/auth/state`);
    assert.equal(authStateRes.status, 200);
    const authState = await authStateRes.json();
    assert.equal(authState.pinEnabled, true);
    assert.equal(authState.authenticated, false);

    // 1. Internal request with CORRECT token (allowlisted operational routes)
    const s1Status = await fetch(`${srv.baseUrl}/api/status`, {
      headers: { "x-cuyara-internal-token": secretToken },
    });
    assert.equal(s1Status.status, 200, "Scenario 1: GET /api/status with valid token must be 200");
    const s1StatusText = await s1Status.text();
    assert.equal(s1StatusText.includes(secretToken), false, "Secret token must never appear in /api/status response");

    const s1Telemetry = await fetch(`${srv.baseUrl}/api/device/telemetry`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-cuyara-internal-token": secretToken,
      },
      body: JSON.stringify({ batteryLevel: 88, isCharging: true, networkType: "wifi" }),
    });
    assert.equal(s1Telemetry.status, 200, "Scenario 1: POST /api/device/telemetry with valid token must be 200");

    // Verify POST /api/bot/stop is allowlisted for internal token (safe: no WA pairing started)
    const s1Stop = await fetch(`${srv.baseUrl}/api/bot/stop`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-cuyara-internal-token": secretToken,
      },
      body: JSON.stringify({}),
    });
    assert.equal(s1Stop.status, 200, "Scenario 1: POST /api/bot/stop with valid token must be 200");

    // 2. Internal request with WRONG token
    const s2Status = await fetch(`${srv.baseUrl}/api/status`, {
      headers: { "x-cuyara-internal-token": wrongToken },
    });
    assert.equal(s2Status.status, 401, "Scenario 2: GET /api/status with wrong token must be 401");

    const s2Telemetry = await fetch(`${srv.baseUrl}/api/device/telemetry`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-cuyara-internal-token": wrongToken,
      },
      body: JSON.stringify({ batteryLevel: 10 }),
    });
    assert.equal(s2Telemetry.status, 401, "Scenario 2: POST /api/device/telemetry with wrong token must be 401");

    const s2Stop = await fetch(`${srv.baseUrl}/api/bot/stop`, {
      method: "POST",
      headers: { "x-cuyara-internal-token": wrongToken },
    });
    assert.equal(s2Stop.status, 401, "Scenario 2: POST /api/bot/stop with wrong token must be 401");

    // 3. Request with NO token
    const s3Status = await fetch(`${srv.baseUrl}/api/status`);
    assert.equal(s3Status.status, 401, "Scenario 3: GET /api/status without token must be 401");

    const s3Stop = await fetch(`${srv.baseUrl}/api/bot/stop`, { method: "POST" });
    assert.equal(s3Stop.status, 401, "Scenario 3: POST /api/bot/stop without token must be 401");

    // Verify token in query string or cookie is REJECTED
    const s3Query = await fetch(`${srv.baseUrl}/api/status?token=${secretToken}&x-cuyara-internal-token=${secretToken}`);
    assert.equal(s3Query.status, 401, "Internal token in query string must be rejected with 401");

    const s3Cookie = await fetch(`${srv.baseUrl}/api/status`, {
      headers: { Cookie: `x-cuyara-internal-token=${secretToken}; studio_token=${secretToken}` },
    });
    assert.equal(s3Cookie.status, 401, "Internal token in cookie must be rejected with 401");

    // 4. Request with EMPTY token
    const s4Status = await fetch(`${srv.baseUrl}/api/status`, {
      headers: { "x-cuyara-internal-token": "" },
    });
    assert.equal(s4Status.status, 401, "Scenario 4: GET /api/status with empty token must be 401");

    const s4Space = await fetch(`${srv.baseUrl}/api/status`, {
      headers: { "x-cuyara-internal-token": "   " },
    });
    assert.equal(s4Space.status, 401, "Scenario 4: GET /api/status with whitespace token must be 401");

    // 5. User request with CORRECT Studio PIN
    const unlockRes = await fetch(`${srv.baseUrl}/api/auth/unlock`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin: testPin }),
    });
    assert.equal(unlockRes.status, 200, "Scenario 5: Unlock with correct PIN must be 200");
    const unlockBody = await unlockRes.json();
    assert.equal(unlockBody.ok, true);
    assert.ok(unlockBody.token);
    const pinToken = unlockBody.token;

    const s5Diag = await fetch(`${srv.baseUrl}/api/android/diagnostics`, {
      headers: { Authorization: `Bearer ${pinToken}` },
    });
    assert.equal(s5Diag.status, 200, "Scenario 5: PIN-authenticated GET /api/android/diagnostics must be 200");
    const s5DiagText = await s5Diag.text();
    assert.equal(s5DiagText.includes(secretToken), false, "Secret token must never appear in /api/android/diagnostics");
    const s5DiagJson = JSON.parse(s5DiagText);
    assert.equal(s5DiagJson.runtimePaths.host, "127.0.0.1");
    assert.equal(s5DiagJson.runtimePaths.internalAuthConfigured, true);

    const s5Logs = await fetch(`${srv.baseUrl}/api/logs`, {
      headers: { Authorization: `Bearer ${pinToken}` },
    });
    assert.equal(s5Logs.status, 200);
    const s5LogsText = await s5Logs.text();
    assert.equal(s5LogsText.includes(secretToken), false, "Secret token must never appear in /api/logs");

    // 6. User request WITHOUT authentication
    const s6Users = await fetch(`${srv.baseUrl}/api/users`);
    assert.equal(s6Users.status, 401, "Scenario 6: Unauthenticated GET /api/users must be 401");
    const s6Plugins = await fetch(`${srv.baseUrl}/api/plugins`);
    assert.equal(s6Plugins.status, 401, "Scenario 6: Unauthenticated GET /api/plugins must be 401");
    const s6Diag = await fetch(`${srv.baseUrl}/api/android/diagnostics`);
    assert.equal(s6Diag.status, 401, "Scenario 6: Unauthenticated GET /api/android/diagnostics must be 401");

    // 7. Request with VALID internal token to NON-ALLOWLISTED endpoints
    const nonAllowlisted = [
      ["GET", "/api/users"],
      ["GET", "/api/plugins"],
      ["GET", "/api/android/diagnostics"],
      ["GET", "/api/logs"],
      ["GET", "/api/database"],
      ["GET", "/api/security/status"],
      ["GET", "/api/security/audit"],
      ["GET", "/api/backup/export"],
      ["GET", "/api/device/telemetry"],
      ["POST", "/api/settings"],
      ["POST", "/api/execute"],
      ["POST", "/api/bot/logout"],
      ["POST", "/api/users/delete"],
    ];
    for (const [method, route] of nonAllowlisted) {
      const r = await fetch(`${srv.baseUrl}${route}`, {
        method,
        headers: {
          "x-cuyara-internal-token": secretToken,
          ...(method === "POST" ? { "Content-Type": "application/json" } : {}),
        },
        ...(method === "POST" ? { body: JSON.stringify({}) } : {}),
      });
      assert.equal(
        r.status,
        401,
        `Scenario 7: Internal token must be rejected on non-allowlisted ${method} ${route} (got ${r.status})`,
      );
    }

    // Confirm frontend index.html does not contain token
    const htmlRes = await fetch(`${srv.baseUrl}/`);
    assert.equal(htmlRes.status, 200);
    const htmlText = await htmlRes.text();
    assert.equal(htmlText.includes(secretToken), false, "Secret token must never appear in HTML");

    // Confirm stdout/stderr logs never contain token
    assert.equal(srv.getLogs().includes(secretToken), false, "Secret token must never appear in server stdout/stderr logs");
  } finally {
    await srv.stop();
  }
});

test("Phase 1.5 HTTP IPC security E2E — unset CUYARA_INTERNAL_TOKEN cannot bypass Studio PIN", async () => {
  const testPin = "135790";
  const srv = await startIsolatedServer({ internalToken: undefined });
  try {
    const setPinRes = await fetch(`${srv.baseUrl}/api/auth/pin`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ newPin: testPin }),
    });
    assert.equal(setPinRes.status, 200);

    const guessedTokens = [
      "",
      "dev",
      "default",
      "cuyara-internal-token",
      "0000000000000000",
      "1234567890123456",
      "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    ];
    for (const candidate of guessedTokens) {
      const r = await fetch(`${srv.baseUrl}/api/status`, {
        headers: { "x-cuyara-internal-token": candidate },
      });
      assert.equal(r.status, 401, `Unconfigured token must reject candidate "${candidate}" with 401`);
    }

    const unlockRes = await fetch(`${srv.baseUrl}/api/auth/unlock`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin: testPin }),
    });
    assert.equal(unlockRes.status, 200);
    const { token } = await unlockRes.json();

    const diagRes = await fetch(`${srv.baseUrl}/api/android/diagnostics`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(diagRes.status, 200);
    const diag = await diagRes.json();
    assert.equal(diag.runtimePaths.internalAuthConfigured, false);
  } finally {
    await srv.stop();
  }
});
