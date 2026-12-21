import test from "node:test";
import assert from "node:assert/strict";

import { runFfmpeg, prepareAndroidFfmpegArgs, prepareAndroidMpeg4FallbackArgs } from "../src/lib/system/ffmpeg-loader.js";

import {
  executeNativeFfmpeg,
  getNativeMediaCapabilities,
  isNativeMediaBridgeConfigured,
  renderNativeStickerCanvas,
  renderNativeCanvasScene,
  renderNativePdfPage,
} from "../src/lib/system/native-media-bridge.js";

test("Android media bridge is unavailable without JNI-injected loopback credentials", async () => {
  const oldPort = process.env.CUYARA_MEDIA_BRIDGE_PORT;
  const oldToken = process.env.CUYARA_MEDIA_BRIDGE_TOKEN;
  delete process.env.CUYARA_MEDIA_BRIDGE_PORT;
  delete process.env.CUYARA_MEDIA_BRIDGE_TOKEN;
  try {
    assert.equal(isNativeMediaBridgeConfigured(), false);
    await assert.rejects(
      getNativeMediaCapabilities(),
      (error) => error.code === "CUYARA_MEDIA_BRIDGE_UNAVAILABLE",
    );
    await assert.rejects(
      renderNativeStickerCanvas({ width: 256, height: 256 }),
      (error) => error.code === "CUYARA_MEDIA_BRIDGE_UNAVAILABLE",
    );
    await assert.rejects(
      renderNativeCanvasScene({ width: 640, height: 640, layers: [{ type: "text", text: "CUYARA" }] }),
      (error) => error.code === "CUYARA_MEDIA_BRIDGE_UNAVAILABLE",
    );
    await assert.rejects(
      renderNativePdfPage({ pdfBytes: Buffer.from("%PDF-test"), pageIndex: 0 }),
      (error) => error.code === "CUYARA_MEDIA_BRIDGE_UNAVAILABLE",
    );
  } finally {
    if (oldPort === undefined) delete process.env.CUYARA_MEDIA_BRIDGE_PORT;
    else process.env.CUYARA_MEDIA_BRIDGE_PORT = oldPort;
    if (oldToken === undefined) delete process.env.CUYARA_MEDIA_BRIDGE_TOKEN;
    else process.env.CUYARA_MEDIA_BRIDGE_TOKEN = oldToken;
  }
});

test("Native FFmpeg bridge rejects empty argument lists before making a request", async () => {
  await assert.rejects(
    executeNativeFfmpeg([]),
    (error) => error instanceof TypeError,
  );
});

test("Native FFmpeg failures retain return code and encoder diagnostics", async () => {
  const oldPort = process.env.CUYARA_MEDIA_BRIDGE_PORT;
  const oldToken = process.env.CUYARA_MEDIA_BRIDGE_TOKEN;
  const originalFetch = globalThis.fetch;
  process.env.CUYARA_MEDIA_BRIDGE_PORT = "43211";
  process.env.CUYARA_MEDIA_BRIDGE_TOKEN = "b".repeat(48);
  globalThis.fetch = async (url) => {
    const payload = String(url).includes("/ffmpeg/exec")
      ? { ok: true, sessionId: 456 }
      : { ok: true, status: "failed", returnCode: 1, output: "Unknown encoder 'libwebp'", error: "" };
    return { ok: true, status: 200, json: async () => payload };
  };
  try {
    await assert.rejects(
      executeNativeFfmpeg(["-i", "in.mp4", "out.webp"], { pollIntervalMs: 100 }),
      (error) => error.code === "CUYARA_FFMPEG_SESSION_FAILED" &&
        /return code: 1/.test(error.message) && /Unknown encoder 'libwebp'/.test(error.message),
    );
  } finally {
    globalThis.fetch = originalFetch;
    if (oldPort === undefined) delete process.env.CUYARA_MEDIA_BRIDGE_PORT;
    else process.env.CUYARA_MEDIA_BRIDGE_PORT = oldPort;
    if (oldToken === undefined) delete process.env.CUYARA_MEDIA_BRIDGE_TOKEN;
    else process.env.CUYARA_MEDIA_BRIDGE_TOKEN = oldToken;
  }
});


test("Android Kotlin and JNI sources expose only authenticated loopback media routes", async () => {
  const fs = await import("node:fs");
  const path = await import("node:path");
  const kotlin = fs.readFileSync(
    path.resolve("android/app/src/main/java/com/cuyara/pro/NativeMediaBridge.kt"),
    "utf8",
  );
  const bridge = fs.readFileSync(
    path.resolve("android/app/src/main/java/com/cuyara/pro/CuyaraNodeBridge.kt"),
    "utf8",
  );
  const cpp = fs.readFileSync(
    path.resolve("android/app/src/main/cpp/cuyara_node_bridge.cpp"),
    "utf8",
  );
  const copiedCpp = fs.readFileSync(
    path.resolve("android-setup/native/cuyara_node_bridge.cpp"),
    "utf8",
  );
  const rankCanvas = fs.readFileSync(
    path.resolve("src/lib/core/rank-canvas.js"),
    "utf8",
  );
  const bratVideo = fs.readFileSync(
    path.resolve("plugins/rich/bratvidaudio.js"),
    "utf8",
  );
  assert.match(rankCanvas, /renderNativeTextCard/);
  assert.match(rankCanvas, /renderNativeStickerCanvas/);
  assert.match(bratVideo, /runFfmpeg as runSharedFfmpeg/);
  assert.match(bratVideo, /runSharedFfmpeg\(args/);
  assert.match(bratVideo, /renderNativeStickerCanvas/);
  assert.doesNotMatch(bratVideo, /from ["']node:child_process["']|execFileAsync|from ["']ffmpeg-static["']|from ["']@ffmpeg-installer\/ffmpeg["']/);
  const bratEmoji = fs.readFileSync(
    path.resolve("src/lib/core/brat-emoji.js"),
    "utf8",
  );
  assert.match(bratEmoji, /renderNativeBratAnimation/);
  assert.match(bratEmoji, /executeNativeFfmpeg/);
  assert.match(bratEmoji, /renderNativeStickerCanvas/);
  assert.doesNotMatch(bratVideo, /import \{ createCanvas \} from "@napi-rs\/canvas"/);
  assert.match(kotlin, /InetAddress\.getByName\("127\.0\.0\.1"\)/);
  assert.match(kotlin, /x-cuyara-media-token/);
  assert.match(kotlin, /\/canvas\/render/);
  assert.ok(kotlin.includes("/canvas/scene"));
  assert.ok(kotlin.includes("fun renderCanvasScene("));
  assert.match(kotlin, /clipCircle/);
  assert.match(kotlin, /inJustDecodeBounds = true/);
  assert.match(kotlin, /inSampleSize = sampleSize/);
  assert.match(kotlin, /sourceWidth in 1\.\.32768/);
  assert.match(kotlin, /coerceAtMost\(4096\)/);
  assert.match(kotlin, /268_435_456L/);
  assert.match(kotlin, /canvas\.clipPath\(clip\)/);
  assert.match(kotlin, /\/pdf\/render/);
  assert.match(kotlin, /PdfRenderer\(descriptor\)/);
  assert.match(kotlin, /androidPdfRenderer/);
  assert.match(kotlin, /val candidatePath = File\(path\)\.canonicalPath/);
  assert.match(kotlin, /candidatePath\.startsWith\(rootPath \+ File\.separator\)/);
  assert.match(kotlin, /path\.length <= 4096/);

  assert.match(kotlin, /\/ffmpeg\/exec/);
  assert.match(bridge, /mediaEndpoint\.port/);
  assert.match(bridge, /mediaEndpoint\.token/);
  assert.match(cpp, /CUYARA_MEDIA_BRIDGE_PORT/);
  assert.match(cpp, /CUYARA_MEDIA_BRIDGE_TOKEN/);
  assert.match(cpp, /mediaTokenCopy/);
  assert.equal(cpp, copiedCpp, "CMake source and authoritative copied JNI source must remain identical.");
  assert.doesNotMatch(cpp, /setenv\("CUYARA_DISABLE_(SHARP|CANVAS|FFMPEG)"/);
});

test("shared FFmpeg runner routes configured Android bridge jobs without desktop binary lookup", async () => {
  const oldPort = process.env.CUYARA_MEDIA_BRIDGE_PORT;
  const oldToken = process.env.CUYARA_MEDIA_BRIDGE_TOKEN;
  const originalFetch = globalThis.fetch;
  process.env.CUYARA_MEDIA_BRIDGE_PORT = "43210";
  process.env.CUYARA_MEDIA_BRIDGE_TOKEN = "a".repeat(48);
  const requests = [];
  globalThis.fetch = async (url, options = {}) => {
    requests.push({ url: String(url), options });
    const payload = String(url).includes("/ffmpeg/exec")
      ? { ok: true, sessionId: 123 }
      : { ok: true, status: "success", returnCode: 0 };
    return { ok: true, status: 200, json: async () => payload };
  };
  try {
    const result = await runFfmpeg(["-version"], { timeoutMs: 2000, maxBuffer: 1024 });
    assert.equal(result.native, true);
    assert.equal(result.code, 0);
    assert.equal(requests.length, 2);
    assert.match(requests[0].url, /127\.0\.0\.1:43210\/ffmpeg\/exec$/);
    assert.match(requests[1].url, /127\.0\.0\.1:43210\/ffmpeg\/job\?id=123$/);
    assert.equal(requests[0].options.headers["x-cuyara-media-token"], "a".repeat(48));
  } finally {
    globalThis.fetch = originalFetch;
    if (oldPort === undefined) delete process.env.CUYARA_MEDIA_BRIDGE_PORT;
    else process.env.CUYARA_MEDIA_BRIDGE_PORT = oldPort;
    if (oldToken === undefined) delete process.env.CUYARA_MEDIA_BRIDGE_TOKEN;
    else process.env.CUYARA_MEDIA_BRIDGE_TOKEN = oldToken;
  }
});

test("photolive uses the shared FFmpeg runner rather than desktop-only imports or child processes", async () => {
  const fs = await import("node:fs");
  const source = fs.readFileSync("plugins/convert/photolive.js", "utf8");
  assert.match(source, /runFfmpeg/);
  assert.doesNotMatch(source, /@ffmpeg-installer\/ffmpeg|child_process|execFile\s*\(/);
});

test("audiosticker uses the shared FFmpeg runner and no direct desktop process API", async () => {
  const fs = await import("node:fs");
  const source = fs.readFileSync("plugins/convert/audiosticker.js", "utf8");
  assert.match(source, /runFfmpeg/);
  assert.doesNotMatch(source, /node:child_process|execFileAsync\s*\(|execFile\s*\(/);
});

test("voice note conversion uses shared FFmpeg runner instead of desktop spawn", async () => {
  const fs = await import("node:fs");
  const source = fs.readFileSync("src/lib/core/vn-audio.js", "utf8");
  assert.match(source, /runFfmpeg/);
  assert.doesNotMatch(source, /node:child_process|spawn\s*\(/);
});

test("audio effects use shared FFmpeg runner instead of desktop execFile", async () => {
  const fs = await import("node:fs");
  const source = fs.readFileSync("src/lib/features/elysia-audiofx.js", "utf8");
  assert.match(source, /runFfmpeg/);
  assert.doesNotMatch(source, /node:child_process|execFileAsync\s*\(/);
});

test("channel audio sticker conversion uses shared FFmpeg runner", async () => {
  const fs = await import("node:fs");
  const source = fs.readFileSync("plugins/channel/upstikeraudio.js", "utf8");
  assert.match(source, /runFfmpeg/);
  assert.doesNotMatch(source, /node:child_process|execFileAsync\s*\(/);
});

test("audio cutting uses shared FFmpeg runner instead of desktop spawn", async () => {
  const fs = await import("node:fs");
  const source = fs.readFileSync("plugins/audio/cut.js", "utf8");
  assert.match(source, /runFfmpeg/);
  assert.doesNotMatch(source, /child_process|spawn\s*\(/);
});

test("media trimming uses shared FFmpeg runner for audio and video", async () => {
  const fs = await import("node:fs");
  const source = fs.readFileSync("plugins/tools/trim.js", "utf8");
  assert.match(source, /runFfmpeg/);
  assert.doesNotMatch(source, /execFileAsync|@ffmpeg-installer|child_process/);
});

test("tovn and voice plugins use shared FFmpeg runner instead of stripped desktop binaries", async () => {
  const fs = await import("node:fs");
  for (const file of ["plugins/convert/tovn.js", "plugins/convert/voice.js"]) {
    const source = fs.readFileSync(file, "utf8");
    assert.match(source, /runFfmpeg/);
    assert.doesNotMatch(source, /@ffmpeg-installer\/ffmpeg|child_process|spawn\s*\(/);
    assert.match(source, /finally\s*\{/);
  }
});

test("SWHD and TOHD video conversion use the shared native FFmpeg runner", async () => {
  const fs = await import("node:fs");
  for (const file of ["plugins/premium/swhd.js", "plugins/tools/tohd.js"]) {
    const source = fs.readFileSync(file, "utf8");
    assert.match(source, /runFfmpeg/);
    assert.doesNotMatch(source, /@ffmpeg-installer\/ffmpeg|execFileAsync|child_process|execFile\s*\(/);
  }
});

test("video stabilization uses the shared FFmpeg bridge and no desktop process API", async () => {
  const fs = await import("node:fs");
  const source = fs.readFileSync("plugins/tools/stabilize.js", "utf8");
  assert.match(source, /runFfmpeg/);
  assert.doesNotMatch(source, /node:child_process|execFileAsync|execFile\s*\(/);
});

test("Dailymotion and TeraBox video conversion use the shared FFmpeg runner", async () => {
  const fs = await import("node:fs");
  for (const file of ["plugins/download/dailymotiondl.js", "plugins/download/terabox.js"]) {
    const source = fs.readFileSync(file, "utf8");
    assert.match(source, /runFfmpeg/);
    assert.doesNotMatch(source, /child_process|execFileAsync|execFile\s*\(/);
    assert.match(source, /finally\s*\{/);
  }
});

test("Brat Gojo video encoding uses the shared FFmpeg runner", async () => {
  const fs = await import("node:fs");
  const source = fs.readFileSync("plugins/sticker/bratgojo.js", "utf8");
  assert.match(source, /runFfmpeg/);
  assert.doesNotMatch(source, /child_process|execFileAsync|execFile\s*\(/);
});

test("NekoPoi stream conversion uses the shared FFmpeg runner", async () => {
  const fs = await import("node:fs");
  const source = fs.readFileSync("plugins/anime/nekopoi.js", "utf8");
  assert.match(source, /runFfmpeg/);
  assert.doesNotMatch(source, /node:child_process|execFileAsync|execFile\s*\(/);
});

test("HD video enhancement uses FFmpegKit runner for probing and encoding", async () => {
  const fs = await import("node:fs");
  const source = fs.readFileSync("plugins/tools/remini.js", "utf8");
  assert.match(source, /runFfmpegNative/);
  assert.doesNotMatch(source, /node:child_process|execFileAsync|execFile\s*\(/);
  assert.match(source, /Duration:/);
  assert.match(source, /Video:/);
});

test("shared media scraper conversions use the native FFmpeg runner", async () => {
  const fs = await import("node:fs");
  const source = fs.readFileSync("src/lib/system/media-scraper.js", "utf8");
  assert.match(source, /runFfmpeg/);
  assert.doesNotMatch(source, /child_process|spawn\s*\(\s*['"]ffmpeg|promisify\(exec\)/);
});

test("shared image processor routes image work through FFmpegKit without Sharp", async () => {
  const fs = await import("node:fs");
  const source = fs.readFileSync("src/lib/system/image-processor.js", "utf8");
  assert.match(source, /runFfmpeg/);
  assert.match(source, /mkdtemp/);
  assert.match(source, /finally/);
  assert.match(source, /map_metadata/);
  assert.doesNotMatch(source, /from ["']sharp["']|require\(["']sharp["']\)/);
});

test("basic image tools use the shared native FFmpeg image adapter", async () => {
  const fs = await import("node:fs");
  for (const file of [
    "plugins/convert/blur.js",
    "plugins/convert/compress.js",
    "plugins/convert/hd.js",
    "plugins/tools/stripmeta.js",
    "plugins/tools/sensor.js",
    "plugins/canvas/topixel.js"
  ]) {
    const source = fs.readFileSync(file, "utf8");
    assert.match(source, /processImageWithFfmpeg/);
    assert.doesNotMatch(source, /from ["']sharp["']|require\(["']sharp["']\)/);
  }
});

test("additional image commands avoid Sharp and use the shared FFmpeg image adapter", async () => {
  const fs = await import("node:fs");
  for (const file of [
    "plugins/sticker/toimg.js",
    "plugins/tools/cekmeta.js",
    "plugins/tools/kompres.js",
    "plugins/convert/audiosticker.js"
  ]) {
    const source = fs.readFileSync(file, "utf8");
    assert.match(source, /processImageWithFfmpeg|probeImageWithFfmpeg|convertImageToWebp/);
    assert.doesNotMatch(source, /from ["']sharp["']|require\(["']sharp["']\)/);
  }
});

test("additional video and audio tools use the shared FFmpeg runner", async () => {
  const fs = await import("node:fs");
  for (const file of [
    "plugins/tools/kompres.js",
    "plugins/convert/compressvid.js",
    "plugins/convert/tomp3.js",
    "plugins/owner/callmp3.js",
    "plugins/premium/swhdv2.js",
    "plugins/sticker/tovideo.js",
    "plugins/tools/audiosticker2.js",
    "plugins/sticker/sticker2.js"
  ]) {
    const source = fs.readFileSync(file, "utf8");
    assert.match(source, /runFfmpeg/);
    assert.doesNotMatch(source, /@ffmpeg-installer\/ffmpeg|execFileAsync|FFMPEG_BIN|child_process|spawn\s*\(/);
  }
});

test("pool media tools use FFmpegKit instead of desktop spawn or Sharp", async () => {
  const fs = await import("node:fs");
  const source = fs.readFileSync("plugins/convert/pooltools.js", "utf8");
  assert.match(source, /runFfmpeg/);
  assert.match(source, /processImageWithFfmpeg/);
  assert.doesNotMatch(source, /from ["']sharp["']|from ["']@ffmpeg-installer\/ffmpeg["']|spawn\s*\(/);
});

test("additional sticker and maker image routes use the native FFmpeg image adapter", async () => {
  const fs = await import("node:fs");
  for (const file of [
    "plugins/maker/topixel.js",
    "plugins/sticker/pack.js",
    "plugins/download/ttstiker.js"
  ]) {
    const source = fs.readFileSync(file, "utf8");
    assert.match(source, /processImageWithFfmpeg|processAnimatedWebpWithFfmpeg/);
    assert.doesNotMatch(source, /from ["']sharp["']|require\(["']sharp["']\)/);
  }
  const helper = fs.readFileSync("src/lib/system/image-processor.js", "utf8");
  assert.match(helper, /processAnimatedWebpWithFfmpeg/);
});

test("group, menu, premium and rich thumbnail routes avoid Sharp native imports", async () => {
  const fs = await import("node:fs");
  for (const file of [
    "plugins/group/cekidgc.js",
    "plugins/main/allmenu.js",
    "plugins/premium/amfinder.js",
    "plugins/rich/richmenu.js"
  ]) {
    const source = fs.readFileSync(file, "utf8");
    assert.doesNotMatch(source, /from ["']sharp["']|require\(["']sharp["']\)/);
    if (file !== "plugins/main/allmenu.js") assert.match(source, /processImageWithFfmpeg/);
  }
});

test("Android bundle retains the official NAPI Canvas ARM64 addon", async () => {
  const fs = await import("node:fs");
  const lock = JSON.parse(fs.readFileSync("package-lock.json", "utf8"));
  const canvasVersion = lock.packages["node_modules/@napi-rs/canvas"].version;
  const androidCanvas = lock.packages["node_modules/@napi-rs/canvas-android-arm64"];
  assert.equal(androidCanvas.version, canvasVersion);
  assert.ok(androidCanvas.cpu.includes("arm64"));
  assert.ok(androidCanvas.os.includes("android"));

  const workflow = fs.readFileSync(".github/workflows/android-apk.yml", "utf8");
  assert.match(workflow, /@napi-rs\/canvas-android-arm64/);
  assert.match(workflow, /! -path .*canvas-android-arm64/);
  assert.match(workflow, /CANVAS_TARBALL/);

  const audit = fs.readFileSync("scripts/check-android-compat.mjs", "utf8");
  assert.doesNotMatch(audit, /const forbiddenPackages = \[[\s\S]*?"@napi-rs\/canvas"/);
  assert.match(audit, /NAPI Canvas Android ARM64 binary/);
});

test("final Sharp-heavy plugin routes use Android-supported Canvas or FFmpeg adapters", async () => {
  const fs = await import("node:fs");
  for (const file of [
    "plugins/maker/balogo.js",
    "plugins/maker/sroast.js",
    "plugins/search/chrona.js",
    "plugins/tools/palette.js",
    "plugins/sticker/smeme.js"
  ]) {
    const source = fs.readFileSync(file, "utf8");
    assert.doesNotMatch(source, /from ["']sharp["']|require\(["']sharp["']\)/);
  }
  const chrona = fs.readFileSync("plugins/search/chrona.js", "utf8");
  assert.match(chrona, /renderSvgPng/);
  const palette = fs.readFileSync("plugins/tools/palette.js", "utf8");
  assert.match(palette, /getImageData/);
  const smeme = fs.readFileSync("plugins/sticker/smeme.js", "utf8");
  assert.match(smeme, /runFfmpeg/);
  assert.match(smeme, /isAnimatedWebpBuffer/);
  assert.doesNotMatch(smeme, /@ffmpeg-installer\/ffmpeg|execFileAsync|FFMPEG_BIN/);
});

test("NAPI Canvas rasterizes SVG and encodes PNG/WebP for Android-compatible render paths", async () => {
  const { createCanvas, loadImage } = await import("@napi-rs/canvas");
  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="32" height="24"><rect width="32" height="24" fill="#2563eb"/></svg>');
  const image = await loadImage(svg);
  const canvas = createCanvas(image.width, image.height);
  canvas.getContext("2d").drawImage(image, 0, 0);
  const png = canvas.toBuffer("image/png");
  const webp = canvas.toBuffer("image/webp", { quality: 80 });
  assert.ok(png.length > 30);
  assert.equal(png.toString("ascii", 1, 4), "PNG");
  assert.ok(webp.length > 20);
  assert.equal(webp.toString("ascii", 8, 12), "WEBP");
});

test("callmp3 remains callable and reports the native WebRTC runtime requirement", async () => {
  const fs = await import("node:fs");
  const source = fs.readFileSync("plugins/owner/callmp3.js", "utf8");
  assert.match(source, /async function hasWrtc\(\)/);
  assert.match(source, /await import\("@roamhq\/wrtc"\)/);
  assert.match(source, /adapter WebRTC native belum tersedia/i);
  assert.match(source, /Plugin tetap terdaftar dan dapat dipanggil/i);
  assert.doesNotMatch(source, /tambahkan `@roamhq\/wrtc` di tab/);
});

test("audiosticker2 uses app-private temp storage and FFmpeg libwebp without Sharp", async () => {
  const fs = await import("node:fs");
  const source = fs.readFileSync("plugins/tools/audiosticker2.js", "utf8");
  assert.match(source, /getRuntimeTempDir\("tmp"\)/);
  assert.match(source, /runFfmpeg/);
  assert.doesNotMatch(source, /os\.tmpdir\(\)|import\(["']sharp["']\)|from ["']sharp["']/);
  const workflow = fs.readFileSync(".github/workflows/build-ffmpegkitnext-android.yml", "utf8");
  assert.match(workflow, /--enable-lib-libwebp/);
  assert.match(workflow, /--enable-lib-lame/);
  assert.match(workflow, /--enable-lib-opus/);
  assert.match(workflow, /--enable-lib-android-media-codec/);
  assert.match(workflow, /complete ABI matrix/);
  assert.doesNotMatch(workflow, /--arch=arm64-v8a/);
});

test("audio cut uses app-private temp storage and does not delete externally downloaded input", async () => {
  const fs = await import("node:fs");
  const source = fs.readFileSync("plugins/audio/cut.js", "utf8");
  assert.match(source, /getRuntimeTempDir\('tmp'\)/);
  assert.match(source, /ownsInputPath/);
  assert.match(source, /ownsInputPath && existsSync\(inputPath\)/);
  assert.doesNotMatch(source, /process\.cwd\(\).*database.*tmp/);
});

test("Android media plugins keep temporary files under the app-private runtime directory", async () => {
  const fs = await import("node:fs");
  const cases = [
    ["plugins/tools/trim.js", /getRuntimeTempDir\("tmp"\)/],
    ["plugins/convert/tovn.js", /getRuntimeTempDir\('tmp'\)/],
    ["plugins/convert/voice.js", /getRuntimeTempDir\('tmp'\)/],
    ["plugins/channel/upstikeraudio.js", /getRuntimeTempDir\("tmp"\)/],
    ["plugins/rich/bratvidaudio.js", /getRuntimeTempDir\("tmp"\)/],
    ["src/lib/features/elysia-audiofx.js", /getRuntimeTempDir\("tmp"\)/],
    ["src/lib/system/image-processor.js", /getRuntimeTempDir\("tmp"\)/],
  ];
  for (const [file, expected] of cases) {
    const source = fs.readFileSync(file, "utf8");
    assert.match(source, expected, file);
    assert.doesNotMatch(source, /os\.tmpdir\(\)|process\.cwd\(\).*storage.*temp/, file);
  }
});

test("video stabilizer supports FFmpeg built-in deshake when GPL vid.stab is absent", async () => {
  const fs = await import("node:fs");
  const source = fs.readFileSync("plugins/tools/stabilize.js", "utf8");
  assert.match(source, /const hasVidstab/);
  assert.match(source, /const hasDeshake = \/deshake\//);
  assert.match(source, /deshake=rx=/);
  assert.match(source, /stabilizationMethod/);
  assert.doesNotMatch(source, /filter vid\.stab; fitur stabilisasi belum didukung/);
});

test("all audio-effect plugins use the shared native FFmpeg runner and private temp storage", async () => {
  const fs = await import("node:fs");
  const files = fs.readdirSync("plugins/audio").filter((name) => name.endsWith(".js"));
  assert.ok(files.length >= 20, "expected the full audio effect plugin family");
  for (const name of files) {
    const source = fs.readFileSync(`plugins/audio/${name}`, "utf8");
    assert.match(source, /runFfmpeg/, name);
    assert.match(source, /getRuntimeTempDir\('tmp'\)/, name);
    assert.doesNotMatch(source, /child_process|exec\s*\(|process\.cwd\(\).*database.*tmp/, name);
  }
});

test("video metadata inspection uses FFmpegKit instead of desktop ffprobe", async () => {
  const fs = await import("node:fs");
  const source = fs.readFileSync("plugins/tools/cekvideo.js", "utf8");
  assert.match(source, /runFfmpeg/);
  assert.match(source, /getRuntimeTempDir\('tmp'\)/);
  assert.doesNotMatch(source, /node:child_process|ffprobe|execPromise|os\.tmpdir\(\)/);
});

test("remaining sticker and download media tools use app-private temporary storage", async () => {
  const fs = await import("node:fs");
  const cases = [
    ["plugins/sticker/tovideo.js", /getRuntimeTempDir\("tmp"\)/],
    ["plugins/sticker/sticker2.js", /getRuntimeTempDir\("tmp"\)/],
    ["plugins/sticker/bratvid.js", /getRuntimeTempDir\('tmp'\)/],
    ["plugins/sticker/bratgojo.js", /getRuntimeTempDir\("tmp"\)/],
    ["plugins/sticker/smeme.js", /getRuntimeTempDir\("tmp"\)/],
    ["plugins/convert/compressvid.js", /getRuntimeTempDir\('tmp'\)/],
    ["plugins/tools/remini.js", /getRuntimeTempDir\('tmp'\)/],
    ["plugins/tools/kompres.js", /getRuntimeTempDir\("tmp"\)/],
    ["plugins/tools/tohd.js", /getRuntimeTempDir\('tmp'\)/],
    ["plugins/premium/swhd.js", /getRuntimeTempDir\("tmp"\)/],
    ["plugins/download/dailymotiondl.js", /getRuntimeTempDir\('tmp'\)/],
    ["plugins/download/terabox.js", /getRuntimeTempDir\('tmp'\)/],
    ["plugins/convert/tomp3.js", /getRuntimeTempDir\('tmp'\)/],
    ["plugins/canvas/igstory.js", /getRuntimeTempDir\('tmp'\)/],
    ["plugins/canvas/buatquotes.js", /getRuntimeTempDir\('tmp'\)/],
    ["plugins/canvas/igstoryimg.js", /getRuntimeTempDir\('tmp'\)/],
    ["plugins/canvas/iqcmerah.js", /getRuntimeTempDir\('tmp'\)/],
    ["plugins/canvas/kalender.js", /getRuntimeTempDir\("tmp"\)/],
  ];
  for (const [file, expected] of cases) {
    const source = fs.readFileSync(file, "utf8");
    assert.match(source, expected, file);
    assert.doesNotMatch(source, /os\.tmpdir\(\)|process\.cwd\(\).*storage.*temp/, file);
  }
});

test("sticker pack and ATTP image paths use Android Canvas and native FFmpeg", async () => {
  const fs = await import("node:fs");
  const antic = fs.readFileSync("plugins/sticker/antic.js", "utf8");
  assert.match(antic, /@napi-rs\/canvas/);
  assert.doesNotMatch(antic, /loadSharp|import\(['"]sharp['"]\)/);
  const attp = fs.readFileSync("plugins/sticker/attp.js", "utf8");
  assert.match(attp, /runFfmpeg/);
  assert.match(attp, /getRuntimeTempDir\('tmp'\)/);
  assert.doesNotMatch(attp, /child_process|@ffmpeg-installer|execFileAsync|os\.tmpdir\(\)/);
});

test("Android video encoding uses MediaCodec with a non-GPL MPEG-4 fallback", async () => {
  const original = [
    "-y", "-i", "input.mp4",
    "-c:v", "libx264", "-preset", "fast", "-crf", "22",
    "-pix_fmt", "yuv420p", "-c:a", "aac", "output.mp4",
  ];
  const androidArgs = prepareAndroidFfmpegArgs(original);
  assert.ok(androidArgs.includes("h264_mediacodec"));
  assert.ok(androidArgs.includes("-b:v"));
  assert.ok(androidArgs.includes("2M"));
  assert.ok(!androidArgs.includes("libx264"));
  assert.ok(!androidArgs.includes("-preset"));
  assert.ok(!androidArgs.includes("-crf"));

  const fallbackArgs = prepareAndroidMpeg4FallbackArgs(androidArgs);
  assert.ok(fallbackArgs.includes("mpeg4"));
  assert.ok(!fallbackArgs.includes("h264_mediacodec"));
  assert.ok(fallbackArgs.includes("-pix_fmt"));
});

test("Canvas plugins render usable fallbacks when optional reference templates are missing", async () => {
  const fs = await import("node:fs");
  const calledit = fs.readFileSync("plugins/canvas/calledit.js", "utf8");
  assert.match(calledit, /drawFallbackCallScreen/);
  assert.match(calledit, /if \(template\).*else drawFallbackCallScreen/s);
  assert.doesNotMatch(calledit, /Template belum ada/);

  const vosv2 = fs.readFileSync("plugins/canvas/vosv2.js", "utf8");
  assert.match(vosv2, /drawFallbackVosv2/);
  assert.match(vosv2, /getEmojiImage\(part\)\.catch/);

  const attp = fs.readFileSync("plugins/sticker/attp.js", "utf8");
  assert.match(attp, /src\/assets\/fonts\/Inter-ExtraBold\.otf/);
  assert.ok(fs.existsSync("src/assets/fonts/Inter-ExtraBold.otf"));
});

test("Brat animated sticker generation uses native FFmpegKit instead of brat-canvas desktop FFmpeg", async () => {
  const fs = await import("node:fs");
  const source = fs.readFileSync("plugins/sticker/bratvid.js", "utf8");
  assert.match(source, /import\('brat-canvas'\)/);
  assert.match(source, /runFfmpeg/);
  assert.match(source, /getRuntimeTempDir\('tmp'\)/);
  assert.match(source, /frame-%04d\.png/);
  assert.doesNotMatch(source, /brat-canvas\/video|os\.tmpdir\(\)/);
});

test("shared FFmpeg runner translates libx264 jobs to MediaCodec before invoking the Android bridge", async () => {
  const oldPort = process.env.CUYARA_MEDIA_BRIDGE_PORT;
  const oldToken = process.env.CUYARA_MEDIA_BRIDGE_TOKEN;
  const originalFetch = globalThis.fetch;
  process.env.CUYARA_MEDIA_BRIDGE_PORT = "43211";
  process.env.CUYARA_MEDIA_BRIDGE_TOKEN = "b".repeat(48);
  const requests = [];
  globalThis.fetch = async (url, options = {}) => {
    requests.push({ url: String(url), options });
    const payload = String(url).includes("/ffmpeg/exec")
      ? { ok: true, sessionId: 456 }
      : { ok: true, status: "success", returnCode: 0 };
    return { ok: true, status: 200, json: async () => payload };
  };
  try {
    await runFfmpeg([
      "-y", "-i", "input.mp4", "-c:v", "libx264",
      "-preset", "fast", "-crf", "22", "-pix_fmt", "yuv420p", "output.mp4",
    ], { timeoutMs: 2000, maxBuffer: 1024 });
    const forwarded = JSON.parse(requests[0].options.body).arguments;
    assert.ok(forwarded.includes("h264_mediacodec"));
    assert.ok(forwarded.includes("-b:v"));
    assert.ok(!forwarded.includes("libx264"));
    assert.ok(!forwarded.includes("-preset"));
    assert.ok(!forwarded.includes("-crf"));
  } finally {
    globalThis.fetch = originalFetch;
    if (oldPort === undefined) delete process.env.CUYARA_MEDIA_BRIDGE_PORT;
    else process.env.CUYARA_MEDIA_BRIDGE_PORT = oldPort;
    if (oldToken === undefined) delete process.env.CUYARA_MEDIA_BRIDGE_TOKEN;
    else process.env.CUYARA_MEDIA_BRIDGE_TOKEN = oldToken;
  }
});


test("regular sticker commands use the shared Android-native FFmpeg pipeline", async () => {
  const fs = await import("node:fs");
  const plugin = fs.readFileSync("plugins/sticker/sticker.js", "utf8");
  const sticker2 = fs.readFileSync("plugins/sticker/sticker2.js", "utf8");
  const socket = fs.readFileSync("src/lib/core/socket.js", "utf8");
  assert.match(plugin, /runFfmpeg/);
  assert.match(plugin, /getRuntimeTempDir/);
  assert.doesNotMatch(plugin, /child_process|promisify|execAsync|ffprobe -v/);
  assert.match(socket, /processImageWithFfmpeg/);
  assert.match(socket, /runFfmpeg/);
  assert.doesNotMatch(socket, /getSharp|configureFluentFfmpeg|fluent-ffmpeg/);
  assert.match(socket, /sock\.sendImageAsSticker[\s\S]*?imageToWebp\(buffer\)/);
  assert.match(socket, /sock\.sendVideoAsSticker[\s\S]*?videoToWebp\(buffer\)/);
});


test("regular sticker pipeline uses FFmpegKitNext and always cleans temporary media", async () => {
  const fs = await import("node:fs");
  const plugin = fs.readFileSync("plugins/sticker/sticker.js", "utf8");
  const sticker2 = fs.readFileSync("plugins/sticker/sticker2.js", "utf8");
  const socket = fs.readFileSync("src/lib/core/socket.js", "utf8");
  assert.match(plugin, /runFfmpeg/);
  assert.match(plugin, /-c:v", "mpeg4"/);
  assert.match(plugin, /finally\s*\{/);
  assert.match(plugin, /Gagal membuat stiker:.*error\?\.message/);
  assert.doesNotMatch(plugin, /node:child_process|promisify|execAsync|ffprobe -v/);
  assert.match(sticker2, /runFfmpeg/);
  assert.match(sticker2, /-c:v",\s*"libwebp"/);
  assert.match(sticker2, /-c:a",\s*"libopus"/);
  assert.ok(sticker2.includes(String.raw`diagnostic.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/)`));
  assert.doesNotMatch(sticker2, /child_process|execFileAsync/);
  assert.match(socket, /processImageWithFfmpeg/);
  assert.match(socket, /let webpBuffer = await imageToWebp\(buffer\)/);
  assert.match(socket, /webpBuffer = await addExifToWebp/);
  assert.match(socket, /const _WRAPPER_KEYS = \[/);
  assert.match(socket, /-c:v", "libwebp"/);
  assert.match(socket, /runFfmpeg\(\[/);
  assert.doesNotMatch(socket, /getSharp|configureFluentFfmpeg|fluent-ffmpeg/);
});


test("Android cold start keeps native loading off UI thread and retries slow server readiness", async () => {
  const fs = await import("node:fs");
  const activity = fs.readFileSync("android/app/src/main/java/com/cuyara/pro/MainActivity.kt", "utf8");
  assert.match(activity, /Thread\(\s*\{/);
  assert.match(activity, /"cuyara-native-loader"/);
  assert.match(activity, /attempts < 120/);
  assert.match(activity, /isFinishing \|\| isDestroyed/);
  assert.match(activity, /checkNativeRuntimeInBackground\(\)/);
  assert.match(activity, /server lokal CUYARA belum siap setelah 60 detik/);
});


test("Timothy Canvas uses a positioned native scene when N-API Canvas is unavailable", async () => {
  const fs = await import("node:fs");
  const source = fs.readFileSync("src/lib/features/timothy-canvas.cjs", "utf8");
  assert.match(source, /native-media-bridge\.js/);
  assert.match(source, /renderNativeCanvasScene/);
  assert.match(source, /getRuntimeTempDir\(['"]tmp['"]\)/);
  assert.match(source, /type:\s*['"]image['"],\s*path:\s*templatePath/);
  assert.match(source, /headlineLines/);
  assert.match(source, /shadowColor:\s*['"]#00b4ff['"]/);
  assert.match(source, /descriptionLines/);
  assert.ok(source.includes("x: 73, y: headlineY, width: 450, height: 399"));
  assert.ok(source.includes("fontSize: headlineFontSize, lineHeight: headlineLineHeight"));
});

test("PDF tools use Android PdfRenderer and the shared FFmpeg image backend instead of missing native binaries", async () => {
  const fs = await import("node:fs");
  const pdf2img = fs.readFileSync("plugins/tools/pdf2img.js", "utf8");
  const img2pdf = fs.readFileSync("plugins/tools/img2pdf.js", "utf8");
  const processor = fs.readFileSync("src/lib/system/image-processor.js", "utf8");
  assert.match(pdf2img, /renderNativePdfPage/);
  assert.match(pdf2img, /renderNativePdfPage\(\{\s*pdfBytes:\s*pdfBuffer,\s*pageIndex/);
  assert.doesNotMatch(pdf2img, /renderNativePdfPage\(\{\s*sourcePath:/);
  assert.match(pdf2img, /nativeOutputPaths\.push/);
  assert.match(pdf2img, /for \(const filePath of nativeOutputPaths\)/);
  assert.match(pdf2img, /isNativeMediaBridgeConfigured/);
  assert.match(pdf2img, /getRuntimeTempDir/);
  assert.match(pdf2img, /renderPdf\(tempPdfPath, outputPrefix, tempDir\)/);
  assert.doesNotMatch(pdf2img, /readdirSync\('\/tmp'\)|path\.join\('\/tmp'/);
  assert.match(img2pdf, /probeImageWithFfmpeg/);
  assert.match(img2pdf, /processImageWithFfmpeg/);
  assert.doesNotMatch(img2pdf, /import\(['"]sharp['"]\)|from ['"]sharp['"]/);
  assert.match(processor, /inputArgs = \[\]/);
  assert.match(processor, /maxPixels = 0/);
});

test("IG Story uses Android-native image layers and circular avatar clipping when N-API Canvas is unavailable", async () => {
  const fs = await import("node:fs");
  const source = fs.readFileSync("plugins/canvas/igstory.js", "utf8");
  assert.match(source, /async function generateNativeIgStory/);
  assert.match(source, /renderNativeCanvasScene/);
  assert.match(source, /clipCircle:\s*true/);
  assert.match(source, /MAIN_PHOTO_ZONE/);
  assert.match(source, /await readFile\(nativeOutput\)/);
  assert.match(source, /return generateNativeIgStory/);
});

test("IQC has an Android-native fallback that renders a reaction bar, message bubble, and context menu", async () => {
  const fs = await import("node:fs");
  const source = fs.readFileSync("plugins/canvas/iqc.js", "utf8");
  assert.match(source, /async function generateNativeIQC/);
  assert.match(source, /renderNativeCanvasScene/);
  assert.match(source, /const menuItems = \[/);
  assert.match(source, /const messageLines = wrap\(targetText/);
  assert.match(source, /readFile\(outputPath\)/);
  assert.match(source, /unlink\(outputPath\)/);
});

test("native IQC renderer returns a non-empty image buffer from the authenticated Android scene bridge", async () => {
  const fs = await import("node:fs");
  const os = await import("node:os");
  const path = await import("node:path");
  const { generateNativeIQC } = await import("../plugins/canvas/iqc.js");
  const oldPort = process.env.CUYARA_MEDIA_BRIDGE_PORT;
  const oldToken = process.env.CUYARA_MEDIA_BRIDGE_TOKEN;
  const originalFetch = globalThis.fetch;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cuyara-iqc-native-test-"));
  const outputPath = path.join(dir, "native-iqc.png");
  fs.writeFileSync(outputPath, Buffer.alloc(2048, 7));
  process.env.CUYARA_MEDIA_BRIDGE_PORT = "43213";
  process.env.CUYARA_MEDIA_BRIDGE_TOKEN = "d".repeat(48);
  let request;
  globalThis.fetch = async (url, options = {}) => {
    request = { url: String(url), options };
    return { ok: true, status: 200, json: async () => ({ ok: true, path: outputPath }) };
  };
  try {
    const result = await generateNativeIQC("Pesan uji CUYARA native renderer", "12.34", {});
    assert.equal(result.success, true);
    assert.equal(result.mimeType, "image/png");
    assert.ok(result.image.length >= 1024);
    assert.ok(request.url.endsWith("/canvas/scene"));
    assert.equal(request.options.headers["x-cuyara-media-token"], "d".repeat(48));
    const payload = JSON.parse(request.options.body);
    assert.ok(payload.layers.some(layer => layer.type === "roundrect" && layer.color === "#272b2a"));
    assert.ok(payload.layers.some(layer => layer.type === "text" && layer.text.includes("Pesan uji CUYARA")));
    assert.ok(payload.layers.some(layer => layer.type === "text" && layer.text === "Hapus"));
    assert.equal(fs.existsSync(outputPath), false, "temporary native output must be removed after reading");
  } finally {
    globalThis.fetch = originalFetch;
    if (oldPort === undefined) delete process.env.CUYARA_MEDIA_BRIDGE_PORT;
    else process.env.CUYARA_MEDIA_BRIDGE_PORT = oldPort;
    if (oldToken === undefined) delete process.env.CUYARA_MEDIA_BRIDGE_TOKEN;
    else process.env.CUYARA_MEDIA_BRIDGE_TOKEN = oldToken;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("structured Canvas scene validates layers and sends them to the authenticated native renderer", async () => {
  const oldPort = process.env.CUYARA_MEDIA_BRIDGE_PORT;
  const oldToken = process.env.CUYARA_MEDIA_BRIDGE_TOKEN;
  const originalFetch = globalThis.fetch;
  process.env.CUYARA_MEDIA_BRIDGE_PORT = "43212";
  process.env.CUYARA_MEDIA_BRIDGE_TOKEN = "c".repeat(48);
  const requests = [];
  globalThis.fetch = async (url, options = {}) => {
    requests.push({ url: String(url), options });
    return { ok: true, status: 200, json: async () => ({ ok: true, path: "/data/user/0/com.cuyara.pro/cache/cuyara-native-media/scene-test.png" }) };
  };
  try {
    await assert.rejects(renderNativeCanvasScene({ width: 0, height: 512, layers: [{ type: "text", text: "x" }] }), TypeError);
    await assert.rejects(renderNativeCanvasScene({ width: 512, height: 512, layers: [] }), TypeError);
    await assert.rejects(renderNativeCanvasScene({ width: 512, height: 512, layers: [{ type: "script", text: "bad" }] }), TypeError);
    const layers = [
      { type: "rect", x: 0, y: 0, width: 512, height: 512, color: "#111111" },
      { type: "text", x: 24, y: 80, width: 464, height: 220, text: "CUYARA\\nVisionary", fontSize: 44, bold: true, align: "center", verticalAlign: "center", color: "#ffffff", strokeColor: "#220044", strokeWidth: 2, shadowRadius: 4 }
    ];
    const output = await renderNativeCanvasScene({ width: 512, height: 512, backgroundColor: 0, layers });
    assert.ok(output.endsWith("scene-test.png"));
    assert.equal(requests.length, 1);
    assert.ok(requests[0].url.endsWith("/canvas/scene"));
    assert.equal(requests[0].options.headers["x-cuyara-media-token"], "c".repeat(48));
    const payload = JSON.parse(requests[0].options.body);
    assert.deepEqual(payload.layers, layers);
  } finally {
    globalThis.fetch = originalFetch;
    if (oldPort === undefined) delete process.env.CUYARA_MEDIA_BRIDGE_PORT;
    else process.env.CUYARA_MEDIA_BRIDGE_PORT = oldPort;
    if (oldToken === undefined) delete process.env.CUYARA_MEDIA_BRIDGE_TOKEN;
    else process.env.CUYARA_MEDIA_BRIDGE_TOKEN = oldToken;
  }
});

