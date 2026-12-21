import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";

const root = process.cwd();
const manifest = JSON.parse(fs.readFileSync(path.join(root, "docs/plugin-manifest.json"), "utf8"));
// Empty-input invocation is a handler smoke layer, not valid-input output validation.
const categories = ["canvas", "tools", "maker", "sticker"];
const expected = { canvas: 25, tools: 144, maker: 154, sticker: 24 };
const targets = manifest.plugins.filter((plugin) => {
  const parts = plugin.file.split("/");
  return parts.length >= 3 && parts[0] === "plugins" && categories.includes(parts[1]);
});

function invokeHandler(plugin) {
  const absolute = path.resolve(root, plugin.file);
  const probe = [
    'const mod = await import(' + JSON.stringify(pathToFileURL(absolute).href) + ');',
    'const d = mod.default && typeof mod.default === "object" ? mod.default : null;',
    'const handler = mod.handler || d?.handler || (typeof mod.default === "function" ? mod.default : null);',
    'if (typeof handler !== "function") throw new Error("handler export unavailable");',
    'const events = [];',
    'const reply = async (...args) => { events.push({ type: "reply", value: args[0] }); return { key: { id: "mock" } }; };',
    'const rawCommand = (mod.config || d?.config)?.name; const commandName = Array.isArray(rawCommand) ? rawCommand[0] : (rawCommand || "qa");',
    'const m = { chat: "120000000000000000@g.us", sender: "628000000000@s.whatsapp.net", pushName: "CUYARA QA", name: "CUYARA QA", body: "", text: "", args: [], command: commandName, prefix: ".", isGroup: false, isOwner: false, isPremium: false, isAdmin: false, isBotAdmin: false, isMedia: false, isImage: false, isVideo: false, quoted: null, key: { remoteJid: "120000000000000000@g.us", participant: "628000000000@s.whatsapp.net", id: "mock" }, reply, react: async (v) => { events.push({ type: "react", value: v }); }, download: async () => Buffer.alloc(0), getQuotedObj: async () => null };',
    'const sock = new Proxy({ user: { id: "628000000000:1@s.whatsapp.net" }, sendMessage: async (jid, payload) => { events.push({ type: "sendMessage", value: payload }); return { key: { id: "mock" } }; }, readMessages: async () => {}, sendPresenceUpdate: async () => {}, groupMetadata: async () => ({ participants: [] }), onWhatsApp: async () => [], profilePictureUrl: async () => "" }, { get(target, key) { if (key in target) return target[key]; return async () => ({ key: { id: "mock" }, participants: [] }); } });',
    'const example = async (value = "contoh penggunaan") => reply("Contoh: " + String(value));\n    const ctx = { sock, conn: sock, config: {}, store: {}, plugins: {}, prefix: ".", usedPrefix: ".", command: m.command, text: "", args: [], isOwner: false, isPremium: false, isAdmin: false, isBotAdmin: false, groupMetadata: { participants: [] }, participants: [], reply, example, db: { getUser: () => ({ isRegistered: true }) } };',
    'let timer; const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("handler timeout after 10000ms")), 10_000); });',
    'try { await Promise.race([Promise.resolve(handler(m, ctx)), timeout]); } catch (error) { if (typeof error === "string" && error.startsWith("Contoh:")) events.push({ type: "reply", value: error }); else throw error; } finally { clearTimeout(timer); }',
    'const useful = events.filter((e) => e.type === "reply" || e.type === "sendMessage").filter((e) => { const v = e.value; return (typeof v === "string" && v.trim().length > 0) || (v && typeof v === "object" && Object.keys(v).length > 0); });',
    'process.stdout.write(JSON.stringify({ ok: true, responses: useful.length, events: events.length }));'
  ].join("\n");

  return new Promise((resolve) => {
    const child = spawn(process.execPath, ["--input-type=module", "-e", probe], {
      cwd: root, stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    let parentTimer;
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      if (parentTimer) clearTimeout(parentTimer);
      resolve({ file: plugin.file, ...result });
    };
    child.stdout.on("data", (chunk) => { if (stdout.length < 1_000_000) stdout += chunk.toString(); });
    child.stderr.on("data", (chunk) => { if (stderr.length < 4_000) stderr += chunk.toString(); });
    child.on("error", (error) => finish({ status: null, error: error.message, stderr }));
    child.on("close", (status, signal) => {
      let detail = {};
      try { detail = JSON.parse(stdout || "{}"); } catch {}
      finish({ status, signal, error: null, stderr, ...detail });
    });
    parentTimer = setTimeout(() => {
      child.kill("SIGKILL");
      finish({ status: null, error: "parent timeout after 20000ms", stderr });
    }, 20_000);
  });
}

test("347 target plugin handlers execute an isolated no-argument smoke invocation", { timeout: 25 * 60 * 1000 }, async () => {
  assert.equal(targets.length, 347);
  for (const category of categories) {
    const files = targets.filter((plugin) => plugin.file.split("/")[1] === category);
    assert.equal(files.length, expected[category]);
  }

  // Eight isolated processes run concurrently; one native module cannot poison another.
  const queue = targets.slice();
  const results = [];
  const worker = async () => {
    while (queue.length) {
      const plugin = queue.shift();
      if (plugin) results.push(await invokeHandler(plugin));
    }
  };
  await Promise.all(Array.from({ length: 8 }, () => worker()));

  const failures = results.filter((r) => r.status !== 0 || r.ok !== true);
  const responseCount = results.filter((r) => (r.responses || 0) > 0).length;
  console.log("TARGET_HANDLER_SMOKE " + JSON.stringify({
    total: results.length,
    invoked: results.length - failures.length,
    failures: failures.length,
    withObservableResponse: responseCount,
    noObservableResponse: results.length - responseCount,
    samples: failures.slice(0, 30),
  }));
  assert.deepEqual(failures, [], "Target plugin handler smoke invocation failures");
});
