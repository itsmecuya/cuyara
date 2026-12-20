/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { processImageWithFfmpeg, probeImageWithFfmpeg } from "../../src/lib/system/image-processor.js";

const pluginConfig = {
  name: "stripmeta",
  alias: ["hapusmeta", "cleanexif"],
  category: "tools",
  description: "Hapus seluruh metadata EXIF/GPS/kamera dari foto demi privasi (100% lokal)",
  usage: ".stripmeta (reply/kirim foto atau dokumen gambar)",
  example: ".stripmeta",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 4,
  energi: 1,
  isEnabled: true,
};

function isImageDoc(obj) {
  if (!obj) return false;
  if (obj.isImage) return true;
  const mime = String(obj.mimetype || obj.msg?.mimetype || "").toLowerCase();
  return mime.startsWith("image/");
}

async function handler(m, { sock, prefix }) {
  const usedPrefix = prefix || ".";
  const target = isImageDoc(m) ? m : isImageDoc(m.quoted) ? m.quoted : null;

  if (!target) {
    return m.reply(
      `✦ 「 🛡️ *HAPUS METADATA (EXIF/GPS)* 」\n\n` +
        `Reply atau kirim foto/dokumen gambar dengan *${usedPrefix}stripmeta* untuk menghapus info kamera, GPS, dan metadata tersembunyi.`,
    );
  }

  await m.react("⏳").catch(() => {});
  try {
    const rawBuf = await target.download();
    if (!rawBuf || !rawBuf.length) {
      await m.react("❌").catch(() => {});
      return m.reply("❌ Gagal mengunduh gambar.");
    }

    const beforeMeta = await probeImageWithFfmpeg(rawBuf);
    // Re-encode tanpa metadata/chapter sumber agar EXIF/GPS/XMP tidak ikut diteruskan.
    const cleanBuf = await processImageWithFfmpeg(rawBuf, ["-q:v", "2"]);

    await sock.sendMessage(
      m.chat,
      {
        document: cleanBuf,
        mimetype: "image/jpeg",
        fileName: `clean_${Date.now()}.jpg`,
        caption:
          `🛡️ *METADATA FOTO DIBERSIHKAN*\n\n` +
          `• Resolusi: *${beforeMeta.width || "?"} × ${beforeMeta.height || "?"} px*\n` +
          `• Metadata awal: *Dibersihkan saat re-encode*\n` +
          `• Ukuran hasil: *${(cleanBuf.length / 1024).toFixed(1)} KB*`,
      },
      { quoted: m },
    );
    await m.react("✅").catch(() => {});
  } catch (err) {
    await m.react("❌").catch(() => {});
    return m.reply(`❌ Gagal membersihkan metadata: ${err?.message || err}`);
  }
}

export { pluginConfig as config, handler };
export default { config: pluginConfig, handler };
