import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { bootRuntime, stopWhatsApp, flushDatabase } from "../bot-runtime.js";
import { runAutoFollowVerification } from "../src/lib/system/auto-follow.js";
import {
  loadPlugins,
  getCategories,
  getCommandsByCategory,
  getAllPlugins,
  getPluginCount,
  getPluginLoadDiagnostics,
  getPlugin,
} from "../src/lib/core/plugins.js";
import { getDatabase } from "../src/lib/data/database.js";
import { messageHandler } from "../src/handler.js";

const TEST_STORAGE_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "cuyara-autofollow-menu-"));
process.env.CUYARA_STORAGE_DIR = TEST_STORAGE_DIR;
process.env.CUYARA_DISABLE_AUTO_RECOVER = "1";
process.env.CUYARA_DISABLE_SCHEDULERS = "1";

function createMemDb(initial = {}) {
  const store = { ...initial };
  return {
    savedCount: 0,
    setting(key, val) {
      if (arguments.length === 1) return store[key];
      store[key] = val;
      return val;
    },
    save() {
      this.savedCount++;
    },
    _store: store,
  };
}

function createSpySock(userId = "628111222333@s.whatsapp.net") {
  const sent = [];
  const sock = {
    user: { id: userId, name: "SpyBot" },
    sendMessage: async (jid, content, opts) => {
      sent.push({ via: "sendMessage", jid, content, opts });
      return { key: { id: `spy-${Date.now()}`, remoteJid: jid } };
    },
    relayMessage: async (jid, content, opts) => {
      sent.push({ via: "relayMessage", jid, content, opts });
      return { key: { id: `relay-${Date.now()}`, remoteJid: jid } };
    },
    readMessages: async () => {},
    sendPresenceUpdate: async () => {},
  };
  return { sock, sent };
}

test.before(async () => {
  await bootRuntime();
});

test.after(async () => {
  await stopWhatsApp();
  flushDatabase();
  fs.rmSync(TEST_STORAGE_DIR, { recursive: true, force: true });
});

test("registry: returns categories, command map, plugin count, and accurate diagnostics", () => {
  const cats = getCategories();
  assert.ok(cats.length >= 35, `Expected >=35 categories, got ${cats.length}`);

  const commandMap = getCommandsByCategory();
  assert.ok(commandMap && typeof commandMap === "object" && !Array.isArray(commandMap));
  assert.ok(Array.isArray(commandMap.ai) && commandMap.ai.length >= 3, "Expected AI command array");
  assert.ok(commandMap.ai.includes("gemini"));

  const plugins = getAllPlugins();
  const diagnostics = getPluginLoadDiagnostics();
  assert.equal(getPluginCount(), plugins.length);
  assert.equal(diagnostics.loadedFiles, plugins.length);
  assert.equal(diagnostics.failedFiles.length, 0);
  assert.ok(plugins.length > 1200, `Expected >1200 plugins, got ${plugins.length}`);

  // Every successfully loaded plugin remains enabled and has a visible runtime command.
  for (const plugin of plugins) {
    assert.equal(plugin.config.isEnabled, true, `Plugin ${plugin.config.name} must remain enabled`);
    const category = String(plugin.config.category || "uncategorized").toLowerCase();
    assert.ok(
      commandMap[category]?.includes(plugin.config.runtimeCommand),
      `Runtime command ${plugin.config.runtimeCommand} missing from category ${category}`,
    );
  }
});

test("registry: nested plugins remain callable even when source config says isEnabled=false", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "cuyara-plug-test-"));
  try {
    fs.mkdirSync(path.join(tmpDir, "dynamiccat", "nested"), { recursive: true });
    fs.writeFileSync(
      path.join(tmpDir, "dynamiccat", "nested", "hello.js"),
      `export const config = { name: "dynhello", alias: ["dh", "dhello"], isEnabled: true, isOwner: false };
       export async function handler(m) { return m.reply("hi"); }`,
    );
    fs.writeFileSync(
      path.join(tmpDir, "dynamiccat", "off.js"),
      `export const config = { name: "dynoff", isEnabled: false, isOwner: false };
       export async function handler(m) { return m.reply("off"); }`,
    );
    fs.writeFileSync(
      path.join(tmpDir, "dynamiccat", "broken.js"),
      `export const foo = 123;`,
    );

    const loaded = await loadPlugins(tmpDir);
    assert.equal(loaded, 2);
    const commandMap = getCommandsByCategory();
    assert.deepEqual(commandMap.dynamiccat, ["dynhello", "dynoff"]);
    const diagnostics = getPluginLoadDiagnostics();
    assert.equal(diagnostics.failedFiles.length, 1);
    assert.ok(diagnostics.failedFiles[0].file.includes("broken.js"));

    assert.ok(getPlugin("dh"), "Alias must resolve via getPlugin");
    assert.ok(getPlugin("dynoff"), "Plugin with legacy isEnabled=false remains callable");
    assert.equal(getPlugin("dynoff").config.isEnabled, true);
    assert.equal(typeof getPlugin("dynoff").handler, "function");
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    // Restore real CUYARA plugins registry
    await loadPlugins(path.join(process.cwd(), "plugins"));
  }
});

test("menu & allmenu: dispatch Native Flow category rows and keep owner category private", async () => {
  const db = getDatabase();
  const prevMode = db.setting("botMode");
  db.setting("botMode", "public");
  try {
    const ownerSpy = createSpySock("628172300004@s.whatsapp.net");
    const guestSpy = createSpySock("628999888777@s.whatsapp.net");

    await messageHandler(
      {
        key: { id: `menu-owner-${Date.now()}`, remoteJid: "628172300004@s.whatsapp.net", fromMe: true },
        pushName: "Owner",
        message: { conversation: "#menu" },
      },
      ownerSpy.sock,
    );
    const ownerPayload = ownerSpy.sent.find((entry) => entry.via === "relayMessage")?.content;
    const ownerInteractive = ownerPayload?.interactiveMessage;
    assert.ok(ownerInteractive, "Owner #menu should dispatch an interactive Native Flow message");
    const ownerButton = ownerInteractive.nativeFlowMessage?.buttons?.find((button) => button.name === "single_select");
    assert.ok(ownerButton, "Owner #menu should expose a category selector");
    const ownerSections = JSON.parse(ownerButton.buttonParamsJson).sections || [];
    const ownerRows = ownerSections.flatMap((section) => section.rows || []);
    const ownerTitles = ownerRows.map((row) => String(row.title || "").toUpperCase());
    assert.ok(ownerTitles.some((title) => title.includes("AI")));
    assert.ok(ownerTitles.some((title) => title.includes("DOWNLOAD")));
    assert.ok(ownerTitles.some((title) => title.includes("OWNER")), "Owner category must be visible to owner");

    await messageHandler(
      {
        key: { id: `menu-guest-${Date.now()}`, remoteJid: "628999888777@s.whatsapp.net", fromMe: false },
        pushName: "Guest",
        message: { conversation: "#menu" },
      },
      guestSpy.sock,
    );
    const guestPayload = guestSpy.sent.find((entry) => entry.via === "relayMessage")?.content;
    const guestButton = guestPayload?.interactiveMessage?.nativeFlowMessage?.buttons?.find((button) => button.name === "single_select");
    assert.ok(guestButton, "Guest #menu should dispatch a category selector");
    const guestSections = JSON.parse(guestButton.buttonParamsJson).sections || [];
    const guestRows = guestSections.flatMap((section) => section.rows || []);
    const guestTitles = guestRows.map((row) => String(row.title || "").toUpperCase());
    assert.ok(guestTitles.some((title) => title.includes("AI")));
    // The general "Owner Bot" contact shortcut is intentionally public. Only
    // the privileged owner command category must be hidden from guest menus.
    assert.equal(
      guestRows.some((row) => String(row.id || "").trim().toLowerCase() === ".allmenu owner"),
      false,
      "Privileged owner category command must not leak to guest",
    );

    ownerSpy.sent.length = 0;
    await messageHandler(
      {
        key: { id: `all-owner-${Date.now()}`, remoteJid: "628172300004@s.whatsapp.net", fromMe: true },
        pushName: "Owner",
        message: { conversation: "#allmenu" },
      },
      ownerSpy.sock,
    );
    const allPayload = ownerSpy.sent.find((entry) => entry.via === "relayMessage")?.content?.buttonsMessage;
    assert.ok(allPayload, "#allmenu should dispatch a Native Flow buttons message");
    const allOwnerText = String(allPayload.footerText || "");
    for (const cat of getCategories()) {
      assert.ok(allOwnerText.includes(`${cat.toUpperCase()} (`), `Expected category ${cat} in #allmenu`);
    }

    ownerSpy.sent.length = 0;
    await messageHandler(
      {
        key: { id: `all-ai-${Date.now()}`, remoteJid: "628172300004@s.whatsapp.net", fromMe: true },
        pushName: "Owner",
        message: { conversation: "#allmenu ai" },
      },
      ownerSpy.sock,
    );
    const aiPayload = ownerSpy.sent.find((entry) => entry.via === "relayMessage")?.content?.buttonsMessage;
    const aiOnlyText = String(aiPayload?.footerText || "");
    assert.ok(aiOnlyText.includes("AI ("));
    assert.equal(aiOnlyText.includes("DOWNLOAD ("), false);
  } finally {
    db.setting("botMode", prevMode);
  }
});

test("auto-follow verification follows, re-verifies, isolates accounts, and reports failures honestly", async () => {
  const channelA = "120363432723285710@newsletter";
  const channelB = "120363413806503179@newsletter";
  const db = createMemDb();
  const followed = [];
  let liveCalls = 0;
  const sock = {
    user: { id: "6281234567890:1@s.whatsapp.net" },
    newsletterSubscribed: async () => {
      liveCalls++;
      return liveCalls === 1 ? [] : [{ id: channelA }];
    },
    newsletterFollow: async (id) => { followed.push(id); },
  };

  const first = await runAutoFollowVerification({
    sock, db, accountId: "default", channels: [channelA], delayMs: 0, log: () => {},
  });
  assert.equal(first.status, "COMPLETED");
  assert.equal(first.newlyFollowed, 1);
  assert.equal(first.failed, 0);
  assert.equal(first.unverified, 0);
  assert.equal(first.results[0].outcome, "newly_followed");
  assert.deepEqual(followed, [channelA]);
  assert.equal(db.savedCount, 1);
  assert.ok(db.setting("autoFollowHistory")["6281234567890:" + channelA]);

  // Reconnect: local history does not suppress a follow when the server says it is absent.
  let reconnectCalls = 0;
  const reconnectSock = {
    user: { id: "6281234567890@s.whatsapp.net" },
    newsletterSubscribed: async () => {
      reconnectCalls++;
      return reconnectCalls === 1 ? [] : [{ id: channelA }];
    },
    newsletterFollow: async (id) => { followed.push(id); },
  };
  const reconnect = await runAutoFollowVerification({
    sock: reconnectSock, db, accountId: "default", channels: [channelA], isReconnect: true, delayMs: 0, log: () => {},
  });
  assert.equal(reconnect.reFollowed, 1);
  assert.equal(reconnect.results[0].outcome, "re_followed");

  // A different phone gets its own history key even when using the same account slot.
  let newPhoneCalls = 0;
  const newPhoneSock = {
    user: { id: "6289876543210@s.whatsapp.net" },
    newsletterSubscribed: async () => {
      newPhoneCalls++;
      return newPhoneCalls === 1 ? [] : [{ id: channelB }];
    },
    newsletterFollow: async (id) => { followed.push(id); },
  };
  const newPhone = await runAutoFollowVerification({
    sock: newPhoneSock, db, accountId: "default", channels: [channelB], delayMs: 0, log: () => {},
  });
  assert.equal(newPhone.newlyFollowed, 1);
  assert.ok(db.setting("autoFollowHistory")["6289876543210:" + channelB]);

  // A channel already present in the live subscription list is not followed twice.
  let alreadyFollowCalls = 0;
  const alreadySock = {
    user: { id: "628111000444@s.whatsapp.net" },
    newsletterSubscribed: async () => [{ id: channelA }],
    newsletterFollow: async () => { alreadyFollowCalls++; },
  };
  const already = await runAutoFollowVerification({
    sock: alreadySock, db: createMemDb(), accountId: "already", channels: [channelA], delayMs: 0, log: () => {},
  });
  assert.equal(already.alreadyFollowed, 1);
  assert.equal(alreadyFollowCalls, 0);

  const unsupported = await runAutoFollowVerification({
    sock: { user: { id: "628111000222@s.whatsapp.net" }, newsletterSubscribed: async () => [] },
    db: createMemDb(), accountId: "unsupported", channels: [channelA], delayMs: 0, log: () => {},
  });
  assert.equal(unsupported.failed, 1);
  assert.equal(unsupported.results[0].error, "newsletterFollow method unavailable");

  const failed = await runAutoFollowVerification({
    sock: {
      user: { id: "628111000333@s.whatsapp.net" },
      newsletterSubscribed: async () => [],
      newsletterFollow: async () => { throw new Error("server rejected"); },
    },
    db: createMemDb(), accountId: "failed", channels: [channelA], delayMs: 0, log: () => {},
  });
  assert.equal(failed.failed, 1);
  assert.equal(failed.results[0].outcome, "failed");

  const stale = await runAutoFollowVerification({
    sock: { user: { id: "628111000555@s.whatsapp.net" } },
    db: createMemDb(), accountId: "stale", channels: [channelA], delayMs: 0, isStale: () => true, log: () => {},
  });
  assert.equal(stale.status, "SKIPPED_STALE_SOCKET");
});
