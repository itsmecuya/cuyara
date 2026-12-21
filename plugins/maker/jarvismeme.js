/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import axios from "axios";
import path from "path";
import fs from "fs";
import { tryGetCanvas } from '../../src/lib/system/canvas-loader.js'
let createCanvas = null
let loadImage = null
let GlobalFonts = null
async function ensureCanvas() {
  if (createCanvas) return
  const canvasModule = await tryGetCanvas()
  if (!canvasModule) throw new Error('Canvas native dependency tidak tersedia pada perangkat ini.')
  createCanvas = canvasModule.createCanvas; loadImage = canvasModule.loadImage; GlobalFonts = canvasModule.GlobalFonts
}

const pluginConfig = {
  name: "jarvismeme",
  alias: ["jarvis", "memejarvis"],
  category: "maker",
  description: "Membuat meme Jarvis (Tony Stark HUD) dengan teks kustom",
  usage: ".jarvismeme <teks>",
  example: ".jarvismeme beli seblak level 10",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 1,
  isEnabled: true,
};

const TEMPLATE_URLS = [
  "https://i.imgflip.com/9ejgym.jpg",
  "https://i.imgflip.com/91avur.jpg",
];

let _fontLoaded = false;
let _cachedTemplate = null;

function ensureFonts() {
  if (_fontLoaded) return;
  _fontLoaded = true;
  const fontCandidates = [
    ["InterExtraBold", path.join(process.cwd(), "src/assets/fonts/Inter-ExtraBold.otf")],
    ["InterBold", path.join(process.cwd(), "src/assets/fonts/Inter-Bold.otf")],
  ];
  for (const [family, fp] of fontCandidates) {
    try {
      if (fs.existsSync(fp)) GlobalFonts.registerFromPath(fp, family);
    } catch {}
  }
}

async function getTemplateImage(customBuffer = null) {
  if (customBuffer) return loadImage(customBuffer);
  if (_cachedTemplate) return _cachedTemplate;

  for (const url of TEMPLATE_URLS) {
    try {
      const res = await axios.get(url, {
        responseType: "arraybuffer",
        timeout: 15000,
        headers: { "User-Agent": "Mozilla/5.0" },
      });
      const buf = Buffer.from(res.data);
      if (buf.length > 2000) {
        _cachedTemplate = await loadImage(buf);
        return _cachedTemplate;
      }
    } catch {}
  }
  return null;
}

function wrapText(ctx, text, maxWidth) {
  const words = String(text || "").trim().split(/\s+/);
  const lines = [];
  let line = "";
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawHudFallback(ctx, x, y, w, h) {
  const grad = ctx.createRadialGradient(x + w / 2, y + h / 2, 20, x + w / 2, y + h / 2, w * 0.7);
  grad.addColorStop(0, "#12324c");
  grad.addColorStop(0.6, "#081624");
  grad.addColorStop(1, "#030911");
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);

  ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
  ctx.lineWidth = 3;
  for (const r of [90, 145, 200]) {
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = "#7dd3fc";
  ctx.font = 'bold 28px "InterBold", sans-serif';
  ctx.textAlign = "center";
  ctx.fillText("J.A.R.V.I.S. HUD ONLINE", x + w / 2, y + h / 2 + 10);
}

async function renderJarvisMeme(caption, customBuffer = null) {
  ensureFonts();
  const img = await getTemplateImage(customBuffer);

  const imgW = img ? Math.min(Math.max(img.width, 640), 960) : 720;
  const imgH = img ? Math.round((img.height / img.width) * imgW) : 480;

  const padX = Math.round(imgW * 0.055);
  const padY = Math.round(imgW * 0.045);

  const probe = createCanvas(imgW, 100);
  const pCtx = probe.getContext("2d");

  let fontSize = Math.round(imgW * 0.062);
  let lines = [];
  while (fontSize >= 24) {
    pCtx.font = `900 ${fontSize}px "InterExtraBold", "InterBold", sans-serif`;
    lines = wrapText(pCtx, caption, imgW - padX * 2);
    if (lines.length <= 4) break;
    fontSize -= 4;
  }

  const lineHeight = Math.round(fontSize * 1.24);
  const headerH = Math.max(Math.round(imgW * 0.18), lines.length * lineHeight + padY * 2);

  const canvas = createCanvas(imgW, headerH + imgH);
  const ctx = canvas.getContext("2d");

  // Bagian atas: bar putih klasik meme Jarvis
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, imgW, headerH);

  ctx.fillStyle = "#111111";
  ctx.font = `900 ${fontSize}px "InterExtraBold", "InterBold", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const totalTextH = lines.length * lineHeight;
  const startY = (headerH - totalTextH) / 2 + lineHeight / 2;
  lines.forEach((line, i) => {
    ctx.fillText(line, imgW / 2, startY + i * lineHeight);
  });

  // Bagian bawah: foto Tony Stark / Jarvis HUD
  if (img) {
    ctx.drawImage(img, 0, headerH, imgW, imgH);
  } else {
    drawHudFallback(ctx, 0, headerH, imgW, imgH);
  }

  return canvas.toBuffer("image/jpeg", 92);
}

async function handler(m, { sock, text }) {
  await ensureCanvas()
  const raw = String(text || m.quoted?.text || "").trim();
  if (!raw) {
    return m.reply(
      `🤖 *JARVIS MEME MAKER*\n\n` +
        `Buat meme Jarvis (Iron Man) dengan teks kustom.\n\n` +
        `*Cara pakai:*\n` +
        `• *${m.prefix}jarvismeme* <teks>\n` +
        `*Contoh:*\n` +
        `• *${m.prefix}jarvismeme* beli seblak level 10\n` +
        `• *${m.prefix}jarvismeme* Jarvis, hapus history browser gua\n\n` +
        `_Tips: Kamu juga bisa reply foto kalau mau pakai gambar sendiri._`,
    );
  }

  const caption = /^jarvis\b/i.test(raw) ? raw : `Jarvis, ${raw}`;

  await m.react("🤖");
  try {
    let customBuf = null;
    if (m.isImage) {
      try {
        customBuf = await m.download();
      } catch {}
    } else if (m.quoted?.isImage) {
      try {
        customBuf = await m.quoted.download();
      } catch {}
    }

    const outBuf = await renderJarvisMeme(caption, customBuf);
    await sock.sendMessage(
      m.chat,
      { image: outBuf, caption: `🤖 *${caption}*` },
      { quoted: m },
    );
    await m.react("✅");
  } catch (err) {
    await m.react("❌");
    return m.reply(`❌ Gagal membuat Jarvis meme: ${err?.message || err}`);
  }
}

export { pluginConfig as config, handler };
