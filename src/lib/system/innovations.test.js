import test from "node:test";
import assert from "node:assert/strict";
import {
  checkLoginLockout,
  recordLoginFailure,
  clearLoginFailure,
  issuePersistentToken,
  verifyPersistentToken,
  checkCommandRateLimit,
  encryptBufferAesGcm,
  decryptBufferAesGcm,
  isEncryptedBackup,
} from "./security-guard.js";
import { classifyMessageRisk } from "./anti-spam.js";
import { expandSpintax } from "./broadcast-store.js";
import { runWithMediaLimit, getMediaQueueStatus } from "./media-queue.js";
import { getFallbackStatus, setCached, getCached, clearResponseCache } from "./fallback-router.js";
import { auditPluginsStatic, listPluginPresets } from "./plugin-health.js";

test("security-guard: login lockout after 5 failures", () => {
  const ip = "test-ip-lock";
  clearLoginFailure(ip);
  for (let i = 0; i < 5; i++) recordLoginFailure(ip);
  const lock = checkLoginLockout(ip);
  assert.equal(lock.locked, true);
  assert.ok(lock.retryAfterSec > 0);
  clearLoginFailure(ip);
  assert.equal(checkLoginLockout(ip).locked, false);
});

test("security-guard: persistent token issue & verify", () => {
  const tok = issuePersistentToken("owner", "test");
  const rec = verifyPersistentToken(tok);
  assert.ok(rec);
  assert.equal(rec.role, "owner");
  assert.equal(verifyPersistentToken("invalid-token"), null);
});

test("security-guard: AES-256-GCM encrypted backup roundtrip", () => {
  const plain = Buffer.from("cuyara-secret-backup-payload");
  const enc = encryptBufferAesGcm(plain, "s3cr3t!");
  assert.equal(isEncryptedBackup(enc), true);
  const dec = decryptBufferAesGcm(enc, "s3cr3t!");
  assert.equal(dec.toString("utf8"), "cuyara-secret-backup-payload");
});

test("security-guard: command rate limit", () => {
  const key = "rl-test";
  assert.equal(checkCommandRateLimit(key, 2, 10_000).allowed, true);
  assert.equal(checkCommandRateLimit(key, 2, 10_000).allowed, true);
  assert.equal(checkCommandRateLimit(key, 2, 10_000).allowed, false);
});

test("anti-spam: detects judol and safe messages", () => {
  const bad = classifyMessageRisk("Daftar slot gacor maxwin hari ini di bit.ly/scam123", "u1");
  assert.equal(bad.risk, "high");
  assert.equal(bad.action, "block");
  const good = classifyMessageRisk("Halo kak, apakah stok produk masih ada?", "u2");
  assert.equal(good.risk, "low");
  assert.equal(good.action, "allow");
});

test("broadcast-store: expands nested spintax", () => {
  const out = expandSpintax("{Halo|Hai} {kak|gan}, selamat datang!");
  assert.match(out, /^(Halo|Hai) (kak|gan), selamat datang!$/);
});

test("media-queue: executes bounded concurrent jobs", async () => {
  const res = await Promise.all([
    runWithMediaLimit(async () => 1),
    runWithMediaLimit(async () => 2),
    runWithMediaLimit(async () => 3),
  ]);
  assert.deepEqual(res, [1, 2, 3]);
  assert.ok(getMediaQueueStatus().processed >= 3);
});

test("fallback-router: LRU cache and provider pools ready", () => {
  clearResponseCache();
  setCached("k1", { ok: 1 });
  assert.deepEqual(getCached("k1"), { ok: 1 });
  const st = getFallbackStatus();
  assert.ok(st.groups.length >= 6);
});

test("plugin-health: audits plugins and exposes presets", () => {
  const audit = auditPluginsStatic();
  assert.ok(audit.totalFiles >= 900);
  const presets = listPluginPresets();
  assert.ok(presets.presets.length >= 5);
});
