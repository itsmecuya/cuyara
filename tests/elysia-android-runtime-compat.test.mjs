import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const engine = fs.readFileSync("src/lib/system/elysia-engine.js", "utf8");
const compatibility = fs.readFileSync("scripts/check-android-compat.mjs", "utf8");

test("Elysia compatibility sticker helper does not depend on desktop Sharp", () => {
  assert.match(engine, /import \{ processImageWithFfmpeg \} from ['"]\.\/image-processor\.js['"]/);
  assert.doesNotMatch(engine, /import\s*\(\s*['"]sharp['"]\s*\)/);
  assert.match(engine, /async function sendImageAsSticker\([\s\S]*?processImageWithFfmpeg\(/);
  assert.match(engine, /subarray\(8, 12\)\.toString\(['"]ascii['"]\) === ['"]WEBP['"]/);\n  assert.match(engine, /getRuntimeTempDir\(['"]tmp['"]\)/);\n  assert.match(engine, /createBioResultFile\(results\)[\\s\\S]*?fs\.mkdirSync\(tempDir, \{ recursive: true \}\)/);
});

test("Android compatibility scanner catches dynamic imports of stripped native packages", () => {
  assert.match(compatibility, /dynamicPattern/);
  assert.match(compatibility, /dynamicPattern\.test\(source\)/);
});
