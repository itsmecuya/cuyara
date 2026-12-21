import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";

test("canvas-dependent category plugins remain importable without native canvas bindings", async () => {
  const previous = process.env.CUYARA_DISABLE_CANVAS;
  process.env.CUYARA_DISABLE_CANVAS = "1";
  try {
    const modules = await Promise.all([
      import("../plugins/canvas/auralys.js?native-canvas-smoke"),
      import("../plugins/canvas/balogo.js?native-canvas-smoke"),
      import("../plugins/canvas/buatquotes.js?native-canvas-smoke"),
      import("../plugins/canvas/calledit.js?native-canvas-smoke"),
      import("../plugins/canvas/fakebankjago.js?native-canvas-smoke"),
      import("../plugins/canvas/fakedana.js?native-canvas-smoke"),
      import("../plugins/canvas/fakedev7.js?native-canvas-smoke"),
      import("../plugins/canvas/fakeml.js?native-canvas-smoke"),
      import("../plugins/canvas/fakestory.js?native-canvas-smoke"),
      import("../plugins/canvas/fakestory2.js?native-canvas-smoke"),
      import("../plugins/canvas/fakestory3.js?native-canvas-smoke"),
      import("../plugins/canvas/fakestory4.js?native-canvas-smoke"),
      import("../plugins/canvas/gura.js?native-canvas-smoke"),
      import("../plugins/canvas/igstory.js?native-canvas-smoke"),
      import("../plugins/canvas/igstoryimg.js?native-canvas-smoke"),
      import("../plugins/canvas/iqc.js?native-canvas-smoke"),
      import("../plugins/canvas/iqcmerah.js?native-canvas-smoke"),
      import("../plugins/canvas/kalender.js?native-canvas-smoke"),
      import("../plugins/canvas/menumedia.js?native-canvas-smoke"),
      import("../plugins/canvas/musiccard.js?native-canvas-smoke"),
      import("../plugins/canvas/pakustad.js?native-canvas-smoke"),
      import("../plugins/canvas/timothy.js?native-canvas-smoke"),
      import("../plugins/canvas/topixel.js?native-canvas-smoke"),
      import("../plugins/canvas/vos.js?native-canvas-smoke"),
      import("../plugins/canvas/vosv2.js?native-canvas-smoke"),
      import("../plugins/maker/buatquotes.js?native-canvas-smoke"),
      import("../plugins/maker/calledit.js?native-canvas-smoke"),
      import("../plugins/maker/angelnick.js?native-canvas-smoke"),
      import("../plugins/maker/fakeijazah.js?native-canvas-smoke"),
      import("../plugins/maker/igstorypost.js?native-canvas-smoke"),
      import("../plugins/maker/iqc.js?native-canvas-smoke"),
    ]);

    for (const plugin of modules) {
      assert.ok(plugin.config, "plugin config must be exported");
      assert.equal(typeof plugin.handler, "function");
    }

    const { tryGetCanvas } = await import("../src/lib/system/canvas-loader.js");
    assert.equal(await tryGetCanvas(), null);
  } finally {
    if (previous === undefined) delete process.env.CUYARA_DISABLE_CANVAS;
    else process.env.CUYARA_DISABLE_CANVAS = previous;
  }
});

test("Maker plugins do not eagerly import native canvas", async () => {
  const makerDirectory = new URL("../plugins/maker/", import.meta.url);
  const entries = await readdir(makerDirectory, { withFileTypes: true });
  const pluginFiles = entries.filter((entry) => entry.isFile() && entry.name.endsWith(".js"));

  for (const entry of pluginFiles) {
    const source = await readFile(new URL(entry.name, makerDirectory), "utf8");
    assert.doesNotMatch(
      source,
      /^\\s*import\\s+(?:\\{[^}]+\\}|\\*\\s+as\\s+\\w+)\\s+from\\s+['"]@napi-rs\\/canvas['"]\\s*;?\\s*$/m,
      `${entry.name} must use the shared lazy Canvas loader instead of a static native import`,
    );
  }
});
