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
  name: "cekmeta",
  alias: ["exif", "mediainfo"],
  category: "tools",
  description: "Cek detail metadata media (resolusi, format, EXIF, durasi, ukuran file)",
  usage: ".cekmeta (reply foto, video, audio, stiker, atau dokumen)",
  example: ".cekmeta",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 3,
  energi: 1,
  isEnabled: true,
};

function fmtSize(bytes) {
  if (!bytes) return "0 KB";
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

async function handler(m, { prefix }) {
  const usedPrefix = prefix || ".";
  const target = m.isMedia ? m : m.quoted?.isMedia ? m.quoted : null;

  if (!target) {
    return m.reply(
      `✦ 「 🔍 *CEK METADATA MEDIA* 」\n\nReply foto, video, audio, stiker, atau dokumen dengan *${usedPrefix}cekmeta*.`,
    );
  }

  await m.react("⏳").catch(() => {});
  try {
    const mime = target.mimetype || target.msg?.mimetype || "-";
    const fileName = target.fileName || target.msg?.fileName || "-";
    const seconds = target.seconds || target.msg?.seconds || 0;
    const isAnimated = Boolean(target.isAnimated || target.msg?.isAnimated);
    const ptt = Boolean(target.ptt || target.msg?.ptt);

    const buf = await target.download().catch(() => null);
    const size = buf?.length || Number(target.fileLength || target.msg?.fileLength || 0);

    const lines = [
      `🔍 *METADATA MEDIA*`,
      ``,
      `• Tipe: *${target.type || target.mtype || "-"}*`,
      `• MIME: \`${mime}\``,
      `• Ukuran: *${fmtSize(size)}* (${size.toLocaleString("id-ID")} byte)`,
    ];

    if (fileName && fileName !== "-") lines.push(`• Nama File: \`${fileName}\``);
    if (seconds > 0) lines.push(`• Durasi: *${seconds} detik*`);
    if (target.isAudio) lines.push(`• Voice Note (PTT): *${ptt ? "Ya" : "Tidak"}*`);
    if (target.isSticker) lines.push(`• Animasi: *${isAnimated ? "Ya" : "Tidak"}*`);

    if (buf?.length && (target.isImage || target.isSticker || /^image\//i.test(mime))) {
      try {
        const meta = await sharp(buf).metadata();
        lines.push(`• Format Asli: *${String(meta.format || "-").toUpperCase()}*`);
        lines.push(`• Resolusi: *${meta.width || "?"} × ${meta.height || "?"} px*`);
        lines.push(`• Ruang Warna: *${meta.space || "-"}* (${meta.channels || "?"} ch)`);
        lines.push(`• Alpha/Transparan: *${meta.hasAlpha ? "Ya" : "Tidak"}*`);
        if (meta.density) lines.push(`• DPI: *${meta.density}*`);
        if (meta.pages && meta.pages > 1) lines.push(`• Frame/Halaman: *${meta.pages}*`);
        lines.push(`• Data EXIF: *${meta.exif ? `Ada (${meta.exif.length} byte)` : "Tidak ada"}*`);
        lines.push(`• Profil ICC: *${meta.icc ? "Ada" : "Tidak ada"}*`);
        lines.push(`• Data XMP: *${meta.xmp ? "Ada" : "Tidak ada"}*`);
      } catch {}
    }

    await m.react("✅").catch(() => {});
    return m.reply(lines.join("\n"));
  } catch (err) {
    await m.react("❌").catch(() => {});
    return m.reply(`❌ Gagal membaca metadata: ${err?.message || err}`);
  }
}

export { pluginConfig as config, handler };
export default { config: pluginConfig, handler };
