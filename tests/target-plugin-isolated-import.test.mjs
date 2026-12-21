import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const root = process.cwd();
const manifest = JSON.parse(fs.readFileSync(path.join(root, "docs/plugin-manifest.json"), "utf8"));
const targetDirs = new Set(["canvas", "tools", "maker", "sticker"]);
const targets = manifest.plugins.filter((plugin) => {
  const parts = plugin.file.split("/");
  return parts.length >= 3 && parts[0] === "plugins" && targetDirs.has(parts[1]);
});
const expected = { canvas: 25, tools: 144, maker: 154, sticker: 24 };

test("target plugin import matrix covers exactly 347 modules across canvas/tools/maker/sticker", () => {
  const actual = Object.fromEntries([...targetDirs].map((dir) => [dir, targets.filter((p) => p.file.split("/")[1] === dir).length]));
  assert.deepEqual(actual, expected);
  assert.equal(targets.length, 347);
  assert.equal(new Set(targets.map((p) => p.file)).size, 347);
  for (const plugin of targets) assert.ok(fs.existsSync(path.join(root, plugin.file)), plugin.file);
});

for (const category of ["canvas", "tools", "maker", "sticker"]) {
  test(`isolated module import + handler export: plugins/${category} (${expected[category]} modules)`, { timeout: 20 * 60 * 1000 }, () => {
    const files = targets.filter((plugin) => plugin.file.split("/")[1] === category);
    const failures = [];
    for (const plugin of files) {
      const absolute = path.resolve(root, plugin.file);
      const probe = [
        `const mod = await import(${JSON.stringify(pathToFileURL(absolute).href)});`,
        `const defaultExport = mod.default;`,
        `const defaultObject = defaultExport && typeof defaultExport === "object" ? defaultExport : null;`,
        `const handler = typeof mod.handler === "function" || typeof defaultObject?.handler === "function" || (typeof defaultExport === "function" && defaultExport.command != null);`,
        `const config = (mod.config && typeof mod.config === "object") || (defaultObject?.config && typeof defaultObject.config === "object");`,
        `const legacy = typeof defaultExport === "function" && defaultExport.command != null;`,
        `if (!handler || (!config && !legacy)) { process.stderr.write(JSON.stringify({ exports: Object.keys(mod), defaultKeys: defaultObject ? Object.keys(defaultObject) : [], hasConfig: !!config, handler, legacy })); process.exit(23); }`
      ].join("\n");
      const result = spawnSync(process.execPath, ["--input-type=module", "-e", probe], { cwd: root, encoding: "utf8", timeout: 15_000, maxBuffer: 1024 * 1024 });
      if (result.error || result.status !== 0) failures.push({ file: plugin.file, status: result.status, error: result.error?.message, stderr: (result.stderr || "").slice(0, 1500), stdout: (result.stdout || "").slice(0, 500) });
    }
    assert.deepEqual(failures, [], `Isolated import/handler-export failures in plugins/${category}`);
  });
}
