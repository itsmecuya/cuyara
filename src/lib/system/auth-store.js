/**
———–·「 Information 」·–———
✧ bot name: github.com/itsme-cuya
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
// Penyimpanan auth ringkas untuk Baileys.
//
// useMultiFileAuthState membuat 1 file untuk setiap key (ratusan sampai ribuan
// file). Di sini key digabung per tipe, sehingga folder session hanya berisi
// creds.json + beberapa file keys-<tipe>.json. Penulisan di-debounce dan atomik
// (tulis ke file sementara lalu rename), menjaga backup .bak, izin file 0600,
// penguncian lintas-proses, dan karantina aman saat logout.
//
// File session lama (format useMultiFileAuthState) otomatis dimigrasi.
import fs from "fs";
import path from "path";
import {
  BufferJSON,
  initAuthCreds,
  proto,
} from "@rexxhayanasi/elaina-baileys";

// Urutan penting: nama yang lebih panjang harus dicek lebih dulu saat migrasi.
const KNOWN_TYPES = [
  "app-state-sync-version",
  "app-state-sync-key",
  "sender-key-memory",
  "lid-mapping",
  "device-list",
  "sender-key",
  "pre-key",
  "session",
  "tctoken",
  "identity-key",
];

// Tipe yang hanya cache dan aman dibuang kapan saja (akan dibuat ulang otomatis).
const SAFE_TO_PRUNE = ["sender-key-memory", "device-list"];

const FLUSH_DELAY_MS = 60;
const registry = new Map(); // dir -> instance
let exitHooked = false;

const keysFile = (dir, type) => path.join(dir, `keys-${type}.json`);
const credsFile = (dir) => path.join(dir, "creds.json");
const credsBackupFile = (dir) => path.join(dir, "creds.json.bak");

function getLockFilePath(dir) {
  const resolved = path.resolve(dir);
  const lockDir = path.join(path.dirname(resolved), ".locks");
  return { lockDir, lockFile: path.join(lockDir, `${path.basename(resolved)}.lock`) };
}

function isProcessAlive(pid) {
  const num = Number(pid);
  if (!Number.isInteger(num) || num <= 0) return false;
  try {
    process.kill(num, 0);
    return true;
  } catch (err) {
    return err?.code === "EPERM";
  }
}

function writeAtomicSync(file, text, mode = 0o600) {
  const tmp = `${file}.tmp.${process.pid}`;
  fs.writeFileSync(tmp, text, { encoding: "utf8", mode });
  try {
    fs.chmodSync(tmp, mode);
  } catch {}
  fs.renameSync(tmp, file);
  try {
    fs.chmodSync(file, mode);
  } catch {}
}

async function writeAtomic(file, text, mode = 0o600) {
  const tmp = `${file}.tmp.${process.pid}`;
  await fs.promises.writeFile(tmp, text, { encoding: "utf8", mode });
  try {
    await fs.promises.chmod(tmp, mode);
  } catch {}
  await fs.promises.rename(tmp, file);
  try {
    await fs.promises.chmod(file, mode);
  } catch {}
}

function readJsonStrict(file) {
  if (!fs.existsSync(file)) return { exists: false, data: null, error: null };
  try {
    const raw = fs.readFileSync(file, "utf8");
    if (!raw || !raw.trim()) {
      return { exists: true, data: null, error: "empty_file" };
    }
    const parsed = JSON.parse(raw, BufferJSON.reviver);
    if (!parsed || typeof parsed !== "object") {
      return { exists: true, data: null, error: "invalid_shape" };
    }
    return { exists: true, data: parsed, error: null };
  } catch (err) {
    return { exists: true, data: null, error: err?.message || "parse_error" };
  }
}

function readJson(file) {
  const res = readJsonStrict(file);
  return res.data;
}

function safeEmit(onEvent, level, code, message) {
  if (typeof onEvent !== "function") return;
  try {
    onEvent(level, code, message);
  } catch {}
}

/** Inspeksi lock sesi lintas proses. */
export function inspectSessionLock(dir) {
  const { lockFile } = getLockFilePath(dir);
  if (!fs.existsSync(lockFile)) {
    return {
      locked: false,
      byOtherProcess: false,
      byCurrentProcess: false,
      pid: null,
      startedAt: null,
      label: null,
      lockFile,
    };
  }
  const info = readJson(lockFile);
  const pid = Number(info?.pid) || null;
  if (!pid || !isProcessAlive(pid)) {
    return {
      locked: false,
      stale: true,
      byOtherProcess: false,
      byCurrentProcess: false,
      pid,
      startedAt: info?.startedAt || null,
      label: info?.label || null,
      lockFile,
    };
  }
  const byCurrentProcess = pid === process.pid;
  return {
    locked: true,
    stale: false,
    byOtherProcess: !byCurrentProcess,
    byCurrentProcess,
    pid,
    startedAt: info?.startedAt || null,
    label: info?.label || null,
    lockFile,
  };
}

/** Ambil lock eksklusif untuk folder sesi. */
export function acquireSessionLock(dir, opts = {}) {
  const { lockDir, lockFile } = getLockFilePath(dir);
  const info = inspectSessionLock(dir);
  if (info.byOtherProcess) {
    return {
      ok: false,
      reason: "locked_by_other_process",
      ownerPid: info.pid,
      lockFile,
    };
  }
  try {
    fs.mkdirSync(lockDir, { recursive: true, mode: 0o700 });
    const payload = {
      pid: process.pid,
      startedAt: Date.now(),
      label: String(opts?.label || "session"),
    };
    writeAtomicSync(lockFile, JSON.stringify(payload), 0o600);
    return { ok: true, pid: process.pid, lockFile };
  } catch (err) {
    return {
      ok: false,
      reason: "lock_write_failed",
      error: err?.message || "lock_error",
      lockFile,
    };
  }
}

/** Lepaskan lock sesi jika dimiliki proses ini (atau sudah stale). */
export function releaseSessionLock(dir) {
  const { lockFile } = getLockFilePath(dir);
  const info = inspectSessionLock(dir);
  if (info.byOtherProcess) {
    return { ok: false, reason: "locked_by_other_process", ownerPid: info.pid };
  }
  try {
    fs.rmSync(lockFile, { force: true });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err?.message || "unlock_error" };
  }
}

/** Inspeksi metadata kredensial sesi secara read-only tanpa membocorkan secret. */
export function inspectAuthStoreCreds(dir) {
  const resolved = path.resolve(dir);
  const mainPath = credsFile(resolved);
  const bakPath = credsBackupFile(resolved);

  const mainRes = readJsonStrict(mainPath);
  if (mainRes.data) {
    return {
      exists: true,
      registered: Boolean(mainRes.data.registered),
      corrupt: false,
      loadedFromBackup: false,
      source: "main",
      meId: String(mainRes.data?.me?.id || ""),
      error: null,
    };
  }

  const bakRes = readJsonStrict(bakPath);
  if (bakRes.data) {
    return {
      exists: true,
      registered: Boolean(bakRes.data.registered),
      corrupt: mainRes.exists,
      loadedFromBackup: true,
      source: "backup",
      meId: String(bakRes.data?.me?.id || ""),
      error: mainRes.exists ? mainRes.error || "SESSION_CREDENTIALS_CORRUPT" : null,
    };
  }

  if (mainRes.exists) {
    return {
      exists: true,
      registered: false,
      corrupt: true,
      loadedFromBackup: false,
      source: "corrupt",
      meId: "",
      error: mainRes.error || "SESSION_CREDENTIALS_CORRUPT",
    };
  }

  return {
    exists: false,
    registered: false,
    corrupt: false,
    loadedFromBackup: false,
    source: "missing",
    meId: "",
    error: null,
  };
}

/** Pindahkan folder sesi ke .quarantine alih-alih menghapus permanen. */
export function quarantineSessionFolder(dir, reason = "quarantine") {
  const resolved = path.resolve(dir);
  const lockInfo = inspectSessionLock(resolved);
  if (lockInfo.byOtherProcess) {
    return {
      ok: false,
      reason: "locked_by_other_process",
      ownerPid: lockInfo.pid,
    };
  }

  // Tutup store aktif dan batalkan timer debounce agar folder tidak hidup kembali.
  closeAuthStore(resolved, { discardPending: true });

  if (!fs.existsSync(resolved)) {
    return { ok: true, existed: false, quarantinedPath: null };
  }

  try {
    const safeReason = String(reason || "quarantine")
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, "_")
      .slice(0, 40) || "quarantine";
    const quarantineRoot = path.join(path.dirname(resolved), ".quarantine");
    fs.mkdirSync(quarantineRoot, { recursive: true, mode: 0o700 });
    const stamp = `${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const target = path.join(
      quarantineRoot,
      `${path.basename(resolved)}-${safeReason}-${stamp}`,
    );
    fs.renameSync(resolved, target);
    return { ok: true, existed: true, quarantinedPath: target };
  } catch (err) {
    return {
      ok: false,
      reason: "quarantine_failed",
      error: err?.message || "rename_error",
    };
  }
}

function hookExit() {
  if (exitHooked) return;
  exitHooked = true;
  const flushAll = () => {
    for (const inst of registry.values()) {
      try {
        inst.flushSync();
      } catch {}
    }
  };
  process.on("exit", flushAll);
  for (const sig of ["SIGINT", "SIGTERM"]) {
    process.on(sig, () => {
      flushAll();
      // Jangan menahan proses tetap hidup jika tidak ada handler lain.
      if (process.listenerCount(sig) <= 1) process.exit(0);
    });
  }
}

function migrateLegacyFiles(dir, data) {
  let migrated = 0;
  const done = [];
  for (const name of fs.readdirSync(dir)) {
    if (!name.endsWith(".json") || name === "creds.json") continue;
    if (name.startsWith("keys-")) continue;
    const type = KNOWN_TYPES.find((t) => name.startsWith(`${t}-`));
    if (!type) continue;
    const rawId = name.slice(type.length + 1, -".json".length);
    const id = rawId.replace(/__/g, "/").replace(/--/g, "::");
    const value = readJson(path.join(dir, name));
    if (value === null) continue;
    (data[type] ||= {})[id] = value;
    done.push(name);
    migrated++;
  }
  return { migrated, files: done };
}

function createStore(dir, opts = {}) {
  const onEvent = opts?.onEvent;
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  safeEmit(onEvent, "info", "SESSION_STORAGE_READY", `Direktori sesi siap (${path.basename(dir)}).`);

  const data = {}; // type -> { id -> value }
  const dirty = new Set();
  let credsDirty = false;
  let timer = null;
  let writing = Promise.resolve();
  let disposed = false;

  const mainPath = credsFile(dir);
  const bakPath = credsBackupFile(dir);
  const mainRes = readJsonStrict(mainPath);
  const bakRes = !mainRes.data ? readJsonStrict(bakPath) : { exists: false, data: null };

  let creds;
  const meta = {
    source: "new",
    loadedFromBackup: false,
    corruptRecovered: false,
  };

  if (mainRes.data) {
    creds = mainRes.data;
    meta.source = "main";
    safeEmit(
      onEvent,
      "info",
      "SESSION_CREDENTIALS_LOADED",
      `Kredensial dimuat dari creds.json (registered=${Boolean(creds.registered)}).`,
    );
  } else if (bakRes.data) {
    creds = bakRes.data;
    meta.source = "backup";
    meta.loadedFromBackup = true;
    if (mainRes.exists) {
      meta.corruptRecovered = true;
      try {
        fs.renameSync(mainPath, `${mainPath}.corrupt.${Date.now()}`);
      } catch {}
    }
    try {
      writeAtomicSync(mainPath, JSON.stringify(creds, BufferJSON.replacer, 2), 0o600);
    } catch {}
    safeEmit(
      onEvent,
      "warn",
      "SESSION_CREDENTIALS_LOADED",
      `Kredensial dipulihkan dari backup creds.json.bak (registered=${Boolean(creds.registered)}).`,
    );
  } else if (mainRes.exists) {
    const err = new Error(`SESSION_CREDENTIALS_CORRUPT: ${mainRes.error || "invalid creds.json"}`);
    err.code = "SESSION_CREDENTIALS_CORRUPT";
    safeEmit(onEvent, "err", "SESSION_CREDENTIALS_CORRUPT", "File creds.json rusak dan tidak ada backup valid.");
    throw err;
  } else {
    creds = initAuthCreds();
    meta.source = "new";
  }

  // --- muat key store dari disk
  for (const name of fs.readdirSync(dir)) {
    const m = /^keys-(.+)\.json$/.exec(name);
    if (!m) continue;
    const obj = readJson(path.join(dir, name));
    if (obj && typeof obj === "object") data[m[1]] = obj;
  }

  const legacy = migrateLegacyFiles(dir, data);
  if (legacy.migrated > 0) {
    for (const type of Object.keys(data)) {
      writeAtomicSync(
        keysFile(dir, type),
        JSON.stringify(data[type], BufferJSON.replacer),
        0o600,
      );
    }
    for (const f of legacy.files) {
      try {
        fs.unlinkSync(path.join(dir, f));
      } catch {}
    }
  }

  function writeCredsWithBackupSync() {
    if (disposed || !fs.existsSync(dir)) return false;
    const serialized = JSON.stringify(creds, BufferJSON.replacer, 2);
    if (fs.existsSync(mainPath)) {
      try {
        const existing = readJsonStrict(mainPath);
        if (existing.data) {
          fs.copyFileSync(mainPath, bakPath);
          fs.chmodSync(bakPath, 0o600);
        }
      } catch {}
    }
    writeAtomicSync(mainPath, serialized, 0o600);
    if (!fs.existsSync(bakPath)) {
      try {
        fs.copyFileSync(mainPath, bakPath);
        fs.chmodSync(bakPath, 0o600);
      } catch {}
    }
    credsDirty = false;
    return true;
  }

  function schedule() {
    if (disposed || timer) return;
    timer = setTimeout(() => {
      timer = null;
      if (disposed || !fs.existsSync(dir)) return;
      writing = writing.then(flush).catch(() => {});
    }, FLUSH_DELAY_MS);
    timer.unref?.();
  }

  function snapshotKeys() {
    const files = [];
    for (const type of dirty) {
      const obj = data[type] || {};
      const file = keysFile(dir, type);
      if (Object.keys(obj).length === 0) {
        files.push([file, null]);
      } else {
        files.push([file, JSON.stringify(obj, BufferJSON.replacer)]);
      }
    }
    dirty.clear();
    return files;
  }

  function flushKeysSync() {
    if (disposed || !fs.existsSync(dir)) return;
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    for (const [file, text] of snapshotKeys()) {
      if (text === null) fs.rmSync(file, { force: true });
      else writeAtomicSync(file, text, 0o600);
    }
  }

  async function flush() {
    if (disposed || !fs.existsSync(dir)) return;
    if (credsDirty) {
      try {
        writeCredsWithBackupSync();
      } catch {}
    }
    for (const [file, text] of snapshotKeys()) {
      if (disposed || !fs.existsSync(dir)) return;
      if (text === null) {
        await fs.promises.rm(file, { force: true });
      } else {
        await writeAtomic(file, text, 0o600);
      }
    }
  }

  function flushSync() {
    if (disposed || !fs.existsSync(dir)) return;
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    if (credsDirty) {
      try {
        writeCredsWithBackupSync();
      } catch {}
    }
    flushKeysSync();
  }

  const keys = {
    get: async (type, ids) => {
      const out = {};
      const bucket = data[type] || {};
      for (const id of ids) {
        let value = bucket[id];
        if (value !== undefined && type === "app-state-sync-key" && value) {
          value = proto.Message.AppStateSyncKeyData.fromObject(value);
        }
        out[id] = value;
      }
      return out;
    },
    set: async (input) => {
      if (disposed) return;
      for (const type in input) {
        const bucket = (data[type] ||= {});
        for (const id in input[type]) {
          const value = input[type][id];
          if (value) bucket[id] = value;
          else delete bucket[id];
        }
        dirty.add(type);
      }
      schedule();
    },
  };

  const saveCreds = () => {
    if (disposed) return false;
    try {
      const ok = writeCredsWithBackupSync();
      if (ok) {
        safeEmit(
          onEvent,
          "info",
          "SESSION_CREDENTIALS_SAVED",
          `Kredensial disimpan atomik (registered=${Boolean(creds.registered)}).`,
        );
      }
      return ok;
    } catch (err) {
      credsDirty = true;
      safeEmit(onEvent, "err", "SESSION_WRITE_ERROR", err?.message || "save_creds_failed");
      return false;
    }
  };

  /** Buang cache yang aman dibuang. Tidak menyentuh sesi percakapan. */
  function prune() {
    let removed = 0;
    for (const type of SAFE_TO_PRUNE) {
      const n = Object.keys(data[type] || {}).length;
      if (n > 0) {
        data[type] = {};
        dirty.add(type);
        removed += n;
      }
    }
    if (removed) schedule();
    return removed;
  }

  /** Hapus semua entri dari tipe tertentu (dipakai .clearsession). Mengembalikan jumlah entri yang dihapus. */
  function purge(types = []) {
    let removed = 0;
    for (const type of types) {
      const n = Object.keys(data[type] || {}).length;
      if (n > 0) {
        data[type] = {};
        dirty.add(type);
        removed += n;
      }
    }
    if (removed) schedule();
    return removed;
  }

  function stats() {
    const out = {};
    for (const [type, obj] of Object.entries(data)) {
      out[type] = Object.keys(obj).length;
    }
    return out;
  }

  function dispose() {
    disposed = true;
    if (timer) clearTimeout(timer);
    timer = null;
    dirty.clear();
    credsDirty = false;
  }

  return {
    dir,
    state: { creds, keys },
    meta,
    saveCreds,
    flush,
    flushSync,
    flushKeys: flushKeysSync,
    prune,
    purge,
    stats,
    dispose,
    migrated: legacy.migrated,
  };
}

/** Ambil (atau buat) penyimpanan auth untuk folder tertentu. */
export function useCompactAuthState(dir, opts = {}) {
  const key = path.resolve(dir);
  const existing = registry.get(key);
  if (existing) {
    existing.flushSync();
    if (fs.existsSync(credsFile(key)) || fs.existsSync(credsBackupFile(key))) {
      return existing;
    }
    existing.dispose();
    registry.delete(key);
  }
  hookExit();
  const inst = createStore(key, opts);
  registry.set(key, inst);
  return inst;
}

/** Penyimpanan aktif (jika ada), dipakai pembersih session. */
export function getActiveAuthStore() {
  return [...registry.values()][0] || null;
}

/** Tutup penyimpanan tanpa menulis ulang (dipakai saat logout menghapus folder). */
export function closeAuthStore(dir, opts = {}) {
  const key = path.resolve(dir);
  const inst = registry.get(key);
  if (inst) {
    if (!opts?.discardPending) {
      try {
        inst.flushSync();
      } catch {}
    }
    inst.dispose();
    registry.delete(key);
  }
}
