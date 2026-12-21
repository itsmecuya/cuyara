import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";

import {
  loadPlugins,
  getAllPlugins,
  getPlugin,
  getPluginLoadDiagnostics,
  getCommandsByCategory,
  disablePlugin,
  enablePlugin,
  isPluginEnabled,
  pluginStore,
} from "../src/lib/core/plugins.js";

test("full plugin scan registers every valid JavaScript module with a callable command", async () => {
  const loaded = await loadPlugins(path.resolve("plugins"));
  const plugins = getAllPlugins();
  const diagnostics = getPluginLoadDiagnostics();
  console.log("PLUGIN_DISCOVERY_COUNTS " + JSON.stringify({
    scanned: diagnostics.scannedFiles,
    loaded: diagnostics.loadedFiles,
    failed: diagnostics.failedFiles.length,
    sampleFailures: diagnostics.failedFiles.slice(0, 12),
    commandCollisions: diagnostics.commandCollisions.length,
    aliasCollisions: diagnostics.aliasCollisions.length,
  }));
  console.log("PLUGIN_COLLISION_DETAILS " + JSON.stringify({
    commandCollisions: diagnostics.commandCollisions,
    aliasCollisions: diagnostics.aliasCollisions,
  }));

  assert.ok(loaded >= 1200, `Expected at least 1200 registered plugins, got ${loaded}`);
  assert.equal(plugins.length, loaded);
  assert.equal(diagnostics.scannedFiles, diagnostics.loadedFiles + diagnostics.failedFiles.length);
  assert.ok(diagnostics.scannedFiles >= 1200);
  assert.equal(
    diagnostics.failedFiles.length,
    0,
    `All plugin JavaScript files must load; failures: ${JSON.stringify(diagnostics.failedFiles)}`,
  );

  for (const collision of diagnostics.aliasCollisions) {
    assert.ok(collision.fallbackAlias, `Alias collision must receive a fallback route: ${JSON.stringify(collision)}`);
    const shadowed = plugins.find((plugin) => plugin.filePath === collision.shadowed);
    assert.ok(shadowed, `Shadowed plugin must remain registered: ${collision.shadowed}`);
    assert.equal(pluginStore.aliases.get(collision.fallbackAlias), shadowed);
    assert.equal(getPlugin(collision.fallbackAlias), shadowed);
  }

  assert.ok(getPlugin("fetch")?.filePath?.endsWith("/plugins/tools/fetch.js"));
  assert.ok(getPlugin("checkban")?.filePath?.endsWith("/plugins/tools/checkban.js"));
  assert.ok(getPlugin("checkbaninternal")?.filePath?.endsWith("/plugins/owner/checkban.js"));
  assert.ok(getPlugin("sensorpixel")?.filePath?.endsWith("/plugins/tools/sensor.js"));
  assert.ok(getPlugin("pixelate")?.filePath?.endsWith("/plugins/canvas/topixel.js"));

  for (const plugin of plugins) {
    const command = plugin?.config?.runtimeCommand;
    assert.ok(command, `Missing callable command for ${plugin?.filePath || "unknown plugin"}`);
    assert.equal(plugin.config.isEnabled, true);
    assert.equal(pluginStore.commands.get(command), plugin);
    assert.equal(getPlugin(command), plugin);
  }

  const categoryMap = getCommandsByCategory();
  for (const plugin of plugins) {
    const command = plugin.config.runtimeCommand;
    const category = String(plugin.config.category || "other").toLowerCase();
    assert.ok(categoryMap[category]?.includes(command), `Menu does not expose .${command}`);
  }
});

test("plugins cannot be disabled individually or through stale metadata", async () => {
  const plugin = getPlugin("ping");
  assert.ok(plugin);
  assert.equal(disablePlugin("ping"), false);
  assert.equal(enablePlugin("ping"), true);
  assert.equal(isPluginEnabled("ping"), true);
  assert.equal(plugin.config.isEnabled, true);
  assert.ok(getAllPlugins().every((item) => item.config.isEnabled === true));
});
