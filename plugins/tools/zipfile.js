/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import AdmZip from "adm-zip";
import mime from "mime-types";

const MAX_INPUT_BYTES = 20 * 1024 * 1024;
const MAX_ENTRY_BYTES = 20 * 1024 * 1024;
const MAX_TOTAL_UNCOMPRESSED_BYTES = 100 * 1024 * 1024;
const MAX_ENTRIES = 500;
const MAX_OUTPUT_BYTES = 25 * 1024 * 1024;

const pluginConfig = {
  name: "zipfile",
  alias: ["zip", "cekzip"],
  category: "tools",
  description: "Bungkus file jadi arsip ZIP atau cek & ekstrak isi file ZIP langsung di chat",
  usage: ".zip [nama] atau .cekzip [nomor_file] (reply file)",
  example: ".zip arsipku",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 4,
  energi: 1,
  isEnabled: true,
};

function fmtSize(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

async function handler(m, { sock, args, command, prefix }) {
  const usedPrefix = prefix || ".";
  const cmd = String(command || "zipfile").toLowerCase();
  const target = m.isMedia ? m : m.quoted?.isMedia ? m.quoted : null;

  if (!target) {
    return m.reply(
      `✦ 「 📦 *ZIP & CEK ZIP* 」\n\n` +
        `• Bungkus file ke ZIP: reply file/foto/video dengan *${usedPrefix}zip [nama]*\n` +
        `• Lihat isi ZIP: reply file .zip dengan *${usedPrefix}cekzip*\n` +
        `• Ekstrak 1 file dari ZIP: reply file .zip dengan *${usedPrefix}cekzip 1*`,
    );
  }

  const targetMime = String(target.mimetype || target.msg?.mimetype || "").toLowerCase();
  const targetName = String(target.fileName || target.msg?.fileName || "");
  const isZipFile = targetMime.includes("zip") || /\.zip$/i.test(targetName);

  await m.react("⏳").catch(() => {});
  try {
    const declaredBytes = Number(target.msg?.fileLength ?? target.fileLength ?? target.msg?.fileSize ?? target.fileSize ?? 0);
    if (Number.isFinite(declaredBytes) && declaredBytes > MAX_INPUT_BYTES) return m.reply("⚠️ File dibatasi maksimal 20 MB.");
    const buf = await target.download();
    if (!buf || !buf.length) {
      await m.react("❌").catch(() => {});
      return m.reply("❌ Gagal mengunduh file.");
    }

    if (buf.length > MAX_INPUT_BYTES) return m.reply("⚠️ File dibatasi maksimal 20 MB.");

    // Mode cek/ekstrak ZIP
    if (cmd === "cekzip" || (isZipFile && !args.length)) {
      if (!isZipFile) {
        await m.react("❌").catch(() => {});
        return m.reply("⚠️ File yang di-reply bukan file `.zip`.");
      }

      const zip = new AdmZip(buf);
      const entries = zip.getEntries().filter((e) => !e.isDirectory);
      if (entries.length > MAX_ENTRIES) throw new Error("Arsip melebihi batas " + MAX_ENTRIES + " file.");
      let declaredTotal = 0;
      for (const entry of entries) {
        const size = Number(entry.header?.size || 0);
        if (!Number.isSafeInteger(size) || size < 0 || size > MAX_ENTRY_BYTES) throw new Error("Ada file dalam ZIP yang melebihi batas 20 MB atau memiliki ukuran tidak valid.");
        declaredTotal += size;
        if (declaredTotal > MAX_TOTAL_UNCOMPRESSED_BYTES) throw new Error("Total hasil ekstraksi ZIP dibatasi maksimal 100 MB.");
      }
      if (!entries.length) {
        await m.react("❌").catch(() => {});
        return m.reply("⚠️ File ZIP ini kosong.");
      }

      const pickNum = parseInt(args[0], 10);
      if (pickNum >= 1 && pickNum <= entries.length) {
        const entry = entries[pickNum - 1];
        const data = entry.getData();
        if (!data || data.length > MAX_ENTRY_BYTES) throw new Error("Ukuran file hasil ekstraksi melewati batas 20 MB.");
        const name = String(entry.name || "file_" + pickNum).replace(/\\/g, "/").split("/").pop().replace(/[<>:"|?*]/g, "_") || "file_" + pickNum;
        const mt = mime.lookup(name) || "application/octet-stream";
        await sock.sendMessage(
          m.chat,
          {
            document: data,
            mimetype: mt,
            fileName: name,
            caption: `📂 *EKSTRAK ZIP (#${pickNum})*\n• File: *${entry.entryName}*\n• Ukuran: *${fmtSize(data.length)}*`,
          },
          { quoted: m },
        );
        await m.react("✅").catch(() => {});
        return;
      }

      const shown = entries.slice(0, 30);
      const lines = shown.map(
        (e, i) => `${i + 1}. \`${e.entryName}\` (${fmtSize(e.header?.size || 0)})`,
      );
      if (entries.length > 30) {
        lines.push(`... dan ${entries.length - 30} file lainnya`);
      }

      await m.react("✅").catch(() => {});
      return m.reply(
        `📦 *ISI ARSIP ZIP* (${entries.length} file)\n\n` +
          lines.join("\n") +
          `\n\n💡 Reply ZIP ini dengan *${usedPrefix}cekzip <nomor>* untuk mengambil filenya.`,
      );
    }

    // Mode bungkus file ke ZIP
    const ext = mime.extension(targetMime) || (target.isImage ? "jpg" : target.isVideo ? "mp4" : target.isAudio ? "mp3" : "bin");
    const innerName = (targetName || `file_${Date.now()}.${ext}`).replace(/\\/g, "/").split("/").pop().replace(/[<>:"|?*]/g, "_") || `file_${Date.now()}.${ext}`;
    const zipBase = (args.join("_").replace(/[^a-zA-Z0-9_-]/g, "") || innerName.replace(/\.[^.]+$/, "")).slice(0, 40);

    const zip = new AdmZip();
    zip.addFile(innerName, buf);
    const outBuf = zip.toBuffer();
    if (outBuf.length > MAX_OUTPUT_BYTES) throw new Error("Hasil ZIP melebihi batas 25 MB.");

    await sock.sendMessage(
      m.chat,
      {
        document: outBuf,
        mimetype: "application/zip",
        fileName: `${zipBase}.zip`,
        caption: `📦 *ARSIP ZIP DIBUAT*\n\n• Isi: *${innerName}*\n• Ukuran: *${fmtSize(outBuf.length)}*`,
      },
      { quoted: m },
    );
    await m.react("✅").catch(() => {});
  } catch (err) {
    await m.react("❌").catch(() => {});
    return m.reply(`❌ Gagal memproses ZIP: ${err?.message || err}`);
  }
}

export { pluginConfig as config, handler };
export default { config: pluginConfig, handler };
