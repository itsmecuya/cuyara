import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const root = process.cwd();
const manifestPath = path.join(root, "docs", "plugin-manifest.json");
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
const plugins = manifest.plugins;

test("full plugin inventory: every manifest entry maps to one existing source file", () => {
  assert.equal(plugins.length, manifest.summary.totalFiles);
  const seen = new Set();
  const missing = [];
  const malformed = [];
  for (const plugin of plugins) {
    if (!plugin || typeof plugin.file !== "string" || !plugin.file.startsWith("plugins/") || !plugin.file.endsWith(".js")) {
      malformed.push(plugin?.file ?? String(plugin));
      continue;
    }
    if (seen.has(plugin.file)) malformed.push("duplicate manifest path: " + plugin.file);
    seen.add(plugin.file);
    if (!fs.existsSync(path.join(root, plugin.file))) missing.push(plugin.file);
    if (!Array.isArray(plugin.names) || plugin.names.length === 0) malformed.push("missing command name: " + plugin.file);
    if (!Array.isArray(plugin.aliases)) malformed.push("invalid aliases: " + plugin.file);
    if (typeof plugin.category !== "string" || !plugin.category) malformed.push("missing category: " + plugin.file);
  }
  assert.deepEqual(missing, [], "Manifest entries with missing source files");
  assert.deepEqual(malformed, [], "Malformed or duplicate manifest entries");
  assert.equal(seen.size, plugins.length, "Manifest paths must be unique");
});

test("full plugin inventory: every plugin source passes Node.js syntax validation", { timeout: 20 * 60 * 1000 }, () => {
  const failures = [];
  for (const plugin of plugins) {
    const file = path.join(root, plugin.file);
    if (!fs.existsSync(file)) continue;
    const result = spawnSync(process.execPath, ["--check", file], {
      cwd: root,
      encoding: "utf8",
      timeout: 20_000,
      maxBuffer: 1024 * 1024,
    });
    if (result.error || result.status !== 0) {
      failures.push({
        file: plugin.file,
        status: result.status,
        error: result.error?.message,
        stderr: (result.stderr || "").slice(0, 2000),
      });
    }
  }
  assert.deepEqual(failures, [], "Plugin syntax failures (up to all failing modules are reported)");
});

test("full plugin inventory: native dependency classification and collision accounting are internally consistent", () => {
  const count = (key) => plugins.filter((plugin) => Boolean(plugin[key])).length;
  assert.equal(count("pureJs"), manifest.summary.pureJs);
  assert.equal(count("isDisabledInSource"), manifest.summary.isDisabledInSource);
  assert.equal(count("hasBootHook"), manifest.summary.hasBootHook);
  assert.equal(count("hasGlobalSideEffect"), manifest.summary.hasGlobalSideEffect);
  assert.equal(plugins.filter((plugin) => !plugin.pureJs).length, manifest.summary.anyNativeDep);
  assert.equal(
    plugins.filter((plugin) => plugin.isDuplicateCommand).length,
    manifest.summary.pluginsWithDuplicateCommand,
  );
  assert.equal(
    plugins.filter((plugin) => plugin.isDuplicateAlias).length,
    manifest.summary.pluginsWithDuplicateAlias,
  );
  for (const plugin of plugins) {
    assert.ok(Array.isArray(plugin.nativeDeps), plugin.file + " nativeDeps must be an array");
    assert.ok(Array.isArray(plugin.crossPluginImports), plugin.file + " crossPluginImports must be an array");
    if (plugin.isDisabledInSource) assert.equal(plugin.tier, "disabled");
  }
});

test("full plugin inventory: every declared command and alias is normalized and non-empty", () => {
  const invalid = [];
  for (const plugin of plugins) {
    for (const name of [...(plugin.names || []), ...(plugin.aliases || [])]) {
      if (typeof name !== "string" || !name.trim() || name !== name.trim().toLowerCase()) {
        invalid.push({ file: plugin.file, value: name });
      }
    }
  }
  assert.deepEqual(invalid, [], "Invalid command names or aliases");
});
