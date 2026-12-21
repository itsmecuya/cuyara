import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const root = process.cwd();

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

function walkFiles(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, acc);
    else acc.push(full);
  }
  return acc;
}

test("Phase 2B/3: no unsafe process.cwd() references remain outside runtime-env.js", () => {
  const files = walkFiles(path.join(root, "src")).filter((f) => /\.(js|mjs|cjs)$/.test(f));
  const offenders = [];
  for (const file of files) {
    const rel = path.relative(root, file).replace(/\\/g, "/");
    if (rel === "src/lib/system/runtime-env.js") continue;
    const text = fs.readFileSync(file, "utf8");
    if (text.includes("process.cwd()")) offenders.push(rel);
  }
  assert.deepEqual(offenders, []);
});

test("Phase 2B/3: zero static @napi-rs/canvas imports or top-level requires remain in src/", () => {
  const files = walkFiles(path.join(root, "src")).filter((f) => /\.(js|mjs|cjs)$/.test(f));
  const staticRe = /^(import\s+.*from\s+["']@napi-rs\/canvas["']|const\s+.*require\(["']@napi-rs\/canvas["']\))/m;
  const offenders = [];
  for (const file of files) {
    const rel = path.relative(root, file).replace(/\\/g, "/");
    if (staticRe.test(fs.readFileSync(file, "utf8"))) offenders.push(rel);
  }
  assert.deepEqual(offenders, []);
});

test("Phase 2B/3: asset-manager.js returns valid PNG Buffer synchronously when canvas is disabled", async () => {
  const prev = process.env.CUYARA_DISABLE_CANVAS;
  process.env.CUYARA_DISABLE_CANVAS = "1";
  try {
    const mod = await import(`../src/lib/core/asset-manager.js?t=${Date.now()}`);
    const buf = mod.getAssetBuffer("pp-kosong");
    assert.ok(Buffer.isBuffer(buf));
    assert.ok(buf.length > 8);
    // PNG magic bytes
    assert.deepEqual(Array.from(buf.subarray(0, 4)), [0x89, 0x50, 0x4e, 0x47]);
  } finally {
    if (prev === undefined) delete process.env.CUYARA_DISABLE_CANVAS;
    else process.env.CUYARA_DISABLE_CANVAS = prev;
  }
});

test("Phase 2B/3: timothy-canvas.cjs and auralys-poster.cjs load cleanly with CUYARA_DISABLE_CANVAS=1", () => {
  const prev = process.env.CUYARA_DISABLE_CANVAS;
  process.env.CUYARA_DISABLE_CANVAS = "1";
  try {
    const timothyPath = path.join(root, "src/lib/features/timothy-canvas.cjs");
    const auralysPath = path.join(root, "src/lib/features/auralys-poster.cjs");
    delete require.cache[require.resolve(timothyPath)];
    delete require.cache[require.resolve(auralysPath)];
    const timothy = require(timothyPath);
    const auralys = require(auralysPath);
    assert.equal(typeof timothy.generate, "function");
    assert.equal(typeof auralys.makePoster, "function");
  } finally {
    if (prev === undefined) delete process.env.CUYARA_DISABLE_CANVAS;
    else process.env.CUYARA_DISABLE_CANVAS = prev;
  }
});

test("Phase 2B: JNI bridge & CMakeLists enforce 16 KB alignment, state machine, loopback, and token wipe", () => {
  const cmake = read("android-setup/native/CMakeLists.txt");
  const cpp = read("android-setup/native/cuyara_node_bridge.cpp");
  const sh = read("android-setup/native/build-libnode-arm64.sh");
  assert.match(cmake, /max-page-size=16384/);
  assert.match(cmake, /FATAL_ERROR/);
  assert.match(cpp, /enum class RuntimeState/);
  assert.match(cpp, /nativeGetState/);
  assert.match(cpp, /nativeIsRunning/);
  assert.match(cpp, /nativeGetLastError/);
  assert.match(cpp, /isLoopbackHost/);
  assert.match(cpp, /secureZero/);
  assert.match(sh, /ELF64/);
  assert.match(sh, /AArch64/);
  assert.match(sh, /0x4000/);
  assert.match(sh, /SHASUMS256\.txt/);
});

test("Phase 3: Android Gradle project satisfies com.cuyara.pro, security, lifecycle, and no-fake-binary contracts", () => {
  const required = [
    "android/settings.gradle",
    "android/build.gradle",
    "android/gradle.properties",
    "android/gradle/wrapper/gradle-wrapper.properties",
    "android/app/build.gradle",
    "android/app/proguard-rules.pro",
    "android/app/src/main/AndroidManifest.xml",
    "android/app/src/main/res/xml/network_security_config.xml",
    "android/app/src/main/res/xml/file_paths.xml",
    "android/app/src/main/res/values/strings.xml",
    "android/app/src/main/res/values/styles.xml",
    "android/app/src/main/cpp/CMakeLists.txt",
    "android/app/src/main/cpp/cuyara_node_bridge.cpp",
    "android/app/src/main/java/com/cuyara/pro/CuyaraNodeBridge.kt",
    "android/app/src/main/java/com/cuyara/pro/CuyaraRuntimeManager.kt",
    "android/app/src/main/java/com/cuyara/pro/CuyaraBotService.kt",
    "android/app/src/main/java/com/cuyara/pro/MainActivity.kt",
    "android/app/src/main/java/com/cuyara/pro/PermissionsOnboarding.kt",
    "android/app/src/main/java/com/cuyara/pro/AppUpdateHelper.kt",
  ];
  for (const rel of required) {
    assert.ok(fs.existsSync(path.join(root, rel)), `Missing required file: ${rel}`);
  }

  const appGradle = read("android/app/build.gradle");
  assert.match(appGradle, /applicationId\s*=\s*"com\.cuyara\.pro"/);
  assert.match(appGradle, /minSdk\s*=\s*26/);
  assert.match(appGradle, /targetSdk\s*=\s*35/);
  assert.match(appGradle, /abiFilters\s+"arm64-v8a"/);
  assert.match(appGradle, /useLegacyPackaging\s*=\s*false/);
  assert.match(appGradle, /cuyara\.requireNative/);

  const manifest = read("android/app/src/main/AndroidManifest.xml");
  assert.match(manifest, /android:usesCleartextTraffic="false"/);
  assert.match(manifest, /android:foregroundServiceType="dataSync\|specialUse"/);
  assert.match(manifest, /FOREGROUND_SERVICE_SPECIAL_USE/);
  assert.match(manifest, /PROPERTY_SPECIAL_USE_FGS_SUBTYPE/);
  assert.match(manifest, /network_security_config/);

  const netCfg = read("android/app/src/main/res/xml/network_security_config.xml");
  assert.match(netCfg, /base-config cleartextTrafficPermitted="false"/);
  assert.match(netCfg, /127\.0\.0\.1/);

  const service = read("android/app/src/main/java/com/cuyara/pro/CuyaraBotService.kt");
  assert.match(service, /override fun onTimeout\(/);
  assert.match(service, /FOREGROUND_SERVICE_TYPE_DATA_SYNC/);
  assert.match(service, /CuyaraRuntimeManager/);

  const mainAct = read("android/app/src/main/java/com/cuyara/pro/MainActivity.kt");
  assert.ok(!mainAct.includes("getOrCreateInternalToken"), "MainActivity must never expose IPC token");
  assert.ok(!fs.existsSync(path.join(root, "android/app/src/main/cpp/prebuilt/arm64-v8a/libnode.so")), "Must not ship fake libnode.so");
});

test("Phase 4: GitHub Actions workflows enforce pinned NDK/Gradle, ELF/16KB checks, Linux binary guard, and 4 signing secrets", () => {
  const nativeWf = read(".github/workflows/build-node-android-arm64.yml");
  assert.match(nativeWf, /workflow_dispatch/);
  assert.match(nativeWf, /27\.2\.12479018/);
  assert.match(nativeWf, /3\.22\.1/);
  assert.match(nativeWf, /cuyara-libnode-android-arm64/);
  assert.match(nativeWf, /llvm-readelf/);

  const apkWf = read(".github/workflows/android-apk.yml");
  assert.match(apkWf, /workflow_dispatch/);
  assert.match(apkWf, /gradle-version:\s*"8\.10\.2"/);
  assert.match(apkWf, /ELF\.\*x86-64/);
  assert.match(apkWf, /0x4000/);
  assert.match(apkWf, /ANDROID_KEYSTORE_BASE64/);
  assert.match(apkWf, /ANDROID_KEYSTORE_PASSWORD/);
  assert.match(apkWf, /ANDROID_KEY_ALIAS/);
  assert.match(apkWf, /ANDROID_KEY_PASSWORD/);
  assert.match(apkWf, /apksigner/);
});
