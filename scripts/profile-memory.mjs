/**
 * CUYARA Pro — Phase 1.5 Detailed Memory Profiler (Read-Only)
 *
 * Captures RSS, heapUsed, heapTotal, external, and arrayBuffers across:
 * 1. Baseline Node.js process (no core, no plugins)
 * 2. After loading core modules
 * 3. Per-plugin import delta (identifies top memory-consuming plugins)
 * 4. After loading all plugins (cold boot vs warm boot reload)
 * 5. Global objects & duplicate EmojiDB initialization count
 *
 * Usage:
 *   node scripts/profile-memory.mjs [--mode=cold|warm] [--label=before|after]
 */

import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const mb = (b) => Number((b / 1024 / 1024).toFixed(2));
const snap = () => {
  const m = process.memoryUsage();
  return {
    rssMb: mb(m.rss),
    heapUsedMb: mb(m.heapUsed),
    heapTotalMb: mb(m.heapTotal),
    externalMb: mb(m.external),
    arrayBuffersMb: mb(m.arrayBuffers),
  };
};
const diff = (a, b) => ({
  rssMb: Number((b.rssMb - a.rssMb).toFixed(2)),
  heapUsedMb: Number((b.heapUsedMb - a.heapUsedMb).toFixed(2)),
  heapTotalMb: Number((b.heapTotalMb - a.heapTotalMb).toFixed(2)),
  externalMb: Number((b.externalMb - a.externalMb).toFixed(2)),
  arrayBuffersMb: Number((b.arrayBuffersMb - a.arrayBuffersMb).toFixed(2)),
});

function walkPlugins(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const cat of fs.readdirSync(dir)) {
    const catPath = path.join(dir, cat);
    if (!fs.statSync(catPath).isDirectory()) {
      if (cat.endsWith(".js") && cat !== "_index.js") out.push(catPath);
      continue;
    }
    for (const f of fs.readdirSync(catPath)) {
      if (f.endsWith(".js") && !f.startsWith("_")) out.push(path.join(catPath, f));
    }
  }
  return out.sort();
}

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, "").split("=");
    return [k, v || "true"];
  }),
);
const label = args.label || "run";

// Intercept EmojiDB init logs without polluting stdout
const emojiDbLoads = [];
const origLog = console.log;
console.log = (...items) => {
  const text = items.join(" ");
  if (text.includes("EmojiDB loaded")) {
    emojiDbLoads.push(text.trim());
    return;
  }
  if (text.includes("Emoji versions:")) return;
};

const globalsBefore = new Set(Object.getOwnPropertyNames(globalThis));
const baselineMem = snap();

// Step 2: Load core modules (same surface used by bot-runtime before plugins)
const tCore0 = Date.now();
const pluginsMod = await import(pathToFileURL(path.resolve("src/lib/core/plugins.js")).href);
await import(pathToFileURL(path.resolve("config.js")).href);
await import(pathToFileURL(path.resolve("src/lib/data/database.js")).href);
await import(pathToFileURL(path.resolve("src/lib/core/media.js")).href);
await import(pathToFileURL(path.resolve("src/lib/core/serialize.js")).href);
const tCore1 = Date.now();
const afterCoreMem = snap();

// Step 3: Cold boot import all plugins while recording per-file deltas
const pluginsDir = path.resolve("plugins");
const files = walkPlugins(pluginsDir);
const perPlugin = [];
let importedCount = 0;
let failedCount = 0;

const tPlug0 = Date.now();
for (const file of files) {
  const rel = path.relative(process.cwd(), file);
  const m0 = process.memoryUsage();
  const pt0 = Date.now();
  try {
    await import(pathToFileURL(file).href);
    importedCount++;
  } catch {
    failedCount++;
  }
  const m1 = process.memoryUsage();
  const ms = Date.now() - pt0;
  const dRss = mb(m1.rss - m0.rss);
  const dHeap = mb(m1.heapUsed - m0.heapUsed);
  if (dRss >= 1 || dHeap >= 0.5 || ms >= 80) {
    perPlugin.push({ file: rel, dRssMb: dRss, dHeapMb: dHeap, ms });
  }
}
const tPlug1 = Date.now();
const afterPluginsColdMem = snap();

// Step 4: Measure warm loadPlugins (ESM module cache already hot)
const tWarm0 = Date.now();
const warmLoadedCount = await pluginsMod.loadPlugins(pluginsDir);
const tWarm1 = Date.now();
const afterPluginsWarmMem = snap();

// Global objects introduced during boot
const globalsAfter = Object.getOwnPropertyNames(globalThis).filter((k) => !globalsBefore.has(k));

const topByHeap = [...perPlugin].sort((a, b) => b.dHeapMb - a.dHeapMb).slice(0, 15);
const topByRss = [...perPlugin].sort((a, b) => b.dRssMb - a.dRssMb).slice(0, 15);
const topByTime = [...perPlugin].sort((a, b) => b.ms - a.ms).slice(0, 10);

console.log = origLog;
console.log(
  JSON.stringify(
    {
      label,
      platform: `${process.platform}/${process.arch}`,
      nodeVersion: process.versions.node,
      pluginFilesScanned: files.length,
      importedCount,
      failedCount,
      warmLoadedCount,
      timingsMs: {
        coreLoadMs: tCore1 - tCore0,
        coldPluginsLoadMs: tPlug1 - tPlug0,
        warmReloadMs: tWarm1 - tWarm0,
      },
      memory: {
        baseline: baselineMem,
        afterCore: afterCoreMem,
        coreDelta: diff(baselineMem, afterCoreMem),
        afterPluginsCold: afterPluginsColdMem,
        pluginsColdDelta: diff(afterCoreMem, afterPluginsColdMem),
        afterPluginsWarm: afterPluginsWarmMem,
        warmReloadDelta: diff(afterPluginsColdMem, afterPluginsWarmMem),
        totalDeltaFromBaseline: diff(baselineMem, afterPluginsWarmMem),
      },
      emojiDbLoads: {
        count: emojiDbLoads.length,
        entries: emojiDbLoads,
      },
      pluginStoreSizes: {
        commands: pluginsMod.pluginStore.commands.size,
        aliases: pluginsMod.pluginStore.aliases.size,
        categories: pluginsMod.pluginStore.categories.size,
      },
      addedGlobals: globalsAfter.slice(0, 40),
      addedGlobalsCount: globalsAfter.length,
      topByHeap,
      topByRss,
      topByTime,
    },
    null,
    2,
  ),
);
process.exit(0);
