/**
 * CUYARA Pro — Native Android Runtime Phase 1 Tests
 * Verifies JS runtime compatibility, lazy sharp/ffmpeg loading, safe Buffer fallback,
 * backward-compatible directory env vars, constant-time internal IPC token auth,
 * and regression safety (Auto-Follow 9 channels, no plugins/utama, no StoryWatcher).
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

import {
  NativeDependencyError,
  tryGetSharp,
  getSharp,
  resetSharpLoaderState,
  setSharpLoaderOverride,
  transformBufferOrPassThrough,
  getSharpDiagnostics,
} from "../src/lib/system/sharp-loader.js";
import {
  resolveFfmpegPath,
  requireFfmpegPath,
  resetFfmpegLoaderState,
  setFfmpegInstallerOverride,
  getFfmpegDiagnostics,
} from "../src/lib/system/ffmpeg-loader.js";
import {
  getAppDir,
  getDbBaseDir,
  getDbMainDir,
  getStorageBaseDir,
  getRuntimeTempDir,
  getServerHost,
  isInternalTokenConfigured,
  verifyInternalToken,
  isInternalServiceAuthorized,
  getRuntimePathsDiagnostics,
  INTERNAL_TOKEN_HEADER,
} from "../src/lib/system/runtime-env.js";
import { AUTO_FOLLOW_CHANNELS } from "../src/lib/system/auto-follow.js";

function withEnv(vars, fn) {
  const backup = {};
  for (const [k, v] of Object.entries(vars)) {
    backup[k] = process.env[k];
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  const restore = () => {
    for (const [k, v] of Object.entries(backup)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  };
  try {
    const res = fn();
    if (res && typeof res.then === "function") {
      return res.finally(restore);
    }
    restore();
    return res;
  } catch (err) {
    restore();
    throw err;
  }
}

// ---------------------------------------------------------------------------
// 1. Subprocess import test WITHOUT sharp and WITHOUT FFmpeg
// ---------------------------------------------------------------------------

test("Core runtime modules import cleanly when sharp and FFmpeg are unavailable", () => {
  const script = `
    import assert from "node:assert/strict";
    import { setSharpLoaderOverride } from "./src/lib/system/sharp-loader.js";
    import { setFfmpegInstallerOverride } from "./src/lib/system/ffmpeg-loader.js";
    setSharpLoaderOverride(async () => { throw new Error("simulated missing sharp"); });
    setFfmpegInstallerOverride(async () => { throw new Error("simulated missing ffmpeg"); });
    const media = await import("./src/lib/core/media.js");
    const socket = await import("./src/lib/core/socket.js");
    const serialize = await import("./src/lib/core/serialize.js");
    const builder = await import("./src/lib/core/builder.js");
    const nativeMenu = await import("./src/lib/core/native-menu.js");
    const cardmaker = await import("./src/lib/features/elysia-cardmaker.js");
    const games = await import("./src/lib/features/games.js");
    const exif = await import("./src/lib/core/exif.js");
    const faa = await import("./src/lib/features/faa-api.js");
    const ytdl = await import("./src/scraper/ytdl.js");
    assert.equal(typeof media.getJpegThumb, "function");
    assert.equal(typeof socket.extendSocket, "function");
    assert.equal(typeof serialize.serialize, "function");
    assert.equal(typeof builder.Toolkit?.resize, "function");
    assert.equal(typeof nativeMenu.sendElysiaNativeMenu, "function");
    assert.equal(typeof cardmaker.renderStyledCard, "function");
    assert.equal(typeof (games.games || games.elysiaGames), "object");
    assert.equal(typeof exif.addExifToWebp, "function");
    assert.equal(typeof faa.convertAudioToOpusBuffer, "function");
    assert.equal(typeof ytdl.default, "function");
    await assert.rejects(() => cardmaker.renderStyledCard({ title: "Test" }), { code: "NATIVE_DEPENDENCY_UNAVAILABLE" });
    await assert.rejects(() => builder.Toolkit.resize(Buffer.from("abc"), 64, 64), { code: "NATIVE_DEPENDENCY_UNAVAILABLE" });
    await assert.rejects(() => faa.convertAudioToOpusBuffer(Buffer.from("abc")), { code: "NATIVE_DEPENDENCY_UNAVAILABLE" });
    console.log("NO_NATIVE_IMPORT_OK");
    process.exit(0);
  `;
  const out = execFileSync(process.execPath, ["--input-type=module", "-e", script], {
    env: {
      ...process.env,
      CUYARA_DISABLE_SHARP: "1",
      CUYARA_DISABLE_FFMPEG: "1",
    },
    encoding: "utf8",
  });
  assert.match(out, /NO_NATIVE_IMPORT_OK/);
});

// ---------------------------------------------------------------------------
// 2. Sharp Lazy Loader & Safe Buffer Pass-Through
// ---------------------------------------------------------------------------

test("sharp-loader falls back cleanly to unmodified Buffer and never fakes transformation", async () => {
  await withEnv({ CUYARA_DISABLE_SHARP: undefined }, async () => {
    setSharpLoaderOverride(async () => {
      throw new Error("module not found for android-arm64");
    });
    assert.equal(await tryGetSharp(), null);
    await assert.rejects(() => getSharp(), (err) => {
      return err instanceof NativeDependencyError && err.code === "NATIVE_DEPENDENCY_UNAVAILABLE" && err.dependency === "sharp";
    });

    const input = Buffer.from([1, 2, 3, 4, 5]);
    const res = await transformBufferOrPassThrough(input, () => {
      throw new Error("should not be called when sharp unavailable");
    });
    assert.equal(res.transformed, false);
    assert.equal(res.buffer.equals(input), true);
    assert.match(String(res.reason || ""), /sharp/i);

    const diag = getSharpDiagnostics();
    assert.equal(diag.dependency, "sharp");
    assert.equal(diag.available, false);
    assert.ok(diag.error);
    setSharpLoaderOverride(null);
  });
});

test("sharp-loader works with CUYARA_DISABLE_SHARP=1 and rejects empty buffers", async () => {
  await withEnv({ CUYARA_DISABLE_SHARP: "1" }, async () => {
    resetSharpLoaderState();
    assert.equal(await tryGetSharp(), null);
    await assert.rejects(() => transformBufferOrPassThrough(Buffer.alloc(0), async (s, b) => b), TypeError);
    assert.equal(getSharpDiagnostics().disabledByEnv, true);
  });
  resetSharpLoaderState();
});

// ---------------------------------------------------------------------------
// 3. FFmpeg Lazy Resolver & CUYARA_FFMPEG_PATH
// ---------------------------------------------------------------------------

test("ffmpeg-loader respects CUYARA_FFMPEG_PATH and rejects missing/non-executable overrides", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "cuyara-ff-"));
  const fakeBin = path.join(tmpDir, "fake-ffmpeg.sh");
  fs.writeFileSync(fakeBin, "#!/bin/sh\nexit 0\n", { mode: 0o755 });
  const nonExec = path.join(tmpDir, "noexec.bin");
  fs.writeFileSync(nonExec, "not-exec", { mode: 0o644 });

  try {
    await withEnv({ CUYARA_DISABLE_FFMPEG: undefined, CUYARA_FFMPEG_PATH: fakeBin }, async () => {
      resetFfmpegLoaderState();
      const resolved = await resolveFfmpegPath();
      assert.equal(resolved, path.resolve(fakeBin));
      assert.equal(getFfmpegDiagnostics().source, "CUYARA_FFMPEG_PATH");
    });

    await withEnv({ CUYARA_DISABLE_FFMPEG: undefined, CUYARA_FFMPEG_PATH: nonExec }, async () => {
      resetFfmpegLoaderState();
      assert.equal(await resolveFfmpegPath(), null);
      await assert.rejects(() => requireFfmpegPath(), (err) => {
        return err instanceof NativeDependencyError && err.code === "NATIVE_DEPENDENCY_UNAVAILABLE" && err.dependency === "ffmpeg";
      });
    });

    await withEnv({ CUYARA_DISABLE_FFMPEG: "1", CUYARA_FFMPEG_PATH: undefined }, async () => {
      resetFfmpegLoaderState();
      assert.equal(await resolveFfmpegPath(), null);
      assert.equal(getFfmpegDiagnostics().disabledByEnv, true);
    });

    await withEnv({ CUYARA_DISABLE_FFMPEG: undefined, CUYARA_FFMPEG_PATH: undefined }, async () => {
      setFfmpegInstallerOverride(async () => {
        throw new Error("missing @ffmpeg-installer/ffmpeg");
      });
      await assert.rejects(() => requireFfmpegPath(), { code: "NATIVE_DEPENDENCY_UNAVAILABLE" });
      setFfmpegInstallerOverride(null);
    });
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    resetFfmpegLoaderState();
  }
});

// ---------------------------------------------------------------------------
// 4. Environment Variables & Directory Resolution
// ---------------------------------------------------------------------------

test("runtime-env supports CUYARA_APP_DIR, CUYARA_DB_DIR, CUYARA_STORAGE_DIR, CUYARA_HOST with legacy defaults", () => {
  withEnv(
    {
      CUYARA_APP_DIR: undefined,
      CUYARA_DB_DIR: undefined,
      CUYARA_STORAGE_DIR: undefined,
      CUYARA_HOST: undefined,
      CUYARA_INTERNAL_TOKEN: undefined,
    },
    () => {
      assert.equal(getAppDir(), path.resolve(process.cwd()));
      assert.equal(getDbBaseDir(), path.join(process.cwd(), "database"));
      assert.equal(getDbMainDir(), path.join(process.cwd(), "database", "main"));
      assert.equal(getStorageBaseDir(), path.join(process.cwd(), "storage"));
      assert.equal(getRuntimeTempDir("tmp"), path.join(process.cwd(), "tmp"));
      assert.equal(getServerHost(), "0.0.0.0");
      assert.equal(isInternalTokenConfigured(), false);
    },
  );

  const customApp = path.resolve("/tmp/cuyara-app-test");
  const customDb = path.resolve("/tmp/cuyara-db-test");
  const customStorage = path.resolve("/tmp/cuyara-storage-test");
  withEnv(
    {
      CUYARA_APP_DIR: customApp,
      CUYARA_DB_DIR: customDb,
      CUYARA_STORAGE_DIR: customStorage,
      CUYARA_HOST: "127.0.0.1",
      CUYARA_INTERNAL_TOKEN: "super-secret-android-ipc-token-123456",
    },
    () => {
      assert.equal(getAppDir(), customApp);
      assert.equal(getDbBaseDir(), customDb);
      assert.equal(getDbMainDir(), path.join(customDb, "main"));
      assert.equal(getStorageBaseDir(), customStorage);
      assert.equal(getRuntimeTempDir("tmp"), path.join(customStorage, "temp"));
      assert.equal(getServerHost(), "127.0.0.1");
      const diag = getRuntimePathsDiagnostics();
      assert.equal(diag.internalAuthConfigured, true);
      assert.equal(JSON.stringify(diag).includes("super-secret-android-ipc-token"), false);
    },
  );
});

// ---------------------------------------------------------------------------
// 5. Internal Service Authentication (Constant-Time, Scoped, No Leakage)
// ---------------------------------------------------------------------------

test("internal IPC token verification is strict, constant-time, and rejects short/wrong/missing tokens", () => {
  withEnv({ CUYARA_INTERNAL_TOKEN: undefined }, () => {
    assert.equal(isInternalTokenConfigured(), false);
    assert.equal(verifyInternalToken("anything"), false);
    assert.equal(isInternalServiceAuthorized({ headers: { [INTERNAL_TOKEN_HEADER]: "anything" } }), false);
  });

  withEnv({ CUYARA_INTERNAL_TOKEN: "too-short" }, () => {
    assert.equal(isInternalTokenConfigured(), false);
    assert.equal(verifyInternalToken("too-short"), false);
  });

  const secret = "cuyara-internal-token-abcdef0123456789";
  withEnv({ CUYARA_INTERNAL_TOKEN: secret }, () => {
    assert.equal(isInternalTokenConfigured(), true);
    assert.equal(verifyInternalToken(secret), true);
    assert.equal(verifyInternalToken("wrong-token-abcdef0123456789"), false);
    assert.equal(verifyInternalToken(""), false);
    assert.equal(isInternalServiceAuthorized({ headers: { [INTERNAL_TOKEN_HEADER]: secret } }), true);
    assert.equal(isInternalServiceAuthorized({ headers: {} }), false);
    // Must not accept token via query string or cookie
    assert.equal(isInternalServiceAuthorized({ headers: { cookie: `studio_token=${secret}` } }), false);
  });
});

// ---------------------------------------------------------------------------
// 6. Phase 1 Safety Invariants (Auto-Follow, plugins/utama, StoryWatcher)
// ---------------------------------------------------------------------------

test("Phase 1 preserves 9 permanent Auto-Follow channels, no plugins/utama, and no active StoryWatcher", () => {
  assert.equal(AUTO_FOLLOW_CHANNELS.length, 9);
  assert.equal(fs.existsSync("plugins/utama"), false);

  const connSrc = fs.readFileSync("src/connection.js", "utf8");
  const activeStoryCall = connSrc
    .split(/\r?\n/)
    .filter((line) => !line.trim().startsWith("//") && !line.trim().startsWith("*"))
    .some((line) => /handleStoryWatcherStatus\s*\(/.test(line));
  assert.equal(activeStoryCall, false);

  const html = fs.readFileSync("public/index.html", "utf8");
  assert.equal(/auto-follow-(toggle|input|editor|save|btn|switch)/i.test(html), false);
});
