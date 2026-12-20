/**
———–·「 Information 」·–———
✧ bot name: github.com/itsme-cuya
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { createRequire } from "node:module";
import { getAssetBuffer as getThumbBuffer } from "./media.js";

const require = createRequire(import.meta.url);

// Pemetaan nama aset lama -> key thumbUrl di config.js
const KEY_MAP = {
  "vemzo-allmenu": "allmenu",
  "vemzo-menu": "menu",
  "vemzo-small": "small",
};

// Minimal valid 1x1 PNG fallback when @napi-rs/canvas is disabled/unavailable (e.g. Android without native addon)
const FALLBACK_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

let defaultAvatar = null;

function tryLoadCanvasSync() {
  const disabled = String(process.env.CUYARA_DISABLE_CANVAS || "").trim().toLowerCase();
  if (disabled === "1" || disabled === "true" || disabled === "yes") {
    return null;
  }
  try {
    const mod = require("@napi-rs/canvas");
    return typeof mod?.createCanvas === "function" ? mod : null;
  } catch {
    return null;
  }
}

/** Foto profil kosong (siluet abu-abu), digambar lokal supaya tidak bergantung pada URL. */
function makeDefaultAvatar() {
  const canvasLib = tryLoadCanvasSync();
  if (!canvasLib) return FALLBACK_PNG;
  const size = 512;
  const canvas = canvasLib.createCanvas(size, size);
  const ctx = canvas.getContext("2d");
  const bg = ctx.createLinearGradient(0, 0, size, size);
  bg.addColorStop(0, "#d9dde3");
  bg.addColorStop(1, "#aeb4bd");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(size / 2, size * 0.38, size * 0.19, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(size / 2, size * 0.92, size * 0.34, size * 0.3, 0, Math.PI, 0);
  ctx.fill();
  return canvas.toBuffer("image/png");
}

/**
 * Ambil aset berdasarkan nama. Selalu mengembalikan Buffer secara sinkron.
 *  - "pp-kosong"  : foto profil kosong buatan lokal (fallback PNG minimal bila canvas nonaktif)
 *  - lainnya      : thumbnail dari config.thumbUrl (lihat media.js)
 */
export function getAssetBuffer(name = "default") {
  if (name === "pp-kosong") {
    if (!defaultAvatar) defaultAvatar = makeDefaultAvatar();
    return defaultAvatar;
  }
  return getThumbBuffer(KEY_MAP[name] || name);
}

export default { getAssetBuffer };
