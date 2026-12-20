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
  name: "watermark",
  alias: ["wm"],
  category: "tools",
  description: "Tambahkan teks watermark transparan (pola diagonal atau pojok) ke foto",
  usage: ".watermark [pojok] <teks> (reply/kirim foto)",
  example: ".watermark @SURYA ALFARIZKY @ITSME.CUYA",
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

async function handler(m, { sock, text, prefix }) {
  const usedPrefix = prefix || ".";
  const isImg = m.isImage || m.quoted?.isImage;
  const rawText = String(text || "").trim();

  if (!isImg || !rawText) {
    return m.reply(
      `✦ 「 💧 *WATERMARK FOTO* 」\n\n` +
        `Reply atau kirim foto dengan teks watermark:\n` +
        `• Pola diagonal penuh: *${usedPrefix}watermark @tokoku*\n` +
        `• Mode pojok kanan bawah: *${usedPrefix}watermark pojok @tokoku*`,
    );
  }

  let mode = "tile";
  let wmText = rawText;
  if (/^pojok\s+/i.test(rawText)) {
    mode = "corner";
    wmText = rawText.replace(/^pojok\s+/i, "").trim();
  }
  wmText = wmText.slice(0, 48);

  await m.react("⏳").catch(() => {});
  try {
    ensureFonts();
    const imgBuf = m.isImage ? await m.download() : await m.quoted.download();
    if (!imgBuf || !imgBuf.length) {
      await m.react("❌").catch(() => {});
      return m.reply("❌ Gagal mengunduh foto.");
    }

    const img = await loadImage(imgBuf);
    const W = img.width;
    const H = img.height;
    const canvas = createCanvas(W, H);
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0, W, H);

    const baseSize = Math.max(20, Math.round(Math.min(W, H) * (mode === "corner" ? 0.045 : 0.055)));
    ctx.font = `800 ${baseSize}px "InterExtraBold", sans-serif`;

    if (mode === "corner") {
      const pad = Math.max(16, Math.round(Math.min(W, H) * 0.03));
      const tw = ctx.measureText(wmText).width;
      const boxW = tw + pad * 1.4;
      const boxH = baseSize + pad * 0.9;
      const bx = W - boxW - pad;
      const by = H - boxH - pad;

      ctx.save();
      ctx.fillStyle = "rgba(0, 0, 0, 0.48)";
      ctx.beginPath();
      ctx.roundRect(bx, by, boxW, boxH, 10);
      ctx.fill();

      ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(wmText, bx + boxW / 2, by + boxH / 2 + 1);
      ctx.restore();
    } else {
      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.rotate(-Math.PI / 6);
      const tw = ctx.measureText(wmText).width;
      const stepX = Math.max(tw + baseSize * 2.2, W * 0.32);
      const stepY = Math.max(baseSize * 3.4, H * 0.16);
      const diag = Math.hypot(W, H);

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = Math.max(2, Math.round(baseSize * 0.07));
      ctx.strokeStyle = "rgba(0, 0, 0, 0.24)";
      ctx.fillStyle = "rgba(255, 255, 255, 0.32)";

      for (let y = -diag; y <= diag; y += stepY) {
        const offset = (Math.round(y / stepY) % 2) * (stepX / 2);
        for (let x = -diag; x <= diag; x += stepX) {
          ctx.strokeText(wmText, x + offset, y);
          ctx.fillText(wmText, x + offset, y);
        }
      }
      ctx.restore();
    }

    const outBuf = canvas.toBuffer("image/jpeg", 92);
    await sock.sendMessage(
      m.chat,
      {
        image: outBuf,
        caption: `💧 *WATERMARK SELESAI*\n• Teks: *${wmText}*\n• Gaya: *${mode === "corner" ? "Pojok" : "Diagonal"}*`,
      },
      { quoted: m },
    );
    await m.react("✅").catch(() => {});
  } catch (err) {
    await m.react("❌").catch(() => {});
    return m.reply(`❌ Gagal menambahkan watermark: ${err?.message || err}`);
  }
}

export { pluginConfig as config, handler };
export default { config: pluginConfig, handler };
