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
  name: "fakecallandro",
  alias: ["fcallandro", "fakecallandroid"],
  category: "maker",
  description: "Membuat gambar fake call WhatsApp versi Android",
  usage: ".fakecallandro Nama | Durasi",
  example: ".fakecallandro Sayang | 05:21",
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

async function renderAndroidFallback(avatarBuf, name, duration) {
  ensureFonts();
  const W = 720;
  const H = 1280;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");

  // Background WhatsApp dark call screen
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#0b141a");
  bg.addColorStop(0.5, "#111b21");
  bg.addColorStop(1, "#0b141a");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Status bar
  ctx.fillStyle = "#e9edef";
  ctx.font = '600 24px "InterBold", sans-serif';
  ctx.textAlign = "left";
  ctx.fillText("19:42", 42, 48);
  ctx.textAlign = "right";
  ctx.fillText("5G  88%", W - 42, 48);

  // Encrypted badge
  ctx.fillStyle = "#8696a0";
  ctx.font = '500 22px "InterReg", sans-serif';
  ctx.textAlign = "center";
  ctx.fillText("🔒 End-to-end encrypted", W / 2, 130);

  // Caller name & duration
  ctx.fillStyle = "#e9edef";
  ctx.font = '700 48px "InterBold", sans-serif';
  ctx.fillText(name.slice(0, 26), W / 2, 220);

  ctx.fillStyle = "#8696a0";
  ctx.font = '500 30px "InterReg", sans-serif';
  ctx.fillText(duration, W / 2, 275);

  // Circular Avatar
  const cx = W / 2;
  const cy = 600;
  const r = 165;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  if (avatarBuf) {
    try {
      const img = await loadImage(avatarBuf);
      const scale = Math.max((r * 2) / img.width, (r * 2) / img.height);
      const iw = img.width * scale;
      const ih = img.height * scale;
      ctx.drawImage(img, cx - iw / 2, cy - ih / 2, iw, ih);
    } catch {
      ctx.fillStyle = "#202c33";
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
  } else {
    ctx.fillStyle = "#202c33";
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
  ctx.restore();

  // Bottom Android WhatsApp Call Bar
  const barX = 48;
  const barY = 1045;
  const barW = W - 96;
  const barH = 150;
  ctx.fillStyle = "#1f2c34";
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, barH, 40);
  ctx.fill();

  const btns = [
    { icon: "⋯", bg: "#2a3942" },
    { icon: "🎥", bg: "#2a3942" },
    { icon: "🔊", bg: "#2a3942" },
    { icon: "🎙️", bg: "#2a3942" },
    { icon: "📞", bg: "#f15c6d" },
  ];
  const step = barW / btns.length;
  btns.forEach((b, i) => {
    const bx = barX + step * i + step / 2;
    const by = barY + barH / 2;
    ctx.fillStyle = b.bg;
    ctx.beginPath();
    ctx.arc(bx, by, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = '600 32px "InterBold", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(b.icon, bx, by);
  });

  return canvas.toBuffer("image/jpeg", 92);
}

async function handler(m, { sock, text }) {
  ({ createCanvas, loadImage, GlobalFonts } = await getCanvas());
  const raw = String(text || "").trim();
  if (!raw) {
    return m.reply(
      `📱 *FAKE CALL ANDROID*\n\n` +
        `Format: *${m.prefix}fakecallandro Nama | Durasi*\n` +
        `Contoh:\n` +
        `• *${m.prefix}fakecallandro Sayang | 05:21*\n` +
        `• *${m.prefix}fakecallandro Elysia | Calling...*\n\n` +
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
        const res = await axios.post("https://my.izuka-api.xyz/api/canvas/fakecall-android", form, {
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
      outBuf = await renderAndroidFallback(avatarBuf, nama, durasi);
    }

    await sock.sendMessage(m.chat, { image: outBuf }, { quoted: m });
    await m.react("📞");
  } catch (err) {
    await m.react("❌");
    return m.reply(`❌ Gagal membuat Fake Call Android: ${err?.message || err}`);
  }
}

export { pluginConfig as config, handler };
