/**
 * CUYARA Pro — Phase 1.5 Structured Plugin Manifest Generator (Read-Only on plugins/)
 *
 * Inventories all plugin files under `plugins/` without modifying the production
 * plugin loader or activating any disabled plugins. Outputs `docs/plugin-manifest.json`.
 */

import fs from "node:fs";
import path from "node:path";

const APP_DIR = path.resolve(".");
const PLUGINS_DIR = path.join(APP_DIR, "plugins");
const OUT_FILE = path.join(APP_DIR, "docs", "plugin-manifest.json");

function walkPlugins(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkPlugins(full));
    } else if (entry.name.endsWith(".js") && !entry.name.startsWith("_")) {
      out.push(full);
    }
  }
  return out.sort();
}

function extractNames(src, fallbackName) {
  const names = new Set();
  const cfgName = src.match(/name\s*:\s*['"`]([^'"`]+)['"`]/);
  if (cfgName) {
    names.add(cfgName[1].trim().toLowerCase());
  } else {
    const legacyCmd = src.match(/handler\.command\s*=\s*\[([^\]]*)\]/);
    if (legacyCmd) {
      const m = legacyCmd[1].match(/['"`]([^'"`]+)['"`]/);
      if (m) names.add(m[1].trim().toLowerCase());
    }
  }
  if (names.size === 0 && fallbackName) names.add(fallbackName.toLowerCase());
  return [...names];
}

function extractAliases(src) {
  const aliases = new Set();
  const aliasMatch = src.match(/alias\s*:\s*\[([^\]]*)\]/);
  if (aliasMatch) {
    for (const m of aliasMatch[1].matchAll(/['"`]([^'"`]+)['"`]/g)) {
      const val = m[1].trim().toLowerCase();
      if (val) aliases.add(val);
    }
  }
  const legacyCmd = src.match(/handler\.command\s*=\s*\[([^\]]*)\]/);
  if (legacyCmd) {
    const list = [...legacyCmd[1].matchAll(/['"`]([^'"`]+)['"`]/g)].map((m) => m[1].trim().toLowerCase());
    for (const val of list.slice(1)) {
      if (val) aliases.add(val);
    }
  }
  return [...aliases];
}

function detectCrossPluginImports(src) {
  const hits = [];
  const re = /(?:from|import\s*\(|require\s*\()\s*['"](\.\.?\/[^'"]+\.js)['"]/gi;
  let m;
  while ((m = re.exec(src)) !== null) {
    const spec = m[1];
    // Exclude src/ runtime helper imports
    if (/(^|\/)src\//.test(spec)) continue;
    // Flag imports pointing to plugins/ or sibling plugin folders (../category/file.js)
    if (/(^|\/)plugins\//.test(spec) || /^\.\.\/[a-z0-9_-]+\/[^/]+\.js$/i.test(spec)) {
      hits.push(spec);
    }
  }
  return [...new Set(hits)];
}

const files = walkPlugins(PLUGINS_DIR);
const cmdOwners = new Map();
const aliasOwners = new Map();
const rawEntries = [];

for (const file of files) {
  const rel = path.relative(APP_DIR, file).replace(/\\/g, "/");
  const parts = rel.split("/");
  const category = parts.length >= 3 ? parts[1] : "uncategorized";
  const baseName = path.basename(file, ".js");
  const src = fs.readFileSync(file, "utf8");

  const nativeDeps = [];
  if (/['"]sharp['"]/.test(src)) nativeDeps.push("sharp");
  if (/@napi-rs\/canvas/.test(src)) nativeDeps.push("canvas");
  if (/@ffmpeg-installer\/ffmpeg/.test(src)) nativeDeps.push("ffmpegInstaller");
  if (/['"]ffmpeg-static['"]/.test(src)) nativeDeps.push("ffmpegStatic");
  if (/@roamhq\/wrtc/.test(src)) nativeDeps.push("wrtc");

  const hasBootHook = /\bexport\s+(async\s+)?function\s+(before|all|onMessage|init)\b|\bhandler\.before\s*=|\bhandler\.all\s*=|\bsetInterval\s*\(/.test(src);
  const hasGlobalSideEffect = /\bglobal\.|\bglobalThis\./.test(src);
  const crossPluginImports = detectCrossPluginImports(src);
  const isDisabledInSource = /\bisEnabled\s*:\s*false\b|\bhandler\.disabled\s*=\s*true\b/.test(src);
  const names = extractNames(src, baseName);
  const aliases = extractAliases(src);

  for (const n of names) {
    if (!cmdOwners.has(n)) cmdOwners.set(n, []);
    cmdOwners.get(n).push(rel);
  }
  for (const a of aliases) {
    if (!aliasOwners.has(a)) aliasOwners.set(a, []);
    aliasOwners.get(a).push(rel);
  }

  rawEntries.push({
    file: rel,
    category,
    names,
    aliases,
    pureJs: nativeDeps.length === 0,
    nativeDeps,
    hasBootHook,
    hasGlobalSideEffect,
    crossPluginImports,
    isDisabledInSource,
  });
}

const summary = {
  totalFiles: rawEntries.length,
  pureJs: 0,
  anyNativeDep: 0,
  byNativeDep: {
    sharp: 0,
    canvas: 0,
    ffmpegInstaller: 0,
    ffmpegStatic: 0,
    wrtc: 0,
  },
  hasBootHook: 0,
  hasGlobalSideEffect: 0,
  hasBootOrGlobal: 0,
  crossPluginImports: 0,
  isDisabledInSource: 0,
  duplicateCommandNamesCount: 0,
  duplicateAliasesCount: 0,
  pluginsWithDuplicateCommand: 0,
  pluginsWithDuplicateAlias: 0,
  lazyCandidates: {
    total: 0,
    safePureJs: 0,
    safeNativeDeferred: 0,
    eagerRequired: 0,
    collisionReview: 0,
    disabledExcluded: 0,
  },
  categories: {},
};

const duplicateCommandNames = [];
for (const [name, owners] of cmdOwners.entries()) {
  if (owners.length > 1) {
    duplicateCommandNames.push({ name, files: owners });
  }
}
summary.duplicateCommandNamesCount = duplicateCommandNames.length;

const duplicateAliases = [];
for (const [alias, owners] of aliasOwners.entries()) {
  if (owners.length > 1) {
    duplicateAliases.push({ alias, files: owners });
  }
}
summary.duplicateAliasesCount = duplicateAliases.length;

const plugins = rawEntries.map((entry) => {
  const dupCmdPeers = entry.names.filter((n) => (cmdOwners.get(n)?.length || 0) > 1);
  const dupAliasPeers = entry.aliases.filter((a) => (aliasOwners.get(a)?.length || 0) > 1);
  const isDuplicateCommand = dupCmdPeers.length > 0;
  const isDuplicateAlias = dupAliasPeers.length > 0;

  if (entry.pureJs) summary.pureJs++;
  else summary.anyNativeDep++;
  for (const dep of entry.nativeDeps) summary.byNativeDep[dep]++;
  if (entry.hasBootHook) summary.hasBootHook++;
  if (entry.hasGlobalSideEffect) summary.hasGlobalSideEffect++;
  if (entry.hasBootHook || entry.hasGlobalSideEffect) summary.hasBootOrGlobal++;
  if (entry.crossPluginImports.length > 0) summary.crossPluginImports++;
  if (entry.isDisabledInSource) summary.isDisabledInSource++;
  if (isDuplicateCommand) summary.pluginsWithDuplicateCommand++;
  if (isDuplicateAlias) summary.pluginsWithDuplicateAlias++;

  summary.categories[entry.category] = (summary.categories[entry.category] || 0) + 1;

  let tier;
  let lazyLoadCandidate = false;
  if (entry.isDisabledInSource) {
    tier = "disabled";
    summary.lazyCandidates.disabledExcluded++;
  } else if (entry.hasBootHook || entry.hasGlobalSideEffect || entry.crossPluginImports.length > 0) {
    tier = "eager_required";
    summary.lazyCandidates.eagerRequired++;
  } else if (isDuplicateCommand || isDuplicateAlias) {
    tier = "collision_review";
    summary.lazyCandidates.collisionReview++;
  } else if (entry.pureJs) {
    tier = "safe_pure_js";
    lazyLoadCandidate = true;
    summary.lazyCandidates.safePureJs++;
    summary.lazyCandidates.total++;
  } else {
    tier = "safe_native_deferred";
    lazyLoadCandidate = true;
    summary.lazyCandidates.safeNativeDeferred++;
    summary.lazyCandidates.total++;
  }

  return {
    ...entry,
    isDuplicateCommand,
    duplicateCommands: dupCmdPeers,
    isDuplicateAlias,
    duplicateAliases: dupAliasPeers,
    lazyLoadCandidate,
    tier,
  };
});

// Explicit guard: verify plugins/utama is not present
const utamaExists = fs.existsSync(path.join(PLUGINS_DIR, "utama"));

const manifest = {
  schemaVersion: "1.0.0",
  generatedAt: new Date().toISOString(),
  note: "Inventaris statis Fase 1.5 — tidak mengubah loader produksi dan tidak mengaktifkan plugin yang dinonaktifkan.",
  guards: {
    pluginsUtamaAbsent: !utamaExists,
    loaderModified: false,
    disabledPluginsPreserved: true,
  },
  summary,
  collisions: {
    duplicateCommandNames,
    duplicateAliases,
  },
  plugins,
};

fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
fs.writeFileSync(OUT_FILE, JSON.stringify(manifest, null, 2), "utf8");

console.log(
  JSON.stringify(
    {
      outFile: path.relative(APP_DIR, OUT_FILE),
      guards: manifest.guards,
      summary,
    },
    null,
    2,
  ),
);
