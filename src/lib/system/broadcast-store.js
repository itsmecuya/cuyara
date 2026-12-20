import fs from "fs";
import path from "path";
import { getDbMainDir } from "./runtime-env.js";

const getCheckpointFile = () => path.join(getDbMainDir(), "broadcast-checkpoint.json");

export function expandSpintax(template, vars = {}) {
  let text = String(template || "");
  // Resolve nested {option1|option2|option3}
  let guard = 0;
  while (/\{[^{}|]+\|[^{}]+\}/.test(text) && guard < 12) {
    guard += 1;
    text = text.replace(/\{([^{}]+)\}/g, (match, inner) => {
      if (!inner.includes("|")) return match;
      const options = inner.split("|").map((s) => s.trim()).filter(Boolean);
      if (!options.length) return "";
      return options[Math.floor(Math.random() * options.length)];
    });
  }
  return text.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? String(vars[k]) : `{${k}}`));
}

export function previewSpintax(template, count = 4) {
  const n = Math.max(1, Math.min(10, Number(count) || 4));
  const samples = [];
  for (let i = 0; i < n; i++) {
    samples.push(expandSpintax(template, { nama: "Pelanggan", nomor: `62812000${i}` }));
  }
  return { ok: true, samples };
}

export function saveBroadcastCheckpoint(state) {
  try {
    const file = getCheckpointFile();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(
      file,
      JSON.stringify({ ...state, savedAt: Date.now() }, null, 2),
      "utf8",
    );
  } catch {}
}

export function loadBroadcastCheckpoint() {
  try {
    const file = getCheckpointFile();
    if (!fs.existsSync(file)) return null;
    const raw = JSON.parse(fs.readFileSync(file, "utf8"));
    return raw && Array.isArray(raw.targets) ? raw : null;
  } catch {
    return null;
  }
}

export function clearBroadcastCheckpoint() {
  try {
    const file = getCheckpointFile();
    if (fs.existsSync(file)) fs.unlinkSync(file);
  } catch {}
}
