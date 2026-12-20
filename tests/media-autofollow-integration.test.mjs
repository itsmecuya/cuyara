import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";

import config from "../config.js";
import {
  preloadThumbs,
  getThumb,
  getJpegThumb,
  getAssetBuffer,
  getThumbUrl,
  fetchThumb,
  resolveMediaSource,
  detectBufferMime,
  isValidImageBuffer,
  getMediaDiagnostics,
  STANDARD_THUMB_KEYS,
} from "../src/lib/core/media.js";
import { getAssetBuffer as assetManagerGetBuffer } from "../src/lib/core/asset-manager.js";
import { extendSocket } from "../src/lib/core/socket.js";
import { preloadReplyCard, buildReplyCard } from "../src/lib/core/reply-rich.js";
import { getConfiguredChannels, runAutoFollowBatch } from "../bot-runtime.js";
import { loadPlugins } from "../src/lib/core/plugins.js";
import { messageHandler } from "../src/handler.js";

function makeMemoryDb(initial = {}) {
  const settings = { ...initial };
  let saves = 0;
  return {
    setting(k, v) {
      if (v === undefined) return settings[k];
      settings[k] = v;
      return v;
    },
    save() {
      saves++;
    },
    _settings: settings,
    get _saves() {
      return saves;
    },
  };
}

test("media pipeline: preloads all bundled JPEG assets and resolves aliases synchronously", async () => {
  const info = await preloadThumbs();
  assert.equal(info.ok, true);
  assert.ok(info.totalAssets >= 6, `expected >= 6 real assets, got ${info.totalAssets}`);
  assert.equal(info.errors.length, 0);

  const diag = getMediaDiagnostics();
  assert.equal(diag.loadErrors.length, 0);
  for (const a of diag.assets) {
    assert.equal(a.valid, true, `asset ${a.name} should be valid`);
    assert.equal(a.mime, "image/jpeg", `asset ${a.name} should be JPEG`);
    assert.ok(a.bytes > 10_000, `asset ${a.name} should not be a 1x1 placeholder`);
  }

  for (const key of ["menu", "allmenu", "quoted", "reply", "small", "location", "welcome", "goodbye", "swgc", "pp-kosong", "elysia3"]) {
    const buf = getThumb(key);
    assert.equal(Buffer.isBuffer(buf), true, `getThumb(${key}) must return Buffer`);
    assert.equal(isValidImageBuffer(buf), true, `getThumb(${key}) must be valid image`);
    assert.ok(buf.length > 10_000, `getThumb(${key}) should be real image`);
  }

  // asset-manager.js must return Buffer synchronously (not Promise<Buffer(0)>)
  const syncAvatar = assetManagerGetBuffer("pp-kosong");
  assert.equal(Buffer.isBuffer(syncAvatar), true);
  assert.ok(syncAvatar.length > 10_000);
  assert.equal(detectBufferMime(syncAvatar), "image/jpeg");

  // getAssetBuffer with fallback: false returns null for unknown asset
  assert.equal(getAssetBuffer("does-not-exist-xyz", { fallback: false }), null);
  assert.equal(await fetchThumb("pinchat", false) instanceof Buffer, true);
  assert.equal(await fetchThumb("does-not-exist-xyz", false), null);
  assert.ok(STANDARD_THUMB_KEYS.includes("menu"));
  assert.equal(typeof getThumbUrl("menu"), "string");
});

test("media pipeline: getJpegThumb resizes thumbnails below WhatsApp limits", async () => {
  const allmenuThumb = await getJpegThumb("allmenu", { width: 300, height: 170, quality: 70 });
  assert.equal(detectBufferMime(allmenuThumb), "image/jpeg");
  assert.ok(allmenuThumb.length > 500 && allmenuThumb.length < 25_000, `allmenu thumb size=${allmenuThumb.length}`);

  const smallReplyThumb = await getJpegThumb("small", { width: 200, height: 200, quality: 72 });
  assert.equal(detectBufferMime(smallReplyThumb), "image/jpeg");
  assert.ok(smallReplyThumb.length > 500 && smallReplyThumb.length < 30_000, `small thumb size=${smallReplyThumb.length}`);
});

test("media pipeline: resolveMediaSource diagnoses valid, missing, corrupt, HTML, HTTP 404, and unreachable sources", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "cuyara-media-"));
  const corruptFile = path.join(tmpDir, "corrupt.jpg");
  const emptyFile = path.join(tmpDir, "empty.jpg");
  fs.writeFileSync(corruptFile, Buffer.from("not-an-image-bytes-at-all"));
  fs.writeFileSync(emptyFile, Buffer.alloc(0));

  const server = http.createServer((req, res) => {
    if (req.url === "/valid.jpg") {
      const buf = getThumb("leaderboard");
      res.writeHead(200, { "Content-Type": "image/jpeg", "Content-Length": buf.length });
      res.end(buf);
    } else if (req.url === "/html") {
      res.writeHead(200, { "Content-Type": "text/html" });
      res.end("<!doctype html><html><body>Error page</body></html>");
    } else if (req.url === "/notfound") {
      res.writeHead(404, { "Content-Type": "text/plain" });
      res.end("Not found");
    } else {
      res.writeHead(500);
      res.end("err");
    }
  });

  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Valid local asset
    const localOk = await resolveMediaSource("src/assets/thumbs/leaderboard.jpg", { expectImage: true });
    assert.equal(localOk.ok, true);
    assert.equal(localOk.mime, "image/jpeg");

    // 2. Missing local file
    const missing = await resolveMediaSource(path.join(tmpDir, "missing.jpg"), { expectImage: true });
    assert.equal(missing.ok, false);
    assert.equal(missing.reason, "file_not_found");

    // 3. Empty file
    const empty = await resolveMediaSource(emptyFile, { expectImage: true });
    assert.equal(empty.ok, false);
    assert.equal(empty.reason, "empty_or_corrupt");

    // 4. Corrupt image bytes
    const corrupt = await resolveMediaSource(corruptFile, { expectImage: true });
    assert.equal(corrupt.ok, false);
    assert.equal(corrupt.reason, "empty_or_corrupt");

    // 5. Valid HTTP image URL
    const httpOk = await resolveMediaSource(`${baseUrl}/valid.jpg`, { expectImage: true, retries: 0 });
    assert.equal(httpOk.ok, true);
    assert.equal(httpOk.mime, "image/jpeg");

    // 6. HTML disguised as image URL
    const htmlErr = await resolveMediaSource(`${baseUrl}/html`, { expectImage: true, retries: 0 });
    assert.equal(htmlErr.ok, false);
    assert.equal(htmlErr.reason, "invalid_mime");

    // 7. HTTP 404
    const http404 = await resolveMediaSource(`${baseUrl}/notfound`, { expectImage: true, retries: 0 });
    assert.equal(http404.ok, false);
    assert.equal(http404.reason, "http_error");
    assert.equal(http404.status, 404);

    // 8. socket.sendMedia rejects HTML response instead of forwarding garbage
    const sock = extendSocket({
      user: { id: "62811111111@s.whatsapp.net" },
      sendMessage: async (_jid, payload) => payload,
    });
    await assert.rejects(
      () => sock.sendMedia("62822222222@s.whatsapp.net", `${baseUrl}/html`),
      /Invalid media source/i,
    );

    // 9. socket.sendPreview compresses thumbnail to compact JPEG buffer
    const previewPayload = await sock.sendPreview("62822222222@s.whatsapp.net", "Halo", {
      thumbnail: getThumb("menu"),
    });
    const extThumb = previewPayload?.contextInfo?.externalAdReply?.thumbnail;
    assert.equal(Buffer.isBuffer(extThumb), true);
    assert.equal(detectBufferMime(extThumb), "image/jpeg");
    assert.ok(extThumb.length < 25_000);
  } finally {
    server.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("reply-rich and settings integration: local fallback thumbnail and merged settings", async () => {
  await preloadReplyCard();
  const card = buildReplyCard("Halo CUYARA");
  const thumb = card?.extendedTextMessage?.jpegThumbnail;
  assert.equal(Buffer.isBuffer(thumb), true);
  assert.equal(detectBufferMime(thumb), "image/jpeg");
  assert.ok(thumb.length > 500 && thumb.length < 30_000);

  // Merged settings modules are accessible on config
  assert.equal(typeof config.APIkey, "object");
  assert.equal(typeof config.groupProtection, "object");
  assert.equal(typeof config.payment, "object");
  assert.equal(typeof config.pterodactyl, "object");
});

test("auto-follow batch: handles multiple channels, partial failure, dedup, invite resolution, and concurrency guard", async () => {
  const defaultList = getConfiguredChannels();
  assert.ok(defaultList.length >= 1);
  assert.equal(defaultList[0].id, config.saluran.id);

  const channels = [
    { id: "120363000000000001@newsletter", name: "Already Followed CH", link: "" },
    { id: "120363000000000002@newsletter", name: "New Target CH", link: "" },
    { id: "120363000000000003@newsletter", name: "Failing CH", link: "" },
    { name: "Invite Only CH", link: "https://whatsapp.com/channel/0029VbTestInviteCode" },
  ];

  const logs = [];
  const logFn = (level, tag, text) => logs.push({ level, tag, text });
  const followedCalls = [];
  const db = makeMemoryDb();

  const sock = {
    user: { id: "628999000111:1@s.whatsapp.net" },
    newsletterSubscribed: async () => [
      { id: "120363000000000001@newsletter" },
    ],
    newsletterMetadata: async (type, code) => {
      if (type === "invite" && code === "0029VbTestInviteCode") {
        return { id: "120363000000000004@newsletter" };
      }
      return null;
    },
    newsletterFollow: async (id) => {
      followedCalls.push(id);
      if (id === "120363000000000003@newsletter") {
        throw new Error("Simulated follow failure");
      }
    },
  };
  const acc = { label: "TestAkun", sock, manualStop: false };

  const batch = await runAutoFollowBatch(sock, acc, { channels, db, log: logFn });
  assert.equal(batch.status, "AUTO_FOLLOW_BATCH_COMPLETED");
  assert.equal(batch.total, 4);
  assert.equal(batch.alreadyFollowed, 1);
  assert.equal(batch.followed, 2);
  assert.equal(batch.failed, 1);
  assert.deepEqual(followedCalls, [
    "120363000000000002@newsletter",
    "120363000000000003@newsletter",
    "120363000000000004@newsletter",
  ]);

  // DB markers written only for confirmed live + followed channels (never for failing channel)
  const markers = db.setting("autoFollowedChannels") || {};
  assert.ok(markers["628999000111:120363000000000001@newsletter"]);
  assert.ok(markers["628999000111:120363000000000002@newsletter"]);
  assert.ok(markers["628999000111:120363000000000004@newsletter"]);
  assert.equal(markers["628999000111:120363000000000003@newsletter"], undefined);

  // Required terminal-style batch log tokens must all appear
  const joinedLogs = logs.map((l) => l.text).join("\n");
  for (const token of [
    "AUTO_FOLLOW_BATCH_STARTED",
    "AUTO_FOLLOW_CHANNEL_CHECK",
    "AUTO_FOLLOW_ALREADY_FOLLOWED",
    "AUTO_FOLLOW_CHANNEL_ATTEMPT",
    "AUTO_FOLLOW_SUCCESS",
    "AUTO_FOLLOW_FAILED",
    "AUTO_FOLLOW_BATCH_COMPLETED",
  ]) {
    assert.ok(joinedLogs.includes(token), `expected log token ${token}`);
  }

  // Concurrency guard prevents overlapping batch execution
  acc.autoFollowInFlight = true;
  const skipped = await runAutoFollowBatch(sock, acc, { channels, db, log: logFn });
  assert.equal(skipped.status, "SKIPPED_IN_FLIGHT");
  acc.autoFollowInFlight = false;

  // Stale socket exits safely
  const stale = await runAutoFollowBatch({ user: { id: "628111@s.whatsapp.net" } }, acc, { channels, db, log: logFn });
  assert.equal(stale.status, "SKIPPED_STALE_SOCKET");
});

test("menu integration: #richmenu runs through messageHandler with local media pipeline", async () => {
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
  const res = await messageHandler(
    {
      key: { id: "richmenu-media-test", remoteJid: "628172300004@s.whatsapp.net", fromMe: true },
      message: { conversation: "#richmenu" },
      pushName: "Owner",
    },
    sock,
  );
  assert.equal(res.matched, true);
  assert.equal(res.ok, true);
  assert.ok(sent.length >= 1);
  const serialized = JSON.stringify(sent[0]);
  assert.equal(serialized.includes("c.termai.cc"), false, "richmenu must not hardcode external dead URL");
});
