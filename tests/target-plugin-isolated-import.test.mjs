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
      const probe = `
        const mod = await import(${JSON.stringify("FILE_URL")}.replace("FILE_URL", ${JSON.stringify(pathToFileURL("FILE_URL").href)}));
        const legacy = typeof mod.default === "function" && mod.default.command != null;
        const handler = typeof mod.handler === "function" || legacy;
        const config = mod.config && typeof mod.config === "object";
        if (!handler || (!config && !legacy)) {
          process.stderr.write(JSON.stringify({ exports: Object.keys(mod), hasConfig: !!config, legacy }));
          process.exit(23);
        }
      `.replace(${JSON.stringify(pathToFileURL("FILE_URL").href)}, JSON.stringify(pathToFileURL(absolute).href));
      const result = spawnSync(process.execPath, ["--input-type=module", "-e", probe], { cwd: root, encoding: "utf8", timeout: 15_000, maxBuffer: 1024 * 1024 });
      if (result.error || result.status !== 0) failures.push({ file: plugin.file, status: result.status, error: result.error?.message, stderr: (result.stderr || "").slice(0, 1500), stdout: (result.stdout || "").slice(0, 500) });
    }
    assert.deepEqual(failures, [], `Isolated import/handler-export failures in plugins/${category}`);
  });
}
