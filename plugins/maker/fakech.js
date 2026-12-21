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
  name: "fakech",
  alias: ["fakech2", "fch", "fch2", "fakechannel", "fakechannel2"],
  category: "maker",
  description:
    "Buat tampilan Fake Info Saluran (Channel) WA Android. .fakech = gelap, .fakech2 = terang",
  usage: ".fakech Nama|Pengikut|Deskripsi|Tanggal|Dijangkau|PengikutBersih",
  example: ".fakech @ITSME.CUYAy Official|12500|Info update bot terbaru|20/8/2026|45000|1200",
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
    ["InterExtra", "src/assets/fonts/Inter-ExtraBold.otf"],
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
  return `${hh}:${mm}`;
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

function drawBackArrow(ctx, x, y, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(x + 18, y);
  ctx.lineTo(x - 14, y);
  ctx.moveTo(x - 2, y - 13);
  ctx.lineTo(x - 15, y);
  ctx.lineTo(x - 2, y + 13);
  ctx.stroke();
  ctx.restore();
}

function drawThreeDots(ctx, x, y, color) {
  ctx.save();
  ctx.fillStyle = color;
  for (const dy of [-13, 0, 13]) {
    ctx.beginPath();
    ctx.arc(x, y + dy, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawForwardIcon(ctx, cx, cy, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3.2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  // Double-curved forward arrow
  ctx.beginPath();
  ctx.moveTo(cx - 17, cy + 12);
  ctx.quadraticCurveTo(cx - 15, cy - 4, cx + 1, cy - 4);
  ctx.lineTo(cx + 1, cy - 12);
  ctx.lineTo(cx + 15, cy - 1);
  ctx.lineTo(cx + 1, cy + 10);
  ctx.lineTo(cx + 1, cy + 2);
  ctx.quadraticCurveTo(cx - 10, cy + 2, cx - 17, cy + 12);
  ctx.stroke();
  ctx.restore();
}

function drawShareIcon(ctx, cx, cy, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3.2;
  ctx.lineCap = "round";
  const p1 = [cx - 12, cy];
  const p2 = [cx + 11, cy - 12];
  const p3 = [cx + 11, cy + 12];
  ctx.beginPath();
  ctx.moveTo(p1[0] + 4, p1[1] - 2);
  ctx.lineTo(p2[0] - 4, p2[1] + 2);
  ctx.moveTo(p1[0] + 4, p1[1] + 2);
  ctx.lineTo(p3[0] - 4, p3[1] - 2);
  ctx.stroke();
  for (const [px, py] of [p1, p2, p3]) {
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSearchIcon(ctx, cx, cy, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3.6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(cx - 3, cy - 3, 12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx + 6, cy + 6);
  ctx.lineTo(cx + 15, cy + 15);
  ctx.stroke();
  ctx.restore();
}

function drawInfoCircle(ctx, cx, cy, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(cx, cy, 15, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy - 6, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx, cy - 1);
  ctx.lineTo(cx, cy + 8);
  ctx.stroke();
  ctx.restore();
}

function drawBellIcon(ctx, cx, cy, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3.2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(cx - 14, cy + 8);
  ctx.lineTo(cx + 14, cy + 8);
  ctx.moveTo(cx - 11, cy + 8);
  ctx.lineTo(cx - 11, cy - 3);
  ctx.arc(cx, cy - 3, 11, Math.PI, 0, false);
  ctx.lineTo(cx + 11, cy + 8);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy + 12, 4, 0, Math.PI, false);
  ctx.stroke();
  ctx.restore();
}

function drawPublicIcon(ctx, cx, cy, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 15, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cx, cy, 7, 15, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 14, cy - 5);
  ctx.lineTo(cx + 14, cy - 5);
  ctx.moveTo(cx - 14, cy + 5);
  ctx.lineTo(cx + 14, cy + 5);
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

function drawAndroidStatusBar(ctx, W, t) {
  ctx.save();
  ctx.font = '600 22px "InterBold", sans-serif';
  ctx.fillStyle = t.text;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(`${getWibTime()} | 0,1KB/d`, 28, 32);

  // Signal bars
  const sx = W - 210;
  for (let i = 0; i < 4; i++) {
    const bh = 8 + i * 4;
    ctx.fillStyle = i < 3 ? t.text : t.muted;
    ctx.fillRect(sx + i * 7, 42 - bh, 4.5, bh);
  }

  // Wi-Fi arcs
  const wx = W - 156;
  const wy = 40;
  ctx.strokeStyle = t.text;
  ctx.lineWidth = 2.4;
  ctx.lineCap = "round";
  for (const r of [14, 9, 4]) {
    ctx.beginPath();
    ctx.arc(wx, wy, r, -Math.PI * 0.78, -Math.PI * 0.22);
    ctx.stroke();
  }

  // Battery pill + percentage
  const bx = W - 126;
  const by = 22;
  ctx.strokeStyle = t.text;
  ctx.lineWidth = 2.2;
  roundRect(ctx, bx, by, 38, 20, 4);
  ctx.stroke();
  ctx.fillStyle = t.text;
  ctx.fillRect(bx + 39, by + 6, 3, 8);
  roundRect(ctx, bx + 3, by + 3, 20, 14, 2);
  ctx.fillStyle = "#F5B041";
  ctx.fill();

  ctx.font = '600 20px "InterBold", sans-serif';
  ctx.fillStyle = t.text;
  ctx.textAlign = "right";
  ctx.fillText("42%", W - 24, 32);
  ctx.restore();
}

function drawAndroidNavBar(ctx, W, H, t) {
  const navH = 82;
  const cy = H - navH / 2;
  ctx.save();
  ctx.fillStyle = t.navBg;
  ctx.fillRect(0, H - navH, W, navH);

  // Square (Recents)
  ctx.fillStyle = t.navIcon;
  roundRect(ctx, W * 0.27 - 12, cy - 12, 24, 24, 4);
  ctx.fill();

  // Circle (Home)
  ctx.strokeStyle = t.navIcon;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(W * 0.5, cy, 14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = t.navIcon;
  ctx.beginPath();
  ctx.arc(W * 0.5, cy, 9, 0, Math.PI * 2);
  ctx.fill();

  // Triangle (Back)
  ctx.beginPath();
  ctx.moveTo(W * 0.73 - 13, cy);
  ctx.lineTo(W * 0.73 + 11, cy - 13);
  ctx.lineTo(W * 0.73 + 11, cy + 13);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export async function renderFakeChAndroid({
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
  const H = 1480;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");

  const t = isLight
    ? {
        bg: "#FFFFFF",
        text: "#111B21",
        sub: "#667781",
        muted: "#8696A0",
        pillBg: "#F0F2F5",
        pillIcon: "#111B21",
        cardBg: "#FFFFFF",
        cardBorder: "#D9E1E5",
        green: "#00A884",
        navBg: "#F7F8FA",
        navIcon: "#54656F",
      }
    : {
        bg: "#0B141A",
        text: "#E9EDEF",
        sub: "#8696A0",
        muted: "#8696A0",
        pillBg: "#1F2C34",
        pillIcon: "#E9EDEF",
        cardBg: "#0B141A",
        cardBorder: "#233138",
        green: "#25D366",
        navBg: "#000000",
        navIcon: "#9EA7AD",
      };

  // Seamless solid background (NO divider lines)
  ctx.fillStyle = t.bg;
  ctx.fillRect(0, 0, W, H);

  drawAndroidStatusBar(ctx, W, t);

  // Header controls
  drawBackArrow(ctx, 48, 108, t.text);
  drawThreeDots(ctx, W - 44, 108, t.text);

  // Channel Avatar
  const avR = 114;
  const avX = W / 2;
  const avY = 192;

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
    grad.addColorStop(0, "#00A884");
    grad.addColorStop(1, "#005C4B");
    ctx.fillStyle = grad;
    ctx.fillRect(avX - avR, avY - avR, avR * 2, avR * 2);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = '700 84px "InterBold", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(name || "C").trim().charAt(0).toUpperCase(), avX, avY + 4);
  }
  ctx.restore();

  // Channel Title
  ctx.font = '700 44px "InterBold", sans-serif';
  ctx.fillStyle = t.text;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const titleLines = wrapText(ctx, name, W - 80, 1);
  ctx.fillText(titleLines[0] || name, W / 2, 348);

  // Subtitle: Saluran · 12.500 pengikut
  ctx.font = '400 28px "InterReg", sans-serif';
  ctx.fillStyle = t.sub;
  ctx.fillText(`Saluran · ${formatFollowers(followers)} pengikut`, W / 2, 396);

  // 3 Pill Action Buttons (Teruskan, Bagikan, Cari)
  const btnW = 132;
  const btnH = 86;
  const btnGap = 44;
  const totalW = btnW * 3 + btnGap * 2;
  const startX = (W - totalW) / 2;
  const btnY = 444;

  const actions = [
    { label: "Teruskan", draw: drawForwardIcon },
    { label: "Bagikan", draw: drawShareIcon },
    { label: "Cari", draw: drawSearchIcon },
  ];

  actions.forEach((act, idx) => {
    const bx = startX + idx * (btnW + btnGap);
    ctx.fillStyle = t.pillBg;
    roundRect(ctx, bx, btnY, btnW, btnH, 43);
    ctx.fill();

    act.draw(ctx, bx + btnW / 2, btnY + btnH / 2, t.pillIcon);

    ctx.font = '400 24px "InterReg", sans-serif';
    ctx.fillStyle = t.text;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(act.label, bx + btnW / 2, btnY + btnH + 14);
  });

  // Description section (NO divider lines)
  let curY = 638;
  ctx.font = '400 30px "InterReg", sans-serif';
  ctx.fillStyle = t.text;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  const descLines = wrapText(ctx, description, W - 72, 2);
  for (const line of descLines) {
    ctx.fillText(line, 36, curY);
    curY += 38;
  }
  curY += 10;
  ctx.font = '400 28px "InterReg", sans-serif';
  ctx.fillStyle = t.sub;
  ctx.fillText(`Dibuat pada ${formatShortDate(dateStr)}`, 36, curY);
  curY += 86;

  // Insight section header
  ctx.font = '400 24px "InterReg", sans-serif';
  ctx.fillStyle = t.sub;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText("Insight selama 30", 36, curY);
  ctx.fillText("hari terakhir", 36, curY + 30);

  drawInfoCircle(ctx, 366, curY + 26, t.sub);

  ctx.font = '600 26px "InterBold", sans-serif';
  ctx.fillStyle = t.green;
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.fillText("Lihat semua", W - 56, curY + 26);
  drawChevronRight(ctx, W - 36, curY + 26, t.green, 7);

  curY += 88;

  // Two Insight Stat Cards
  const cardGap = 22;
  const cardW = (W - 72 - cardGap) / 2;
  const cardH = 128;

  const stats = [
    { val: formatCompactId(reached, 45000), label: "Akun dijangkau" },
    { val: formatCompactId(netFollowers, 1200), label: "Pengikut bersih" },
  ];

  stats.forEach((st, idx) => {
    const cx = 36 + idx * (cardW + cardGap);
    ctx.fillStyle = t.cardBg;
    roundRect(ctx, cx, curY, cardW, cardH, 24);
    ctx.fill();
    ctx.strokeStyle = t.cardBorder;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = '700 34px "InterBold", sans-serif';
    ctx.fillStyle = t.text;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(st.val, cx + 26, curY + 26);

    ctx.font = '400 24px "InterReg", sans-serif';
    ctx.fillStyle = t.sub;
    ctx.fillText(st.label, cx + 26, curY + 74);
  });

  curY += cardH + 64;

  // Media dan tautan row
  ctx.font = '400 30px "InterReg", sans-serif';
  ctx.fillStyle = t.text;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("Media dan tautan", 36, curY);

  ctx.font = '400 26px "InterReg", sans-serif';
  ctx.fillStyle = t.sub;
  ctx.textAlign = "right";
  ctx.fillText(String(mediaCount || "2"), W - 72, curY);
  drawChevronRight(ctx, W - 44, curY, t.sub, 8);

  curY += 96;

  // Notifikasi row
  drawBellIcon(ctx, 64, curY, t.sub);
  ctx.font = '400 30px "InterReg", sans-serif';
  ctx.fillStyle = t.text;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("Notifikasi", 136, curY);

  curY += 108;

  // Saluran publik row
  drawPublicIcon(ctx, 64, curY + 12, t.sub);
  ctx.font = '400 30px "InterReg", sans-serif';
  ctx.fillStyle = t.text;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText("Saluran publik", 136, curY - 12);

  ctx.font = '400 25px "InterReg", sans-serif';
  ctx.fillStyle = t.sub;
  ctx.fillText("Konten yang Anda bagikan bisa dilihat", 136, curY + 28);

  drawAndroidNavBar(ctx, W, H, t);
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
  const cmd = String(command || m.command || "fakech").toLowerCase();
  const isLight = cmd.endsWith("2");
  const raw = String(text || m.text || "").trim();

  if (!raw) {
    return m.reply(
      `*FAKE CHANNEL INFO (ANDROID)*\n\n` +
      `Format:\n` +
      `${p}${cmd} Nama|Pengikut|Deskripsi|Tanggal|Dijangkau|PengikutBersih\n\n` +
      `Contoh:\n` +
      `${p}fakech @ITSME.CUYAy Official|12500|Info update bot terbaru|20/8/2026|45000|1200\n` +
      `${p}fakech2 @ITSME.CUYAy Official|12500|Info update bot terbaru|20/8/2026|45000|1200\n\n` +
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
    const png = await renderFakeChAndroid({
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
      { image: png, caption: `📢 *${name}*` },
      { quoted: m }
    );
    await m.react?.("✅").catch?.(() => {});
  } catch (err) {
    console.error("[fakech]", err);
    await m.react?.("❌").catch?.(() => {});
    return m.reply(`❌ Gagal membuat Fake Channel: ${err?.message || err}`);
  }
}

export { pluginConfig as config, handler };
export default { config: pluginConfig, handler };
