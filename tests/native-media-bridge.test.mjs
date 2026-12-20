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
