import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

import { isValidWebhookUrl } from "../src/lib/system/webhook-notifier.js";
import { compareSemver, verifySha256 } from "../src/lib/system/app-updater.js";
import { verifyInternalToken, isInternalServiceAuthorized, INTERNAL_TOKEN_HEADER } from "../src/lib/system/runtime-env.js";

const root = process.cwd();
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

test("Final validation: JNI bridge enforces chdir(appDir), log pipe forwarding, token redaction, and stays synced", () => {
  const setupCpp = read("android-setup/native/cuyara_node_bridge.cpp");
  const appCpp = read("android/app/src/main/cpp/cuyara_node_bridge.cpp");
  assert.equal(setupCpp, appCpp, "Both copies of cuyara_node_bridge.cpp must stay byte-identical");
  assert.match(appCpp, /chdir\(appDirCopy\.c_str\(\)\)/);
  assert.match(appCpp, /startLogForwarder\(\)/);
  assert.match(appCpp, /stopLogForwarder\(\)/);
  assert.match(appCpp, /redactToken\(/);
  assert.match(appCpp, /\[REDACTED\]/);
  assert.match(appCpp, /secureZero\(/);
});

test("Final validation: MainActivity.kt hardens WebView mixed content, file access, SSL cancellation, back nav, and never leaks IPC token", () => {
  const kt = read("android/app/src/main/java/com/cuyara/pro/MainActivity.kt");
  assert.match(kt, /MIXED_CONTENT_NEVER_ALLOW/);
  assert.match(kt, /allowFileAccess = false/);
  assert.match(kt, /allowFileAccessFromFileURLs = false/);
  assert.match(kt, /allowUniversalAccessFromFileURLs = false/);
  assert.match(kt, /override fun onReceivedSslError/);
  assert.match(kt, /handler\?\.cancel\(\)/);
  assert.ok(!kt.includes("handler?.proceed()"), "Must never bypass SSL errors");
  assert.match(kt, /onBackPressedDispatcher\.addCallback/);
  assert.ok(!kt.includes("getOrCreateInternalToken"), "Must never expose IPC token to WebView");
});

test("Final validation: CuyaraRuntimeManager.kt verifies strict HTTP 200 health and atomic asset stamp", () => {
  const mgr = read("android/app/src/main/java/com/cuyara/pro/CuyaraRuntimeManager.kt");
  assert.match(mgr, /HttpURLConnection\.HTTP_OK/);
  assert.match(mgr, /ASSET_STAMP_FILE\.tmp/);
  assert.match(mgr, /renameTo\(stampFile\)/);
});

test("Final validation: build-libnode-arm64.sh configures NDK flags and bundles libc++_shared.so if NEEDED", () => {
  const sh = read("android-setup/native/build-libnode-arm64.sh");
  assert.match(sh, /-fPIC -D__ANDROID_API__=/);
  assert.match(sh, /libc\+\+_shared\.so/);
  assert.match(sh, /libnode\.so\.sha256/);
});

test("Final validation: android-apk.yml bundles pure-JS node_modules, strips Linux x64 native addons, and checks exact signing identity", () => {
  const wf = read(".github/workflows/android-apk.yml");
  assert.match(wf, /npm ci --omit=dev --ignore-scripts/);
  assert.match(wf, /node_modules\/sharp/);
  assert.match(wf, /node_modules\/@napi-rs\/canvas/);
  assert.match(wf, /node_modules\/@roamhq\/wrtc/);
  assert.match(wf, /ELF\.\*x86-64/);
  assert.match(wf, /cuyara-pro-release/);
  assert.match(wf, /5c0c38affb5c10fcbf6ea3b978506c1c7c838c5dde7f2ac7c29320c6026b4bbb/);
  assert.match(wf, /sed -E/);
  assert.match(wf, /libc\+\+_shared\.so/);
});

test("Final validation: webhook-notifier.js blocks loopback, metadata, private IPv4/IPv6 URLs and allows public HTTPS", () => {
  assert.equal(isValidWebhookUrl("https://discord.com/api/webhooks/123/abc"), true);
  assert.equal(isValidWebhookUrl("https://api.telegram.org/bot123/sendMessage"), true);
  assert.equal(isValidWebhookUrl("http://127.0.0.1:3000/api/status"), false);
  assert.equal(isValidWebhookUrl("http://localhost:3000/api/bot/stop"), false);
  assert.equal(isValidWebhookUrl("http://169.254.169.254/latest/meta-data/"), false);
  assert.equal(isValidWebhookUrl("http://10.0.0.1/hook"), false);
  assert.equal(isValidWebhookUrl("http://172.16.0.5/hook"), false);
  assert.equal(isValidWebhookUrl("http://192.168.1.10/hook"), false);
  assert.equal(isValidWebhookUrl("http://[::1]:3000/hook"), false);
  assert.equal(isValidWebhookUrl("http://[::ffff:127.0.0.1]/hook"), false);
  assert.equal(isValidWebhookUrl("file:///etc/passwd"), false);
  assert.equal(isValidWebhookUrl("javascript:alert(1)"), false);
  const src = read("src/lib/system/webhook-notifier.js");
  assert.match(src, /redirect:\s*"error"/);
});

test("Final validation: server.js serveStatic enforces null-byte check and realpath symlink containment", () => {
  const srv = read("server.js");
  assert.match(srv, /decoded\.includes\("\\0"\)/);
  assert.match(srv, /fs\.realpathSync\(baseDir\)/);
  assert.match(srv, /fs\.realpathSync\(fullPath\)/);
  assert.match(srv, /realTarget\.startsWith\(realBase \+ path\.sep\)/);
});

test("Final validation: runtime-env.js constant-time internal token auth rejects missing, short, and mismatched tokens", () => {
  const prev = process.env.CUYARA_INTERNAL_TOKEN;
  try {
    delete process.env.CUYARA_INTERNAL_TOKEN;
    assert.equal(verifyInternalToken("any-valid-looking-token-1234"), false);

    process.env.CUYARA_INTERNAL_TOKEN = "short";
    assert.equal(verifyInternalToken("short"), false);

    const token = crypto.randomBytes(24).toString("hex");
    process.env.CUYARA_INTERNAL_TOKEN = token;
    assert.equal(verifyInternalToken(token), true);
    assert.equal(verifyInternalToken(token + "x"), false);
    assert.equal(isInternalServiceAuthorized({ headers: { [INTERNAL_TOKEN_HEADER]: token } }), true);
    assert.equal(isInternalServiceAuthorized({ headers: { [INTERNAL_TOKEN_HEADER]: "wrong" } }), false);
    assert.equal(isInternalServiceAuthorized({ headers: {} }), false);
  } finally {
    if (prev === undefined) delete process.env.CUYARA_INTERNAL_TOKEN;
    else process.env.CUYARA_INTERNAL_TOKEN = prev;
  }
});

test("Final validation: app-updater.js prevents downgrade and verifies SHA-256 constant-time", () => {
  assert.equal(compareSemver("1.0.0", "1.0.1"), -1);
  assert.equal(compareSemver("1.2.0", "1.1.9"), 1);
  assert.equal(compareSemver("1.0.0", "1.0.0-beta.1"), 1);
  const sample = Buffer.from("cuyara-pro-apk-integrity-check");
  const digest = crypto.createHash("sha256").update(sample).digest("hex");
  assert.equal(verifySha256(sample, digest).ok, true);
  assert.equal(verifySha256(sample, "0".repeat(64)).ok, false);
});

test("Final validation: forbidden legacy items remain absent", () => {
  assert.equal(fs.existsSync(path.join(root, "plugins/utama")), false, "plugins/utama must not exist");
  const wfNative = read(".github/workflows/build-node-android-arm64.yml");
  const wfApk = read(".github/workflows/android-apk.yml");
  assert.ok(!wfNative.includes("CUYARA-PUSH"));
  assert.ok(!wfApk.includes("CUYARA-PUSH"));
});
