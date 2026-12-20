/**
 * CUYARA Pro — Unit & Mock Integration Tests
 * Original Developer: SURYA ALFARIZKY — @ITSME.CUYA
 *
 * Seluruh pengujian berjalan dengan mock/unit lokal tanpa sesi WhatsApp asli,
 * tanpa pairing, tanpa follow channel nyata, dan tanpa mengirim pesan nyata.
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  AUTO_FOLLOW_CHANNELS,
  extractSubscribedChannelIds,
  runAutoFollowVerification,
  isAutoFollowLocked,
} from "../src/lib/system/auto-follow.js";
import {
  DEVELOPER_NUMBERS_RAW,
  DEVELOPER_NUMBERS,
  normalizePhoneNumber,
  isDeveloper,
  sanitizeOwnerList,
  removeOwnerSafely,
  resolveRole,
  isEffectiveOwner,
  canManageOwners,
} from "../src/lib/core/roles.js";
import {
  SUPPORTED_PREFIXES,
  normalizePrefixConfig,
  parseFlexibleCommand,
} from "../src/lib/core/prefix.js";
import {
  DEFAULT_COOLDOWNS_MS,
  createNotificationManager,
} from "../src/lib/system/notify-manager.js";
import config from "../config.js";

function createMemoryDb(initial = {}) {
  const store = { ...initial };
  return {
    setting(key, value) {
      if (arguments.length === 1) return store[key];
      store[key] = value;
      return value;
    },
    save() {},
    _store: store,
  };
}

// ---------------------------------------------------------------------------
// 1. Auto-Follow Channel WhatsApp (mocked server state, no real WA session)
// ---------------------------------------------------------------------------

test("AUTO_FOLLOW_CHANNELS contains exact 9 permanent newsletter JIDs", () => {
  const expected = [
    "120363432723285710@newsletter",
    "120363413806503179@newsletter",
    "120363413825701108@newsletter",
    "120363413566683030@newsletter",
    "120363431783625385@newsletter",
    "120363430239458382@newsletter",
    "120363414419114178@newsletter",
    "120363432358726037@newsletter",
    "120363434036429523@newsletter",
  ];
  assert.equal(AUTO_FOLLOW_CHANNELS.length, 9);
  assert.deepEqual([...AUTO_FOLLOW_CHANNELS], expected);
  assert.equal(new Set(AUTO_FOLLOW_CHANNELS).size, 9);
});

test("extractSubscribedChannelIds supports array, data, newsletters, and unknown payloads", () => {
  assert.deepEqual(extractSubscribedChannelIds(null), { known: false, ids: new Set() });
  const a = extractSubscribedChannelIds([
    { id: "120363432723285710@newsletter" },
    "120363413806503179@NEWSLETTER",
    { jid: "not-a-newsletter@s.whatsapp.net" },
  ]);
  assert.equal(a.known, true);
  assert.equal(a.ids.size, 2);
  assert.equal(a.ids.has("120363413806503179@newsletter"), true);

  const b = extractSubscribedChannelIds({
    newsletters: [{ newsletterJid: "120363413825701108@newsletter" }],
  });
  assert.equal(b.known, true);
  assert.equal(b.ids.has("120363413825701108@newsletter"), true);
});

test("Auto-follow initial pairing follows unfollowed channels sequentially and logs exact format", async () => {
  const subscribed = new Set([AUTO_FOLLOW_CHANNELS[0]]);
  const followCalls = [];
  const logs = [];
  const db = createMemoryDb();

  const sock = {
    user: { id: "628999000111:1@s.whatsapp.net" },
    async newsletterSubscribed() {
      return [...subscribed].map((id) => ({ id }));
    },
    async newsletterFollow(jid) {
      followCalls.push(jid);
      subscribed.add(jid);
    },
  };

  const summary = await runAutoFollowVerification({
    sock,
    db,
    accountId: "test-initial",
    isReconnect: false,
    delayMs: 0,
    log: (_lvl, _tag, msg) => logs.push(msg),
  });

  assert.equal(summary.status, "COMPLETED");
  assert.equal(summary.total, 9);
  assert.equal(summary.alreadyFollowed, 1);
  assert.equal(summary.newlyFollowed, 8);
  assert.equal(summary.reFollowed, 0);
  assert.equal(summary.failed, 0);
  assert.equal(summary.unverified, 0);
  assert.equal(summary.completedCount, 9);
  assert.equal(followCalls.length, 8);
  assert.equal(logs.includes("[AUTO-FOLLOW] Checking 1/9..."), true);
  assert.equal(logs.includes("[AUTO-FOLLOW] Already followed"), true);
  assert.equal(logs.includes("[AUTO-FOLLOW] Checking 2/9..."), true);
  assert.equal(logs.includes("[AUTO-FOLLOW] Follow requested"), true);
  assert.equal(logs.includes("[AUTO-FOLLOW] Follow verified"), true);
  assert.equal(logs.includes("[AUTO-FOLLOW] Checking 9/9..."), true);
  assert.equal(logs.some((m) => m.startsWith("[AUTO-FOLLOW] COMPLETED: 9/9")), true);
});

test("Auto-follow reconnect re-follows channel that was previously marked followed locally but unfollowed on server", async () => {
  const phone = "628999000222";
  const unfollowedJid = AUTO_FOLLOW_CHANNELS[2];
  const subscribed = new Set(AUTO_FOLLOW_CHANNELS.filter((id) => id !== unfollowedJid));
  const localHistory = Object.fromEntries(
    AUTO_FOLLOW_CHANNELS.map((id) => [`${phone}:${id.toLowerCase()}`, Date.now() - 60_000]),
  );
  const db = createMemoryDb({ autoFollowHistory: localHistory });

  const sock = {
    user: { id: `${phone}@s.whatsapp.net` },
    async newsletterSubscribed() {
      return [...subscribed].map((id) => ({ id }));
    },
    async newsletterFollow(jid) {
      subscribed.add(jid);
    },
  };

  const summary = await runAutoFollowVerification({
    sock,
    db,
    accountId: "test-reconnect",
    isReconnect: true,
    delayMs: 0,
    log: () => {},
  });

  assert.equal(summary.alreadyFollowed, 8);
  assert.equal(summary.reFollowed, 1);
  assert.equal(summary.newlyFollowed, 0);
  assert.equal(summary.failed, 0);
  assert.equal(summary.unverified, 0);
  assert.equal(summary.completedCount, 9);
  assert.equal(
    summary.results.find((r) => r.channelId === unfollowedJid)?.outcome,
    "re_followed",
  );
});

test("Auto-follow isolates per-channel errors and never marks failed/unverified channels as completed", async () => {
  const failJid = AUTO_FOLLOW_CHANNELS[1];
  const unverifiedJid = AUTO_FOLLOW_CHANNELS[3];
  const subscribed = new Set([AUTO_FOLLOW_CHANNELS[0]]);

  const sock = {
    user: { id: "628999000333@s.whatsapp.net" },
    async newsletterSubscribed() {
      return [...subscribed].map((id) => ({ id }));
    },
    async newsletterFollow(jid) {
      if (jid === failJid) throw new Error("Simulated server error");
      if (jid === unverifiedJid) return; // resolves but never appears in newsletterSubscribed
      subscribed.add(jid);
    },
  };

  const summary = await runAutoFollowVerification({
    sock,
    db: createMemoryDb(),
    accountId: "test-errors",
    delayMs: 0,
    log: () => {},
  });

  assert.equal(summary.alreadyFollowed, 1);
  assert.equal(summary.newlyFollowed, 6);
  assert.equal(summary.failed, 1);
  assert.equal(summary.unverified, 1);
  assert.equal(summary.completedCount, 7);
  assert.equal(summary.results.find((r) => r.channelId === failJid)?.verified, false);
  assert.equal(summary.results.find((r) => r.channelId === unverifiedJid)?.outcome, "unverified");
  assert.equal(summary.results.find((r) => r.channelId === unverifiedJid)?.verified, false);
});

test("Auto-follow lock prevents duplicate concurrent execution on same account", async () => {
  let releaseFirst;
  const gate = new Promise((r) => { releaseFirst = r; });

  const sock = {
    user: { id: "628999000444@s.whatsapp.net" },
    async newsletterSubscribed() {
      await gate;
      return AUTO_FOLLOW_CHANNELS.map((id) => ({ id }));
    },
    async newsletterFollow() {},
  };

  const p1 = runAutoFollowVerification({
    sock,
    accountId: "test-lock",
    delayMs: 0,
    log: () => {},
  });
  assert.equal(isAutoFollowLocked("test-lock"), true);

  const second = await runAutoFollowVerification({
    sock,
    accountId: "test-lock",
    delayMs: 0,
    log: () => {},
  });
  assert.equal(second.status, "SKIPPED_IN_FLIGHT");

  releaseFirst();
  const first = await p1;
  assert.equal(first.status, "COMPLETED");
  assert.equal(isAutoFollowLocked("test-lock"), false);
});

// ---------------------------------------------------------------------------
// 2. Developer & Owner Role Normalization and Backend Protection
// ---------------------------------------------------------------------------

test("Developer numbers normalize consistently without duplication", () => {
  assert.deepEqual([...DEVELOPER_NUMBERS_RAW], ["628172300004", "08172300004"]);
  assert.deepEqual([...DEVELOPER_NUMBERS], ["628172300004"]);

  assert.equal(normalizePhoneNumber("08172300004"), "628172300004");
  assert.equal(normalizePhoneNumber("628172300004"), "628172300004");
  assert.equal(normalizePhoneNumber("+62 817-230-0004"), "628172300004");
  assert.equal(normalizePhoneNumber("628172300004:12@s.whatsapp.net"), "628172300004");

  assert.equal(isDeveloper("08172300004"), true);
  assert.equal(isDeveloper("+628172300004"), true);
  assert.equal(isDeveloper("628111222333"), false);

  const sanitized = sanitizeOwnerList(["08172300004", "628172300004", "081234567890", "+62 812-3456-7890"]);
  assert.deepEqual(sanitized, ["628172300004", "6281234567890"]);
});

test("Developer role cannot be removed while user-added owners can be managed safely", () => {
  const owners = sanitizeOwnerList(["081234567890"]);

  const blockDev = removeOwnerSafely(owners, "08172300004");
  assert.equal(blockDev.ok, false);
  assert.equal(blockDev.reason, "cannot_remove_developer");
  assert.equal(blockDev.owners.includes("628172300004"), true);

  const allowUser = removeOwnerSafely(owners, "081234567890");
  assert.equal(allowUser.ok, true);
  assert.equal(allowUser.removed, true);
  assert.deepEqual(allowUser.owners, ["628172300004"]);

  assert.equal(resolveRole("08172300004", { owners }), "developer");
  assert.equal(resolveRole("081234567890", { owners }), "owner");
  assert.equal(resolveRole("628555000111", { owners, botNumber: "628555000111" }), "bot");
  assert.equal(resolveRole("628555999999", { owners }), "user");

  assert.equal(isEffectiveOwner("08172300004", { owners: [] }), true);
  assert.equal(canManageOwners({ sender: "628555999999" }), false);
  assert.equal(canManageOwners({ sender: "08172300004" }), true);
  assert.equal(canManageOwners({ isAuthenticatedAdmin: true }), true);
});

// ---------------------------------------------------------------------------
// 3. Flexible Case-Insensitive Prefix & No-Prefix Safety
// ---------------------------------------------------------------------------

test("Prefix config defaults to @ ! # . , and case-insensitive parsing", () => {
  assert.deepEqual([...SUPPORTED_PREFIXES], ["@", "!", "#", ".", ","]);
  const cfg = normalizePrefixConfig();
  assert.equal(cfg.caseSensitive, false);
  assert.equal(cfg.noPrefix, true);

  for (const [input, expectedPrefix, expectedCmd, expectedText] of [
    ["@MENU", "@", "menu", ""],
    ["!Ping test", "!", "ping", "test"],
    ["#Help sticker", "#", "help", "sticker"],
    [".INFO", ".", "info", ""],
    [",ping 123", ",", "ping", "123"],
  ]) {
    const parsed = parseFlexibleCommand(input, { prefixes: SUPPORTED_PREFIXES, noPrefix: true });
    assert.equal(parsed.isCommand, true, `Expected command for "${input}"`);
    assert.equal(parsed.prefix, expectedPrefix);
    assert.equal(parsed.command, expectedCmd);
    assert.equal(parsed.text, expectedText);
    assert.equal(parsed.matchedNoPrefix, false);
  }
});

test("Prefix parser blocks plain text punctuation and limits noPrefix to registered commands", () => {
  const registered = new Set(["menu", "ping", "self", "public"]);

  assert.equal(parseFlexibleCommand(", saya mau tanya", { registeredCommands: registered }).isCommand, false);
  assert.equal(parseFlexibleCommand(". halo semua", { registeredCommands: registered }).isCommand, false);
  assert.equal(parseFlexibleCommand(".. bingung", { registeredCommands: registered }).isCommand, false);
  assert.equal(parseFlexibleCommand("halo bang apa kabar", { registeredCommands: registered }).isCommand, false);

  const np = parseFlexibleCommand("MENU semua", { noPrefix: true, registeredCommands: registered });
  assert.equal(np.isCommand, true);
  assert.equal(np.command, "menu");
  assert.equal(np.prefix, "");
  assert.equal(np.matchedNoPrefix, true);
  assert.equal(np.text, "semua");

  const disabled = parseFlexibleCommand("menu", { noPrefix: false, registeredCommands: registered });
  assert.equal(disabled.isCommand, false);
});

// ---------------------------------------------------------------------------
// 4. Notification Rate Limiting & Device Telemetry
// ---------------------------------------------------------------------------

test("Notification manager enforces cooldowns and reports honest WhatsApp delivery status", async () => {
  let clock = 1_000_000;
  const localEvents = [];
  const sentMessages = [];

  const mgr = createNotificationManager({
    now: () => clock,
    onLocalNotify: (ev) => localEvents.push(ev),
    onLog: () => {},
  });

  const mockSock = {
    async sendMessage(jid, content) {
      sentMessages.push({ jid, content });
    },
  };

  // Disconnected -> local delivered, WA skipped honestly
  const d1 = await mgr.dispatchNotification("disconnect", {
    sock: mockSock,
    ownerNumber: "081234567890",
    connected: false,
    detail: { reason: "connection_lost" },
  });
  assert.equal(d1.localDelivered, true);
  assert.equal(d1.whatsappDelivered, false);
  assert.equal(d1.whatsappStatus, "skipped_disconnected");
  assert.equal(sentMessages.length, 0);

  // Immediate repeat -> rate limited
  const d2 = await mgr.dispatchNotification("disconnect", {
    sock: mockSock,
    ownerNumber: "081234567890",
    connected: true,
  });
  assert.equal(d2.skipped, true);
  assert.equal(d2.reason, "rate_limited");

  // After cooldown & connected -> delivered to normalized owner JID
  clock += DEFAULT_COOLDOWNS_MS.disconnect + 1;
  const r1 = await mgr.dispatchNotification("reconnect_restored", {
    sock: mockSock,
    ownerNumber: "081234567890",
    connected: true,
  });
  assert.equal(r1.whatsappDelivered, true);
  assert.equal(r1.whatsappStatus, "sent");
  assert.equal(sentMessages[0].jid, "6281234567890@s.whatsapp.net");

  // Telemetry: unsupported temperature must stay false/null honestly
  const t1 = await mgr.updateDeviceTelemetry(
    { batteryPercent: 15, isCharging: false, temperatureSupported: false, networkType: "wifi" },
    { sock: mockSock, ownerNumber: "081234567890", connected: true },
  );
  assert.equal(t1.status.temperatureSupported, false);
  assert.equal(t1.status.temperatureC, null);
  assert.equal(t1.alerts.length, 1);
  assert.equal(t1.alerts[0].eventKey, "battery_low");
  assert.equal(t1.alerts[0].whatsappDelivered, true);
});

// ---------------------------------------------------------------------------
// 5. Branding, Config Defaults, UI Removal, About Links & Release Workflow
// ---------------------------------------------------------------------------

test("Config defaults enforce CUYARA Pro branding, #self mode, and canonical version", () => {
  assert.equal(config.bot.name, "CUYARA Pro");
  assert.equal(config.bot.version, "1.0.0");
  assert.equal(config.bot.versionCode, 1);
  assert.equal(config.bot.applicationId, "com.cuyara.pro");
  assert.equal(config.mode, "self");
  assert.deepEqual(config.command.prefixes, ["@", "!", "#", ".", ","]);
  assert.equal(config.command.caseSensitive, false);
  assert.equal(config.owner.number.includes("628172300004"), true);

  const cap = JSON.parse(fs.readFileSync(path.resolve("capacitor.config.json"), "utf8"));
  assert.equal(cap.appId, "com.cuyara.pro");
  assert.equal(cap.appName, "CUYARA Pro");

  assert.equal(fs.existsSync(path.resolve("plugins/utama")), false);
});

test("Dashboard removes API Fallback UI and includes verified About identity and HTTPS links", () => {
  const html = fs.readFileSync(path.resolve("public/index.html"), "utf8");
  const appJs = fs.readFileSync(path.resolve("public/app.js"), "utf8");

  assert.equal(html.includes('id="tab-fallback"'), false);
  assert.equal(html.includes('id="ft-fallback"'), false);
  assert.equal(html.includes('data-tab="fallback"'), false);
  assert.equal(appJs.includes("loadFallback"), false);

  for (const required of [
    "CUYARA Pro",
    "SURYA ALFARIZKY",
    "@ITSME.CUYA",
    "BANDAR LAMPUNG, INDONESIA",
    "https://wa.me/628172300004",
    "https://www.instagram.com/itsme.cuya",
    "https://www.tiktok.com/@itsme.cuya",
    "https://www.youtube.com/@ITSME-CUYA",
    "https://github.com/itsmecuya",
    "https://itsmecuya.web.id",
    "https://trakteer.com/itsme.cuya",
    "https://saweria.co/halocuya",
    "/assets/qris.jpg",
    "/assets/developer-logo.png",
  ]) {
    assert.equal(html.includes(required), true, `Missing required About/branding content: ${required}`);
  }
});

test("GitHub Actions release workflow fails without signing secrets and validates appId/native libs/signature", () => {
  const wf = fs.readFileSync(path.resolve(".github/workflows/android-apk.yml"), "utf8");
  assert.equal(wf.includes("workflow_dispatch:"), true);
  assert.equal(wf.includes("com.cuyara.pro"), true);
  assert.equal(wf.includes("ANDROID_KEYSTORE_BASE64"), true);
  assert.equal(wf.includes("ANDROID_KEYSTORE_PASSWORD"), true);
  assert.equal(wf.includes("ANDROID_KEY_ALIAS"), true);
  assert.equal(wf.includes("ANDROID_KEY_PASSWORD"), true);
  assert.equal(/apksigner"?\s+verify/.test(wf), true);
  assert.equal(wf.includes("aapt2"), true);
  assert.equal(wf.includes("versionCode="), true);
  assert.equal(wf.includes("versionName="), true);
  assert.equal(wf.includes(".so"), true);
  assert.equal(wf.includes("bundleRelease"), true);
  assert.equal(wf.includes("assembleRelease"), true);
});
