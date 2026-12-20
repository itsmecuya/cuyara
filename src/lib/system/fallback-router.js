import { LRUCache } from "lru-cache";

const CIRCUIT_OPEN_MS = 2 * 60 * 1000;
const FAILURE_THRESHOLD = 3;

const responseCache = new LRUCache({
  max: 500,
  ttl: 10 * 60 * 1000, // default 10 min
});

const cacheStats = { hits: 0, misses: 0, sets: 0 };

// Registry of free public fallback endpoints (no API keys required)
const PROVIDER_POOLS = {
  tiktok: [
    { name: "tikwm", url: "https://www.tikwm.com/api/?url={url}", healthUrl: "https://www.tikwm.com/api/" },
    { name: "siputzx", url: "https://api.siputzx.my.id/api/d/tiktok?url={url}", healthUrl: "https://api.siputzx.my.id/" },
    { name: "ryzendesu", url: "https://api.ryzendesu.vip/api/downloader/ttdl?url={url}", healthUrl: "https://api.ryzendesu.vip/" },
    { name: "agatz", url: "https://api.agatz.xyz/api/tiktok?url={url}", healthUrl: "https://api.agatz.xyz/" },
  ],
  instagram: [
    { name: "siputzx", url: "https://api.siputzx.my.id/api/d/igdl?url={url}", healthUrl: "https://api.siputzx.my.id/" },
    { name: "ryzendesu", url: "https://api.ryzendesu.vip/api/downloader/igdl?url={url}", healthUrl: "https://api.ryzendesu.vip/" },
    { name: "agatz", url: "https://api.agatz.xyz/api/instagram?url={url}", healthUrl: "https://api.agatz.xyz/" },
  ],
  youtube: [
    { name: "siputzx", url: "https://api.siputzx.my.id/api/d/ytmp3?url={url}", healthUrl: "https://api.siputzx.my.id/" },
    { name: "ryzendesu", url: "https://api.ryzendesu.vip/api/downloader/ytmp3?url={url}", healthUrl: "https://api.ryzendesu.vip/" },
    { name: "vreden", url: "https://api.vreden.web.id/api/ytmp3?url={url}", healthUrl: "https://api.vreden.web.id/" },
  ],
  anime_sfw: [
    { name: "waifupics", url: "https://api.waifu.pics/sfw/{category}", healthUrl: "https://api.waifu.pics/sfw/waifu" },
    { name: "nekosbest", url: "https://nekos.best/api/v2/{category}", healthUrl: "https://nekos.best/api/v2/waifu" },
    { name: "waifuim", url: "https://api.waifu.im/search?included_tags={category}", healthUrl: "https://api.waifu.im/search?included_tags=waifu" },
  ],
  crypto: [
    { name: "coingecko", url: "https://api.coingecko.com/api/v3/simple/price?ids={id}&vs_currencies=usd,idr", healthUrl: "https://api.coingecko.com/api/v3/ping" },
    { name: "binance", url: "https://api.binance.com/api/v3/ticker/price?symbol={symbol}USDT", healthUrl: "https://api.binance.com/api/v3/ping" },
    { name: "coincap", url: "https://api.coincap.io/v2/assets/{id}", healthUrl: "https://api.coincap.io/v2/assets/bitcoin" },
  ],
  quotes: [
    { name: "zenquotes", url: "https://zenquotes.io/api/random", healthUrl: "https://zenquotes.io/api/random" },
    { name: "dummyjson", url: "https://dummyjson.com/quotes/random", healthUrl: "https://dummyjson.com/quotes/random" },
  ],
  upload: [
    { name: "catbox", url: "https://catbox.moe/user/api.php", healthUrl: "https://catbox.moe/" },
    { name: "uguu", url: "https://uguu.se/upload", healthUrl: "https://uguu.se/" },
    { name: "tmpfiles", url: "https://tmpfiles.org/api/v1/upload", healthUrl: "https://tmpfiles.org/" },
  ],
  maker: [
    { name: "ephoto360", url: "https://en.ephoto360.com/", healthUrl: "https://en.ephoto360.com/" },
    { name: "siputzx", url: "https://api.siputzx.my.id/", healthUrl: "https://api.siputzx.my.id/" },
    { name: "nexray", url: "https://api.nexray.web.id/", healthUrl: "https://api.nexray.web.id/" },
  ],
};

// `${group}:${name}` -> circuit state
const circuits = new Map();

function getCircuit(group, name) {
  const key = `${group}:${name}`;
  let st = circuits.get(key);
  if (!st) {
    st = {
      group,
      name,
      state: "closed", // closed | open | half-open
      failures: 0,
      successes: 0,
      avgLatencyMs: 0,
      lastStatus: 0,
      lastError: "",
      lastCheckedAt: 0,
      openedAt: 0,
    };
    circuits.set(key, st);
  }
  if (st.state === "open" && Date.now() - st.openedAt >= CIRCUIT_OPEN_MS) {
    st.state = "half-open";
  }
  return st;
}

function recordResult(group, name, ok, latencyMs, status = 0, errMsg = "") {
  const st = getCircuit(group, name);
  st.lastCheckedAt = Date.now();
  st.lastStatus = status;
  if (latencyMs > 0) {
    st.avgLatencyMs = st.avgLatencyMs
      ? Math.round(st.avgLatencyMs * 0.7 + latencyMs * 0.3)
      : Math.round(latencyMs);
  }
  if (ok) {
    st.successes += 1;
    st.failures = 0;
    st.state = "closed";
    st.lastError = "";
  } else {
    st.failures += 1;
    st.lastError = String(errMsg || "Request failed").slice(0, 140);
    if (st.failures >= FAILURE_THRESHOLD) {
      st.state = "open";
      st.openedAt = Date.now();
    }
  }
}

export function getCached(key) {
  const val = responseCache.get(String(key));
  if (val !== undefined) {
    cacheStats.hits += 1;
    return val;
  }
  cacheStats.misses += 1;
  return undefined;
}

export function setCached(key, value, ttlMs) {
  responseCache.set(String(key), value, ttlMs ? { ttl: ttlMs } : undefined);
  cacheStats.sets += 1;
  return value;
}

export function clearResponseCache() {
  const cleared = responseCache.size;
  responseCache.clear();
  cacheStats.hits = 0;
  cacheStats.misses = 0;
  cacheStats.sets = 0;
  return { ok: true, cleared };
}

export function getCacheStats() {
  const total = cacheStats.hits + cacheStats.misses;
  return {
    ok: true,
    entries: responseCache.size,
    maxEntries: responseCache.max,
    hits: cacheStats.hits,
    misses: cacheStats.misses,
    hitRatePct: total > 0 ? Math.round((cacheStats.hits / total) * 100) : 0,
  };
}

function interpolateUrl(template, params = {}) {
  return template.replace(/\{(\w+)\}/g, (_, k) => encodeURIComponent(String(params[k] ?? "")));
}

export async function fetchWithFallback(group, params = {}, opts = {}) {
  const pool = PROVIDER_POOLS[group];
  if (!pool || !pool.length) {
    throw new Error(`Unknown provider group: ${group}`);
  }

  const cacheKey = opts.cacheKey || `${group}:${JSON.stringify(params)}`;
  if (!opts.skipCache) {
    const cached = getCached(cacheKey);
    if (cached !== undefined) {
      return { ok: true, cached: true, provider: "lru-cache", data: cached };
    }
  }

  const timeoutMs = Number(opts.timeoutMs) || 6500;
  const errors = [];

  for (const p of pool) {
    const circuit = getCircuit(group, p.name);
    if (circuit.state === "open") {
      errors.push({ provider: p.name, error: "Circuit open (skipped)" });
      continue;
    }

    const url = interpolateUrl(p.url, params);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const t0 = Date.now();
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: {
          "User-Agent": "CUYARA-Studio/3.5 (+https://github.com/itsmecuya/cuyara)",
          Accept: "application/json, */*",
          ...(opts.headers || {}),
        },
      });
      const elapsed = Date.now() - t0;
      if (!res.ok) {
        recordResult(group, p.name, false, elapsed, res.status, `HTTP ${res.status}`);
        errors.push({ provider: p.name, error: `HTTP ${res.status}` });
        continue;
      }
      const ct = res.headers.get("content-type") || "";
      const data = ct.includes("json") ? await res.json() : await res.text();
      recordResult(group, p.name, true, elapsed, res.status);
      if (!opts.skipCache) setCached(cacheKey, data, opts.ttlMs);
      return { ok: true, cached: false, provider: p.name, latencyMs: elapsed, data };
    } catch (err) {
      const elapsed = Date.now() - t0;
      const msg = err?.name === "AbortError" ? "Timeout" : (err?.message || "Fetch error");
      recordResult(group, p.name, false, elapsed, 0, msg);
      errors.push({ provider: p.name, error: msg });
    } finally {
      clearTimeout(timer);
    }
  }

  return { ok: false, group, errors };
}

export async function probeProviderGroup(group, timeoutMs = 4000) {
  const pool = PROVIDER_POOLS[group];
  if (!pool) return [];
  const results = await Promise.all(
    pool.map(async (p) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const t0 = Date.now();
      try {
        const res = await fetch(p.healthUrl, {
          method: "GET",
          signal: controller.signal,
          headers: { "User-Agent": "CUYARA-HealthProbe/3.5" },
        });
        const elapsed = Date.now() - t0;
        const healthy = res.status < 500;
        recordResult(group, p.name, healthy, elapsed, res.status, healthy ? "" : `HTTP ${res.status}`);
        return { group, name: p.name, ok: healthy, status: res.status, latencyMs: elapsed };
      } catch (err) {
        const elapsed = Date.now() - t0;
        const msg = err?.name === "AbortError" ? "Timeout" : (err?.message || "Unreachable");
        recordResult(group, p.name, false, elapsed, 0, msg);
        return { group, name: p.name, ok: false, status: 0, latencyMs: elapsed, error: msg };
      } finally {
        clearTimeout(timer);
      }
    }),
  );
  return results;
}

export async function probeAllProviders() {
  const groups = Object.keys(PROVIDER_POOLS);
  const all = await Promise.all(groups.map((g) => probeProviderGroup(g)));
  return { ok: true, checkedAt: Date.now(), results: all.flat() };
}

export function resetProviderCircuit(group = "", name = "") {
  if (group && name) {
    circuits.delete(`${group}:${name}`);
  } else {
    circuits.clear();
  }
  return getFallbackStatus();
}

export function getFallbackStatus() {
  const groups = Object.entries(PROVIDER_POOLS).map(([group, list]) => ({
    group,
    providers: list.map((p) => {
      const st = getCircuit(group, p.name);
      return {
        name: p.name,
        healthUrl: p.healthUrl,
        state: st.state,
        failures: st.failures,
        successes: st.successes,
        avgLatencyMs: st.avgLatencyMs,
        lastStatus: st.lastStatus,
        lastError: st.lastError,
        lastCheckedAt: st.lastCheckedAt,
      };
    }),
  }));
  return { ok: true, groups, cache: getCacheStats() };
}
