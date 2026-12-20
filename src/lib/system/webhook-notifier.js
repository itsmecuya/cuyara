import fs from "fs";
import path from "path";
import { getDbMainDir } from "./runtime-env.js";

const getWebhookFile = () => path.join(getDbMainDir(), "webhooks.json");

let hooks = [];
let loaded = false;

function loadHooks() {
  if (loaded) return;
  loaded = true;
  try {
    const webhookFile = getWebhookFile();
    if (!fs.existsSync(webhookFile)) return;
    const raw = JSON.parse(fs.readFileSync(webhookFile, "utf8"));
    if (Array.isArray(raw)) hooks = raw;
  } catch {}
}

function saveHooks() {
  try {
    const webhookFile = getWebhookFile();
    fs.mkdirSync(path.dirname(webhookFile), { recursive: true });
    fs.writeFileSync(webhookFile, JSON.stringify(hooks, null, 2), "utf8");
  } catch {}
}

function isPrivateOrLocalHost(hostname) {
  const host = String(hostname || "").trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (!host) return true;
  if (
    host === "localhost" ||
    host === "0.0.0.0" ||
    host === "::" ||
    host === "::1" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    return true;
  }
  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [, a, b] = ipv4.map(Number);
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }
  if (host.includes(":")) {
    // Reject all IPv4-mapped (Node normalizes ::ffff:127.0.0.1 -> ::ffff:7f00:1),
    // link-local, unique-local, 6to4, and NAT64 IPv6 literals for external webhooks.
    if (
      host.startsWith("fe80:") ||
      host.startsWith("fc") ||
      host.startsWith("fd") ||
      host.startsWith("::ffff:") ||
      host.startsWith("2002:") ||
      host.startsWith("64:ff9b:")
    ) {
      return true;
    }
  }
  return false;
}

export function isValidWebhookUrl(raw) {
  try {
    const u = new URL(String(raw || ""));
    if (u.protocol !== "https:" && u.protocol !== "http:") return false;
    if (isPrivateOrLocalHost(u.hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

export function listWebhooks() {
  loadHooks();
  return hooks.map((h) => ({
    id: h.id,
    name: h.name,
    type: h.type,
    url: h.url,
    events: h.events,
    enabled: h.enabled !== false,
    lastSentAt: h.lastSentAt || 0,
    lastError: h.lastError || "",
  }));
}

export function upsertWebhook(payload = {}) {
  loadHooks();
  const url = String(payload.url || "").trim();
  if (!isValidWebhookUrl(url)) {
    return { ok: false, error: "URL webhook harus http:// atau https:// publik yang valid (alamat lokal/privat ditolak)." };
  }
  const type = ["discord", "telegram", "generic"].includes(payload.type) ? payload.type : "generic";
  const id = String(payload.id || `wh-${Date.now()}`);
  const entry = {
    id,
    name: String(payload.name || "Webhook Alert").trim().slice(0, 60),
    type,
    url,
    events: Array.isArray(payload.events) && payload.events.length
      ? payload.events.map(String)
      : ["disconnect", "error", "broadcast_done", "high_ram"],
    enabled: payload.enabled !== false,
    lastSentAt: 0,
    lastError: "",
  };
  const idx = hooks.findIndex((h) => h.id === id);
  if (idx >= 0) hooks[idx] = { ...hooks[idx], ...entry };
  else hooks.push(entry);
  saveHooks();
  return { ok: true, webhook: entry, webhooks: listWebhooks() };
}

export function deleteWebhook(id) {
  loadHooks();
  hooks = hooks.filter((h) => h.id !== id);
  saveHooks();
  return { ok: true, webhooks: listWebhooks() };
}

function buildPayload(hook, event, title, detail) {
  const text = `[CUYARA] ${title}\n${detail}`;
  if (hook.type === "discord") {
    return {
      username: "CUYARA Studio",
      embeds: [{ title: String(title || event), description: String(detail || ""), color: event === "error" || event === "disconnect" ? 0xef4444 : 0x10b981 }],
    };
  }
  if (hook.type === "telegram") {
    return { text, disable_web_page_preview: true };
  }
  return { source: "cuyara-studio", event, title, detail, ts: Date.now() };
}

export async function dispatchWebhook(event, title, detail = "") {
  loadHooks();
  const targets = hooks.filter(
    (h) => h.enabled !== false && (h.events.includes("*") || h.events.includes(event)),
  );
  if (!targets.length) return { ok: true, sent: 0 };

  let sent = 0;
  await Promise.allSettled(
    targets.map(async (h) => {
      if (!isValidWebhookUrl(h.url)) {
        h.lastError = "Blocked non-public webhook URL";
        return;
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      try {
        const res = await fetch(h.url, {
          method: "POST",
          redirect: "error",
          signal: controller.signal,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(buildPayload(h, event, title, detail)),
        });
        h.lastSentAt = Date.now();
        h.lastError = res.ok ? "" : `HTTP ${res.status}`;
        if (res.ok) sent += 1;
      } catch (err) {
        h.lastError = err?.name === "AbortError" ? "Timeout" : String(err?.message || "Failed");
      } finally {
        clearTimeout(timer);
      }
    }),
  );
  saveHooks();
  return { ok: true, sent };
}
