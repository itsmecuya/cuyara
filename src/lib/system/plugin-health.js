import fs from "fs";
import path from "path";
import { getAppDir } from "./runtime-env.js";

export const PLUGIN_PRESETS = {
  all: {
    id: "all",
    name: "Semua Aktif",
    description: "Mengaktifkan seluruh plugin yang tersedia (kecuali yang berbahaya).",
    categories: null, // null = all
    excludeNames: ["eval", "exec"],
  },
  store: {
    id: "store",
    name: "Mode Toko Online",
    description: "Fokus katalog, order, grup, auto-reply, kalkulator, dan broadcast.",
    categories: ["main", "store", "group", "jpm", "pushkontak", "kalkulator", "channel", "tools", "owner"],
    excludeNames: ["eval", "exec"],
  },
  moderation: {
    id: "moderation",
    name: "Mode Moderasi Grup",
    description: "Optimal untuk admin grup: proteksi, absen, jadwal, info, dan utilitas ringan.",
    categories: ["main", "group", "tools", "devtools", "edukasi", "islami", "kalkulator", "owner"],
    excludeNames: ["eval", "exec"],
  },
  entertainment: {
    id: "entertainment",
    name: "Mode Hiburan & Game",
    description: "Fokus anime, game, stiker, maker, quotes, roleplay, audio, dan downloader.",
    categories: ["main", "anime", "game", "rich", "tebak", "sticker", "maker", "canvas", "quotes", "roleplay", "audio", "audiofx", "download", "search", "stalker"],
    excludeNames: ["eval", "exec"],
  },
  lite: {
    id: "lite",
    name: "Mode Hemat RAM (Android)",
    description: "Hanya kategori ringan tanpa canvas/audio/ffmpeg berat agar stabil di HP Android.",
    categories: ["main", "group", "devtools", "kalkulator", "edukasi", "islami", "quotes", "store", "menfess", "user", "owner"],
    excludeNames: ["eval", "exec"],
  },
};

function scanFiles(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...scanFiles(full));
    else if (e.isFile() && e.name.endsWith(".js")) out.push(full);
  }
  return out;
}

export function auditPluginsStatic(pluginsDir = path.join(getAppDir(), "plugins")) {
  const files = scanFiles(pluginsDir).sort();
  const byBasename = new Map();
  const dangerous = [];
  const externalDomains = new Map();
  const categoryCounts = {};

  const domainRe = /https?:\/\/([a-zA-Z0-9.-]+)/g;
  const dangerRe = /\b(child_process|execSync|spawnSync|eval\(|new Function)\b/;

  for (const filePath of files) {
    const rel = path.relative(pluginsDir, filePath).replace(/\\/g, "/");
    const category = rel.includes("/") ? rel.split("/")[0] : "root";
    const base = path.basename(filePath);
    categoryCounts[category] = (categoryCounts[category] || 0) + 1;

    if (!byBasename.has(base)) byBasename.set(base, []);
    byBasename.get(base).push(rel);

    try {
      const content = fs.readFileSync(filePath, "utf8");
      if (dangerRe.test(content)) {
        dangerous.push({ file: rel, category });
      }
      let m;
      while ((m = domainRe.exec(content)) !== null) {
        const host = m[1].toLowerCase();
        if (host && host !== "whatsapp.com" && host !== "chat.whatsapp.com") {
          externalDomains.set(host, (externalDomains.get(host) || 0) + 1);
        }
      }
    } catch {}
  }

  const duplicates = [];
  for (const [name, locations] of byBasename.entries()) {
    if (locations.length > 1) duplicates.push({ name, count: locations.length, locations });
  }
  duplicates.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  const topExternalDomains = [...externalDomains.entries()]
    .map(([domain, count]) => ({ domain, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 20);

  return {
    ok: true,
    totalFiles: files.length,
    categoryCount: Object.keys(categoryCounts).length,
    duplicateCount: duplicates.length,
    duplicates,
    dangerousCount: dangerous.length,
    dangerous: dangerous.slice(0, 40),
    topExternalDomains,
  };
}

export function listPluginPresets() {
  return { ok: true, presets: Object.values(PLUGIN_PRESETS) };
}

export function applyPluginPreset(presetId, pluginsList, toggleFn) {
  const preset = PLUGIN_PRESETS[presetId];
  if (!preset) return { ok: false, error: "Preset tidak ditemukan." };
  const allowed = preset.categories ? new Set(preset.categories) : null;
  const excluded = new Set(preset.excludeNames || []);
  let enabled = 0;
  let disabled = 0;
  for (const p of pluginsList || []) {
    const name = String(p.name || "").toLowerCase();
    const cat = String(p.category || "").toLowerCase();
    const shouldEnable = !excluded.has(name) && (!allowed || allowed.has(cat));
    if (Boolean(p.isEnabled) !== shouldEnable) {
      toggleFn(name, shouldEnable);
    }
    if (shouldEnable) enabled += 1;
    else disabled += 1;
  }
  return { ok: true, preset: preset.id, name: preset.name, enabled, disabled };
}
