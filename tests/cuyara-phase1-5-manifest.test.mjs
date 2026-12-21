/**
 * CUYARA Pro — Phase 1.5 Plugin Manifest & Lazy EmojiDB Guard Tests
 */

import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const APP_DIR = path.resolve(".");
const MANIFEST_PATH = path.join(APP_DIR, "docs", "plugin-manifest.json");

test("docs/plugin-manifest.json is complete, consistent, and preserves disabled/deleted plugin guards", () => {
  assert.equal(fs.existsSync(MANIFEST_PATH), true, "docs/plugin-manifest.json must exist");
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));

  assert.equal(manifest.guards.pluginsUtamaAbsent, true);
  assert.equal(manifest.guards.loaderModified, false);
  assert.equal(manifest.guards.disabledPluginsPreserved, true);

  const s = manifest.summary;
  assert.equal(s.totalFiles, 1274, "Autostory is intentionally excluded; IG Story plugins remain separate");
  assert.equal(manifest.plugins.length, 1274);
  assert.equal(s.pureJs + s.anyNativeDep, s.totalFiles);

  const tierSum =
    s.lazyCandidates.safePureJs +
    s.lazyCandidates.safeNativeDeferred +
    s.lazyCandidates.eagerRequired +
    s.lazyCandidates.collisionReview +
    s.lazyCandidates.disabledExcluded;
  assert.equal(tierSum, s.totalFiles, "All tier buckets must sum exactly to totalFiles");

  // No disabled plugin may be marked as lazyLoadCandidate
  for (const p of manifest.plugins) {
    if (p.isDisabledInSource) {
      assert.equal(p.lazyLoadCandidate, false, `Disabled plugin ${p.file} must not be lazy candidate`);
      assert.equal(p.tier, "disabled");
    }
    assert.equal(p.file.startsWith("plugins/utama/"), false, "plugins/utama must never appear");
  }
});

test("iqc.js and bratvid.js preserve exact config/exports and trigger ZERO eager EmojiDB loads on import", () => {
  const probe = `
    let emojiLogs = 0;
    const origLog = console.log;
    console.log = (...args) => {
      if (args.join(" ").includes("EmojiDB loaded")) emojiLogs++;
    };
    const iqc = await import("./plugins/canvas/iqc.js");
    const bratvid = await import("./plugins/sticker/bratvid.js");
    console.log = origLog;
    console.log(JSON.stringify({
      emojiLogs,
      iqc: { name: iqc.config?.name, alias: iqc.config?.alias, category: iqc.config?.category, isEnabled: iqc.config?.isEnabled, hasHandler: typeof iqc.handler === "function" },
      bratvid: { name: bratvid.config?.name, alias: bratvid.config?.alias, category: bratvid.config?.category, isEnabled: bratvid.config?.isEnabled, hasHandler: typeof bratvid.handler === "function" },
    }));
    process.exit(0);
  `;
  const raw = execFileSync(process.execPath, ["--input-type=module", "-e", probe], {
    cwd: APP_DIR,
    encoding: "utf8",
  }).trim();
  const parsed = JSON.parse(raw.split("\n").pop());

  assert.equal(parsed.emojiLogs, 0, "Importing iqc.js and bratvid.js must trigger 0 eager EmojiDB loads");
  assert.equal(parsed.iqc.name, "iqc");
  assert.deepEqual(parsed.iqc.alias, ["iphonequote", "fakechat"]);
  assert.equal(parsed.iqc.category, "canvas");
  assert.equal(parsed.iqc.isEnabled, true);
  assert.equal(parsed.iqc.hasHandler, true);

  assert.equal(parsed.bratvid.name, "bratvid");
  assert.deepEqual(parsed.bratvid.alias, ["bvid"]);
  assert.equal(parsed.bratvid.category, "sticker");
  assert.equal(parsed.bratvid.isEnabled, true);
  assert.equal(parsed.bratvid.hasHandler, true);
});
