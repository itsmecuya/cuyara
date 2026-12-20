/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { processImageWithFfmpeg } from "../../src/lib/system/image-processor.js";

const pluginConfig = {
  name: "toimg",
  alias: ["stikertoimg", "s2img"],
  category: "sticker",
  description: "Ubah stiker menjadi gambar PNG",
  usage: ".toimg (reply sticker)",
  example: ".toimg",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 1,
  isEnabled: true,
};

async function handler(m, { sock, conn, usedPrefix = ".", command = "toimg" }) {
  const client = sock || conn;
  if (!m.quoted) {
    return m.reply(`Reply sticker dengan command *${usedPrefix + command}*`);
  }

  const q = m.quoted;
  const mime = String(q.mimetype || q.msg?.mimetype || q.message?.[q.type]?.mimetype || "");
  const isSticker = Boolean(q.isSticker || q.type === "stickerMessage" || /webp/i.test(mime));

  if (!isSticker) {
    return m.reply("Itu bukan sticker");
  }

  await m.react("⏳").catch(() => {});
  try {
    const media = await q.download();
    if (!media?.length) throw new Error("Gagal mengunduh stiker");

    const img = await processImageWithFfmpeg(media, ["-compression_level", "9"], { format: "png" });
    await client.sendMessage(m.chat, { image: img }, { quoted: m });
    await m.react("✅").catch(() => {});
  } catch (e) {
    console.error("[toimg]", e);
    await m.react("❌").catch(() => {});
    return m.reply("Gagal convert sticker ke image");
  }
}

export { pluginConfig as config, handler };
