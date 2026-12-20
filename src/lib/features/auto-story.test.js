import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { shouldSendStoryReadReceipt } from "./auto-story.js";
import { parseCommand } from "../core/serialize.js";

const require = createRequire(import.meta.url);
const storyToggle = require("../../../plugins/utama/storywatcher-toggle.cjs");

test("silent story watching never sends a read receipt", () => {
  assert.equal(shouldSendStoryReadReceipt({ autoReadStatus: true }, { silent: true }), false);
});

test("read receipts require auto-read and non-silent mode", () => {
  assert.equal(shouldSendStoryReadReceipt({ autoReadStatus: true }, { silent: false }), true);
  assert.equal(shouldSendStoryReadReceipt({ autoReadStatus: false }, { silent: false }), false);
});

test("all supported prefixes parse the same command", () => {
  for (const prefix of [".", "#", "@", "!"]) {
    assert.deepEqual(parseCommand(`${prefix}menu`), {
      isCommand: true,
      command: "menu",
      prefix,
      args: [],
      text: "",
      fullArgs: "",
    });
  }
});

test("story watcher toggle is enabled by default", () => {
  assert.equal(storyToggle().toggles[0].def, true);
});
