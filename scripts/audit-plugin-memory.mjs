/**
 * CUYARA Pro — Low-Memory Plugin Loading Investigation Script (Read-Only)
 * Measures actual RSS/heap impact of loading plugins and classifies:
 * - Native dependency usage (sharp, @napi-rs/canvas, ffmpeg, wrtc)
 * - Boot hooks (before/onMessage/all/init exports)
 * - Cross-plugin imports
 * - Command & alias collisions
 *
 * Does NOT modify plugins or runtime behavior.
 */

import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const PLUGINS_DIR = path.resolve("plugins");

function walkJs(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkJs(full));
    else if (entry.name.endsWith(".js") && !entry.name.startsWith("_")) out.push(full);
  }
  return out;
}

const files = walkJs(PLUGINS_DIR);
const stats = {
  totalFiles: files.length,
  byNativeDep: {
    sharp: 0,
    canvas: 0,
    ffmpegInstaller: 0,
    ffmpegStatic: 0,
    wrtc: 0,
  },
  anyNativeDep: 0,
  pureJsOrHttp: 0,
  hasBootOrGlobalHook: 0,
  crossPluginImports: 0,
  duplicateCommandNames: [],
  duplicateAliases: [],
  bootHookSamples: [],
  crossPluginSamples: [],
};

const cmdOwners = new Map();
const aliasOwners = new Map();

for (const file of files) {
  const rel = path.relative(process.cwd(), file);
  const src = fs.readFileSync(file, "utf8");

  const usesSharp = /['"]sharp['"]/.test(src);
  const usesCanvas = /@napi-rs\/canvas/.test(src);
  const usesFfmpegI = /@ffmpeg-installer\/ffmpeg/.test(src);
  const usesFfmpegS = /['"]ffmpeg-static['"]/.test(src);
  const usesWrtc = /@roamhq\/wrtc/.test(src);

  if (usesSharp) stats.byNativeDep.sharp++;
  if (usesCanvas) stats.byNativeDep.canvas++;
  if (usesFfmpegI) stats.byNativeDep.ffmpegInstaller++;
  if (usesFfmpegS) stats.byNativeDep.ffmpegStatic++;
  if (usesWrtc) stats.byNativeDep.wrtc++;

  if (usesSharp || usesCanvas || usesFfmpegI || usesFfmpegS || usesWrtc) {
    stats.anyNativeDep++;
  } else {
    stats.pureJsOrHttp++;
  }

  // Detect plugins with eager hooks or side-effect timers/watchers
  if (/\bexport\s+(async\s+)?function\s+(before|all|onMessage|init)\b|\bhandler\.before\s*=|\bhandler\.all\s*=|\bsetInterval\s*\(|\bglobal\./.test(src)) {
    stats.hasBootOrGlobalHook++;
    if (stats.bootHookSamples.length < 10) stats.bootHookSamples.push(rel);
  }

  // Detect cross-plugin imports (exclude ../../src/ imports)
  if (/from\s+['"](\.\.?\/)+plugins\/|from\s+['"]\.\.\/(?!src\/|\.\.\/src\/)[a-z0-9_-]+\/[^'"]+\.js['"]/i.test(src)) {
    stats.crossPluginImports++;
    if (stats.crossPluginSamples.length < 10) stats.crossPluginSamples.push(rel);
  }

  // Static name / alias scan for collision estimate
  const nameMatch = src.match(/name\s*:\s*['"`]([^'"`]+)['"`]/);
  if (nameMatch) {
    const name = nameMatch[1].trim().toLowerCase();
    if (cmdOwners.has(name)) {
      stats.duplicateCommandNames.push({ name, a: cmdOwners.get(name), b: rel });
    } else {
      cmdOwners.set(name, rel);
    }
  }
  const aliasMatch = src.match(/alias\s*:\s*\[([^\]]*)\]/);
  if (aliasMatch) {
    const aliases = [...aliasMatch[1].matchAll(/['"`]([^'"`]+)['"`]/g)].map((m) => m[1].trim().toLowerCase());
    for (const al of aliases) {
      if (aliasOwners.has(al)) {
        stats.duplicateAliases.push({ alias: al, a: aliasOwners.get(al), b: rel });
      } else {
        aliasOwners.set(al, rel);
      }
    }
  }
}

// Measure baseline RSS/heap before vs after loading all plugins via existing plugin loader
const memBefore = process.memoryUsage();
const t0 = Date.now();
let loadedCount = 0;
let failedCount = 0;
try {
  const { loadPlugins } = await import(pathToFileURL(path.resolve("src/lib/core/plugins.js")).href);
  loadedCount = await loadPlugins(PLUGINS_DIR);
} catch (err) {
  failedCount = -1;
  console.error("Plugin loader error:", err.message);
}
const elapsedMs = Date.now() - t0;
const memAfter = process.memoryUsage();

const mb = (bytes) => Number((bytes / 1024 / 1024).toFixed(1));

const output = {
  staticAudit: {
    totalFiles: stats.totalFiles,
    pureJsOrHttp: stats.pureJsOrHttp,
    anyNativeDep: stats.anyNativeDep,
    byNativeDep: stats.byNativeDep,
    hasBootOrGlobalHook: stats.hasBootOrGlobalHook,
    crossPluginImports: stats.crossPluginImports,
    duplicateCommandCount: stats.duplicateCommandNames.length,
    duplicateAliasCount: stats.duplicateAliases.length,
    duplicateCommandSamples: stats.duplicateCommandNames.slice(0, 8),
    duplicateAliasSamples: stats.duplicateAliases.slice(0, 8),
    bootHookSamples: stats.bootHookSamples,
    crossPluginSamples: stats.crossPluginSamples,
  },
  runtimeMeasurement: {
    loadedCount,
    elapsedMs,
    rssBeforeMb: mb(memBefore.rss),
    rssAfterMb: mb(memAfter.rss),
    rssDeltaMb: mb(memAfter.rss - memBefore.rss),
    heapBeforeMb: mb(memBefore.heapUsed),
    heapAfterMb: mb(memAfter.heapUsed),
    heapDeltaMb: mb(memAfter.heapUsed - memBefore.heapUsed),
    platform: `${process.platform}/${process.arch}`,
    nodeVersion: process.versions.node,
  },
};

console.log(JSON.stringify(output, null, 2));
