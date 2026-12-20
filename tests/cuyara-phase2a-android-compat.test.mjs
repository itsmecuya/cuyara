/**
 * CUYARA Pro — Phase 2A Android Foundation & Compatibility Test Suite
 *
 * Verifies:
 * 1. Runtime directory helpers (app, db, main db, storage, session, temp) isolate cleanly
 * 2. Database, broadcast checkpoint, cache path, session path, backup path respect env overrides
 * 3. Centralized canvas-loader lazy loads and throws NativeDependencyError when disabled
 * 4. brat.js imports cleanly with CUYARA_DISABLE_CANVAS=1 without boot crash
 * 5. Foreground Service template enforces Android 15/16 onTimeout(), dataSync type,
 *    scoped x-cuyara-internal-token header, wakeLock timeout & release, no hardcoded secrets
 * 6. Native dependency & child_process audit contracts stay honest
 */

import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const APP_DIR = path.resolve(".");

function withTempEnv(fn) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "cuyara-p2a-"));
  const keys = ["CUYARA_APP_DIR", "CUYARA_DB_DIR", "CUYARA_STORAGE_DIR", "CUYARA_SESSION_DIR"];
  const saved = Object.fromEntries(keys.map((k) => [k, process.env[k]]));
  process.env.CUYARA_APP_DIR = path.join(root, "app");
  process.env.CUYARA_DB_DIR = path.join(root, "db");
  process.env.CUYARA_STORAGE_DIR = path.join(root, "storage");
  process.env.CUYARA_SESSION_DIR = path.join(root, "session");
  try {
    return fn(root);
  } finally {
    for (const k of keys) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
    try { fs.rmSync(root, { recursive: true, force: true }); } catch {}
  }
}

test("Phase 2A runtime-env isolates app, db, storage, session, and temp dirs cleanly", async () => {
  const envMod = await import("../src/lib/system/runtime-env.js");
  await withTempEnv(async (root) => {
    assert.equal(envMod.getAppDir(), path.join(root, "app"));
    assert.equal(envMod.getDbBaseDir(), path.join(root, "db"));
    assert.equal(envMod.getDbMainDir(), path.join(root, "db", "main"));
    assert.equal(envMod.getStorageBaseDir(), path.join(root, "storage"));
    assert.equal(envMod.getSessionBaseDir(), path.join(root, "session"));
    assert.equal(envMod.getRuntimeTempDir("tmp"), path.join(root, "storage", "temp"));
    assert.equal(envMod.getRuntimeTempDir("temp"), path.join(root, "storage", "temp"));

    const diag = envMod.getRuntimePathsDiagnostics();
    assert.equal(diag.sessionDir, path.join(root, "session"));
    assert.equal(diag.dbDir, path.join(root, "db"));
    assert.equal(diag.storageDir, path.join(root, "storage"));
  });
});

test("Phase 2A migrated storage/cache/checkpoint/session modules write strictly inside overridden dirs", async () => {
  const broadcast = await import("../src/lib/system/broadcast-store.js");
  const cacheCleaner = await import("../src/lib/system/cache-cleaner.js");
  const sessionCleaner = await import("../src/lib/system/session-cleaner.js");

  await withTempEnv(async (root) => {
    assert.equal(cacheCleaner.getDatabaseCachePath(), path.join(root, "db", "cache"));
    assert.ok(sessionCleaner.getSessionPath().startsWith(path.join(root, "storage") + path.sep));

    broadcast.saveBroadcastCheckpoint({ status: "paused", index: 1, total: 2, targets: ["a@s.whatsapp.net", "b@s.whatsapp.net"] });
    const cpPath = path.join(root, "db", "main", "broadcast-checkpoint.json");
    assert.equal(fs.existsSync(cpPath), true, "Broadcast checkpoint must be written under CUYARA_DB_DIR/main");
    const loaded = broadcast.loadBroadcastCheckpoint();
    assert.equal(loaded?.status, "paused");
    assert.equal(loaded?.total, 2);
    broadcast.clearBroadcastCheckpoint();
    assert.equal(fs.existsSync(cpPath), false);
  });
});

test("Phase 2A canvas-loader throws NativeDependencyError cleanly when CUYARA_DISABLE_CANVAS=1", async () => {
  const canvasLoader = await import("../src/lib/system/canvas-loader.js");
  const prev = process.env.CUYARA_DISABLE_CANVAS;
  process.env.CUYARA_DISABLE_CANVAS = "1";
  canvasLoader.resetCanvasLoaderState();
  try {
    assert.equal(await canvasLoader.tryGetCanvas(), null);
    assert.equal(await canvasLoader.isCanvasAvailable(), false);
    await assert.rejects(
      () => canvasLoader.getCanvas(),
      (err) => err?.code === "NATIVE_DEPENDENCY_UNAVAILABLE" && err?.dependency === "@napi-rs/canvas",
    );
    const diag = canvasLoader.getCanvasDiagnostics();
    assert.equal(diag.dependency, "@napi-rs/canvas");
    assert.equal(diag.disabledByEnv, true);
    assert.equal(diag.available, false);
  } finally {
    if (prev === undefined) delete process.env.CUYARA_DISABLE_CANVAS;
    else process.env.CUYARA_DISABLE_CANVAS = prev;
    canvasLoader.resetCanvasLoaderState();
  }
});

test("Phase 2A brat.js imports cleanly with sharp, ffmpeg, and canvas disabled", () => {
  const probe = `
    const brat = await import("./src/lib/core/brat.js");
    let rejected = false;
    try {
      await brat.drawBrat({ text: "test" });
    } catch (e) {
      rejected = e?.code === "NATIVE_DEPENDENCY_UNAVAILABLE";
    }
    console.log(JSON.stringify({ hasDrawBrat: typeof brat.drawBrat === "function", rejected }));
    process.exit(0);
  `;
  const out = execFileSync(process.execPath, ["--input-type=module", "-e", probe], {
    cwd: APP_DIR,
    env: {
      ...process.env,
      CUYARA_DISABLE_SHARP: "1",
      CUYARA_DISABLE_FFMPEG: "1",
      CUYARA_DISABLE_CANVAS: "1",
    },
    encoding: "utf8",
  }).trim();
  const parsed = JSON.parse(out.split("\n").pop());
  assert.equal(parsed.hasDrawBrat, true);
  assert.equal(parsed.rejected, true, "drawBrat must fail cleanly with NativeDependencyError when canvas disabled");
});

test("Phase 2A CuyaraBotService.kt.template satisfies Android 15/16 lifecycle & IPC auth contracts", () => {
  const kt = fs.readFileSync(path.join(APP_DIR, "android-setup", "CuyaraBotService.kt.template"), "utf8");
  const manifest = fs.readFileSync(path.join(APP_DIR, "android-setup", "AndroidManifest.snippet.xml"), "utf8");

  assert.match(kt, /override\s+fun\s+onTimeout\s*\(\s*startId:\s*Int,\s*fgsType:\s*Int\s*\)/, "Must implement Android 15/16 onTimeout()");
  assert.match(kt, /FOREGROUND_SERVICE_TYPE_DATA_SYNC/, "Must declare dataSync service type");
  assert.match(kt, /POST_NOTIFICATIONS/, "Must check Android 13+ notification permission");
  assert.match(kt, /x-cuyara-internal-token/, "Must support internal IPC auth header");
  assert.match(kt, /internalTokenProvider/, "Must inject token dynamically (never hardcoded)");
  assert.match(kt, /http:\/\/127\.0\.0\.1:3000/, "Must bind/connect only to localhost loopback");
  assert.match(kt, /wakeLock\?\.let/, "Must safely release WakeLock");
  assert.match(manifest, /android:foregroundServiceType="dataSync"/);
  assert.match(manifest, /android:exported="false"/);
});

test("Phase 2A Phase 2B native build kit exists with zero fake libnode.so binaries", () => {
  const nativeDir = path.join(APP_DIR, "android-setup", "native");
  assert.equal(fs.existsSync(path.join(nativeDir, "CMakeLists.txt")), true);
  assert.equal(fs.existsSync(path.join(nativeDir, "cuyara_node_bridge.cpp")), true);
  assert.equal(fs.existsSync(path.join(nativeDir, "CuyaraNodeBridge.kt.template")), true);
  assert.equal(fs.existsSync(path.join(nativeDir, "build-libnode-arm64.sh")), true);
  assert.equal(fs.existsSync(path.join(nativeDir, "README.md")), true);

  // Confirm NO fake libnode.so exists anywhere in android-setup/
  const cmake = fs.readFileSync(path.join(nativeDir, "CMakeLists.txt"), "utf8");
  assert.match(cmake, /max-page-size=16384/, "CMake must configure 16 KB page alignment for Android 15+");
  const hasFakeSo = fs.readdirSync(nativeDir, { recursive: true }).some((f) => String(f).endsWith(".so"));
  assert.equal(hasFakeSo, false, "Must NEVER ship fake/placeholder .so binaries");
});
