/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { ElysiaRuntime } from '../../src/lib/system/bridge.js'
import { tryGetCanvas } from '../../src/lib/system/canvas-loader.js'
let createCanvas = null
let loadImage = null
async function ensureCanvas() {
  if (createCanvas) return
  const canvasModule = await tryGetCanvas()
  if (!canvasModule) throw new Error('Canvas native dependency tidak tersedia pada perangkat ini.')
  createCanvas = canvasModule.createCanvas; loadImage = canvasModule.loadImage
}
import { downloadMediaMessage, getContentType } from '@rexxhayanasi/elaina-baileys';

const te = ElysiaRuntime.te;

  const pluginConfig = {
    name: "darkness",
    alias: ["darkness", "drakness"],
    category: "maker",
    description: "Beri efek gelap pada gambar",
    usage: ".darkness [amount]",
    example: ".darkness 100 (sambil reply gambar)",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 2,
    isEnabled: true,
  };

  function applyDarkness(ctx, width, height, amount) {
    const img = ctx.getImageData(0, 0, width, height);

    for (let i = 0; i < img.data.length; i += 4) {
      img.data[i] = Math.max(0, img.data[i] - amount);
      img.data[i + 1] = Math.max(0, img.data[i + 1] - amount);
      img.data[i + 2] = Math.max(0, img.data[i + 2] - amount);
    }

    ctx.putImageData(img, 0, 0);
  }

  async function handler(m, { sock }) {
  await ensureCanvas()
    const amountStr = m.text?.trim() || "50";
    const amount = parseInt(amountStr, 10);

    if (isNaN(amount) || amount < 0 || amount > 255) {
      return m.reply("⚠️ Parameter amount harus angka antara 0 - 255.");
    }

    const msg = m.message;
    const isQuotedImage = m.quoted && (getContentType(m.quoted.message) === "imageMessage" || m.quoted.mtype === "imageMessage");
    const isImage = getContentType(msg) === "imageMessage" || m.mtype === "imageMessage";

    if (!isImage && !isQuotedImage) {
      return m.reply(`⚠️ Harap kirim atau balas gambar dengan caption \`${m.prefix}${m.command} ${amount}\``);
    }

    await m.react("🕕");

    try {
      const targetMsg = isQuotedImage ? m.quoted : m;
      const mediaData = await downloadMediaMessage(
        targetMsg,
        "buffer",
        {},
        { logger: console }
      );

      const img = await loadImage(mediaData);
      const canvas = createCanvas(img.width, img.height);
      const ctx = canvas.getContext("2d");

      ctx.drawImage(img, 0, 0);
      applyDarkness(ctx, canvas.width, canvas.height, amount);

      const buffer = await canvas.encode("png");

      await sock.sendMessage(m.chat, {
        image: buffer,
        caption: `🌙 Efek darkness diterapkan (amount: ${amount})`
      }, { quoted: m });

      await m.react("✅");
    } catch (error) { await m.react("☢");
      m.reply(te(m.prefix, m.command, m.pushName));
    }
  }

export { pluginConfig as config, handler }
