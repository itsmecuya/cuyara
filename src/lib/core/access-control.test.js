import test from "node:test";
import assert from "node:assert/strict";
import {
  ACCESS_LEVELS,
  canRunAccessLevel,
  isAuthenticatedPairedUser,
  resolveAccessLevel,
} from "./access-control.js";

test("unmarked plugins default to DENY even when they have a name", () => {
  assert.equal(resolveAccessLevel({ name: "unclassified" }), ACCESS_LEVELS.DENY);
  assert.equal(resolveAccessLevel({ description: "helper" }), ACCESS_LEVELS.DENY);
  assert.equal(resolveAccessLevel({ accessLevel: "typo" }), ACCESS_LEVELS.DENY);
});

test("legacy plugin permission metadata remains public-compatible", () => {
  assert.equal(resolveAccessLevel({ name: "menu", isOwner: false }), ACCESS_LEVELS.PUBLIC_ALLOWED);
  assert.equal(resolveAccessLevel({ name: "admin", isAdmin: true }), ACCESS_LEVELS.PUBLIC_ALLOWED);
});

test("OWNER_ONLY and TRUSTED_ONLY are enforced in PUBLIC and SELF modes", () => {
  const owner = { isOwner: true };
  const paired = { isPairedUser: true };
  const publicUser = {};
  for (const mode of ["public", "self"]) {
    assert.equal(canRunAccessLevel(owner, ACCESS_LEVELS.OWNER_ONLY, mode), true);
    assert.equal(canRunAccessLevel(paired, ACCESS_LEVELS.OWNER_ONLY, mode), false);
    assert.equal(canRunAccessLevel(publicUser, ACCESS_LEVELS.OWNER_ONLY, mode), false);
    assert.equal(canRunAccessLevel(owner, ACCESS_LEVELS.TRUSTED_ONLY, mode), true);
    assert.equal(canRunAccessLevel(paired, ACCESS_LEVELS.TRUSTED_ONLY, mode), true);
    assert.equal(canRunAccessLevel(publicUser, ACCESS_LEVELS.TRUSTED_ONLY, mode), false);
  }
});

test("PUBLIC mode opens only PUBLIC_ALLOWED; SELF is trusted-only", () => {
  assert.equal(canRunAccessLevel({}, ACCESS_LEVELS.PUBLIC_ALLOWED, "public"), true);
  assert.equal(canRunAccessLevel({}, ACCESS_LEVELS.PUBLIC_ALLOWED, "self"), false);
  assert.equal(canRunAccessLevel({ isPairedUser: true }, ACCESS_LEVELS.PUBLIC_ALLOWED, "self"), true);
  assert.equal(canRunAccessLevel({ isPairedUser: true }, ACCESS_LEVELS.INTERNAL, "public"), false);
  assert.equal(canRunAccessLevel({ isPairedUser: true }, ACCESS_LEVELS.DENY, "public"), false);
});

test("paired identity requires an authenticated fromMe message and active sender identity", () => {
  assert.equal(isAuthenticatedPairedUser({ fromMe: true, sender: "123:4@s.whatsapp.net", botJid: "123@s.whatsapp.net" }), true);
  assert.equal(isAuthenticatedPairedUser({ fromMe: true, sender: "opaque@lid", botJid: "123@s.whatsapp.net" }), true);
  assert.equal(isAuthenticatedPairedUser({ fromMe: false, sender: "123@s.whatsapp.net", botJid: "123@s.whatsapp.net" }), false);
  assert.equal(isAuthenticatedPairedUser({ fromMe: true, sender: "456@s.whatsapp.net", botJid: "123@s.whatsapp.net" }), false);
});
