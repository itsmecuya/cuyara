import test from "node:test";
import assert from "node:assert/strict";

import config from "../config.js";
import {
  preloadThumbs,
  getThumb,
  getAssetBuffer,
  getThumbUrl,
  fetchThumb,
  getJpegThumb,
} from "../src/lib/core/media.js";
import { getConfiguredChannels, runAutoFollowBatch } from "../bot-runtime.js";
import { loadPlugins } from "../src/lib/core/plugins.js";
import { messageHandler } from "../src/handler.js";
import { AUTO_FOLLOW_CHANNELS } from "../src/lib/system/auto-follow.js";

function makeMemoryDb(initial = {}) {
  const settings = { ...initial };
  return {
    setting(key, value) {
      if (value === undefined) return settings[key];
      settings[key] = value;
      return value;
    },
    save() {},
  };
}

test("media thumbnail exports return buffers without assuming unimplemented diagnostics APIs", async () => {
  await preloadThumbs();
  for (const key of ["menu", "allmenu", "quoted", "reply", "small"]) {
    assert.ok(Buffer.isBuffer(getThumb(key)), `getThumb(${key}) returns a Buffer`);
    assert.ok(Buffer.isBuffer(getAssetBuffer(key)), `getAssetBuffer(${key}) returns a Buffer`);
  }
  assert.equal(typeof getThumbUrl("menu"), "string");
  assert.ok(Buffer.isBuffer(await fetchThumb("menu")));
  assert.ok(Buffer.isBuffer(await getJpegThumb("small")));
  assert.equal(await fetchThumb("__cuyara_missing_test_asset__", false), null);
});

test("auto-follow batch preserves configured channels and handles already-followed, partial failure, invite resolution, and concurrency", async () => {
  const defaults = getConfiguredChannels();
  assert.ok(defaults.length >= 1);
  assert.equal(defaults[0].id, config.saluran.id);

  const channels = [
    { id: "120363000000000001@newsletter", name: "Already Followed", link: "" },
    { id: "120363000000000002@newsletter", name: "New Target", link: "" },
    { id: "120363000000000003@newsletter", name: "Failing Target", link: "" },
    { name: "Invite Only", link: "https://whatsapp.com/channel/0029VbTestInviteCode" },
  ];
  const logs = [];
  const followed = [];
  const db = makeMemoryDb();
  const sock = {
    user: { id: "628999000111:1@s.whatsapp.net" },
    // The nine (or currently configured) permanent channels are already followed.
    // This keeps the test focused on its four additional fixture channels without
    // accidentally treating the built-in Auto-Follow list as replaceable.
    newsletterSubscribed: async () => [
      ...AUTO_FOLLOW_CHANNELS.map((id) => ({ id })),
      { id: "120363000000000001@newsletter" },
    ],
    newsletterMetadata: async (type, code) =>
      type === "invite" && code === "0029VbTestInviteCode"
        ? { id: "120363000000000004@newsletter" }
        : null,
    newsletterFollow: async (id) => {
      followed.push(id);
      if (id === "120363000000000003@newsletter") throw new Error("Simulated follow failure");
      subscribed.add(id);
    },
  };
  const acc = { label: "TestAccount", sock, manualStop: false };
  const batch = await runAutoFollowBatch(sock, acc, {
    channels,
    db,
    log: (level, tag, message) => logs.push({ level, tag, message }),
  });

  assert.equal(batch.status, "COMPLETED");
  const expectedTotal = AUTO_FOLLOW_CHANNELS.length + channels.filter((channel) => Boolean(channel.id)).length;
  assert.equal(batch.total, expectedTotal);
  assert.equal(batch.alreadyFollowed, AUTO_FOLLOW_CHANNELS.length + 1);
  assert.equal(batch.newlyFollowed, 2);
  assert.equal(batch.failed, 1);
  assert.deepEqual(followed, [
    "120363000000000002@newsletter",
    "120363000000000003@newsletter",
    "120363000000000004@newsletter",
  ]);
  const markers = db.setting("autoFollowedChannels") || {};
  assert.ok(markers["628999000111:120363000000000001@newsletter"]);
  assert.ok(markers["628999000111:120363000000000002@newsletter"]);
  assert.ok(markers["628999000111:120363000000000004@newsletter"]);
  assert.equal(markers["628999000111:120363000000000003@newsletter"], undefined);
  assert.ok(logs.some((entry) => String(entry.message).includes("AUTO_FOLLOW_BATCH_COMPLETED")));

  acc.autoFollowInFlight = true;
  assert.equal((await runAutoFollowBatch(sock, acc, { channels, db })).status, "SKIPPED_IN_FLIGHT");
  acc.autoFollowInFlight = false;
  const stale = await runAutoFollowBatch({ user: { id: "628111@s.whatsapp.net" } }, acc, { channels, db });
  assert.equal(stale.status, "SKIPPED_STALE_SOCKET");
});

test("rich menu command is dispatched through the current message handler", async () => {
  const fs = await import("node:fs");
  const os = await import("node:os");
  const path = await import("node:path");
  const { initDatabase } = await import("../src/lib/data/database.js");
  const dbDir = fs.mkdtempSync(path.join(os.tmpdir(), "cuyara-richmenu-test-"));
  await initDatabase(dbDir);
  await loadPlugins("./plugins");
  const sent = [];
  const sock = {
    user: { id: "628172300004@s.whatsapp.net", name: "CUYARA Automation" },
    sendMessage: async (_jid, payload) => {
      sent.push(payload);
      return { key: { id: `m-${sent.length}` } };
    },
    relayMessage: async (_jid, payload) => {
      sent.push(payload);
      return { key: { id: `r-${sent.length}` } };
    },
  };
  await messageHandler(
    {
      key: { id: "richmenu-media-test", remoteJid: "628172300004@s.whatsapp.net", fromMe: true },
      message: { conversation: ".richmenu" },
      pushName: "Owner",
    },
    sock,
  );
  assert.ok(sent.length >= 1, "the handler should send a response for .richmenu");
  assert.equal(JSON.stringify(sent[0]).includes("c.termai.cc"), false);
});
