import test from "node:test";
import assert from "node:assert/strict";

import {
  buttonReplyInfo,
  resolveButtonFromQuote,
} from "../src/lib/core/serialize.js";

const quotedMenu = {
  interactiveMessage: {
    nativeFlowMessage: {
      buttons: [{
        name: "single_select",
        buttonParamsJson: JSON.stringify({
          title: "Menu",
          sections: [{
            title: "Kategori",
            rows: [{ id: ".allmenu ai", title: "🤖 AI" }],
          }],
        }),
      }],
    },
  },
};

test("Native Flow selectionDetails extracts selected category instead of generic menu title", () => {
  const info = buttonReplyInfo({
    nativeFlowResponseMessage: {
      paramsJson: JSON.stringify({
        title: "Menu",
        selectionDetails: {
          single_select: { reply: { title: "AI" } },
        },
      }),
    },
  }, "interactiveResponseMessage");

  assert.equal(info.label, "AI");
});

test("Native Flow category label resolves to the exact row command despite emoji differences", () => {
  const resolved = resolveButtonFromQuote({
    stanzaId: "menu-message-1",
    quotedMessage: quotedMenu,
  }, "AI");

  assert.equal(resolved, ".allmenu ai");
});

test("Native Flow selected row ID resolves only when it belongs to the quoted menu", () => {
  const accepted = resolveButtonFromQuote({
    quotedMessage: quotedMenu,
  }, ".allmenu ai");
  const rejected = resolveButtonFromQuote({
    quotedMessage: quotedMenu,
  }, ".owner");

  assert.equal(accepted, ".allmenu ai");
  assert.equal(rejected, "");
});

test("Native Flow response without a matching quoted menu cannot dispatch an arbitrary ID", () => {
  assert.equal(resolveButtonFromQuote(null, ".owner"), "");
  assert.equal(resolveButtonFromQuote({ quotedMessage: { conversation: "hello" } }, ".owner"), "");
});
