import test from "node:test";
import assert from "node:assert/strict";

import {
  executeNativeFfmpeg,
  getNativeMediaCapabilities,
  isNativeMediaBridgeConfigured,
  renderNativeStickerCanvas,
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
  assert.match(bratVideo, /executeNativeFfmpeg/);
  assert.match(bratVideo, /renderNativeStickerCanvas/);
  assert.equal(bratVideo.includes('import ffmpegStatic from "ffmpeg-static"'), false);
  assert.equal(bratVideo.includes('import ffmpegInstaller from "@ffmpeg-installer/ffmpeg"'), false);
  assert.ok(bratVideo.includes("async function resolveDesktopFfmpegBin"));
  assert.ok(bratVideo.includes('process.platform === "android"'));
  assert.ok(bratVideo.includes('await import("ffmpeg-static")'));
  assert.ok(bratVideo.includes('await import("@ffmpeg-installer/ffmpeg")'));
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
  assert.match(kotlin, /\/ffmpeg\/exec/);
  assert.match(bridge, /mediaEndpoint\.port/);
  assert.match(bridge, /mediaEndpoint\.token/);
  assert.match(cpp, /CUYARA_MEDIA_BRIDGE_PORT/);
  assert.match(cpp, /CUYARA_MEDIA_BRIDGE_TOKEN/);
  assert.match(cpp, /mediaTokenCopy/);
  assert.equal(cpp, copiedCpp, "CMake source and authoritative copied JNI source must remain identical.");
  assert.doesNotMatch(cpp, /setenv\("CUYARA_DISABLE_(SHARP|CANVAS|FFMPEG)"/);
});
