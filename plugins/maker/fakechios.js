/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import path from "node:path";
import fs from "node:fs";
import axios from "axios";
import { getCanvas } from '../../src/lib/system/canvas-loader.js';
let createCanvas, loadImage, GlobalFonts;

const pluginConfig = {
  name: "fakechios",
  alias: ["fakechios2", "fchios", "fchios2", "fakechannelios", "fakechannelios2"],
  category: "maker",
  description:
    "Buat tampilan Fake Info Saluran (Channel) WA iOS. .fakechios = gelap, .fakechios2 = terang",
  usage: ".fakechios Nama|Pengikut|Deskripsi|Tanggal|Dijangkau|PengikutBersih",
  example: ".fakechios @ITSME.CUYAy Official|12500|Info update bot terbaru|20/8/2026|45000|1200",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 6,
  energi: 1,
  isEnabled: true,
};

let _fontLoaded = false;
function ensureFonts() {
  if (_fontLoaded) return;
  _fontLoaded = true;
  for (const [fam, rel] of [
    ["InterBold", "src/assets/fonts/Inter-Bold.otf"],
    ["InterReg", "src/assets/fonts/Inter-Regular.otf"],
  ]) {
    const fp = path.join(process.cwd(), rel);
    try {
      if (fs.existsSync(fp)) GlobalFonts.registerFromPath(fp, fam);
    } catch {}
  }
}

function getWibTime() {
  const wib = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const hh = String(wib.getUTCHours()).padStart(2, "0");
  const mm = String(wib.getUTCMinutes()).padStart(2, "0");
  return `${hh}.${mm}`;
}

function formatShortDate(input) {
  const s = String(input || "").trim();
  if (s) {
    const m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
    if (m) {
      const dd = m[1].padStart(2, "0");
      const mm = m[2].padStart(2, "0");
      const yy = m[3].length === 4 ? m[3].slice(-2) : m[3].padStart(2, "0");
      return `${dd}/${mm}/${yy}`;
    }
    return s;
  }
  const wib = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const dd = String(wib.getUTCDate()).padStart(2, "0");
  const mm = String(wib.getUTCMonth() + 1).padStart(2, "0");
  const yy = String(wib.getUTCFullYear()).slice(-2);
  return `${dd}/${mm}/${yy}`;
}

function formatFollowers(input) {
  const s = String(input || "").trim();
  if (!s) return "12.500";
  if (/[a-zA-Z]/.test(s)) return s;
  const digits = s.replace(/[^\d]/g, "");
  if (!digits) return "12.500";
  return Number(digits).toLocaleString("id-ID");
}

function formatCompactId(input, fallback = 1200) {
  const s = String(input ?? "").trim();
  if (s && /[a-zA-Z]/.test(s)) return s;
  const num = Number(s ? s.replace(/[^\d.]/g, "") : fallback);
  if (!Number.isFinite(num) || num <= 0) return String(fallback);
  if (num >= 1_000_000) {
    const v = num / 1_000_000;
    return `${v % 1 === 0 ? v.toFixed(0) : v.toFixed(1).replace(".", ",")}Jt`;
  }
  if (num >= 1_000) {
    const v = num / 1_000;
    return `${v % 1 === 0 ? v.toFixed(0) : v.toFixed(1).replace(".", ",")}Rb`;
  }
  return num.toLocaleString("id-ID");
}

function wrapText(ctx, text, maxWidth, maxLines = 3) {
  const words = String(text || "").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines = [];
  let cur = words[0];
  for (let i = 1; i < words.length; i++) {
    const next = `${cur} ${words[i]}`;
    if (ctx.measureText(next).width <= maxWidth) {
      cur = next;
    } else {
      lines.push(cur);
      cur = words[i];
      if (lines.length >= maxLines - 1) break;
    }
  }
  lines.push(cur);
  if (lines.length > maxLines) lines.length = maxLines;
  const last = lines.length - 1;
  while (ctx.measureText(lines[last]).width > maxWidth && lines[last].length > 3) {
    lines[last] = lines[last].slice(0, -2) + "…";
  }
  return lines;
}

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawIosStatusBar(ctx, W, t) {
  ctx.save();
  // Time left
  ctx.font = '700 26px "InterBold", sans-serif';
  ctx.fillStyle = t.text;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(getWibTime(), 48, 36);

  // Dynamic Island pill
  ctx.fillStyle = "#000000";
  roundRect(ctx, W / 2 - 86, 16, 172, 42, 21);
  ctx.fill();

  // Cellular signal bars
  const sx = W - 186;
  for (let i = 0; i < 4; i++) {
    const bh = 8 + i * 4.5;
    ctx.fillStyle = t.text;
    roundRect(ctx, sx + i * 7.5, 44 - bh, 5, bh, 1.5);
    ctx.fill();
  }

  // Wi-Fi arcs
  const wx = W - 130;
  const wy = 43;
  ctx.strokeStyle = t.text;
  ctx.lineWidth = 2.6;
  ctx.lineCap = "round";
  for (const r of [14, 9, 4]) {
    ctx.beginPath();
    ctx.arc(wx, wy, r, -Math.PI * 0.78, -Math.PI * 0.22);
    ctx.stroke();
  }

  // iOS Battery
  const bx = W - 102;
  const by = 24;
  ctx.strokeStyle = t.sub;
  ctx.lineWidth = 2;
  roundRect(ctx, bx, by, 46, 22, 6);
  ctx.stroke();
  ctx.fillStyle = t.sub;
  ctx.fillRect(bx + 48, by + 7, 3, 8);
  ctx.fillStyle = t.text;
  roundRect(ctx, bx + 3, by + 3, 32, 16, 3.5);
  ctx.fill();
  ctx.restore();
}

function drawChevronLeft(ctx, x, y, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(x + 8, y - 14);
  ctx.lineTo(x - 6, y);
  ctx.lineTo(x + 8, y + 14);
  ctx.stroke();
  ctx.restore();
}

function drawChevronRight(ctx, x, y, color, size = 8) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(x - size / 2, y - size);
  ctx.lineTo(x + size / 2, y);
  ctx.lineTo(x - size / 2, y + size);
  ctx.stroke();
  ctx.restore();
}

function drawForwardIcon(ctx, cx, cy, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(cx - 15, cy + 11);
  ctx.quadraticCurveTo(cx - 13, cy - 3, cx + 1, cy - 3);
  ctx.lineTo(cx + 1, cy - 11);
  ctx.lineTo(cx + 14, cy - 1);
  ctx.lineTo(cx + 1, cy + 9);
  ctx.lineTo(cx + 1, cy + 2);
  ctx.quadraticCurveTo(cx - 9, cy + 2, cx - 15, cy + 11);
  ctx.stroke();
  ctx.restore();
}

function drawIosShareIcon(ctx, cx, cy, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  // Box
  ctx.beginPath();
  ctx.moveTo(cx - 6, cy - 4);
  ctx.lineTo(cx - 12, cy - 4);
  ctx.lineTo(cx - 12, cy + 13);
  ctx.lineTo(cx + 12, cy + 13);
  ctx.lineTo(cx + 12, cy - 4);
  ctx.lineTo(cx + 6, cy - 4);
  ctx.stroke();
  // Arrow up
  ctx.beginPath();
  ctx.moveTo(cx, cy + 5);
  ctx.lineTo(cx, cy - 14);
  ctx.moveTo(cx - 7, cy - 7);
  ctx.lineTo(cx, cy - 14);
  ctx.lineTo(cx + 7, cy - 7);
  ctx.stroke();
  ctx.restore();
}

function drawSearchIcon(ctx, cx, cy, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(cx - 3, cy - 3, 11, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx + 5, cy + 5);
  ctx.lineTo(cx + 14, cy + 14);
  ctx.stroke();
  ctx.restore();
}

function drawInfoCircle(ctx, cx, cy, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(cx, cy, 13, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy - 5, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 2.8;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx, cy - 1);
  ctx.lineTo(cx, cy + 7);
  ctx.stroke();
  ctx.restore();
}

function drawBellIcon(ctx, cx, cy, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(cx - 12, cy + 7);
  ctx.lineTo(cx + 12, cy + 7);
  ctx.moveTo(cx - 10, cy + 7);
  ctx.lineTo(cx - 10, cy - 2);
  ctx.arc(cx, cy - 2, 10, Math.PI, 0, false);
  ctx.lineTo(cx + 10, cy + 7);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy + 11, 3.5, 0, Math.PI, false);
  ctx.stroke();
  ctx.restore();
}

function drawPublicIcon(ctx, cx, cy, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(cx, cy, 13.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cx, cy, 6.5, 13.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 13, cy - 4.5);
  ctx.lineTo(cx + 13, cy - 4.5);
  ctx.moveTo(cx - 13, cy + 4.5);
  ctx.lineTo(cx + 13, cy + 4.5);
  ctx.stroke();
  ctx.restore();
}

function drawPhotoIcon(ctx, cx, cy, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.8;
  ctx.lineJoin = "round";
  roundRect(ctx, cx - 13, cy - 11, 26, 22, 4);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx - 5, cy - 4, 2.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 11, cy + 8);
  ctx.lineTo(cx - 2, cy);
  ctx.lineTo(cx + 4, cy + 5);
  ctx.lineTo(cx + 8, cy + 1);
  ctx.lineTo(cx + 12, cy + 8);
  ctx.stroke();
  ctx.restore();
}

export async function renderFakeChIos({
  name,
  followers,
  description,
  dateStr,
  reached,
  netFollowers,
  mediaCount = "2",
  avatarBuffer = null,
  isLight = false,
}) {
  ensureFonts();
  const W = 720;
  const H = 1540;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");

  const t = isLight
    ? {
        bg: "#F2F2F7",
        card: "#FFFFFF",
        text: "#000000",
        sub: "#6C6C70",
        muted: "#8E8E93",
        accent: "#00A884",
        pillIcon: "#00A884",
        homeBar: "#1C1C1E",
      }
    : {
        bg: "#000000",
        card: "#1C1C1E",
        text: "#FFFFFF",
        sub: "#8E8E93",
        muted: "#8E8E93",
        accent: "#25D366",
        pillIcon: "#25D366",
        homeBar: "#FFFFFF",
      };

  // Seamless iOS grouped background (NO divider lines)
  ctx.fillStyle = t.bg;
  ctx.fillRect(0, 0, W, H);

  drawIosStatusBar(ctx, W, t);

  // iOS Nav Bar
  drawChevronLeft(ctx, 40, 108, t.text);
  ctx.font = '400 28px "InterReg", sans-serif';
  ctx.fillStyle = t.text;
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.fillText("Edit", W - 36, 108);

  // Channel Avatar
  const avR = 104;
  const avX = W / 2;
  const avY = 204;

  ctx.save();
  ctx.beginPath();
  ctx.arc(avX, avY, avR, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  let drewAvatar = false;
  if (avatarBuffer) {
    try {
      const img = await loadImage(avatarBuffer);
      const side = Math.min(img.width, img.height);
      const sx = (img.width - side) / 2;
      const sy = (img.height - side) / 2;
      ctx.drawImage(img, sx, sy, side, side, avX - avR, avY - avR, avR * 2, avR * 2);
      drewAvatar = true;
    } catch {}
  }
  if (!drewAvatar) {
    const grad = ctx.createLinearGradient(avX - avR, avY - avR, avX + avR, avY + avR);
    grad.addColorStop(0, "#25D366");
    grad.addColorStop(1, "#007A5E");
    ctx.fillStyle = grad;
    ctx.fillRect(avX - avR, avY - avR, avR * 2, avR * 2);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = '700 80px "InterBold", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(name || "C").trim().charAt(0).toUpperCase(), avX, avY + 4);
  }
  ctx.restore();

  // Channel Title
  ctx.font = '700 42px "InterBold", sans-serif';
  ctx.fillStyle = t.text;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const titleLines = wrapText(ctx, name, W - 80, 1);
  ctx.fillText(titleLines[0] || name, W / 2, 348);

  // Subtitle: Saluran · 12.500 pengikut
  ctx.font = '400 26px "InterReg", sans-serif';
  ctx.fillStyle = t.sub;
  ctx.fillText(`Saluran · ${formatFollowers(followers)} pengikut`, W / 2, 392);

  // 3 iOS Rounded-Square Action Cards (Teruskan, Bagikan, Cari)
  const padX = 28;
  const gap = 16;
  const tileW = (W - padX * 2 - gap * 2) / 3;
  const tileH = 112;
  const tileY = 436;

  const actions = [
    { label: "Teruskan", draw: drawForwardIcon },
    { label: "Bagikan", draw: drawIosShareIcon },
    { label: "Cari", draw: drawSearchIcon },
  ];

  actions.forEach((act, idx) => {
    const tx = padX + idx * (tileW + gap);
    ctx.fillStyle = t.card;
    roundRect(ctx, tx, tileY, tileW, tileH, 22);
    ctx.fill();

    act.draw(ctx, tx + tileW / 2, tileY + 42, t.pillIcon);

    ctx.font = '400 23px "InterReg", sans-serif';
    ctx.fillStyle = t.text;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(act.label, tx + tileW / 2, tileY + 86);
  });

  // Card 1: Deskripsi + Dibuat pada
  let curY = tileY + tileH + 26;
  ctx.font = '400 28px "InterReg", sans-serif';
  const descLines = wrapText(ctx, description, W - padX * 2 - 52, 2);
  const descCardH = 74 + descLines.length * 36;

  ctx.fillStyle = t.card;
  roundRect(ctx, padX, curY, W - padX * 2, descCardH, 22);
  ctx.fill();

  let dy = curY + 24;
  ctx.fillStyle = t.text;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  for (const line of descLines) {
    ctx.fillText(line, padX + 26, dy);
    dy += 36;
  }
  ctx.font = '400 24px "InterReg", sans-serif';
  ctx.fillStyle = t.sub;
  ctx.fillText(`Dibuat pada ${formatShortDate(dateStr)}`, padX + 26, dy + 6);

  curY += descCardH + 34;

  // Insight Header
  ctx.font = '400 23px "InterReg", sans-serif';
  ctx.fillStyle = t.sub;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("Insight selama 30 hari terakhir", padX + 10, curY + 14);
  drawInfoCircle(ctx, padX + 358, curY + 14, t.sub);

  ctx.font = '600 24px "InterBold", sans-serif';
  ctx.fillStyle = t.accent;
  ctx.textAlign = "right";
  ctx.fillText("Lihat semua", W - padX - 24, curY + 14);
  drawChevronRight(ctx, W - padX - 6, curY + 14, t.accent, 6);

  curY += 46;

  // 2 iOS Insight Stat Cards
  const statGap = 16;
  const statW = (W - padX * 2 - statGap) / 2;
  const statH = 122;

  const stats = [
    { val: formatCompactId(reached, 45000), label: "Akun dijangkau" },
    { val: formatCompactId(netFollowers, 1200), label: "Pengikut bersih" },
  ];

  stats.forEach((st, idx) => {
    const sx = padX + idx * (statW + statGap);
    ctx.fillStyle = t.card;
    roundRect(ctx, sx, curY, statW, statH, 22);
    ctx.fill();

    ctx.font = '700 34px "InterBold", sans-serif';
    ctx.fillStyle = t.text;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(st.val, sx + 24, curY + 24);

    ctx.font = '400 23px "InterReg", sans-serif';
    ctx.fillStyle = t.sub;
    ctx.fillText(st.label, sx + 24, curY + 72);
  });

  curY += statH + 26;

  // Card: Media, tautan, dan dok (standalone card, NO divider lines)
  const rowH = 84;
  ctx.fillStyle = t.card;
  roundRect(ctx, padX, curY, W - padX * 2, rowH, 22);
  ctx.fill();

  drawPhotoIcon(ctx, padX + 38, curY + rowH / 2, t.sub);
  ctx.font = '400 28px "InterReg", sans-serif';
  ctx.fillStyle = t.text;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("Media, tautan, dan dok", padX + 76, curY + rowH / 2);

  ctx.font = '400 25px "InterReg", sans-serif';
  ctx.fillStyle = t.sub;
  ctx.textAlign = "right";
  ctx.fillText(String(mediaCount || "2"), W - padX - 48, curY + rowH / 2);
  drawChevronRight(ctx, W - padX - 24, curY + rowH / 2, t.sub, 7);

  curY += rowH + 18;

  // Card: Notifikasi
  ctx.fillStyle = t.card;
  roundRect(ctx, padX, curY, W - padX * 2, rowH, 22);
  ctx.fill();

  drawBellIcon(ctx, padX + 38, curY + rowH / 2, t.sub);
  ctx.font = '400 28px "InterReg", sans-serif';
  ctx.fillStyle = t.text;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("Notifikasi", padX + 76, curY + rowH / 2);
  drawChevronRight(ctx, W - padX - 24, curY + rowH / 2, t.sub, 7);

  curY += rowH + 18;

  // Card: Saluran publik
  const pubH = 114;
  ctx.fillStyle = t.card;
  roundRect(ctx, padX, curY, W - padX * 2, pubH, 22);
  ctx.fill();

  drawPublicIcon(ctx, padX + 38, curY + pubH / 2, t.sub);
  ctx.font = '400 28px "InterReg", sans-serif';
  ctx.fillStyle = t.text;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText("Saluran publik", padX + 76, curY + 24);

  ctx.font = '400 22px "InterReg", sans-serif';
  ctx.fillStyle = t.sub;
  ctx.fillText("Konten yang Anda bagikan bisa dilihat siapa saja.", padX + 76, curY + 62);

  // iOS Home Indicator
  ctx.fillStyle = t.homeBar;
  roundRect(ctx, W / 2 - 125, H - 26, 250, 10, 5);
  ctx.fill();

  return canvas.toBuffer("image/png");
}

async function getAvatarBuffer(m, sock) {
  try {
    const q = m.quoted || m;
    const isImg =
      q?.isImage ||
      q?.type === "imageMessage" ||
      /image/i.test(q?.mimetype || q?.msg?.mimetype || "");
    if (isImg && typeof q.download === "function") {
      const buf = await q.download();
      if (Buffer.isBuffer(buf) && buf.length > 0) return buf;
    }
  } catch {}

  try {
    const ppUrl = await sock?.profilePictureUrl?.(m.sender, "image");
    if (ppUrl) {
      const res = await axios.get(ppUrl, { responseType: "arraybuffer", timeout: 10000 });
      if (res?.data) return Buffer.from(res.data);
    }
  } catch {}

  return null;
}

async function handler(m, { sock, text, command, prefix } = {}) {
  ({ createCanvas, loadImage, GlobalFonts } = await getCanvas());
  const p = prefix || m.prefix || ".";
  const cmd = String(command || m.command || "fakechios").toLowerCase();
  const isLight = cmd.endsWith("2");
  const raw = String(text || m.text || "").trim();

  if (!raw) {
    return m.reply(
      `*FAKE CHANNEL INFO (iOS)*\n\n` +
      `Format:\n` +
      `${p}${cmd} Nama|Pengikut|Deskripsi|Tanggal|Dijangkau|PengikutBersih\n\n` +
      `Contoh:\n` +
      `${p}fakechios @ITSME.CUYAy Official|12500|Info update bot terbaru|20/8/2026|45000|1200\n` +
      `${p}fakechios2 @ITSME.CUYAy Official|12500|Info update bot terbaru|20/8/2026|45000|1200\n\n` +
      `Catatan:\n` +
      `• Tanggal: dd/mm/yyyy (opsional)\n` +
      `• Tanpa foto otomatis memakai foto profil kamu`
    );
  }

  const parts = raw.split("|").map((s) => s.trim());
  const name = parts[0] || "Elysia Official";
  const followers = parts[1] || "12500";
  const description = parts[2] || "Info update bot terbaru";
  const dateStr = parts[3] || "";
  const reached = parts[4] || "45000";
  const netFollowers = parts[5] || "1200";
  const mediaCount = parts[6] || "2";

  try {
    await m.react?.("⏳").catch?.(() => {});
    const avatarBuffer = await getAvatarBuffer(m, sock);
    const png = await renderFakeChIos({
      name,
      followers,
      description,
      dateStr,
      reached,
      netFollowers,
      mediaCount,
      avatarBuffer,
      isLight,
    });

    await sock.sendMessage(
      m.chat,
      { image: png, caption: `📢 *${name}* (${isLight ? "iOS Terang" : "iOS Gelap"})` },
      { quoted: m }
    );
    await m.react?.("✅").catch?.(() => {});
  } catch (err) {
    console.error("[fakechios]", err);
    await m.react?.("❌").catch?.(() => {});
    return m.reply(`❌ Gagal membuat Fake Channel iOS: ${err?.message || err}`);
  }
}

export { pluginConfig as config, handler };
export default { config: pluginConfig, handler };
