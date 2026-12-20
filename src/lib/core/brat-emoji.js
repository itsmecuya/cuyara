/**
———–·「 Information 」·–———
✧ bot name: @ITSME.CUYA
✧ getsc & website: @ITSME.CUYAspace.my.id
✧ creator/dev: @ITSME.CUYA
✧ channel: Insstagram.com/Itsme.Cuya
————–· 「 YT : @ITSME.CUYA 」·–————
 */
// Renderer teks gaya "brat" dengan emoji iPhone (Apple) untuk semua varian brat & bratvid.
// Sumber gambar emoji: paket npm `emoji-datasource-apple` (lokal) -> fallback CDN -> cache di storage/cache/emoji.
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
import { requireCanvas } from "../system/canvas-loader.js";
import {
  isNativeMediaBridgeConfigured,
  renderNativeStickerCanvas,
  executeNativeFfmpeg,
} from "../system/native-media-bridge.js";
import { getAppDir, getRuntimeTempDir, getStorageBaseDir } from "../system/runtime-env.js";

const require = createRequire(import.meta.url);

// Emoji: bendera, keycap, ZWJ sequence, skin tone, variation selector
const EMOJI_RE =
  /\p{Regional_Indicator}{2}|[#*0-9]\uFE0F?\u20E3|\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?)*/gu;

const EMOJI_VERSION = "15.1.2";
const CDN_URLS = (file) => [
  `https://cdn.jsdelivr.net/npm/emoji-datasource-apple@${EMOJI_VERSION}/img/apple/64/${file}`,
  `https://unpkg.com/emoji-datasource-apple@${EMOJI_VERSION}/img/apple/64/${file}`,
];

const CACHE_DIR = path.join(getStorageBaseDir(), "cache", "emoji");
const imageCache = new Map();

export const EMOJI_PATTERN = EMOJI_RE.source;
function androidColor(value, fallback) {
  const color = String(value || "").trim().toLowerCase();
  if (color === "white") return -1;
  if (color === "black") return -16777216;
  if (color === "transparent") return 0;
  if (/^#[0-9a-f]{3}$/.test(color)) {
    const expanded = color.slice(1).split("").map((part) => part + part).join("");
    return (0xff000000 | Number.parseInt(expanded, 16)) | 0;
  }
  if (/^#[0-9a-f]{6}$/.test(color)) {
    return (0xff000000 | Number.parseInt(color.slice(1), 16)) | 0;
  }
  if (/^#[0-9a-f]{8}$/.test(color)) return Number.parseInt(color.slice(1), 16) | 0;
  return fallback;
}

function wrapNativeBratText(value, maxChars = 12, maxLines = 24) {
  const words = String(value || "").trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let line = "";
  for (const word of words) {
    if (word.length > maxChars) {
      if (line) { lines.push(line); line = ""; }
      for (let offset = 0; offset < word.length && lines.length < maxLines; offset += maxChars) {
        lines.push(word.slice(offset, offset + maxChars));
      }
      continue;
    }
    const next = line ? `${line} ${word}` : word;
    if (next.length > maxChars && line) {
      lines.push(line);
      line = word;
    } else line = next;
    if (lines.length >= maxLines) break;
  }
  if (line && lines.length < maxLines) lines.push(line);
  return lines.join("\n").slice(0, 96);
}

async function renderNativeBratAnimation(text, {
  format = "webp",
  bgColor = "#ffffff",
  textColor = "#000000",
  stepFps = 3,
} = {}) {
  const { randomBytes } = await import("node:crypto");
  const tempDir = getRuntimeTempDir("temp");
  await fsp.mkdir(tempDir, { recursive: true });
  const id = randomBytes(5).toString("hex");
  const frameDir = path.join(tempDir, `bratem_native_${id}`);
  const outPath = path.join(tempDir, `bratem_native_out_${id}.${format === "mp4" ? "mp4" : "webp"}`);
  await fsp.mkdir(frameDir, { recursive: true });
  const words = String(text || "").trim().split(/\s+/).filter(Boolean);
  if (!words.length) throw new Error("Teks kosong");
  try {
    for (let step = 1; step <= words.length; step++) {
      const framePath = await renderNativeStickerCanvas({
        width: 512,
        height: 512,
        text: wrapNativeBratText(words.slice(0, step).join(" ")),
        backgroundColor: androidColor(bgColor, -1),
        textColor: androidColor(textColor, -16777216),
        fontSizePx: 64,
      });
      const target = path.join(frameDir, `f_${String(step).padStart(3, "0")}.png`);
      try {
        await fsp.copyFile(framePath, target);
      } finally {
        await fsp.unlink(framePath).catch(() => {});
      }
    }

    const total = words.length;
    const last = await fsp.readFile(path.join(frameDir, `f_${String(total).padStart(3, "0")}.png`));
    for (let index = 1; index <= 3; index++) {
      await fsp.writeFile(path.join(frameDir, `f_${String(total + index).padStart(3, "0")}.png`), last);
    }
    const pattern = path.join(frameDir, "f_%03d.png");
    const common = ["-y", "-framerate", String(stepFps), "-i", pattern];
    if (format === "mp4") {
      await executeNativeFfmpeg([
        ...common,
        "-vf", "fps=30,scale=512:512,format=yuv420p",
        "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p",
        "-movflags", "+faststart", outPath,
      ], { timeoutMs: 120000 });
    } else {
      await executeNativeFfmpeg([
        ...common,
        "-vf", "fps=15,scale=512:512",
        "-c:v", "libwebp_anim", "-lossless", "0", "-compression_level", "4",
        "-q:v", "60", "-loop", "0", "-an", outPath,
      ], { timeoutMs: 120000 });
    }
    return await fsp.readFile(outPath);
  } finally {
    await fsp.rm(frameDir, { recursive: true, force: true }).catch(() => {});
    await fsp.unlink(outPath).catch(() => {});
  }
}


export function hasEmoji(text) {
  EMOJI_RE.lastIndex = 0;
  return EMOJI_RE.test(String(text || ""));
}

function codepoints(str) {
  return Array.from(str).map((c) => c.codePointAt(0).toString(16));
}

// Kandidat nama file: lengkap, tanpa FE0F, lalu tanpa skin tone/ZWJ (codepoint pertama)
function emojiFileCandidates(emoji) {
  const cps = codepoints(emoji);
  const noVs = cps.filter((c) => c !== "fe0f");
  const list = [
    cps.join("-"),
    noVs.join("-"),
    `${noVs[0]}-fe0f`,
    noVs.filter((c) => c !== "200d").slice(0, 1).join("-"),
  ];
  return [...new Set(list.filter(Boolean))].map((n) => `${n}.png`);
}

function localPackageDir() {
  try {
    const pkg = require.resolve("emoji-datasource-apple/package.json");
    return path.join(path.dirname(pkg), "img", "apple", "64");
  } catch {
    return path.join(getAppDir(), "node_modules", "emoji-datasource-apple", "img", "apple", "64");
  }
}

async function downloadBuffer(url, timeoutMs = 8000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    return buf.length > 100 ? buf : null;
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

export async function getEmojiImage(emoji) {
  if (imageCache.has(emoji)) return imageCache.get(emoji);

  const { loadImage } = await requireCanvas();
  let img = null;
  const files = emojiFileCandidates(emoji);
  const pkgDir = localPackageDir();

  for (const file of files) {
    for (const dir of [pkgDir, CACHE_DIR]) {
      const p = path.join(dir, file);
      if (fs.existsSync(p)) {
        try {
          img = await loadImage(await fsp.readFile(p));
          break;
        } catch {}
      }
    }
    if (img) break;
  }

  if (!img) {
    for (const file of files) {
      for (const url of CDN_URLS(file)) {
        const buf = await downloadBuffer(url);
        if (!buf) continue;
        try {
          img = await loadImage(buf);
          await fsp.mkdir(CACHE_DIR, { recursive: true }).catch(() => {});
          await fsp.writeFile(path.join(CACHE_DIR, file), buf).catch(() => {});
          break;
        } catch {}
      }
      if (img) break;
    }
  }

  imageCache.set(emoji, img);
  return img;
}

// Muat semua gambar emoji yang dipakai teks (sebelum render, biar sinkron)
export async function preloadEmoji(text) {
  const found = new Set(String(text || "").match(EMOJI_RE) || []);
  await Promise.all([...found].map((e) => getEmojiImage(e)));
}

// Pecah teks jadi kata; tiap kata = daftar segmen { type: "text" | "emoji", value }
function toWords(text) {
  const words = [];
  for (const para of String(text || "").split(/\r?\n/)) {
    const parts = para.split(/\s+/).filter(Boolean);
    for (const part of parts) {
      const segs = [];
      let last = 0;
      EMOJI_RE.lastIndex = 0;
      let mt;
      while ((mt = EMOJI_RE.exec(part)) !== null) {
        if (mt.index > last) segs.push({ type: "text", value: part.slice(last, mt.index) });
        segs.push({ type: "emoji", value: mt[0] });
        last = mt.index + mt[0].length;
      }
      if (last < part.length) segs.push({ type: "text", value: part.slice(last) });
      words.push({ segs });
    }
    words.push({ br: true });
  }
  while (words.length && words[words.length - 1].br) words.pop();
  return words;
}

function emojiWidth(size) {
  return size * 1.08;
}

function measureSeg(ctx, seg, size) {
  return seg.type === "emoji" ? emojiWidth(size) : ctx.measureText(seg.value).width;
}

function measureWord(ctx, word, size) {
  return word.segs.reduce((w, s) => w + measureSeg(ctx, s, size), 0);
}

// Pecah kata yang lebih lebar dari maxWidth per karakter/emoji
function splitLongWord(ctx, word, size, maxWidth) {
  const units = [];
  for (const seg of word.segs) {
    if (seg.type === "emoji") units.push(seg);
    else for (const ch of Array.from(seg.value)) units.push({ type: "text", value: ch });
  }
  const out = [];
  let cur = [];
  let curW = 0;
  for (const u of units) {
    const w = measureSeg(ctx, u, size);
    if (cur.length && curW + w > maxWidth) {
      out.push({ segs: cur });
      cur = [];
      curW = 0;
    }
    cur.push(u);
    curW += w;
  }
  if (cur.length) out.push({ segs: cur });
  return out;
}

export function wrapBratLines(ctx, words, size, maxWidth) {
  const spaceW = ctx.measureText(" ").width;
  const lines = [];
  let cur = [];
  let curW = 0;

  const flush = () => {
    lines.push({ words: cur, width: curW });
    cur = [];
    curW = 0;
  };

  for (const word of words) {
    if (word.br) {
      flush();
      continue;
    }
    let pieces = [word];
    if (measureWord(ctx, word, size) > maxWidth) pieces = splitLongWord(ctx, word, size, maxWidth);
    pieces.forEach((piece) => {
      const w = measureWord(ctx, piece, size);
      const gap = cur.length ? spaceW : 0;
      if (cur.length && curW + gap + w > maxWidth) flush();
      cur.push({ ...piece, w });
      curW += (cur.length > 1 ? spaceW : 0) + w;
    });
  }
  if (cur.length) flush();
  return lines;
}

/**
 * Hitung ukuran font terbesar yang muat di area.
 * @returns {{ size:number, lines:Array, lineHeight:number }}
 */
export function layoutBrat(ctx, text, opts = {}) {
  const {
    maxWidth = 450,
    maxHeight = 450,
    maxFontSize = 130,
    minFontSize = 10,
    fontDecrement = 4,
    lineHeightMult = 1.1,
    fontFor = (s) => `bold ${s}px sans-serif`,
    fixedSize = null,
  } = opts;

  const words = toWords(text);
  const step = Math.max(1, fontDecrement);
  let size = fixedSize || maxFontSize;
  let lines = [];

  for (; size >= minFontSize; size -= step) {
    ctx.font = fontFor(size);
    lines = wrapBratLines(ctx, words, size, maxWidth);
    const fitsH = lines.length * size * lineHeightMult <= maxHeight;
    if (fixedSize || fitsH) break;
  }
  size = Math.max(size, minFontSize);
  ctx.font = fontFor(size);
  lines = wrapBratLines(ctx, words, size, maxWidth);
  return { size, lines, lineHeight: size * lineHeightMult };
}

/**
 * Gambar hasil layout (teks + emoji Apple) ke ctx.
 * align: "center" | "left"
 */
export function drawBratLayout(ctx, layout, opts = {}) {
  const {
    centerX = 256,
    centerY = 256,
    left = 0,
    align = "center",
    color = "#000000",
    fontFor = (s) => `bold ${s}px sans-serif`,
    topY = null,
  } = opts;

  const { size, lines, lineHeight } = layout;
  ctx.font = fontFor(size);
  ctx.fillStyle = color;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const spaceW = ctx.measureText(" ").width;
  const es = emojiWidth(size);

  const firstY =
    topY != null ? topY + lineHeight / 2 : centerY - ((lines.length - 1) * lineHeight) / 2;

  lines.forEach((line, i) => {
    const y = firstY + i * lineHeight;
    let x = align === "center" ? centerX - line.width / 2 : left;

    line.words.forEach((word, wi) => {
      if (wi > 0) x += spaceW;
      for (const seg of word.segs) {
        if (seg.type === "emoji") {
          const img = imageCache.get(seg.value);
          if (img) ctx.drawImage(img, x, y - es / 2, es, es);
          x += es;
        } else {
          ctx.fillText(seg.value, x, y);
          x += ctx.measureText(seg.value).width;
        }
      }
    });
  });
}

/**
 * Brat gambar (PNG) dengan emoji iPhone.
 * Signature kompatibel dengan drawBrat lama.
 */
export async function drawBratEmoji({
  text = "",
  bgColor = "#ffffff",
  textColor = "#000000",
  width = 512,
  height = 512,
  maxWidth = 450,
  maxHeight = 450,
  centerX = width / 2,
  centerY = height / 2,
  maxFontSize = 130,
  fontDecrement = 4,
  lineHeightMult = 1.1,
  fontFamily = "Arial Narrow, Arial, sans-serif",
  bold = false,
} = {}) {
  if (isNativeMediaBridgeConfigured()) {
    const outputPath = await renderNativeStickerCanvas({
      width,
      height,
      text: wrapNativeBratText(text, Math.max(6, Math.floor(width / 42))),
      backgroundColor: androidColor(bgColor, -1),
      textColor: androidColor(textColor, -16777216),
      fontSizePx: Math.min(maxFontSize, 72),
    });
    try {
      return await fsp.readFile(outputPath);
    } finally {
      await fsp.unlink(outputPath).catch(() => {});
    }
  }

  const { createCanvas } = await requireCanvas();
  await preloadEmoji(text);

  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, width, height);

  const fontFor = (s) => `${bold ? "bold " : ""}${s}px ${fontFamily}`;
  const layout = layoutBrat(ctx, text, {
    maxWidth,
    maxHeight,
    maxFontSize,
    fontDecrement,
    lineHeightMult,
    fontFor,
  });
  drawBratLayout(ctx, layout, { centerX, centerY, color: textColor, fontFor });
  return canvas.toBuffer("image/png");
}

/**
 * Brat video (kata muncul satu per satu) dengan emoji iPhone.
 * format "webp" -> animated webp 512 (stiker), "mp4" -> video 512.
 */
export async function renderBratAnimation(text, {
  format = "webp",
  bgColor = "#ffffff",
  textColor = "#000000",
  ffmpegBin = null,
  stepFps = 3,
} = {}) {
  if (isNativeMediaBridgeConfigured()) {
    return renderNativeBratAnimation(text, { format, bgColor, textColor, stepFps });
  }

  const { execFile } = await import("node:child_process");
  const { promisify } = await import("node:util");
  const { randomBytes } = await import("node:crypto");
  const execFileAsync = promisify(execFile);

  let bin = ffmpegBin;
  if (!bin) {
    const { requireFfmpegPath } = await import("../system/ffmpeg-loader.js");
    bin = await requireFfmpegPath();
  }

  const { createCanvas } = await requireCanvas();
  await preloadEmoji(text);

  const size = 512;
  const margin = 36;
  const fontFor = (s) => `bold ${s}px sans-serif`;
  const allWords = String(text || "").trim().split(/\s+/).filter(Boolean);
  if (!allWords.length) throw new Error("Teks kosong");

  // ukuran font ditentukan dari teks penuh supaya tidak loncat tiap kata
  const probe = createCanvas(size, size).getContext("2d");
  const full = layoutBrat(probe, text, {
    maxWidth: size - margin * 2,
    maxHeight: size - margin * 2,
    maxFontSize: 96,
    minFontSize: 28,
    fontDecrement: 4,
    lineHeightMult: 1.18,
    fontFor,
  });

  const tempDir = getRuntimeTempDir("temp");
  await fsp.mkdir(tempDir, { recursive: true });
  const id = randomBytes(5).toString("hex");
  const frameDir = path.join(tempDir, `bratem_${id}`);
  const outPath = path.join(tempDir, `bratem_out_${id}.${format === "mp4" ? "mp4" : "webp"}`);
  await fsp.mkdir(frameDir, { recursive: true });

  try {
    const total = allWords.length;
    for (let step = 1; step <= total; step++) {
      const partial = allWords.slice(0, step).join(" ");
      const cv = createCanvas(size, size);
      const ctx = cv.getContext("2d");
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, size, size);
      const layout = layoutBrat(ctx, partial, {
        maxWidth: size - margin * 2,
        maxHeight: size - margin * 2,
        fixedSize: full.size,
        lineHeightMult: 1.18,
        fontFor,
      });
      drawBratLayout(ctx, layout, {
        align: "left",
        left: margin,
        topY: margin,
        color: textColor,
        fontFor,
      });
      await fsp.writeFile(
        path.join(frameDir, `f_${String(step).padStart(3, "0")}.png`),
        cv.toBuffer("image/png")
      );
    }

    // tahan frame terakhir supaya teks penuh sempat terbaca
    const last = await fsp.readFile(path.join(frameDir, `f_${String(total).padStart(3, "0")}.png`));
    for (let k = 1; k <= 3; k++) {
      await fsp.writeFile(path.join(frameDir, `f_${String(total + k).padStart(3, "0")}.png`), last);
    }

    const pattern = path.join(frameDir, "f_%03d.png");
    const common = { maxBuffer: 32 * 1024 * 1024, timeout: 90000 };

    if (format === "mp4") {
      await execFileAsync(
        bin,
        [
          "-y", "-framerate", String(stepFps), "-i", pattern,
          "-vf", "fps=30,scale=512:512,format=yuv420p",
          "-c:v", "libx264", "-preset", "veryfast", "-movflags", "+faststart",
          outPath,
        ],
        common
      );
    } else {
      await execFileAsync(
        bin,
        [
          "-y", "-framerate", String(stepFps), "-i", pattern,
          "-vf", "fps=15,scale=512:512",
          "-c:v", "libwebp", "-lossless", "0", "-compression_level", "4",
          "-q:v", "60", "-loop", "0", "-an",
          outPath,
        ],
        common
      );
    }
    return await fsp.readFile(outPath);
  } finally {
    await fsp.rm(frameDir, { recursive: true, force: true }).catch(() => {});
    await fsp.unlink(outPath).catch(() => {});
  }
}

export default { drawBratEmoji, renderBratAnimation, hasEmoji, preloadEmoji, getEmojiImage, layoutBrat, drawBratLayout };
