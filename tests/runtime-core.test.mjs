import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const TEST_STORAGE_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "cuyara-runtime-test-"));
process.env.CUYARA_STORAGE_DIR = TEST_STORAGE_DIR;
process.env.CUYARA_DISABLE_AUTO_RECOVER = "1";

import {
  bootRuntime,
  getStatusSnapshot,
  startWhatsApp,
  stopWhatsApp,
  restartWhatsApp,
  executeCommandFromApp,
  flushDatabase,
  togglePlugin,
  bulkToggleCategory,
  listPlugins,
} from "../bot-runtime.js";
import * as connection from "../src/connection.js";
import {
  messageHandler,
  parseCommandText,
  getPrefixSettings,
  isDuplicateMessage,
} from "../src/handler.js";
import {
  getPlugin,
  getAllPlugins,
  disablePlugin,
  enablePlugin,
  isPluginEnabled,
  getPluginLoadDiagnostics,
  pluginStore,
} from "../src/lib/core/plugins.js";
import { getDatabase } from "../src/lib/data/database.js";
import {
  checkLoginLockout,
  recordLoginFailure,
  clearLoginFailure,
  isSameOriginAllowed,
  encryptBufferAesGcm,
  decryptBufferAesGcm,
  isEncryptedBackup,
} from "../src/lib/system/security-guard.js";

test.before(async () => {
  await bootRuntime();
});

test.after(async () => {
  await stopWhatsApp();
  flushDatabase();
  try {
    fs.rmSync(TEST_STORAGE_DIR, { recursive: true, force: true });
  } catch {}
});

test("unified connection exports full lifecycle", () => {
  assert.equal(typeof connection.startConnection, "function");
  assert.equal(typeof connection.stopConnection, "function");
  assert.equal(typeof connection.restartConnection, "function");
  assert.equal(typeof connection.getSocket, "function");
  assert.equal(typeof connection.setSocket, "function");
});

test("plugin registry loads original CUYARA plugins across categories", () => {
  const status = getStatusSnapshot();
  assert.ok(status.pluginCount > 1000, `Expected >1000 plugins, got ${status.pluginCount}`);
  assert.ok(status.categoryCount >= 30, `Expected >=30 categories, got ${status.categoryCount}`);
  assert.ok(getAllPlugins().length === status.pluginCount);
  assert.ok(getPlugin("menu"), "Expected .menu plugin to load");
  assert.ok(getPlugin("ping"), "Expected .ping plugin to load");
  assert.ok(getPlugin("bmi"), "Expected .bmi plugin to load");
  assert.ok(getPlugin("uuidgen"), "Expected .uuidgen plugin to load");
});

test("all bundled plugins remain enabled and cannot be disabled", () => {
  const plugins = getAllPlugins();
  assert.ok(plugins.length >= 1200, `Expected >=1200 plugin modules, got ${plugins.length}`);
  assert.ok(plugins.every((plugin) => plugin?.config?.isEnabled === true));
  assert.ok(plugins.every((plugin) =>
    plugin?.config?.runtimeCommand &&
    pluginStore.commands.get(plugin.config.runtimeCommand) === plugin
  ), "Every discovered plugin must have a callable runtime command.");
  assert.equal(disablePlugin("menu"), false);
  assert.equal(isPluginEnabled("menu"), true);
  assert.equal(enablePlugin("menu"), true);
  assert.equal(togglePlugin("menu", false).ok, false);
  assert.equal(isPluginEnabled("menu"), true);
  const listed = listPlugins();
  assert.ok(listed.length >= 1200);
  assert.ok(listed.every((plugin) => plugin.isEnabled === true));
  assert.equal(new Set(listed.map((plugin) => plugin.commandName)).size, listed.length);
  assert.ok(listed.every((plugin) => plugin.commandName && plugin.usage.startsWith(".")));
  const diagnostics = getPluginLoadDiagnostics();
  assert.equal(diagnostics.scannedFiles, diagnostics.loadedFiles + diagnostics.failedFiles.length);
  assert.ok(diagnostics.scannedFiles >= 1200);
});

test("category bulk actions cannot disable any plugin", () => {
  const result = bulkToggleCategory("maker", false);
  assert.equal(result.ok, false);
  assert.equal(result.enabled, true);
  assert.ok(getAllPlugins().every((plugin) => plugin.config.isEnabled === true));
});

test("prefix and command parser handles standard prefixes and no-prefix", () => {
  const cfg = { primary: ".", prefixes: [".", "!", "#"], noPrefix: false, caseSensitive: false };
  const parsed = parseCommandText(".BMI 68 175", cfg);
  assert.equal(parsed.matched, true);
  assert.equal(parsed.usedPrefix, ".");
  assert.equal(parsed.cmdName, "bmi");
  assert.deepEqual(parsed.args, ["68", "175"]);
  assert.equal(parsed.text, "68 175");

  const nonCmd = parseCommandText("halo semua", cfg);
  assert.equal(nonCmd.matched, false);

  const npCfg = { ...cfg, noPrefix: true };
  const npParsed = parseCommandText("uuidgen 2", npCfg);
  assert.equal(npParsed.matched, true);
  assert.equal(npParsed.usedPrefix, "");
  assert.equal(npParsed.cmdName, "uuidgen");

  const liveCfg = getPrefixSettings(getDatabase());
  assert.ok(Array.isArray(liveCfg.prefixes) && liveCfg.prefixes.length >= 1);
});

test("message deduplication rejects duplicate remoteJid+id within TTL", () => {
  const sample = { key: { remoteJid: "test@s.whatsapp.net", id: `dedup-${Date.now()}` } };
  assert.equal(isDuplicateMessage(sample), false);
  assert.equal(isDuplicateMessage(sample), true);
});

test("executeCommandFromApp runs real original plugins", async () => {
  const bmi = await executeCommandFromApp(".bmi 68 175");
  assert.equal(bmi.ok, true);
  assert.ok(bmi.replies.some((r) => r.includes("22.2")));

  const uuid = await executeCommandFromApp(".uuidgen 2");
  assert.equal(uuid.ok, true);
  assert.equal(uuid.replies[0].trim().split("\n").length, 2);
});

test("messageHandler routes commands to real plugin and sends reply via active socket", async () => {
  const sent = [];
  const spySock = {
    user: { id: "628000000000@s.whatsapp.net", name: "SpyBot" },
    sendMessage: async (jid, content, opts) => {
      sent.push({ via: "sendMessage", jid, content, opts });
      return { key: { id: `spy-${Date.now()}`, remoteJid: jid } };
    },
    relayMessage: async (jid, message, opts) => {
      sent.push({ via: "relayMessage", jid, content: message, opts });
      return opts?.messageId || `relay-${Date.now()}`;
    },
    readMessages: async () => {},
    sendPresenceUpdate: async () => {},
  };

  // Owner message in self mode should execute and send reply
  const msgOwner = {
    key: { id: `owner-${Date.now()}`, remoteJid: "628172300004@s.whatsapp.net", fromMe: true },
    pushName: "OwnerTest",
    message: { conversation: ".bmi 70 175" },
  };
  const resOwner = await messageHandler(msgOwner, spySock);
  assert.equal(resOwner.matched, true);
  assert.equal(resOwner.ok, true);
  assert.ok(sent.length >= 1, "Expected spy socket to receive reply via sendMessage or relayMessage");
  const firstText = String(
    sent[0].content?.text ||
      sent[0].content?.extendedTextMessage?.text ||
      sent[0].content?.conversation ||
      "",
  );
  assert.ok(firstText.includes("22.9"), `Expected reply containing 22.9, got: ${firstText}`);

  // Duplicate delivery must be ignored (no second reply)
  const beforeDup = sent.length;
  const dupRes = await messageHandler(msgOwner, spySock);
  assert.equal(dupRes.duplicate, true);
  assert.equal(sent.length, beforeDup);

  // Non-owner message in self mode must be blocked
  const db = getDatabase();
  const prevMode = db.setting("botMode");
  db.setting("botMode", "self");
  try {
    const beforeNonOwner = sent.length;
    const msgGuest = {
      key: { id: `guest-${Date.now()}`, remoteJid: "628999999999@s.whatsapp.net", fromMe: false },
      pushName: "Guest",
      message: { conversation: ".bmi 70 175" },
    };
    const resGuest = await messageHandler(msgGuest, spySock);
    assert.equal(resGuest.blocked, "self_mode");
    assert.equal(sent.length, beforeNonOwner);
  } finally {
    db.setting("botMode", prevMode);
  }
});

test("startWhatsApp rejects invalid pairing phone without faking pairing code", async () => {
  const status = await startWhatsApp({ method: "pairing", phoneNumber: "12345" });
  assert.equal(status.status, "error");
  assert.equal(status.pairingCode, null);
  assert.ok(status.lastError && status.lastError.length > 0);
});

test("stopWhatsApp and restartWhatsApp clear stale socket reference", async () => {
  connection.setSocket({ fake: true });
  await stopWhatsApp();
  assert.equal(connection.getSocket(), null);
  const res = await restartWhatsApp("", { method: "pairing", phoneNumber: "123" });
  assert.equal(res.status, "error");
  assert.equal(res.pairingCode, null);
});

test("security guards: lockout, CSRF origin check, AES-256-GCM backup encryption", () => {
  const testIp = "203.0.113.42";
  clearLoginFailure(testIp);
  for (let i = 0; i < 5; i++) recordLoginFailure(testIp);
  const lock = checkLoginLockout(testIp);
  assert.equal(lock.locked, true);
  clearLoginFailure(testIp);

  assert.equal(
    isSameOriginAllowed({ headers: { origin: "http://127.0.0.1:3000", host: "127.0.0.1:3000" } }),
    true,
  );
  assert.equal(
    isSameOriginAllowed({ headers: { origin: "https://evil.example", host: "127.0.0.1:3000" } }),
    false,
  );

  const payload = Buffer.from("cuyara-test-backup-payload");
  const enc = encryptBufferAesGcm(payload, "s3cr3tPass");
  assert.equal(isEncryptedBackup(enc), true);
  assert.deepEqual(decryptBufferAesGcm(enc, "s3cr3tPass"), payload);
  assert.throws(() => decryptBufferAesGcm(enc, "wrongPass"));
});

test("SIMULATED: removed auto-story feature is absent from status and plugin registry", () => {
  const status = getStatusSnapshot();
  assert.equal("autoReadStatus" in (status.features || {}), false);
  assert.equal(getPlugin("autostory"), null);
});

test("SIMULATED: messageHandler enforces owner_only guard with structured blocked result", async () => {
  const db = getDatabase();
  const prevMode = db.setting("botMode");
  db.setting("botMode", "public");
  const sent = [];
  const spySock = {
    user: { id: "628000000000@s.whatsapp.net", name: "SpyBot" },
    sendMessage: async (jid, content, opts) => {
      sent.push({ via: "sendMessage", jid, content, opts });
      return { key: { id: `spy-${Date.now()}`, remoteJid: jid } };
    },
    relayMessage: async (jid, message, opts) => {
      sent.push({ via: "relayMessage", jid, content: message, opts });
      return opts?.messageId || `relay-${Date.now()}`;
    },
    readMessages: async () => {},
    sendPresenceUpdate: async () => {},
  };
  try {
    const ownerPlugin = getAllPlugins().find((p) => p?.config?.isOwner === true && p?.config?.name && p?.config?.isEnabled !== false);
    assert.ok(ownerPlugin, "Expected at least one owner-only plugin in registry");
    const msgGuest = {
      key: { id: `owner-guard-${Date.now()}`, remoteJid: "628888888888@s.whatsapp.net", fromMe: false },
      pushName: "NonOwner",
      message: { conversation: `.${ownerPlugin.config.name}` },
    };
    const res = await messageHandler(msgGuest, spySock);
    assert.equal(res.matched, true);
    assert.equal(res.blocked, "owner_only");
    assert.ok(sent.length >= 1, "Expected owner-only denial reply");
  } finally {
    db.setting("botMode", prevMode);
  }
});

test("SIMULATED: messageHandler isolates plugin runtime error without crashing", async () => {
  const target = getPlugin("bmi");
  assert.ok(target && typeof target.handler === "function");
  const originalHandler = target.handler;
  const sent = [];
  const spySock = {
    user: { id: "628000000000@s.whatsapp.net", name: "SpyBot" },
    sendMessage: async (jid, content, opts) => {
      sent.push({ via: "sendMessage", jid, content, opts });
      return { key: { id: `spy-${Date.now()}`, remoteJid: jid } };
    },
    relayMessage: async (jid, message, opts) => {
      sent.push({ via: "relayMessage", jid, content: message, opts });
      return opts?.messageId || `relay-${Date.now()}`;
    },
  };
  target.handler = async () => {
    throw new Error("simulated plugin boom");
  };
  try {
    const res = await messageHandler(
      {
        key: { id: `err-iso-${Date.now()}`, remoteJid: "628172300004@s.whatsapp.net", fromMe: true },
        pushName: "Owner",
        message: { conversation: ".bmi 70 175" },
      },
      spySock,
    );
    assert.equal(res.matched, true);
    assert.equal(res.ok, false);
    assert.ok(String(res.error || "").includes("simulated plugin boom"));
    assert.ok(sent.length >= 1, "Expected error reply delivered without crash");
  } finally {
    target.handler = originalHandler;
  }
});
