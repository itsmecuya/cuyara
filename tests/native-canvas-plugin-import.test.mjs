import test from "node:test";
import assert from "node:assert/strict";

test("canvas-dependent category plugins remain importable without native canvas bindings", async () => {
  const previous = process.env.CUYARA_DISABLE_CANVAS;
  process.env.CUYARA_DISABLE_CANVAS = "1";
  try {
    const modules = await Promise.all([
      import("../plugins/maker/igstorypost.js?native-canvas-smoke"),
      import("../plugins/canvas/igstory.js?native-canvas-smoke"),
      import("../plugins/maker/iqc.js?native-canvas-smoke"),
    ]);

    for (const plugin of modules) {
      assert.equal(typeof plugin.config?.name, "string");
      assert.equal(typeof plugin.handler, "function");
    }

    const { tryGetCanvas } = await import("../src/lib/system/canvas-loader.js");
    assert.equal(await tryGetCanvas(), null);
  } finally {
    if (previous === undefined) delete process.env.CUYARA_DISABLE_CANVAS;
    else process.env.CUYARA_DISABLE_CANVAS = previous;
  }
});
