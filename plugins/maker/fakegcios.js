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
import { getCanvas } from '../../src/lib/system/canvas-loader.js';
let createCanvas, loadImage, GlobalFonts;
import {
  resolveAnyLidToJid,
  isLid,
  isLidConverted,
  decodeAndNormalize,
} from "../../src/lib/core/lid.js";

const pluginConfig = {
  name: "fakegcios",
  alias: ["fakegcios2", "fgcios", "fgcios2", "fakegroupios", "fakegroupios2"],
  category: "maker",
  description:
    "Buat tampilan Fake Info Grup WA iOS dari grup ini (deteksi anggota & admin asli). .fakegcios = gelap, .fakegcios2 = terang",
  usage: ".fakegcios [Nama|Jumlah|Deskripsi] atau .fakegcios2 [Nama|Jumlah|Deskripsi]",
  example: ".fakegcios\n.fakegcios2 Elysia Club|99|Grup resmi Elysia",
  isOwner: false,
  isPremium: false,
  isGroup: true,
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
  const now = new Date();
  const wib = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  const hh = String(wib.getUTCHours()).padStart(2, "0");
  const mm = String(wib.getUTCMinutes()).padStart(2, "0");
  return `${hh}.${mm}`;
}

function formatIndoPhone(rawNum) {
  const d = String(rawNum || "").replace(/\D/g, "");
  if (!d) return "";
  if (d.startsWith("62") && d.length >= 10) {
    const rest = d.slice(2);
    return `+62 ${rest.slice(0, 3)}-${rest.slice(3, 7)}-${rest.slice(7)}`;
  }
  return `+${d}`;
}

function wrapText(ctx, text, maxWidth, maxLines = 2) {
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
      if (lines.length >= maxLines - 1) {
        const rest = [cur, ...words.slice(i + 1)].join(" ");
        let trimmed = rest;
        while (trimmed.length > 3 && ctx.measureText(trimmed + "…").width > maxWidth) {
          trimmed = trimmed.slice(0, -1);
        }
        lines.push(trimmed === rest ? rest : `${trimmed}…`);
        return lines;
      }
    }
  }
  lines.push(cur);
  return lines;
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawBackArrow(ctx, x, y, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3.2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(x + 10, y - 11);
  ctx.lineTo(x - 2, y);
  ctx.lineTo(x + 10, y + 11);
  ctx.stroke();
  ctx.restore();
}

function drawActionIcon(ctx, type, cx, cy, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.6;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (type === "call") {
    drawRoundedRect(ctx, cx - 14, cy - 9, 19, 18, 4);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + 6, cy - 3);
    ctx.lineTo(cx + 14, cy - 8);
    ctx.lineTo(cx + 14, cy + 8);
    ctx.lineTo(cx + 6, cy + 3);
    ctx.closePath();
    ctx.stroke();
  } else if (type === "status") {
    ctx.beginPath();
    ctx.arc(cx, cy, 11, 0.3, Math.PI * 1.6);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + 8, cy - 11);
    ctx.lineTo(cx + 8, cy - 3);
    ctx.moveTo(cx + 4, cy - 7);
    ctx.lineTo(cx + 12, cy - 7);
    ctx.stroke();
  } else if (type === "share") {
    ctx.beginPath();
    ctx.arc(cx - 8, cy, 3.2, 0, Math.PI * 2);
    ctx.arc(cx + 7, cy - 8, 3.2, 0, Math.PI * 2);
    ctx.arc(cx + 7, cy + 8, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - 5, cy - 1.5);
    ctx.lineTo(cx + 4, cy - 6.5);
    ctx.moveTo(cx - 5, cy + 1.5);
    ctx.lineTo(cx + 4, cy + 6.5);
    ctx.stroke();
  } else if (type === "search") {
    ctx.beginPath();
    ctx.arc(cx - 3, cy - 3, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + 4, cy + 4);
    ctx.lineTo(cx + 12, cy + 12);
    ctx.stroke();
  }
  ctx.restore();
}

function drawMetaAiRing(ctx, cx, cy, r) {
  ctx.save();
  const colors = ["#3b82f6", "#6366f1", "#8b5cf6", "#a855f7", "#ec4899", "#06b6d4"];
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI * 2 * i) / 6;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * (r * 0.45), cy + Math.sin(a) * (r * 0.45), r * 0.24, 0, Math.PI * 2);
    ctx.fillStyle = colors[i];
    ctx.fill();
  }
  ctx.restore();
}

function drawGroupDefaultIcon(ctx, cx, cy, r, light) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = light ? "#dfe3f5" : "#252642";
  ctx.fill();

  ctx.fillStyle = light ? "#7c84d6" : "#9aa0eb";
  // Belakang kanan
  ctx.beginPath();
  ctx.arc(cx + r * 0.22, cy - r * 0.14, r * 0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx + r * 0.22, cy + r * 0.42, r * 0.34, Math.PI * 1.05, Math.PI * 1.95);
  ctx.fill();

  // Depan tengah-kiri
  ctx.beginPath();
  ctx.arc(cx - r * 0.08, cy - r * 0.16, r * 0.21, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx - r * 0.08, cy + r * 0.46, r * 0.40, Math.PI * 1.05, Math.PI * 1.95);
  ctx.fill();
  ctx.restore();
}

function drawAvatarCircle(ctx, cx, cy, r, img, fallbackColor = "#3a3a3c", initial = "A") {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  if (img) {
    const scale = Math.max((r * 2) / img.width, (r * 2) / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
  } else {
    ctx.fillStyle = fallbackColor;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.fillStyle = "#ffffff";
    ctx.font = `700 ${Math.round(r * 0.84)}px "InterBold", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(initial || "A").slice(0, 2).toUpperCase(), cx, cy + 2);
  }
  ctx.restore();
}

async function fetchImageSafe(url) {
  if (!url) return null;
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(4500) });
    if (!r.ok) return null;
    const buf = Buffer.from(await r.arrayBuffer());
    return buf.length > 100 ? await loadImage(buf) : null;
  } catch {
    return null;
  }
}

async function renderFakeGcIos({
  light = false,
  groupName,
  memberCount,
  description,
  hasCustomDesc,
  groupAvatarImg,
  members = [],
}) {
  ensureFonts();

  const T = light
    ? {
        bg: "#f2f2f7",
        card: "#ffffff",
        pill: "#e5e5ea",
        ink: "#000000",
        muted: "#6c6c70",
        divider: "#e5e5ea",
        green: "#16a34a",
        greenBg: "rgba(22, 163, 74, 0.13)",
        island: "#000000",
        islandBorder: "#1c1c1e",
        batStroke: "rgba(0,0,0,0.45)",
        homeBar: "rgba(0,0,0,0.8)",
      }
    : {
        bg: "#000000",
        card: "#1c1c1e",
        pill: "#1c1c1e",
        ink: "#ffffff",
        muted: "#8e8e93",
        divider: "#2c2c2e",
        green: "#25d366",
        greenBg: "rgba(37, 211, 102, 0.15)",
        island: "#0f0f12",
        islandBorder: "#1f1f24",
        batStroke: "rgba(255,255,255,0.55)",
        homeBar: "rgba(255,255,255,0.85)",
      };

  const W = 750;
  const shownMembers = members.slice(0, 6);
  const rowH = 84;
  const memberCardRows = 2 + shownMembers.length; // Tambah anggota + Daftar kontak + real members
  const baseTopH = 668;
  const H = Math.max(1340, baseTopH + memberCardRows * rowH + 115);

  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = T.bg;
  ctx.fillRect(0, 0, W, H);

  // ===== 1. iOS STATUS BAR =====
  const timeStr = getWibTime();
  ctx.fillStyle = T.ink;
  ctx.font = '700 26px "InterBold", sans-serif';
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(timeStr, 46, 40);

  // Dynamic Island
  ctx.fillStyle = T.island;
  drawRoundedRect(ctx, W / 2 - 92, 16, 184, 46, 23);
  ctx.fill();
  ctx.strokeStyle = T.islandBorder;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Sinyal, 5G, Baterai
  const sigX = W - 186;
  for (let i = 0; i < 4; i++) {
    const bh = 8 + i * 4.5;
    ctx.fillStyle = T.ink;
    drawRoundedRect(ctx, sigX + i * 7, 48 - bh, 4.5, bh, 1.5);
    ctx.fill();
  }
  ctx.font = '700 20px "InterBold", sans-serif';
  ctx.fillText("5G", sigX + 36, 41);

  const batX = W - 96;
  ctx.strokeStyle = T.batStroke;
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, batX, 28, 44, 22, 6);
  ctx.stroke();
  ctx.fillStyle = "#30d158";
  drawRoundedRect(ctx, batX + 3.5, 31.5, 31, 15, 3.5);
  ctx.fill();
  ctx.fillStyle = T.batStroke;
  drawRoundedRect(ctx, batX + 46, 35, 3.5, 8, 1.5);
  ctx.fill();

  // ===== 2. NAV BAR iOS =====
  drawBackArrow(ctx, 36, 108, T.green);
  ctx.fillStyle = T.ink;
  ctx.font = '700 27px "InterBold", sans-serif';
  ctx.textAlign = "center";
  ctx.fillText("Info grup", W / 2, 108);

  ctx.fillStyle = T.green;
  ctx.font = '400 26px "InterReg", sans-serif';
  ctx.textAlign = "right";
  ctx.fillText("Edit", W - 34, 108);

  // ===== 3. GROUP HERO =====
  if (groupAvatarImg) {
    drawAvatarCircle(ctx, W / 2, 234, 84, groupAvatarImg);
  } else {
    drawGroupDefaultIcon(ctx, W / 2, 234, 84, light);
  }

  ctx.fillStyle = T.ink;
  ctx.font = '700 37px "InterBold", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const dispName = groupName.length > 28 ? groupName.slice(0, 27) + "…" : groupName;
  ctx.fillText(dispName, W / 2, 356);

  ctx.fillStyle = T.muted;
  ctx.font = '400 24px "InterReg", sans-serif';
  ctx.fillText(`Grup · ${memberCount.toLocaleString("id-ID")} anggota`, W / 2, 396);

  // Deskripsi / Tambah deskripsi grup
  if (hasCustomDesc && description) {
    ctx.fillStyle = T.muted;
    ctx.font = '400 22px "InterReg", sans-serif';
    const dLines = wrapText(ctx, description, W - 96, 2);
    dLines.forEach((ln, idx) => {
      ctx.fillText(ln, W / 2, 434 + idx * 27);
    });
  } else {
    ctx.fillStyle = T.green;
    ctx.font = '700 24px "InterBold", sans-serif';
    ctx.fillText("Tambah deskripsi grup", W / 2, 442);
  }

  // ===== 4. 4 TOMBOL AKSI CEPAT =====
  const actions = [
    { key: "call", label: "Telepon" },
    { key: "status", label: "Status" },
    { key: "share", label: "Bagikan" },
    { key: "search", label: "Cari" },
  ];
  const padX = 28;
  const gap = 14;
  const actW = (W - padX * 2 - gap * 3) / 4;
  const actY = 486;
  const actH = 92;

  actions.forEach((act, idx) => {
    const ax = padX + idx * (actW + gap);
    ctx.fillStyle = T.card;
    drawRoundedRect(ctx, ax, actY, actW, actH, 18);
    ctx.fill();

    drawActionIcon(ctx, act.key, ax + actW / 2, actY + 35, T.green);

    ctx.fillStyle = T.ink;
    ctx.font = '400 20px "InterReg", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText(act.label, ax + actW / 2, actY + 70);
  });

  // ===== 5. TAB BAR (Anggota | Media | Pengaturan) =====
  const tabY = 616;
  const tabs = ["Anggota", "Media", "Pengaturan"];
  const tabXs = [W * 0.25, W * 0.5, W * 0.75];
  tabs.forEach((label, idx) => {
    ctx.fillStyle = idx === 0 ? T.ink : T.muted;
    ctx.font = idx === 0 ? '700 23px "InterBold", sans-serif' : '400 23px "InterReg", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText(label, tabXs[idx], tabY);
    if (idx === 0) {
      ctx.fillStyle = T.green;
      drawRoundedRect(ctx, tabXs[0] - 48, tabY + 20, 96, 4, 2);
      ctx.fill();
    }
  });

  ctx.strokeStyle = T.divider;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, tabY + 26);
  ctx.lineTo(W, tabY + 26);
  ctx.stroke();

  // ===== 6. HEADER JUMLAH ANGGOTA + KARTU ANGGOTA =====
  const hdrY = tabY + 62;
  ctx.fillStyle = T.muted;
  ctx.font = '700 22px "InterBold", sans-serif';
  ctx.textAlign = "left";
  ctx.fillText(`${memberCount.toLocaleString("id-ID")} anggota`, padX + 6, hdrY);
  drawActionIcon(ctx, "search", W - padX - 18, hdrY, T.muted);

  const cardY = hdrY + 28;
  const cardH = memberCardRows * rowH;

  ctx.fillStyle = T.card;
  drawRoundedRect(ctx, padX, cardY, W - padX * 2, cardH, 18);
  ctx.fill();

  const specialRows = [
    { kind: "add", title: "Tambah anggota" },
    { kind: "contacts", title: "Tambah anggota ke daftar kontak" },
  ];

  const allRows = [
    ...specialRows,
    ...shownMembers.map((mem) => ({ kind: "member", ...mem })),
  ];

  const avatarPalette = ["#2563eb", "#7c3aed", "#db2777", "#059669", "#d97706", "#0891b2"];

  allRows.forEach((row, idx) => {
    const cy = cardY + idx * rowH + rowH / 2;
    const ax = padX + 46;

    if (row.kind === "add" || row.kind === "contacts") {
      ctx.fillStyle = T.green;
      ctx.beginPath();
      ctx.arc(ax, cy, 24, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = light ? "#ffffff" : "#0b141a";
      ctx.lineWidth = 2.6;
      ctx.lineCap = "round";
      if (row.kind === "add") {
        ctx.beginPath();
        ctx.arc(ax - 3, cy - 5, 5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(ax - 3, cy + 11, 9, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(ax + 9, cy - 4);
        ctx.lineTo(ax + 9, cy + 5);
        ctx.moveTo(ax + 4.5, cy + 0.5);
        ctx.lineTo(ax + 13.5, cy + 0.5);
        ctx.stroke();
      } else {
        drawRoundedRect(ctx, ax - 11, cy - 8, 22, 16, 3);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(ax - 2, cy - 3);
        ctx.lineTo(ax + 7, cy - 3);
        ctx.moveTo(ax - 2, cy + 3);
        ctx.lineTo(ax + 5, cy + 3);
        ctx.stroke();
      }

      ctx.fillStyle = T.ink;
      ctx.font = '400 24px "InterReg", sans-serif';
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(row.title, padX + 88, cy);
    } else {
      if (row.isMetaAi) {
        drawMetaAiRing(ctx, ax, cy, 24);
      } else {
        drawAvatarCircle(
          ctx,
          ax,
          cy,
          25,
          row.avatarImg,
          avatarPalette[idx % avatarPalette.length],
          row.initial,
        );
      }

      const hasSub = Boolean(row.sub);
      ctx.fillStyle = T.ink;
      ctx.font = '700 23px "InterBold", sans-serif';
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      const nameMax = row.isAdmin ? 19 : 25;
      const disp = row.name.length > nameMax ? row.name.slice(0, nameMax - 1) + "…" : row.name;
      ctx.fillText(disp, padX + 88, hasSub ? cy - 12 : cy);

      if (hasSub) {
        ctx.fillStyle = row.subGreen ? T.green : T.muted;
        ctx.font = '400 19px "InterReg", sans-serif';
        ctx.fillText(row.sub.slice(0, 32), padX + 88, cy + 15);
      }

      let rightEdge = W - padX - 20;
      if (row.isAdmin) {
        const bw = 116;
        ctx.fillStyle = T.greenBg;
        drawRoundedRect(ctx, rightEdge - bw, cy - 16, bw, 32, 8);
        ctx.fill();
        ctx.fillStyle = T.green;
        ctx.font = '700 17px "InterBold", sans-serif';
        ctx.textAlign = "center";
        ctx.fillText("Admin grup", rightEdge - bw / 2, cy);
        rightEdge -= bw + 12;
      }

      if (row.phoneLabel && !row.isSelf && !row.isMetaAi) {
        ctx.fillStyle = T.muted;
        ctx.font = '400 18px "InterReg", sans-serif';
        ctx.textAlign = "right";
        ctx.fillText(row.phoneLabel, rightEdge, cy);
      }
    }

    if (idx < allRows.length - 1) {
      ctx.strokeStyle = T.divider;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(padX + 88, cardY + (idx + 1) * rowH);
      ctx.lineTo(W - padX, cardY + (idx + 1) * rowH);
      ctx.stroke();
    }
  });

  // Footer "Lihat perubahan anggota"
  const footY = cardY + cardH + 40;
  ctx.fillStyle = T.green;
  ctx.font = '400 23px "InterReg", sans-serif';
  ctx.textAlign = "left";
  ctx.fillText("Lihat perubahan anggota", padX + 18, footY);

  // iOS Home Indicator
  ctx.fillStyle = T.homeBar;
  drawRoundedRect(ctx, W / 2 - 125, H - 22, 250, 8, 4);
  ctx.fill();

  return canvas.toBuffer("image/jpeg", 93);
}

async function handler(m, { sock, db, text, command, prefix }) {
  ({ createCanvas, loadImage, GlobalFonts } = await getCanvas());
  const p = prefix || ".";
  const cmd = String(command || m.command || "fakegcios").toLowerCase();
  const isLight = cmd.endsWith("2");

  await m.react("⏳").catch(() => {});
  try {
    const meta =
      (await sock.groupMetadata(m.chat).catch(() => null)) ||
      m.groupMetadata ||
      {};
    const participants = Array.isArray(meta.participants) ? meta.participants : [];

    const raw = String(text || "").trim();
    const parts = raw ? raw.split("|").map((s) => s.trim()) : [];

    const groupName = parts[0] || meta.subject || "Grup WhatsApp";
    const customCount = parseInt((parts[1] || "").replace(/[^\d]/g, ""), 10);
    const memberCount =
      Number.isFinite(customCount) && customCount > 0
        ? Math.min(99999, customCount)
        : participants.length || 1;

    const customDesc = parts.slice(2).join(" | ").trim();
    const realDesc = String(meta.desc || "").trim();
    const description = customDesc || realDesc;
    const hasCustomDesc = Boolean(description);

    // Ambil foto grup (reply/kirim foto > foto profil grup asli)
    let groupAvatarImg = null;
    if (m.isImage) {
      const b = await m.download().catch(() => null);
      if (b?.length) groupAvatarImg = await loadImage(b).catch(() => null);
    } else if (m.quoted?.isImage) {
      const b = await m.quoted.download().catch(() => null);
      if (b?.length) groupAvatarImg = await loadImage(b).catch(() => null);
    }
    if (!groupAvatarImg) {
      const gpUrl = await sock.profilePictureUrl(m.chat, "image").catch(() => null);
      groupAvatarImg = await fetchImageSafe(gpUrl);
    }

    // Susun daftar anggota & admin asli dari grup
    const contacts = db?.setting?.("contacts") || {};
    const storeContacts = sock?.store?.contacts || {};
    const senderNum = String(m.sender || "").split("@")[0].split(":")[0];
    const botNum = String(sock.user?.id || "").split("@")[0].split(":")[0];

    const normalized = participants.map((pt) => {
      const rawId = pt.id || "";
      const isMetaAi = rawId === "867051314767696@bot" || rawId.endsWith("@bot");
      const isAdmin = Boolean(pt.admin === "admin" || pt.admin === "superadmin");

      let pnJid = "";
      if (pt.phoneNumber && !isLid(pt.phoneNumber) && !isLidConverted(pt.phoneNumber)) {
        pnJid = decodeAndNormalize(pt.phoneNumber);
      } else if (!isLid(rawId) && !isLidConverted(rawId)) {
        pnJid = decodeAndNormalize(rawId);
      } else {
        const res = resolveAnyLidToJid(rawId, participants);
        pnJid = res ? decodeAndNormalize(res) : rawId;
      }

      const num = String(pnJid || rawId).split("@")[0].split(":")[0];
      const isSelf = num === senderNum || rawId === m.sender;
      const isBot = num === botNum;

      const savedName =
        contacts[pnJid]?.name ||
        storeContacts[pnJid]?.notify ||
        storeContacts[pnJid]?.name ||
        storeContacts[rawId]?.notify ||
        "";

      let displayName = "";
      let sub = "";
      let subGreen = false;
      let phoneLabel = "";

      if (isMetaAi) {
        displayName = "Meta AI";
      } else if (isSelf) {
        displayName = "Anda";
        sub = "Tambah tag anggota";
        subGreen = true;
      } else if (savedName) {
        displayName = `~ ${savedName}`;
        phoneLabel = formatIndoPhone(num);
      } else if (isBot) {
        displayName = sock.user?.name || "CUYARA Assistant";
      } else {
        displayName = formatIndoPhone(num) || "~ Anggota";
      }

      return {
        rawId,
        pnJid: pnJid || rawId,
        isMetaAi,
        isAdmin,
        isSelf,
        name: displayName,
        sub,
        subGreen,
        phoneLabel,
        initial: displayName.replace(/^~\s*/, "").slice(0, 1) || "A",
      };
    });

    // Urutkan: Anda paling atas -> Admin grup -> Anggota biasa -> Meta AI paling bawah
    normalized.sort((a, b) => {
      if (a.isSelf !== b.isSelf) return a.isSelf ? -1 : 1;
      if (a.isMetaAi !== b.isMetaAi) return a.isMetaAi ? 1 : -1;
      if (a.isAdmin !== b.isAdmin) return a.isAdmin ? -1 : 1;
      return 0;
    });

    const topMembers = normalized.slice(0, 6);
    await Promise.all(
      topMembers.map(async (mem) => {
        if (mem.isMetaAi) return;
        const url =
          (await sock.profilePictureUrl(mem.pnJid, "image").catch(() => null)) ||
          (mem.rawId !== mem.pnJid
            ? await sock.profilePictureUrl(mem.rawId, "image").catch(() => null)
            : null);
        mem.avatarImg = await fetchImageSafe(url);
      }),
    );

    const outBuf = await renderFakeGcIos({
      light: isLight,
      groupName,
      memberCount,
      description,
      hasCustomDesc,
      groupAvatarImg,
      members: topMembers,
    });

    await sock.sendMessage(
      m.chat,
      {
        image: outBuf,
        caption:
          `📱 *FAKE INFO GRUP iOS (${isLight ? "TERANG" : "GELAP"})*\n` +
          `• Grup: *${groupName}*\n` +
          `• Anggota: *${memberCount.toLocaleString("id-ID")}*\n` +
          `• Tema lain: \`${p}${isLight ? "fakegcios" : "fakegcios2"}\``,
      },
      { quoted: m },
    );
    await m.react("✅").catch(() => {});
  } catch (err) {
    console.error("[fakegcios]", err);
    await m.react("❌").catch(() => {});
    return m.reply(`❌ Gagal membuat fake grup iOS: ${err?.message || err}`);
  }
}

export { pluginConfig as config, handler };
export default { config: pluginConfig, handler };
