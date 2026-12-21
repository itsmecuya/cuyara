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
import { getCanvas } from '../../src/lib/system/canvas-loader.js';
let createCanvas, loadImage, GlobalFonts;
import config from "../../config.js";

const pluginConfig = {
  name: "meledak",
  alias: ["duar", "duarviral", "ledakan"],
  category: "maker",
  description: "Edit foto gaya Duar Viral dengan latar ledakan api dramatis + hapus background otomatis",
  usage: ".duarviral [teks opsional] (reply/kirim foto)",
  example: ".duarviral",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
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

async function uploadTempBuffer(buffer) {
  try {
    const fd = new FormData();
    fd.append("file", new Blob([buffer], { type: "image/jpeg" }), "input.jpg");
    const r = await fetch("https://cdn.zass.in/upload", {
      method: "POST",
      body: fd,
      signal: AbortSignal.timeout(7000),
    });
    const j = await r.json().catch(() => null);
    if (j?.url) return j.url;
  } catch {}
  try {
    const fd = new FormData();
    fd.append("reqtype", "fileupload");
    fd.append("fileToUpload", new Blob([buffer], { type: "image/jpeg" }), "input.jpg");
    const r = await fetch("https://catbox.moe/user/api.php", {
      method: "POST",
      body: fd,
      signal: AbortSignal.timeout(7000),
    });
    const t = (await r.text()).trim();
    if (/^https?:\/\//i.test(t)) return t;
  } catch {}
  return null;
}

async function tryRemoveBackground(buffer) {
  const apiKey = config?.APIKeys?.removeBg || process.env.REMOVEBG_API_KEY;
  if (apiKey) {
    try {
      const fd = new FormData();
      fd.append("image_file", new Blob([buffer], { type: "image/jpeg" }), "image.jpg");
      fd.append("size", "auto");
      const res = await fetch("https://api.remove.bg/v1.0/removebg", {
        method: "POST",
        headers: { "X-Api-Key": apiKey },
        body: fd,
        signal: AbortSignal.timeout(10000),
      });
      if (res.ok) {
        const out = Buffer.from(await res.arrayBuffer());
        if (out.length > 500) return { buffer: out, removed: true };
      }
    } catch {}
  }

  try {
    const url = await uploadTempBuffer(buffer);
    if (!url) return { buffer, removed: false };
    const endpoints = [
      `https://api.nexray.eu.cc/tools/removebg?url=${encodeURIComponent(url)}`,
      `https://apiii-xrina.vercel.app/ai-image/removebg?url=${encodeURIComponent(url)}`,
    ];
    for (const ep of endpoints) {
      try {
        const r = await fetch(ep, { signal: AbortSignal.timeout(10000) });
        if (!r.ok) continue;
        const ct = r.headers.get("content-type") || "";
        if (ct.includes("image/")) {
          const out = Buffer.from(await r.arrayBuffer());
          if (out.length > 500) return { buffer: out, removed: true };
        }
        const j = await r.json().catch(() => null);
        const imgUrl = j?.result?.url || j?.result || j?.data?.url || j?.url;
        if (typeof imgUrl === "string" && /^https?:\/\//i.test(imgUrl)) {
          const ir = await fetch(imgUrl, { signal: AbortSignal.timeout(10000) });
          if (ir.ok) {
            const out = Buffer.from(await ir.arrayBuffer());
            if (out.length > 500) return { buffer: out, removed: true };
          }
        }
      } catch {}
    }
  } catch {}

  return { buffer, removed: false };
}

function drawFallbackExplosionBg(ctx, W, H) {
  const sky = ctx.createLinearGradient(0, 0, W, H);
  sky.addColorStop(0, "#1d0905");
  sky.addColorStop(0.5, "#112432");
  sky.addColorStop(1, "#0b090b");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  const puffs = [
    [0.34, 0.28, 0.56, "rgba(255,140,20,0.95)", "rgba(220,45,10,0.7)", "rgba(80,10,0,0)"],
    [0.24, 0.45, 0.48, "rgba(255,190,45,0.96)", "rgba(235,70,12,0.72)", "rgba(90,10,0,0)"],
    [0.44, 0.40, 0.42, "rgba(255,240,145,0.98)", "rgba(255,130,20,0.75)", "rgba(120,20,0,0)"],
    [0.32, 0.62, 0.40, "rgba(255,110,15,0.9)", "rgba(180,35,8,0.6)", "rgba(60,5,0,0)"],
  ];
  for (const [rx, ry, rr, c1, c2, c3] of puffs) {
    const g = ctx.createRadialGradient(W * rx, H * ry, W * rr * 0.08, W * rx, H * ry, W * rr);
    g.addColorStop(0, c1);
    g.addColorStop(0.55, c2);
    g.addColorStop(1, c3);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(W * rx, H * ry, W * rr, 0, Math.PI * 2);
    ctx.fill();
  }
}

async function renderDuarViral(imgBuffer, customText = "") {
  ensureFonts();

  const W = 720;
  const H = 1280;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");

  // 1. Latar ledakan realistis 9:16 (bundel lokal, tidak butuh API)
  const bgPath = path.join(process.cwd(), "src/assets/images/duarviral-bg.jpg");
  if (fs.existsSync(bgPath)) {
    const bgImg = await loadImage(bgPath);
    const s = Math.max(W / bgImg.width, H / bgImg.height);
    const bw = bgImg.width * s;
    const bh = bgImg.height * s;
    ctx.drawImage(bgImg, (W - bw) / 2, (H - bh) / 2, bw, bh);
  } else {
    drawFallbackExplosionBg(ctx, W, H);
  }

  // 2. Hapus background otomatis (fallback mulus kalau server removebg sibuk/offline)
  const { buffer: subjectBuf, removed } = await tryRemoveBackground(imgBuffer);
  const subjectImg = await loadImage(subjectBuf);

  // Ukuran & posisi subjek di tengah bawah (gaya persis Duar Viral)
  const maxW = W * 0.80;
  const maxH = H * 0.62;
  const scale = Math.min(maxW / subjectImg.width, maxH / subjectImg.height);
  const dw = Math.round(subjectImg.width * scale);
  const dh = Math.round(subjectImg.height * scale);
  const dx = Math.round((W - dw) / 2);
  const dy = H - dh;

  if (removed) {
    // Rim glow api hangat di sekeliling potongan subjek
    ctx.save();
    ctx.shadowColor = "rgba(255, 130, 28, 0.82)";
    ctx.shadowBlur = 28;
    ctx.shadowOffsetX = -6;
    ctx.shadowOffsetY = -4;
    ctx.drawImage(subjectImg, dx, dy, dw, dh);
    ctx.restore();

    // Gambar subjek tajam di atas glow
    ctx.drawImage(subjectImg, dx, dy, dw, dh);
  } else {
    // Fallback lokal kalau removebg tidak tersedia: bingkai lembut menyatu + rim cahaya api
    const subCanvas = createCanvas(W, H);
    const sCtx = subCanvas.getContext("2d");
    sCtx.drawImage(subjectImg, dx, dy, dw, dh);

    sCtx.globalCompositeOperation = "destination-in";
    const mask = sCtx.createRadialGradient(
      W * 0.5,
      dy + dh * 0.54,
      Math.min(dw, dh) * 0.24,
      W * 0.5,
      dy + dh * 0.52,
      Math.max(dw, dh) * 0.54,
    );
    mask.addColorStop(0, "rgba(0,0,0,1)");
    mask.addColorStop(0.75, "rgba(0,0,0,0.96)");
    mask.addColorStop(0.92, "rgba(0,0,0,0.45)");
    mask.addColorStop(1, "rgba(0,0,0,0)");
    sCtx.fillStyle = mask;
    sCtx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.shadowColor = "rgba(255, 125, 20, 0.75)";
    ctx.shadowBlur = 24;
    ctx.drawImage(subCanvas, 0, 0);
    ctx.restore();
    ctx.drawImage(subCanvas, 0, 0);
  }

  // 3. Cahaya pendar api hangat tipis di bagian tepi kiri & bawah subjek agar menyatu
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  const heat = ctx.createRadialGradient(W * 0.34, H * 0.44, 40, W * 0.42, H * 0.55, W * 0.85);
  heat.addColorStop(0, "rgba(255, 195, 75, 0.22)");
  heat.addColorStop(0.55, "rgba(255, 100, 18, 0.14)");
  heat.addColorStop(1, "rgba(255, 60, 0, 0)");
  ctx.fillStyle = heat;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  // 4. Teks opsional jika user menambahkan teks
  if (customText) {
    ctx.save();
    ctx.font = '900 54px "InterExtraBold", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.lineWidth = 10;
    ctx.strokeStyle = "#140400";
    ctx.strokeText(customText.slice(0, 26).toUpperCase(), W / 2, H - 36);
    const tg = ctx.createLinearGradient(0, H - 96, 0, H - 36);
    tg.addColorStop(0, "#fff7ad");
    tg.addColorStop(0.5, "#fb923c");
    tg.addColorStop(1, "#ef4444");
    ctx.fillStyle = tg;
    ctx.fillText(customText.slice(0, 26).toUpperCase(), W / 2, H - 36);
    ctx.restore();
  }

  return {
    buffer: canvas.toBuffer("image/jpeg", 92),
    backgroundRemoved: removed,
  };
}

async function handler(m, { sock, text }) {
  ({ createCanvas, loadImage, GlobalFonts } = await getCanvas());
  if (!m.isImage && !m.quoted?.isImage) {
    return m.reply(
      `💥 *EFEK DUAR VIRAL*\n\n` +
        `Kirim atau reply foto dengan caption *${m.prefix}duarviral* atau *${m.prefix}meledak*\n` +
        `Bisa tambah teks juga: *${m.prefix}duarviral DUARRR!*`,
    );
  }

  await m.react("⏳").catch(() => {});
  try {
    const mediaBuf = m.isImage ? await m.download() : await m.quoted.download();
    if (!mediaBuf || !mediaBuf.length) {
      await m.react("❌").catch(() => {});
      return m.reply("❌ Gagal mengunduh foto. Coba kirim ulang fotonya ya!");
    }

    const customText = String(text || "").trim();
    const { buffer: outBuf, backgroundRemoved } = await renderDuarViral(mediaBuf, customText);

    await sock.sendMessage(
      m.chat,
      {
        image: outBuf,
        caption: `💥 *DUAR VIRAL!*${backgroundRemoved ? " (Background dihapus otomatis)" : ""}`,
      },
      { quoted: m },
    );
    await m.react("💥").catch(() => {});
  } catch (err) {
    console.error("[meledak]", err);
    await m.react("❌").catch(() => {});
    return m.reply(`❌ Gagal memproses efek duar viral: ${err?.message || err}`);
  }
}

export { pluginConfig as config, handler };
