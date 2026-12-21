/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { PDFDocument } from "pdf-lib";

const MAX_PDF_BYTES = 20 * 1024 * 1024;
const MAX_PDF_PAGES = 100;
const MAX_SELECTED_PAGES = 50;
const MAX_OUTPUT_BYTES = 20 * 1024 * 1024;

const pluginConfig = {
  name: "splitpdf",
  alias: ["pisahpdf", "potongpdf"],
  category: "tools",
  description: "Ambil halaman tertentu dari file PDF (misal 1-3 atau 1,3,5)",
  usage: ".splitpdf <halaman> (reply file PDF)",
  example: ".splitpdf 1-3",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 4,
  energi: 1,
  isEnabled: true,
};

function isPdfTarget(obj) {
  if (!obj) return false;
  const mime = String(obj.mimetype || obj.msg?.mimetype || "").toLowerCase();
  const fname = String(obj.fileName || obj.msg?.fileName || "").toLowerCase();
  return mime.includes("pdf") || fname.endsWith(".pdf");
}

function parsePageSpec(spec, maxPages) {
  const indices = [];
  const seen = new Set();
  const parts = String(spec || "").split(/[,\s]+/).filter(Boolean);
  for (const part of parts) {
    const range = part.match(/^(\d+)-(\d+)$/);
    if (range) {
      let a = parseInt(range[1], 10);
      let b = parseInt(range[2], 10);
      if (a > b) [a, b] = [b, a];
      for (let p = a; p <= b; p++) {
        if (p >= 1 && p <= maxPages && !seen.has(p - 1)) {
          seen.add(p - 1);
          indices.push(p - 1);
        }
      }
    } else if (/^\d+$/.test(part)) {
      const p = parseInt(part, 10);
      if (p >= 1 && p <= maxPages && !seen.has(p - 1)) {
        seen.add(p - 1);
        indices.push(p - 1);
      }
    }
  }
  return indices;
}

async function handler(m, { sock, text, prefix }) {
  const usedPrefix = prefix || ".";
  const target = isPdfTarget(m) ? m : isPdfTarget(m.quoted) ? m.quoted : null;
  const spec = String(text || "").trim();

  if (!target || !spec) {
    return m.reply(
      `✦ 「 ✂️ *SPLIT PDF* 」\n\n` +
        `Reply file PDF dengan rentang halaman yang ingin diambil:\n` +
        `• *${usedPrefix}splitpdf 1-3* (halaman 1 sampai 3)\n` +
        `• *${usedPrefix}splitpdf 1,4,6* (halaman 1, 4, dan 6)\n` +
        `• *${usedPrefix}splitpdf 2-4,8* (kombinasi)`,
    );
  }

  await m.react("⏳").catch(() => {});
  try {
    const declaredPdfBytes = Number(target.msg?.fileLength ?? target.fileLength ?? target.msg?.fileSize ?? target.fileSize ?? 0);
    if (Number.isFinite(declaredPdfBytes) && declaredPdfBytes > MAX_PDF_BYTES) throw new Error("Ukuran PDF melebihi batas 20 MB.");
    const buf = await target.download();
    if (!buf || !buf.length) {
      await m.react("❌").catch(() => {});
      return m.reply("❌ Gagal mengunduh file PDF.");
    }

    if (buf.length > MAX_PDF_BYTES) throw new Error("Ukuran PDF melebihi batas 20 MB.");
    const srcDoc = await PDFDocument.load(buf, { ignoreEncryption: true });
    const total = srcDoc.getPageCount();
    if (total > MAX_PDF_PAGES) throw new Error(`PDF melebihi batas ${MAX_PDF_PAGES} halaman.`);
    const indices = parsePageSpec(spec, total);

    if (indices.length > MAX_SELECTED_PAGES) throw new Error(`Maksimal ${MAX_SELECTED_PAGES} halaman dapat diekspor sekaligus.`);

    if (!indices.length) {
      await m.react("❌").catch(() => {});
      return m.reply(`⚠️ Rentang halaman tidak valid. Dokumen ini memiliki *${total} halaman* (1–${total}).`);
    }

    const outDoc = await PDFDocument.create();
    const copied = await outDoc.copyPages(srcDoc, indices);
    for (const page of copied) outDoc.addPage(page);

    const outBuf = Buffer.from(await outDoc.save());
    if (outBuf.length > MAX_OUTPUT_BYTES) throw new Error("Hasil PDF melebihi batas 20 MB.");
    const baseName = String(target.fileName || "dokumen").replace(/\.pdf$/i, "");
    const safeSpec = spec.replace(/[^0-9,-]/g, "").slice(0, 20) || "cut";

    await sock.sendMessage(
      m.chat,
      {
        document: outBuf,
        mimetype: "application/pdf",
        fileName: `${baseName}_hal_${safeSpec}.pdf`,
        caption: `✂️ *SPLIT PDF SELESAI*\n\n• Halaman diambil: *${indices.map((i) => i + 1).join(", ")}*\n• Total: *${indices.length} dari ${total} halaman*\n• Ukuran: *${(outBuf.length / 1024).toFixed(1)} KB*`,
      },
      { quoted: m },
    );
    await m.react("✅").catch(() => {});
  } catch (err) {
    await m.react("❌").catch(() => {});
    return m.reply(`❌ Gagal memotong PDF: ${err?.message || err}`);
  }
}

export { pluginConfig as config, handler };
export default { config: pluginConfig, handler };
