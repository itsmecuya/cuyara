/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import path from "path";
import fs from "fs";
import { createCanvas, loadImage, GlobalFonts } from "@napi-rs/canvas";

const pluginConfig = {
  name: "palette",
  alias: ["warnadominan", "colorpalette"],
  category: "tools",
  description: "Ekstrak 6 warna dominan dari foto lengkap dengan kode HEX & kartu palet",
  usage: ".palette (reply/kirim foto)",
  example: ".palette",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 4,
  energi: 1,
  isEnabled: true,
};

let _fontLoaded = false;
function ensureFonts() {
  if (_fontLoaded) return;
  _fontLoaded = true;
  const fp = path.join(process.cwd(), "src/assets/fonts/Inter-ExtraBold.otf");
  try {
    if (fs.existsSync(fp)) GlobalFonts.registerFromPath(fp, "InterExtraBold");
  } catch {}
}

function rgbToHex(r, g, b) {
  return (
    "#" +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()
  );
}

function colorDist(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

async function extractDominantColors(buf, count = 6) {
  const image = await loadImage(buf);
  const scale = Math.min(1, 80 / image.width, 80 / image.height);
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));
  const sampleCanvas = createCanvas(width, height);
  const sampleCtx = sampleCanvas.getContext("2d");
  sampleCtx.fillStyle = "#ffffff";
  sampleCtx.fillRect(0, 0, width, height);
  sampleCtx.drawImage(image, 0, 0, width, height);
  const { data } = sampleCtx.getImageData(0, 0, width, height);

  // Kuantisasi warna ke bucket 24-step untuk kecepatan tinggi
  const buckets = new Map();
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    if (data[i + 3] < 16) continue;
    const qr = Math.round(r / 24) * 24;
    const qg = Math.round(g / 24) * 24;
    const qb = Math.round(b / 24) * 24;
    const key = `${qr},${qg},${qb}`;
    const entry = buckets.get(key) || { r: 0, g: 0, b: 0, n: 0 };
    entry.r += r;
    entry.g += g;
    entry.b += b;
    entry.n += 1;
    buckets.set(key, entry);
  }

  const sorted = [...buckets.values()]
    .map((e) => ({ rgb: [e.r / e.n, e.g / e.n, e.b / e.n], n: e.n }))
    .sort((a, b) => b.n - a.n);

  const picked = [];
  for (const item of sorted) {
    if (picked.every((p) => colorDist(p.rgb, item.rgb) > 42)) {
      picked.push(item);
      if (picked.length >= count) break;
    }
  }
  // Isi sisa jika foto monokrom
  if (picked.length < count) {
    for (const item of sorted) {
      if (!picked.includes(item)) {
        picked.push(item);
        if (picked.length >= count) break;
      }
    }
  }

  return picked.map((p) => {
    const [r, g, b] = p.rgb.map((v) => Math.round(v));
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    return { r, g, b, hex: rgbToHex(r, g, b), dark: lum < 140 };
  });
}

async function renderPaletteCard(imgBuf, colors) {
  ensureFonts();
  const img = await loadImage(imgBuf);

  const W = 900;
  const H = 760;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");

  // Latar Retro Neobrutalism krem gelap
  ctx.fillStyle = "#16131d";
  ctx.fillRect(0, 0, W, H);

  // Header
  ctx.fillStyle = "#facc15";
  ctx.fillRect(36, 28, W - 72, 60);
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#000";
  ctx.strokeRect(36, 28, W - 72, 60);
  ctx.fillStyle = "#0b0b0f";
  ctx.font = '900 28px "InterExtraBold", sans-serif';
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("COLOR PALETTE EXTRACTOR", 58, 59);
  ctx.font = '800 18px ui-monospace, monospace';
  ctx.textAlign = "right";
  ctx.fillText("@ITSME.CUYA", W - 58, 59);

  // Preview gambar dengan bingkai Neobrutalism
  const px = 36, py = 110, pw = W - 72, ph = 370;
  ctx.fillStyle = "#000";
  ctx.fillRect(px + 8, py + 8, pw, ph);
  ctx.save();
  ctx.beginPath();
  ctx.rect(px, py, pw, ph);
  ctx.clip();
  const sc = Math.max(pw / img.width, ph / img.height);
  const dw = img.width * sc;
  const dh = img.height * sc;
  ctx.drawImage(img, px + (pw - dw) / 2, py + (ph - dh) / 2, dw, dh);
  ctx.restore();
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#000";
  ctx.strokeRect(px, py, pw, ph);

  // 6 swatch warna
  const gap = 14;
  const cols = colors.length;
  const sw = Math.floor((pw - gap * (cols - 1)) / cols);
  const sy = 508;
  const sh = 212;

  colors.forEach((c, i) => {
    const sx = px + i * (sw + gap);
    // Bayangan hitam
    ctx.fillStyle = "#000";
    ctx.fillRect(sx + 6, sy + 6, sw, sh);
    // Kotak warna
    ctx.fillStyle = c.hex;
    ctx.fillRect(sx, sy, sw, sh);
    // Footer label putih
    ctx.fillStyle = "#fffbeb";
    ctx.fillRect(sx, sy + sh - 58, sw, 58);
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = "#000";
    ctx.strokeRect(sx, sy, sw, sh);
    ctx.beginPath();
    ctx.moveTo(sx, sy + sh - 58);
    ctx.lineTo(sx + sw, sy + sh - 58);
    ctx.stroke();

    ctx.fillStyle = "#0b0b0f";
    ctx.textAlign = "center";
    ctx.font = '900 18px ui-monospace, monospace';
    ctx.fillText(c.hex, sx + sw / 2, sy + sh - 36);
    ctx.font = '700 12px ui-monospace, monospace';
    ctx.fillStyle = "#475569";
    ctx.fillText(`${c.r},${c.g},${c.b}`, sx + sw / 2, sy + sh - 15);
  });

  return canvas.toBuffer("image/jpeg", 92);
}

async function handler(m, { sock, prefix }) {
  const usedPrefix = prefix || ".";
  const isImg = m.isImage || m.quoted?.isImage;

  if (!isImg) {
    return m.reply(
      `✦ 「 🎨 *COLOR PALETTE* 」\n\nReply atau kirim foto dengan *${usedPrefix}palette* untuk mengekstrak 6 warna dominan beserta kode HEX-nya.`,
    );
  }

  await m.react("⏳").catch(() => {});
  try {
    const imgBuf = m.isImage ? await m.download() : await m.quoted.download();
    if (!imgBuf || !imgBuf.length) {
      await m.react("❌").catch(() => {});
      return m.reply("❌ Gagal mengunduh foto.");
    }

    const colors = await extractDominantColors(imgBuf, 6);
    const cardBuf = await renderPaletteCard(imgBuf, colors);
    const listText = colors
      .map((c, i) => `${i + 1}. \`${c.hex}\` — rgb(${c.r}, ${c.g}, ${c.b})`)
      .join("\n");

    await sock.sendMessage(
      m.chat,
      {
        image: cardBuf,
        caption: `🎨 *WARNA DOMINAN FOTO*\n\n${listText}`,
      },
      { quoted: m },
    );
    await m.react("✅").catch(() => {});
  } catch (err) {
    await m.react("❌").catch(() => {});
    return m.reply(`❌ Gagal mengekstrak palet warna: ${err?.message || err}`);
  }
}

export { pluginConfig as config, handler };
export default { config: pluginConfig, handler };
