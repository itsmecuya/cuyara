/**
———–·「 Information 」·–———
✧ bot name: github.com/itsme-cuya
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { getDatabase } from "../data/database.js";

const STORE_KEY = "elysiaMarketV3";
const TICK_INTERVAL_MS = 2 * 60 * 1000; // Harga berubah otomatis setiap 2 menit

export const CRYPTO_ASSETS = {
  BTC:  { name: "Bitcoin",      base: 950000, vol: 0.055, icon: "₿" },
  ETH:  { name: "Ethereum",     base: 48000,  vol: 0.065, icon: "Ξ" },
  SOL:  { name: "Solana",       base: 3200,   vol: 0.085, icon: "◎" },
  BNB:  { name: "BNB Coin",     base: 9500,   vol: 0.050, icon: "🟡" },
  DOGE: { name: "Dogecoin",     base: 250,    vol: 0.120, icon: "🐕" },
  XRP:  { name: "Ripple",       base: 850,    vol: 0.075, icon: "💧" },
  TON:  { name: "Toncoin",      base: 1100,   vol: 0.070, icon: "💎" },
  PEPE: { name: "Pepe Coin",    base: 120,    vol: 0.150, icon: "🐸" },
  ADA:  { name: "Cardano",      base: 600,    vol: 0.065, icon: "🔷" },
  ELYS: { name: "Elysia Token", base: 5000,   vol: 0.095, icon: "🌸" },
};

export const STOCK_ASSETS = {
  BBCA:   { name: "Bank Central Asia",  base: 10200, vol: 0.025, div: 0.020, icon: "🏦" },
  BBRI:   { name: "Bank Rakyat Indo",   base: 5400,  vol: 0.030, div: 0.025, icon: "🏛️" },
  TLKM:   { name: "Telkom Indonesia",   base: 3600,  vol: 0.028, div: 0.022, icon: "📡" },
  BMRI:   { name: "Bank Mandiri",       base: 6900,  vol: 0.028, div: 0.023, icon: "💳" },
  ASII:   { name: "Astra International",base: 5100,  vol: 0.032, div: 0.024, icon: "🚗" },
  GOTO:   { name: "GoTo Gojek Tokped",  base: 950,   vol: 0.065, div: 0.005, icon: "🛵" },
  NVDA:   { name: "NVIDIA Corp",        base: 24500, vol: 0.055, div: 0.010, icon: "🟢" },
  AAPL:   { name: "Apple Inc",          base: 31000, vol: 0.030, div: 0.012, icon: "🍎" },
  TSLA:   { name: "Tesla Inc",          base: 28000, vol: 0.060, div: 0.005, icon: "⚡" },
  ELYSIA: { name: "Elysia Tech Tbk",    base: 15000, vol: 0.045, div: 0.030, icon: "✨" },
};

const NEWS_EVENTS = [
  { text: "🚀 Investor institusi memborong aset kripto! Pasar Crypto menguat.", type: "crypto", bias: 0.05 },
  { text: "🔻 Aksi ambil untung melanda pasar kripto, beberapa koin terkoreksi.", type: "crypto", bias: -0.045 },
  { text: "📈 Laporan laba kuartalan perbankan & teknologi melampaui ekspektasi!", type: "saham", bias: 0.035 },
  { text: "📉 Sentimen suku bunga global menekan bursa saham hari ini.", type: "saham", bias: -0.03 },
  { text: "🌸 Elysia Tech meluncurkan update v3, minat investor meningkat!", type: "all", bias: 0.025 },
  { text: "⚖️ Pasar bergerak stabil (sideways) menunggu katalis baru.", type: "all", bias: 0.0 },
];

function initState() {
  const crypto = {};
  for (const [sym, info] of Object.entries(CRYPTO_ASSETS)) {
    crypto[sym] = {
      price: info.base,
      prevPrice: info.base,
      high: info.base,
      low: info.base,
      history: [info.base, info.base, info.base, info.base, info.base],
    };
  }
  const saham = {};
  for (const [sym, info] of Object.entries(STOCK_ASSETS)) {
    saham[sym] = {
      price: info.base,
      prevPrice: info.base,
      high: info.base,
      low: info.base,
      history: [info.base, info.base, info.base, info.base, info.base],
    };
  }
  return {
    lastTick: Date.now(),
    news: NEWS_EVENTS[4].text,
    crypto,
    saham,
  };
}

function stepAsset(entry, meta, bias = 0) {
  const prev = Number(entry.price) || meta.base;
  // Mean reversion lembut agar harga tidak pernah nol atau tak terhingga
  const pull = ((meta.base - prev) / meta.base) * 0.04;
  const shock = (Math.random() * 2 - 1) * meta.vol;
  const pct = Math.max(-0.22, Math.min(0.25, shock + bias + pull));
  const next = Math.max(Math.round(meta.base * 0.25), Math.round(prev * (1 + pct)));
  const hist = Array.isArray(entry.history) ? [...entry.history, next].slice(-12) : [prev, next];
  return {
    price: next,
    prevPrice: prev,
    high: Math.max(entry.high || next, next),
    low: Math.min(entry.low || next, next),
    history: hist,
  };
}

export function getMarketState(forceTick = false) {
  const db = getDatabase();
  let state = db.setting(STORE_KEY);
  if (!state || typeof state !== "object" || !state.crypto || !state.saham) {
    state = initState();
    db.setting(STORE_KEY, state);
  }

  // Pastikan semua aset baru ada
  for (const [sym, info] of Object.entries(CRYPTO_ASSETS)) {
    if (!state.crypto[sym]) {
      state.crypto[sym] = { price: info.base, prevPrice: info.base, high: info.base, low: info.base, history: [info.base] };
    }
  }
  for (const [sym, info] of Object.entries(STOCK_ASSETS)) {
    if (!state.saham[sym]) {
      state.saham[sym] = { price: info.base, prevPrice: info.base, high: info.base, low: info.base, history: [info.base] };
    }
  }

  const elapsed = Date.now() - (state.lastTick || 0);
  const ticksDue = forceTick ? 1 : Math.min(6, Math.floor(elapsed / TICK_INTERVAL_MS));

  if (ticksDue > 0) {
    let lastEvent = NEWS_EVENTS[Math.floor(Math.random() * NEWS_EVENTS.length)];
    for (let t = 0; t < ticksDue; t++) {
      lastEvent = NEWS_EVENTS[Math.floor(Math.random() * NEWS_EVENTS.length)];
      const cBias = lastEvent.type === "crypto" || lastEvent.type === "all" ? lastEvent.bias : 0;
      const sBias = lastEvent.type === "saham" || lastEvent.type === "all" ? lastEvent.bias : 0;

      for (const [sym, info] of Object.entries(CRYPTO_ASSETS)) {
        state.crypto[sym] = stepAsset(state.crypto[sym], info, cBias);
      }
      for (const [sym, info] of Object.entries(STOCK_ASSETS)) {
        state.saham[sym] = stepAsset(state.saham[sym], info, sBias);
      }
    }
    state.lastTick = Date.now();
    state.news = lastEvent.text;
    db.setting(STORE_KEY, state);
  }

  return state;
}

export function formatPct(cur, prev) {
  if (!prev) return "0.00%";
  const pct = ((cur - prev) / prev) * 100;
  const sign = pct > 0 ? "+" : "";
  const icon = pct > 0 ? "📈" : pct < 0 ? "📉" : "➖";
  return `${icon} ${sign}${pct.toFixed(2)}%`;
}

export function sparkline(arr = []) {
  if (!arr.length) return "────";
  const bars = "▁▂▃▄▅▆▇█";
  const min = Math.min(...arr);
  const max = Math.max(...arr);
  const span = max - min || 1;
  return arr
    .map((v) => bars[Math.min(7, Math.floor(((v - min) / span) * 7))])
    .join("");
}

export function getUserHoldings(jid) {
  const db = getDatabase();
  const user = db.getUser(jid) || db.setUser(jid);
  const h = user?.marketHoldings && typeof user.marketHoldings === "object"
    ? user.marketHoldings
    : {};
  return {
    crypto: h.crypto && typeof h.crypto === "object" ? { ...h.crypto } : {},
    saham: h.saham && typeof h.saham === "object" ? { ...h.saham } : {},
    staked: h.staked && typeof h.staked === "object" ? { ...h.staked } : {},
    lastDividend: Number(h.lastDividend || 0),
    lastMining: Number(h.lastMining || 0),
  };
}

export function saveUserHoldings(jid, holdings) {
  const db = getDatabase();
  const user = db.getUser(jid) || db.setUser(jid);
  if (!user) return;
  user.marketHoldings = holdings;
  db.setUser(jid, user);
}

export function buyAsset(jid, marketType, rawSym, rawQty) {
  const db = getDatabase();
  const state = getMarketState();
  const catalog = marketType === "crypto" ? CRYPTO_ASSETS : STOCK_ASSETS;
  const sym = String(rawSym || "").toUpperCase();
  if (!catalog[sym]) return { ok: false, msg: `Kode *${sym}* tidak ditemukan di pasar ${marketType}!` };

  const price = state[marketType][sym].price;
  const user = db.getUser(jid) || db.setUser(jid);
  const koin = Number(user?.koin || 0);

  let qty = rawQty === "all" ? Math.floor(koin / price) : Math.floor(Number(rawQty));
  if (!qty || qty <= 0) return { ok: false, msg: `Jumlah tidak valid atau koinmu tidak cukup (Harga 1 ${sym}: *${price.toLocaleString("id-ID")} Koin*).` };

  const totalCost = qty * price;
  if (koin < totalCost) {
    return { ok: false, msg: `Koin tidak cukup!\n> Butuh: *${totalCost.toLocaleString("id-ID")} Koin*\n> Saldo: *${koin.toLocaleString("id-ID")} Koin*` };
  }

  db.updateKoin(jid, -totalCost);
  const holdings = getUserHoldings(jid);
  const prev = holdings[marketType][sym] || { qty: 0, avgPrice: price };
  const newQty = prev.qty + qty;
  const newAvg = Math.round(((prev.qty * prev.avgPrice) + totalCost) / newQty);
  holdings[marketType][sym] = { qty: newQty, avgPrice: newAvg };
  saveUserHoldings(jid, holdings);

  return {
    ok: true,
    sym,
    name: catalog[sym].name,
    icon: catalog[sym].icon,
    qty,
    price,
    totalCost,
    newQty,
    newAvg,
  };
}

export function sellAsset(jid, marketType, rawSym, rawQty) {
  const db = getDatabase();
  const state = getMarketState();
  const catalog = marketType === "crypto" ? CRYPTO_ASSETS : STOCK_ASSETS;
  const sym = String(rawSym || "").toUpperCase();
  if (!catalog[sym]) return { ok: false, msg: `Kode *${sym}* tidak ditemukan di pasar ${marketType}!` };

  const holdings = getUserHoldings(jid);
  const cur = holdings[marketType][sym];
  if (!cur || cur.qty <= 0) return { ok: false, msg: `Kamu tidak memiliki aset *${sym}*!` };

  const qty = rawQty === "all" ? cur.qty : Math.floor(Number(rawQty));
  if (!qty || qty <= 0 || qty > cur.qty) {
    return { ok: false, msg: `Jumlah jual tidak valid! Kepemilikan *${sym}* kamu: *${cur.qty}*.` };
  }

  const price = state[marketType][sym].price;
  const totalGain = qty * price;
  const profit = (price - cur.avgPrice) * qty;

  cur.qty -= qty;
  if (cur.qty <= 0) delete holdings[marketType][sym];
  else holdings[marketType][sym] = cur;

  saveUserHoldings(jid, holdings);
  db.updateKoin(jid, totalGain);
  db.updateExp(jid, 150);

  return {
    ok: true,
    sym,
    name: catalog[sym].name,
    icon: catalog[sym].icon,
    qty,
    price,
    totalGain,
    profit,
    remaining: cur.qty || 0,
  };
}
