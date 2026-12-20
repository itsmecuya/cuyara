/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import sharp from "sharp";

const pluginConfig = {
  name: "sensor",
  alias: ["blurimg", "pixelate"],
  category: "tools",
  description: "Blur atau pikselasi (sensor) foto sensitif secara instan (100% lokal)",
  usage: ".sensor [blur|pixel] [level 5-50] (reply/kirim foto)",
  example: ".sensor pixel",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 4,
  energi: 1,
  isEnabled: true,
};

async function handler(m, { sock, args, prefix }) {
  const usedPrefix = prefix || ".";
  const isImg = m.isImage || m.quoted?.isImage;

  if (!isImg) {
    return m.reply(
      `✦ 「 🫣 *SENSOR / BLUR FOTO* 」\n\n` +
        `Reply atau kirim foto:\n` +
        `• Blur halus: *${usedPrefix}sensor* atau *${usedPrefix}sensor blur 20*\n` +
        `• Sensor piksel/kotak: *${usedPrefix}sensor pixel* atau *${usedPrefix}sensor pixel 18*`,
    );
  }

  let mode = "blur";
  let level = 18;
  const a0 = String(args[0] || "").toLowerCase();
  const a1 = String(args[1] || "").toLowerCase();

  if (a0 === "pixel" || a0 === "piksel" || a0 === "kotak") {
    mode = "pixel";
    level = parseInt(a1, 10) || 18;
  } else if (a0 === "blur") {
    mode = "blur";
    level = parseInt(a1, 10) || 18;
  } else if (/^\d+$/.test(a0)) {
    level = parseInt(a0, 10);
  }
  level = Math.max(4, Math.min(50, level));

  await m.react("⏳").catch(() => {});
  try {
    const imgBuf = m.isImage ? await m.download() : await m.quoted.download();
    if (!imgBuf || !imgBuf.length) {
      await m.react("❌").catch(() => {});
      return m.reply("❌ Gagal mengunduh foto.");
    }

    const rotated = await sharp(imgBuf).rotate().toBuffer();
    const meta = await sharp(rotated).metadata();
    const W = meta.width || 800;
    const H = meta.height || 800;

    let outBuf;
    if (mode === "pixel") {
      const tinyW = Math.max(10, Math.round(W / level));
      const tinyH = Math.max(10, Math.round(H / level));
      const tiny = await sharp(rotated)
        .resize(tinyW, tinyH, { fit: "fill", kernel: sharp.kernel.nearest })
        .toBuffer();
      outBuf = await sharp(tiny)
        .resize(W, H, { fit: "fill", kernel: sharp.kernel.nearest })
        .jpeg({ quality: 90 })
        .toBuffer();
    } else {
      outBuf = await sharp(rotated)
        .blur(level)
        .jpeg({ quality: 90 })
        .toBuffer();
    }

    await sock.sendMessage(
      m.chat,
      {
        image: outBuf,
        caption: `🫣 *FOTO DISENSOR*\n• Mode: *${mode === "pixel" ? "Pixelate" : "Blur"}* (level ${level})`,
      },
      { quoted: m },
    );
    await m.react("✅").catch(() => {});
  } catch (err) {
    await m.react("❌").catch(() => {});
    return m.reply(`❌ Gagal menyensor foto: ${err?.message || err}`);
  }
}

export { pluginConfig as config, handler };
export default { config: pluginConfig, handler };
