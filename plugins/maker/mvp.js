/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { ElysiaRuntime } from '../../src/lib/system/bridge.js'
import { getCanvas } from '../../src/lib/system/canvas-loader.js';
let createCanvas, loadImage;
import axios from "axios";

const te = ElysiaRuntime.te;

  const pluginConfig = {
    name: "mvp",
    alias: ["sertifikatmvp", "mvp"],
    category: "maker",
    description: "Buat sertifikat MVP",
    usage: ".mvp <nama>",
    example: ".mvp Fauzan",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 2,
    isEnabled: true,
  };

  async function handler(m, { sock }) {
  ({ createCanvas, loadImage } = await getCanvas());
    const text = m.text?.trim();

    if (!text) {
      return m.reply(`⚠️ Harap masukkan nama!\nContoh: \`${m.prefix}${m.command} Fauzan\``);
    }

    if (text.length > 20) {
      return m.reply("⚠️ Nama terlalu panjang! Maksimal 20 karakter.");
    }

    await m.react("🕕");

    try {
      const backgroundUrl = "https://raw.githubusercontent.com/kayzzaoshi-code/Uploader/main/file_1772230577235.jpeg";

      const response = await axios.get(backgroundUrl, { responseType: 'arraybuffer' });
      const bg = await loadImage(Buffer.from(response.data));

      const canvas = createCanvas(bg.width, bg.height);
      const ctx = canvas.getContext("2d");

      ctx.drawImage(bg, 0, 0, canvas.width, canvas.height);

      ctx.font = "bold 32px sans-serif";
      ctx.fillStyle = "#918A81";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      ctx.fillText(text, 640, 530);

      const buffer = await canvas.encode("png");

      await sock.sendMessage(m.chat, {
        image: buffer,
        caption: "🎉 Ini dia sertifikat MVP kamu!"
      }, { quoted: m });

      await m.react("✅");
    } catch (error) { await m.react("☢");
      m.reply(te(m.prefix, m.command, m.pushName));
    }
  }

export { pluginConfig as config, handler }
