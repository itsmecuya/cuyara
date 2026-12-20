import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { bootRuntime, runAutoFollowChannel, stopWhatsApp, flushDatabase } from "../bot-runtime.js";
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
    const category = String(plugin.config.category || "other").toLowerCase();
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

test("menu & allmenu: show complete active categories, filter single category, hide owner-only from guests", async () => {
  const db = getDatabase();
  const prevMode = db.setting("botMode");
  db.setting("botMode", "public");
  try {
    const ownerSpy = createSpySock("628172300004@s.whatsapp.net");
    const guestSpy = createSpySock("628999888777@s.whatsapp.net");

    // 1. #menu for owner
    const menuOwnerRes = await messageHandler(
      {
        key: { id: `menu-owner-${Date.now()}`, remoteJid: "628172300004@s.whatsapp.net", fromMe: true },
        pushName: "Owner",
        message: { conversation: "#menu" },
      },
      ownerSpy.sock,
    );
    assert.equal(menuOwnerRes.ok, true);
    const menuOwnerText = String(ownerSpy.sent[0]?.content?.text || "");
    assert.ok(menuOwnerText.includes("AI ("), "Expected AI category in #menu");
    assert.ok(menuOwnerText.includes("DOWNLOAD ("), "Expected DOWNLOAD category in #menu");
    assert.ok(menuOwnerText.includes("OWNER ("), "Expected OWNER category visible to owner");

    // 2. #menu for non-owner (no owner category leak)
    const menuGuestRes = await messageHandler(
      {
        key: { id: `menu-guest-${Date.now()}`, remoteJid: "628999888777@s.whatsapp.net", fromMe: false },
        pushName: "Guest",
        message: { conversation: "#menu" },
      },
      guestSpy.sock,
    );
    assert.equal(menuGuestRes.ok, true);
    const menuGuestText = String(guestSpy.sent[0]?.content?.text || "");
    assert.ok(menuGuestText.includes("AI ("));
    assert.equal(menuGuestText.includes("OWNER ("), false, "Owner category must not leak to guest");

    // 3. #allmenu for owner includes every active category across safe-sized chunked messages
    ownerSpy.sent.length = 0;
    const allOwnerRes = await messageHandler(
      {
        key: { id: `all-owner-${Date.now()}`, remoteJid: "628172300004@s.whatsapp.net", fromMe: true },
        pushName: "Owner",
        message: { conversation: "#allmenu" },
      },
      ownerSpy.sock,
    );
    assert.equal(allOwnerRes.ok, true);
    assert.ok(ownerSpy.sent.length >= 2, `Expected chunked #allmenu messages, got ${ownerSpy.sent.length}`);
    for (const part of ownerSpy.sent) {
      const len = String(part?.content?.text || "").length;
      assert.ok(len <= 13000, `Expected chunk <= 13000 chars, got ${len}`);
    }
    const allOwnerText = ownerSpy.sent.map((s) => String(s?.content?.text || "")).join("\n\n");
    for (const cat of getCategories()) {
      assert.ok(
        allOwnerText.includes(`${cat.toUpperCase()} (`),
        `Expected category ${cat} in #allmenu`,
      );
    }

    // 4. #allmenu ai shows ONLY ai category
    ownerSpy.sent.length = 0;
    const aiOnlyRes = await messageHandler(
      {
        key: { id: `all-ai-${Date.now()}`, remoteJid: "628172300004@s.whatsapp.net", fromMe: true },
        pushName: "Owner",
        message: { conversation: "#allmenu ai" },
      },
      ownerSpy.sock,
    );
    assert.equal(aiOnlyRes.ok, true);
    const aiOnlyText = String(ownerSpy.sent[0]?.content?.text || "");
    assert.ok(aiOnlyText.includes("AI ("));
    assert.equal(aiOnlyText.includes("DOWNLOAD ("), false);
  } finally {
    db.setting("botMode", prevMode);
  }
});

test("auto-follow: success, unsupported, failed, already followed (db & live), reconnect dedup, stale socket, new account isolation, invite fallback", async () => {
  const saluran = {
    id: "120363432723285710@newsletter",
    name: "CUYARA Automation",
    link: "https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d",
  };

  // 1. Success + persists marker + reconnect does not duplicate
  const db1 = createMemDb();
  const calls1 = [];
  const logs1 = [];
  const sock1 = {
    user: { id: "6281234567890:1@s.whatsapp.net" },
    newsletterFollow: async (id) => { calls1.push(id); },
  };
  const acc1 = { id: "default", label: "Utama", sock: sock1, manualStop: false };
  const r1 = await runAutoFollowChannel(sock1, acc1, { db: db1, saluran, log: (...a) => logs1.push(a.join(" ")) });
  assert.equal(r1.status, "AUTO_FOLLOW_SUCCESS");
  assert.deepEqual(calls1, [saluran.id]);
  assert.equal(db1.savedCount, 1);
  assert.ok(logs1.some((l) => l.includes("AUTO_FOLLOW_STARTED")));
  assert.ok(logs1.some((l) => l.includes("AUTO_FOLLOW_SUCCESS")));

  // Reconnect with same phone must skip follow
  const r1Reconnect = await runAutoFollowChannel(sock1, acc1, { db: db1, saluran, log: (...a) => logs1.push(a.join(" ")) });
  assert.equal(r1Reconnect.status, "AUTO_FOLLOW_ALREADY_FOLLOWED");
  assert.equal(r1Reconnect.source, "db");
  assert.equal(calls1.length, 1);

  // New phone in same slot "default" must NOT be blocked by previous account marker
  const callsNew = [];
  const sockNew = {
    user: { id: "6289876543210@s.whatsapp.net" },
    newsletterFollow: async (id) => { callsNew.push(id); },
  };
  const accNew = { id: "default", label: "Utama", sock: sockNew, manualStop: false };
  const rNew = await runAutoFollowChannel(sockNew, accNew, { db: db1, saluran, log: () => {} });
  assert.equal(rNew.status, "AUTO_FOLLOW_SUCCESS");
  assert.deepEqual(callsNew, [saluran.id]);

  // 2. Method unavailable -> AUTO_FOLLOW_UNSUPPORTED
  const db2 = createMemDb();
  const sock2 = { user: { id: "628111000222@s.whatsapp.net" } };
  const r2 = await runAutoFollowChannel(sock2, { id: "default", sock: sock2 }, { db: db2, saluran, log: () => {} });
  assert.equal(r2.status, "AUTO_FOLLOW_UNSUPPORTED");
  assert.equal(db2.setting("autoFollowedChannels"), undefined);

  // 3. Follow throws -> AUTO_FOLLOW_FAILED & does NOT mark DB
  const db3 = createMemDb();
  const sock3 = {
    user: { id: "628111000333@s.whatsapp.net" },
    newsletterFollow: async () => { throw new Error("server rejected"); },
  };
  const r3 = await runAutoFollowChannel(sock3, { id: "default", sock: sock3 }, { db: db3, saluran, log: () => {} });
  assert.equal(r3.status, "AUTO_FOLLOW_FAILED");
  assert.equal(db3.setting("autoFollowedChannels"), undefined);

  // 4. Live subscription check -> AUTO_FOLLOW_ALREADY_FOLLOWED (source: live) without calling follow
  const db4 = createMemDb();
  let followed4 = false;
  const sock4 = {
    user: { id: "628111000444@s.whatsapp.net" },
    newsletterSubscribed: async () => [{ id: saluran.id }],
    newsletterFollow: async () => { followed4 = true; },
  };
  const r4 = await runAutoFollowChannel(sock4, { id: "default", sock: sock4 }, { db: db4, saluran, log: () => {} });
  assert.equal(r4.status, "AUTO_FOLLOW_ALREADY_FOLLOWED");
  assert.equal(r4.source, "live");
  assert.equal(followed4, false);
  assert.equal(db4.savedCount, 1);

  // 5. Stale socket -> SKIPPED_STALE_SOCKET
  const db5 = createMemDb();
  let followed5 = false;
  const sock5 = {
    user: { id: "628111000555@s.whatsapp.net" },
    newsletterFollow: async () => { followed5 = true; },
  };
  const r5 = await runAutoFollowChannel(sock5, { id: "default", sock: { other: true } }, { db: db5, saluran, log: () => {} });
  assert.equal(r5.status, "SKIPPED_STALE_SOCKET");
  assert.equal(followed5, false);

  // 6. Invite metadata fallback when direct ID fails
  const db6 = createMemDb();
  const attempted6 = [];
  const sock6 = {
    user: { id: "628111000666@s.whatsapp.net" },
    newsletterMetadata: async (type, key) => {
      assert.equal(type, "invite");
      assert.equal(key, "0029Vb9lh6PC6Zvq7Mq3H40d");
      return { id: "120363999999999999@newsletter" };
    },
    newsletterFollow: async (id) => {
      attempted6.push(id);
      if (id === saluran.id) throw new Error("stale id");
    },
  };
  const r6 = await runAutoFollowChannel(sock6, { id: "default", sock: sock6 }, { db: db6, saluran, log: () => {} });
  assert.equal(r6.status, "AUTO_FOLLOW_SUCCESS");
  assert.deepEqual(attempted6, [saluran.id, "120363999999999999@newsletter"]);

  // 7. Historical DB marker overridden when live newsletterSubscribed explicitly lacks channel
  const db7 = createMemDb({ autoFollowedChannels: { [`628111000777:${saluran.id}`]: 1700000000000 } });
  const calls7 = [];
  const sock7 = {
    user: { id: "628111000777@s.whatsapp.net" },
    newsletterSubscribed: async () => ({ edges: [{ node: { id: "120363000000000000@newsletter" } }] }),
    newsletterFollow: async (id) => { calls7.push(id); },
  };
  const r7 = await runAutoFollowChannel(sock7, { id: "default", sock: sock7 }, { db: db7, saluran, log: () => {} });
  assert.equal(r7.status, "AUTO_FOLLOW_SUCCESS");
  assert.deepEqual(calls7, [saluran.id]);

  // 8. GraphQL edges shape confirms live subscription without calling follow
  const db8 = createMemDb();
  let followed8 = false;
  const sock8 = {
    user: { id: "628111000888@s.whatsapp.net" },
    newsletterSubscribed: async () => ({ edges: [{ node: { id: saluran.id } }] }),
    newsletterFollow: async () => { followed8 = true; },
  };
  const r8 = await runAutoFollowChannel(sock8, { id: "default", sock: sock8 }, { db: db8, saluran, log: () => {} });
  assert.equal(r8.status, "AUTO_FOLLOW_ALREADY_FOLLOWED");
  assert.equal(r8.source, "live");
  assert.equal(followed8, false);
});
