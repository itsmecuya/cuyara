/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { PDFDocument } from "pdf-lib";

const pluginConfig = {
  name: "mergepdf",
  alias: ["gabungpdf"],
  category: "tools",
  description: "Gabungkan beberapa file PDF menjadi satu dokumen utuh (100% lokal)",
  usage: ".mergepdf (reply/kirim PDF satu per satu, lalu ketik .mergepdf selesai)",
  example: ".mergepdf",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 3,
  energi: 1,
  isEnabled: true,
};

const sessions = new Map();
const SESSION_TTL = 15 * 60 * 1000;
const MAX_FILES = 15;
const MAX_FILE_BYTES = 20 * 1024 * 1024;
const MAX_SESSION_BYTES = 40 * 1024 * 1024;
const MAX_TOTAL_PAGES = 100;
const MAX_OUTPUT_BYTES = 50 * 1024 * 1024;

function cleanupSessions() {
  const now = Date.now();
  for (const [k, v] of sessions.entries()) {
    if (now - v.updatedAt > SESSION_TTL) sessions.delete(k);
  }
}

function isPdfTarget(obj) {
  if (!obj) return false;
  const mime = String(obj.mimetype || obj.msg?.mimetype || "").toLowerCase();
  const fname = String(obj.fileName || obj.msg?.fileName || "").toLowerCase();
  return mime.includes("pdf") || fname.endsWith(".pdf");
}

async function handler(m, { sock, args, prefix }) {
  cleanupSessions();
  const usedPrefix = prefix || ".";
  const key = `${m.chat}:${m.sender}`;
  const sub = String(args[0] || "").toLowerCase();

  if (sub === "batal" || sub === "reset" || sub === "clear") {
    sessions.delete(key);
    return m.reply("🗑️ Antrean gabung PDF dibatalkan.");
  }

  if (sub === "selesai" || sub === "done" || sub === "gabung") {
    const sess = sessions.get(key);
    if (!sess || sess.files.length < 2) {
      return m.reply(
        `✦ 「 📄 *MERGE PDF* 」\n\n✧ Minimal butuh *2 file PDF* untuk digabung.\n✧ Saat ini tersimpan: *${sess?.files?.length || 0}* file.\n✧ Reply file PDF dengan *${usedPrefix}mergepdf* untuk menambahkan.`,
      );
    }

    await m.react("⏳").catch(() => {});
    try {
      const merged = await PDFDocument.create();
      let totalPages = 0;

      for (const item of sess.files) {
        const srcDoc = await PDFDocument.load(item.buffer, { ignoreEncryption: true });
        const copied = await merged.copyPages(srcDoc, srcDoc.getPageIndices());
        for (const page of copied) merged.addPage(page);
        totalPages += copied.length;
        if (totalPages > MAX_TOTAL_PAGES) throw new Error(`Dokumen gabungan melebihi batas ${MAX_TOTAL_PAGES} halaman`);
      }

      const outBytes = await merged.save();
      const outBuf = Buffer.from(outBytes);
      if (outBuf.length > MAX_OUTPUT_BYTES) throw new Error("Hasil gabungan PDF melebihi batas 50 MB");
      const customName = args.slice(1).join("_").replace(/[^a-zA-Z0-9_-]/g, "");
      const fileName = `${customName || "merged-" + Date.now()}.pdf`;

      sessions.delete(key);

      await sock.sendMessage(
        m.chat,
        {
          document: outBuf,
          mimetype: "application/pdf",
          fileName,
          caption: `✅ *PDF BERHASIL DIGABUNG*\n\n• Total file: *${sess.files.length}*\n• Total halaman: *${totalPages}*\n• Ukuran: *${(outBuf.length / 1024).toFixed(1)} KB*`,
        },
        { quoted: m },
      );
      await m.react("✅").catch(() => {});
    } catch (err) {
      await m.react("❌").catch(() => {});
      return m.reply(`❌ Gagal menggabungkan PDF: ${err?.message || err}`);
    }
    return;
  }

  const target = isPdfTarget(m) ? m : isPdfTarget(m.quoted) ? m.quoted : null;
  if (!target) {
    const count = sessions.get(key)?.files?.length || 0;
    return m.reply(
      `✦ 「 📄 *MERGE PDF* 」\n\n` +
        `1. Kirim/reply file PDF pertama dengan *${usedPrefix}mergepdf*\n` +
        `2. Ulangi untuk PDF kedua, ketiga, dst (maks ${MAX_FILES} file)\n` +
        `3. Ketik *${usedPrefix}mergepdf selesai [nama_file]* untuk menggabungkan\n` +
        `4. Ketik *${usedPrefix}mergepdf batal* untuk reset\n\n` +
        `✧ Antrean kamu saat ini: *${count} file*`,
    );
  }

  await m.react("⏳").catch(() => {});
  try {
    const declaredPdfBytes = Number(target.msg?.fileLength ?? target.fileLength ?? target.msg?.fileSize ?? target.fileSize ?? 0);
    if (Number.isFinite(declaredPdfBytes) && declaredPdfBytes > MAX_FILE_BYTES) return m.reply("⚠️ Ukuran setiap PDF dibatasi maksimal 20 MB.");
    const buf = await target.download();
    if (!buf || !buf.length) {
      await m.react("❌").catch(() => {});
      return m.reply("❌ Gagal mengunduh file PDF.");
    }

    if (buf.length > MAX_FILE_BYTES) return m.reply("⚠️ Ukuran setiap PDF dibatasi maksimal 20 MB.");
    const sess = sessions.get(key) || { files: [], updatedAt: Date.now() };
    const sessionBytes = sess.files.reduce((sum, item) => sum + item.buffer.length, 0);
    if (sessionBytes + buf.length > MAX_SESSION_BYTES) return m.reply("⚠️ Total antrean PDF dibatasi maksimal 40 MB. Gabungkan atau batalkan antrean saat ini.");
    const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
    const pages = doc.getPageCount();
    if (sess.files.reduce((sum, item) => sum + item.pages, 0) + pages > MAX_TOTAL_PAGES) return m.reply(`⚠️ Total halaman per antrean dibatasi ${MAX_TOTAL_PAGES}.`);
    if (sess.files.length >= MAX_FILES) {
      return m.reply(`⚠️ Maksimal ${MAX_FILES} file PDF per sesi. Ketik *${usedPrefix}mergepdf selesai* sekarang.`);
    }

    const name = target.fileName || target.msg?.fileName || `dokumen-${sess.files.length + 1}.pdf`;
    sess.files.push({ name, buffer: buf, pages });
    sess.updatedAt = Date.now();
    sessions.set(key, sess);

    await m.react("✅").catch(() => {});
    return m.reply(
      `📄 *PDF Ditambahkan (#${sess.files.length})*\n\n` +
        `• Nama: ${name}\n` +
        `• Halaman: ${pages}\n\n` +
        (sess.files.length >= 2
          ? `✧ Kirim PDF lagi atau ketik *${usedPrefix}mergepdf selesai* untuk menggabungkan.`
          : `✧ Kirim minimal 1 file PDF lagi lalu ketik *${usedPrefix}mergepdf selesai*.`),
    );
  } catch (err) {
    await m.react("❌").catch(() => {});
    return m.reply(`❌ File PDF tidak valid atau rusak: ${err?.message || err}`);
  }
}

export { pluginConfig as config, handler };
export default { config: pluginConfig, handler };
