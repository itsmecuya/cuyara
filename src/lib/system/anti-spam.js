import crypto from "crypto";

const JUDOL_RE = /\b(slot\s*gacor|maxwin|sbobet|rtp\s*live|deposit\s*pulsa|togel|bandar\s*bola|bonus\s*new\s*member|jp\s*paus|pragmatic\s*play|scatter\s*hitam)\b/i;
const PHISHING_RE = /(free[-_.]?nitro|claim[-_.]?gift|dana[-_.]?kaget[-_.]?(?!link\.dana\.id)|verify[-_.]?account|login[-_.]?bank|klik[-_.]?hadiah|\.(xyz|top|click|cfd|sbs|buzz)\/)/i;
const SHORTLINK_RE = /\b(bit\.ly|tinyurl\.com|s\.id|cutt\.ly|rb\.gy|t\.co|is\.gd|shorturl\.at)\/\S+/i;
const WA_INVITE_RE = /chat\.whatsapp\.com\/[A-Za-z0-9]{15,}/i;

const recentHashes = new Map(); // sender -> [{ hash, ts }]

const defaultConfig = {
  enabled: true,
  warnThreshold: 40,
  blockThreshold: 70,
  blockJudol: true,
  blockPhishing: true,
  blockInviteFlood: true,
};

let currentConfig = { ...defaultConfig };

export function getAntiSpamConfig() {
  return { ...currentConfig };
}

export function updateAntiSpamConfig(patch = {}) {
  if (typeof patch.enabled === "boolean") currentConfig.enabled = patch.enabled;
  if (Number.isFinite(Number(patch.warnThreshold))) {
    currentConfig.warnThreshold = Math.max(10, Math.min(100, Number(patch.warnThreshold)));
  }
  if (Number.isFinite(Number(patch.blockThreshold))) {
    currentConfig.blockThreshold = Math.max(20, Math.min(100, Number(patch.blockThreshold)));
  }
  for (const k of ["blockJudol", "blockPhishing", "blockInviteFlood"]) {
    if (typeof patch[k] === "boolean") currentConfig[k] = patch[k];
  }
  return getAntiSpamConfig();
}

export function classifyMessageRisk(text, sender = "") {
  const clean = String(text || "").trim();
  if (!clean) return { score: 0, risk: "low", action: "allow", reasons: [] };

  let score = 0;
  const reasons = [];

  if (currentConfig.blockJudol && JUDOL_RE.test(clean)) {
    score += 55;
    reasons.push("Kata kunci judi online / slot");
  }
  if (currentConfig.blockPhishing && PHISHING_RE.test(clean)) {
    score += 50;
    reasons.push("Pola tautan phishing / scam");
  }
  if (SHORTLINK_RE.test(clean)) {
    score += 20;
    reasons.push("Mengandung shortlink");
  }
  if (currentConfig.blockInviteFlood && WA_INVITE_RE.test(clean)) {
    score += 25;
    reasons.push("Tautan undangan grup WhatsApp");
  }

  // Excessive repetition / shouting
  if (clean.length >= 25) {
    const letters = clean.replace(/[^A-Za-z]/g, "");
    if (letters.length >= 15) {
      const upper = letters.replace(/[^A-Z]/g, "").length;
      if (upper / letters.length > 0.85) {
        score += 15;
        reasons.push("Dominasi huruf kapital");
      }
    }
  }
  if (/(.)\1{9,}/.test(clean)) {
    score += 15;
    reasons.push("Karakter berulang berlebihan");
  }

  // Repeat message tracking per sender
  if (sender && clean.length >= 12) {
    const now = Date.now();
    const hash = crypto.createHash("sha1").update(clean.toLowerCase()).digest("hex");
    const list = (recentHashes.get(sender) || []).filter((x) => now - x.ts < 60_000);
    const dupes = list.filter((x) => x.hash === hash).length;
    if (dupes >= 2) {
      score += 35;
      reasons.push(`Pesan duplikat ${dupes + 1}x dalam 1 menit`);
    }
    list.push({ hash, ts: now });
    recentHashes.set(sender, list.slice(-10));
  }

  const finalScore = Math.min(100, score);
  const risk = finalScore >= currentConfig.blockThreshold
    ? "high"
    : finalScore >= currentConfig.warnThreshold
      ? "medium"
      : "low";
  const action = risk === "high" ? "block" : risk === "medium" ? "warn" : "allow";
  return { score: finalScore, risk, action, reasons };
}
