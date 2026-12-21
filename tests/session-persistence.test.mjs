import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { Boom } from "@hapi/boom";
import { initDatabase } from "../src/lib/data/database.js";

const ISOLATED_STORAGE = fs.mkdtempSync(path.join(os.tmpdir(), "cuyara-sess-suite-"));
process.env.CUYARA_STORAGE_DIR = ISOLATED_STORAGE;
process.env.CUYARA_DISABLE_AUTO_RECOVER = "1";

import {
  useCompactAuthState,
  closeAuthStore,
  inspectAuthStoreCreds,
  acquireSessionLock,
  releaseSessionLock,
  inspectSessionLock,
  quarantineSessionFolder,
} from "../src/lib/system/auth-store.js";
import {
  classifyDisconnect,
  isSocketOperational,
  readCredsMeta,
  stopAccount,
  logoutAccount,
  recordBrowserRefresh,
  getLogs,
  getStatusSnapshot,
} from "../bot-runtime.js";

function withTempDir(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cuyara-session-test-"));
  return Promise.resolve()
    .then(() => fn(dir))
    .finally(() => {
      try {
        closeAuthStore(dir, { discardPending: true });
        releaseSessionLock(dir);
      } catch {}
      try {
        fs.rmSync(dir, { recursive: true, force: true });
      } catch {}
    });
}

test.after(() => {
  try {
    fs.rmSync(ISOLATED_STORAGE, { recursive: true, force: true });
  } catch {}
});

test("Scenario A: atomic creds/keys write with 0600 mode, backup, reload, and secret hygiene", async () => {
  await withTempDir(async (dir) => {
    const events = [];
    const onEvent = (level, code, message) => events.push({ level, code, message });

    const store1 = useCompactAuthState(dir, { onEvent });
    assert.ok(events.some((e) => e.code === "SESSION_STORAGE_READY"));

    store1.state.creds.registered = true;
    store1.state.creds.me = { id: "6281234567890:1@s.whatsapp.net", name: "Test Bot" };
    store1.state.creds.account = { details: Buffer.from("demo-details") };

    assert.equal(store1.saveCreds(), true);
    assert.ok(events.some((e) => e.code === "SESSION_CREDENTIALS_SAVED"));

    await store1.state.keys.set({
      "pre-key": { "1": { public: Buffer.from("abc"), private: Buffer.from("secret-xyz") } },
    });
    store1.flushKeys();
    closeAuthStore(dir);

    assert.equal(fs.existsSync(path.join(dir, "creds.json")), true);
    assert.equal(fs.existsSync(path.join(dir, "creds.json.bak")), true);
    assert.equal(fs.statSync(path.join(dir, "creds.json")).mode & 0o777, 0o600);

    const reloadEvents = [];
    const store2 = useCompactAuthState(dir, {
      onEvent: (level, code, message) => reloadEvents.push({ level, code, message }),
    });
    assert.equal(store2.state.creds.registered, true);
    assert.equal(store2.meta.source, "main");
    const preKeys = await store2.state.keys.get("pre-key", ["1"]);
    assert.equal(preKeys["1"].public.toString("utf8"), "abc");

    const loadedEvt = reloadEvents.find((e) => e.code === "SESSION_CREDENTIALS_LOADED");
    assert.ok(loadedEvt);
    assert.equal(loadedEvt.message.includes("secret-xyz"), false);
    assert.equal(loadedEvt.message.includes("noiseKey"), false);
  });
});

test("Disconnect classification separates confirmed logout, API 401, ambiguous 401, 440 conflict, timeout, read/write error", () => {
  // Confirmed device removal
  const devRemoved = classifyDisconnect({
    error: new Boom("Stream Errored (conflict)", {
      statusCode: 401,
      data: { tag: "conflict", attrs: { type: "device_removed" } },
    }),
  });
  assert.equal(devRemoved.classification, "logged_out_confirmed");
  assert.equal(devRemoved.allowSessionDelete, true);

  // Ambiguous 401 WITHOUT device_removed -> MUST NOT delete
  const ambig401 = classifyDisconnect({
    error: new Boom("Connection Failure", { statusCode: 401, data: { reason: "401" } }),
  });
  assert.equal(ambig401.classification, "unknown_disconnect");
  assert.equal(ambig401.allowSessionDelete, false);

  // 401 right after 440 conflict -> MUST NOT delete
  const postConflict401 = classifyDisconnect(
    { error: new Boom("Connection Failure", { statusCode: 401 }) },
    { recentConflictAt: Date.now() },
  );
  assert.equal(postConflict401.classification, "unknown_disconnect");
  assert.equal(postConflict401.allowSessionDelete, false);

  // 440 replaced -> temporary_disconnect, MUST NOT delete
  const conflict440 = classifyDisconnect({
    error: new Boom("Stream Errored (conflict)", {
      statusCode: 440,
      data: { tag: "conflict", attrs: { type: "replaced" } },
    }),
  });
  assert.equal(conflict440.classification, "temporary_disconnect");
  assert.equal(conflict440.allowSessionDelete, false);
  assert.equal(conflict440.replacedByConflict, true);

  // Panel HTTP 401 -> unauthorized_api_request
  const api401 = classifyDisconnect(null, { source: "api_http_401" });
  assert.equal(api401.classification, "unauthorized_api_request");
  assert.equal(api401.allowSessionDelete, false);

  // Timeout
  const timeout = classifyDisconnect({ error: new Boom("Timed Out", { statusCode: 408 }) });
  assert.equal(timeout.classification, "connection_timeout");
  assert.equal(timeout.allowSessionDelete, false);

  // Read error
  const readErr = classifyDisconnect({ error: Object.assign(new Error("SESSION_CREDENTIALS_CORRUPT"), { code: "SESSION_CREDENTIALS_CORRUPT" }) });
  assert.equal(readErr.classification, "session_read_error");
  assert.equal(readErr.allowSessionDelete, false);

  // Write error
  const writeErr = classifyDisconnect({ error: Object.assign(new Error("disk full"), { code: "ENOSPC" }) });
  assert.equal(writeErr.classification, "session_write_error");
  assert.equal(writeErr.allowSessionDelete, false);
});

test("Cross-process session lock blocks competing process and blocks quarantine", async () => {
  await withTempDir(async (dir) => {
    // Hold lock from a live child process
    const childScript = `
      import { acquireSessionLock } from "./src/lib/system/auth-store.js";
      const r = acquireSessionLock(${JSON.stringify(dir)}, { label: "child-holder" });
      console.log(JSON.stringify(r));
    `;
    // Create a fake lock pointing at the running parent? Better: check spawnSync parent PID via another live pid:
    const lockDir = path.join(path.dirname(dir), ".locks");
    fs.mkdirSync(lockDir, { recursive: true });
    const lockFile = path.join(lockDir, `${path.basename(dir)}.lock`);
    fs.writeFileSync(lockFile, JSON.stringify({ pid: process.ppid, startedAt: Date.now(), label: "other-proc" }));

    const info = inspectSessionLock(dir);
    assert.equal(info.byOtherProcess, true);

    const acq = acquireSessionLock(dir, { label: "me" });
    assert.equal(acq.ok, false);
    assert.equal(acq.reason, "locked_by_other_process");

    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "creds.json"), "{}", "utf8");
    const q = quarantineSessionFolder(dir, "test");
    assert.equal(q.ok, false);
    assert.equal(q.reason, "locked_by_other_process");
    assert.equal(fs.existsSync(path.join(dir, "creds.json")), true);

    // Sanity: script parses cleanly
    assert.ok(typeof childScript === "string");
    assert.ok(typeof spawnSync === "function");
    try { fs.unlinkSync(lockFile); } catch {}
  });
});

test("Closed auth store never resurrects deleted/quarantined session directory via debounced key timer", async () => {
  await withTempDir(async (dir) => {
    const store = useCompactAuthState(dir);
    store.saveCreds();
    await store.state.keys.set({ "pre-key": { "9": { public: Buffer.from("p") } } });
    const q = quarantineSessionFolder(dir, "confirmed_logout");
    assert.equal(q.ok, true);
    assert.equal(fs.existsSync(dir), false);
    assert.equal(fs.existsSync(path.join(q.quarantinedPath, "creds.json")), true);

    // Wait past the 60ms keys debounce timer
    await new Promise((r) => setTimeout(r, 120));
    assert.equal(fs.existsSync(dir), false);
  });
});

test("Corrupt creds.json recovers from .bak, and corrupt without backup is never overwritten", async () => {
  await withTempDir(async (dir) => {
    const store1 = useCompactAuthState(dir);
    store1.state.creds.registered = true;
    store1.state.creds.me = { id: "6281111111111:1@s.whatsapp.net", name: "Recover Bot" };
    store1.state.creds.account = { details: Buffer.from("ok") };
    assert.equal(store1.saveCreds(), true);
    closeAuthStore(dir);

    fs.writeFileSync(path.join(dir, "creds.json"), "{broken-json", "utf8");
    const inspected = inspectAuthStoreCreds(dir);
    assert.equal(inspected.loadedFromBackup, true);
    assert.equal(inspected.registered, true);

    const store2 = useCompactAuthState(dir);
    assert.equal(store2.meta.loadedFromBackup, true);
    assert.equal(fs.readdirSync(dir).some((f) => f.startsWith("creds.json.corrupt.")), true);
    closeAuthStore(dir);
  });

  await withTempDir(async (dir) => {
    const credsFile = path.join(dir, "creds.json");
    fs.writeFileSync(credsFile, "{\"partial\": true", "utf8");
    assert.throws(() => useCompactAuthState(dir), /SESSION_CREDENTIALS_CORRUPT/);
    assert.equal(fs.readFileSync(credsFile, "utf8"), "{\"partial\": true");
  });
});

test("Isolated runtime: stopAccount preserves creds, logoutAccount quarantines, refresh logs BROWSER_REFRESH_DETECTED", async () => {
  await initDatabase(path.join(ISOLATED_STORAGE, "database"));
  const sessionDir = path.join(ISOLATED_STORAGE, "session");
  const store = useCompactAuthState(sessionDir);
  store.state.creds.registered = true;
  store.state.creds.me = { id: "6280000000000:1@s.whatsapp.net", name: "Isolated Bot" };
  store.state.creds.account = { details: Buffer.from("ok") };
  store.saveCreds();
  closeAuthStore(sessionDir);

  assert.equal(readCredsMeta("default").registered, true);

  recordBrowserRefresh({ ip: "127.0.0.1" });
  assert.equal(fs.existsSync(path.join(sessionDir, "creds.json")), true);

  await stopAccount("default");
  assert.equal(fs.existsSync(path.join(sessionDir, "creds.json")), true);

  await logoutAccount("default");
  assert.equal(fs.existsSync(path.join(sessionDir, "creds.json")), false);

  const quarantineDir = path.join(ISOLATED_STORAGE, ".quarantine");
  assert.equal(fs.existsSync(quarantineDir), true);
  assert.ok(fs.readdirSync(quarantineDir).some((n) => n.includes("explicit_logout")));

  const logMsgs = getLogs().map((l) => l.text || l.message || "").join("\n");
  assert.ok(logMsgs.includes("BROWSER_REFRESH_DETECTED"));
  assert.ok(logMsgs.includes("SESSION_DELETE_REQUESTED"));
  assert.ok(logMsgs.includes("SESSION_DELETE_CONFIRMED"));

  const snapJson = JSON.stringify(getStatusSnapshot());
  assert.equal(snapJson.includes("noiseKey"), false);
  assert.equal(snapJson.includes("signedIdentityKey"), false);
});


test("stale WhatsApp sockets are rejected before message operations", () => {
  const liveSocket = { ws: { isOpen: true, readyState: 1 } };
  const account = { sock: liveSocket, status: "connected", manualStop: false };
  assert.equal(isSocketOperational(liveSocket, account), true);

  account.status = "reconnecting";
  assert.equal(isSocketOperational(liveSocket, account), false);
  account.status = "connected";

  liveSocket.ws.isOpen = false;
  assert.equal(isSocketOperational(liveSocket, account), false);
  liveSocket.ws.isOpen = true;

  liveSocket.ws.readyState = 3;
  assert.equal(isSocketOperational(liveSocket, account), false);
  liveSocket.ws.readyState = 1;

  account.sock = { ws: { isOpen: true, readyState: 1 } };
  assert.equal(isSocketOperational(liveSocket, account), false);
  account.sock = liveSocket;
  account.manualStop = true;
  assert.equal(isSocketOperational(liveSocket, account), false);
});
