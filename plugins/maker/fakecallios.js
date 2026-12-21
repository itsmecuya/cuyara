/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import axios from "axios";
import FormData from "form-data";
import path from "path";
import fs from "fs";
import { getCanvas } from '../../src/lib/system/canvas-loader.js';
let createCanvas, loadImage, GlobalFonts;

const pluginConfig = {
  name: "fakecallios",
  alias: ["fcallios", "fakecalliphone"],
  category: "maker",
  description: "Membuat gambar fake call iPhone / iOS",
  usage: ".fakecallios Nama | Durasi",
  example: ".fakecallios Sayang | 12:30",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 8,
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

async function resolveAvatar(m, sock) {
  if (m.isImage) {
    try {
      const b = await m.download();
      if (b?.length) return b;
    } catch {}
  }
  if (m.quoted?.isImage) {
    try {
      const b = await m.quoted.download();
      if (b?.length) return b;
    } catch {}
  }
  const targetJid = m.mentionedJid?.[0] || m.quoted?.sender || m.sender;
  try {
    const ppUrl = await sock.profilePictureUrl(targetJid, "image");
    if (ppUrl) {
      const res = await axios.get(ppUrl, { responseType: "arraybuffer", timeout: 10000 });
      if (res.data?.byteLength > 500) return Buffer.from(res.data);
    }
  } catch {}
  try {
    const res = await axios.get("https://files.catbox.moe/nwvkbt.png", {
      responseType: "arraybuffer",
      timeout: 10000,
    });
    return Buffer.from(res.data);
  } catch {
    return null;
  }
}

async function renderIosFallback(avatarBuf, name, duration) {
  ensureFonts();
  const W = 720;
  const H = 1280;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");

  // iOS blurred-style gradient backdrop
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#1c1f2b");
  bg.addColorStop(0.5, "#2b2f3d");
  bg.addColorStop(1, "#14161f");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  if (avatarBuf) {
    try {
      const img = await loadImage(avatarBuf);
      ctx.save();
      ctx.globalAlpha = 0.25;
      const scale = Math.max(W / img.width, H / img.height);
      const iw = img.width * scale;
      const ih = img.height * scale;
      ctx.drawImage(img, (W - iw) / 2, (H - ih) / 2, iw, ih);
      ctx.restore();
      ctx.fillStyle = "rgba(15, 17, 25, 0.55)";
      ctx.fillRect(0, 0, W, H);
    } catch {}
  }

  // Dynamic Island pill
  ctx.fillStyle = "#000000";
  ctx.beginPath();
  ctx.roundRect(W / 2 - 90, 22, 180, 44, 22);
  ctx.fill();

  // Status bar
  ctx.fillStyle = "#ffffff";
  ctx.font = '600 24px "InterBold", sans-serif';
  ctx.textAlign = "left";
  ctx.fillText("19:42", 42, 52);
  ctx.textAlign = "right";
  ctx.fillText("5G  92%", W - 42, 52);

  // Small iOS Avatar
  const cx = W / 2;
  const cy = 190;
  const r = 68;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  if (avatarBuf) {
    try {
      const img = await loadImage(avatarBuf);
      const scale = Math.max((r * 2) / img.width, (r * 2) / img.height);
      ctx.drawImage(img, cx - (img.width * scale) / 2, cy - (img.height * scale) / 2, img.width * scale, img.height * scale);
    } catch {
      ctx.fillStyle = "#3a3f51";
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
  } else {
    ctx.fillStyle = "#3a3f51";
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
  ctx.restore();

  // Duration & Caller name (iOS 17+ style)
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.font = '500 28px "InterReg", sans-serif';
  ctx.textAlign = "center";
  ctx.fillText(duration, W / 2, 305);

  ctx.fillStyle = "#ffffff";
  ctx.font = '700 54px "InterBold", sans-serif';
  ctx.fillText(name.slice(0, 24), W / 2, 370);

  // 6 iOS translucent circular call buttons (2 rows x 3 cols)
  const grid = [
    { icon: "🔊", label: "Audio" },
    { icon: "🎥", label: "FaceTime" },
    { icon: "🔇", label: "Mute" },
    { icon: "➕", label: "Add" },
    { icon: "📞", label: "End", red: true },
    { icon: "⌨️", label: "Keypad" },
  ];

  const cols = [170, W / 2, W - 170];
  const rows = [860, 1055];
  grid.forEach((b, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const bx = cols[col];
    const by = rows[row];

    ctx.fillStyle = b.red ? "#ff3b30" : "rgba(255, 255, 255, 0.18)";
    ctx.beginPath();
    ctx.arc(bx, by, 58, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.font = '600 38px "InterBold", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(b.icon, bx, by);

    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.font = '500 22px "InterReg", sans-serif';
    ctx.textBaseline = "top";
    ctx.fillText(b.label, bx, by + 70);
  });

  // Home indicator
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.beginPath();
  ctx.roundRect(W / 2 - 120, H - 24, 240, 8, 4);
  ctx.fill();

  return canvas.toBuffer("image/jpeg", 92);
}

async function handler(m, { sock, text }) {
  ({ createCanvas, loadImage, GlobalFonts } = await getCanvas());
  const raw = String(text || "").trim();
  if (!raw) {
    return m.reply(
      `📱 *FAKE CALL iOS (iPhone)*\n\n` +
        `Format: *${m.prefix}fakecallios Nama | Durasi*\n` +
        `Contoh:\n` +
        `• *${m.prefix}fakecallios Sayang | 12:30*\n` +
        `• *${m.prefix}fakecallios Elysia | calling...*\n\n` +
        `_Tips: Reply/kirim foto untuk avatar penelepon, atau tag seseorang._`,
    );
  }

  const parts = raw.split("|").map((s) => s.trim());
  const nama = parts[0];
  const durasi = parts[1] || "00:15";
  if (!nama) return m.reply("❌ Nama penelepon tidak boleh kosong.");

  await m.react("🕕");
  try {
    const avatarBuf = await resolveAvatar(m, sock);
    let outBuf = null;

    // 1. Coba API canvas terlebih dahulu
    if (avatarBuf) {
      try {
        const form = new FormData();
        form.append("avatarUrl", avatarBuf, { filename: "avatar.jpg", contentType: "image/jpeg" });
        form.append("name", nama);
        form.append("duration", durasi);
        const res = await axios.post("https://my.izuka-api.xyz/api/canvas/fakecall-ios", form, {
          headers: form.getHeaders(),
          responseType: "arraybuffer",
          timeout: 12000,
        });
        const ctype = String(res.headers?.["content-type"] || "");
        if (ctype.startsWith("image/") && res.data?.byteLength > 2000) {
          outBuf = Buffer.from(res.data);
        }
      } catch {}
    }

    // 2. Fallback render lokal canvas jika API sedang down
    if (!outBuf) {
      outBuf = await renderIosFallback(avatarBuf, nama, durasi);
    }

    await sock.sendMessage(m.chat, { image: outBuf }, { quoted: m });
    await m.react("📞");
  } catch (err) {
    await m.react("❌");
    return m.reply(`❌ Gagal membuat Fake Call iOS: ${err?.message || err}`);
  }
}

export { pluginConfig as config, handler };
