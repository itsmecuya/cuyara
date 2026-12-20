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
import { createCanvas, GlobalFonts } from "@napi-rs/canvas";

const pluginConfig = {
  name: "patungan",
  alias: ["splitbill"],
  category: "tools",
  description: "Hitung patungan makan/nongkrong (bagi rata atau per orang + pajak) jadi struk gambar",
  usage: ".patungan <total> <jumlah_orang> [pajak%] atau .patungan Budi:45000, Ani:35000 +10%",
  example: ".patungan 240000 4 10%",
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

function parseAmount(str) {
  const clean = String(str || "")
    .toLowerCase()
    .replace(/rp\.?/g, "")
    .replace(/\s+/g, "");
  if (/^\d+(\.\d+)?k$/.test(clean)) return Math.round(parseFloat(clean) * 1000);
  if (/^\d+(\.\d+)?rb$/.test(clean)) return Math.round(parseFloat(clean) * 1000);
  if (/^\d+(\.\d+)?jt$/.test(clean)) return Math.round(parseFloat(clean) * 1000000);
  const digits = clean.replace(/[.,]/g, "");
  return /^\d+$/.test(digits) ? parseInt(digits, 10) : NaN;
}

function fmtRp(n) {
  return "Rp " + Math.round(n).toLocaleString("id-ID");
}

function renderReceipt({ title, rows, subtotal, taxPct, taxVal, grandTotal, note }) {
  ensureFonts();
  const W = 720;
  const rowH = 54;
  const H = 310 + rows.length * rowH + (taxPct > 0 ? 48 : 0);
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");

  // Latar krem kertas struk Retro Neobrutalism
  ctx.fillStyle = "#14111b";
  ctx.fillRect(0, 0, W, H);

  // Kartu struk utama
  const cx = 36, cy = 32, cw = W - 72, ch = H - 64;
  ctx.fillStyle = "#000";
  ctx.fillRect(cx + 8, cy + 8, cw, ch);
  ctx.fillStyle = "#fffbeb";
  ctx.fillRect(cx, cy, cw, ch);
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#000";
  ctx.strokeRect(cx, cy, cw, ch);

  // Header kuning
  ctx.fillStyle = "#facc15";
  ctx.fillRect(cx, cy, cw, 78);
  ctx.strokeRect(cx, cy, cw, 78);
  ctx.fillStyle = "#0b0b0f";
  ctx.font = '900 30px "InterExtraBold", sans-serif';
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(title, cx + 26, cy + 39);
  ctx.font = '800 16px ui-monospace, monospace';
  ctx.textAlign = "right";
  ctx.fillText("SPLIT BILL", cx + cw - 26, cy + 39);

  let y = cy + 106;
  rows.forEach((r, idx) => {
    if (idx % 2 === 0) {
      ctx.fillStyle = "#fef3c7";
      ctx.fillRect(cx + 20, y - 20, cw - 40, rowH - 8);
    }
    ctx.fillStyle = "#0b0b0f";
    ctx.font = '800 22px "InterExtraBold", sans-serif';
    ctx.textAlign = "left";
    ctx.fillText(r.label.slice(0, 22), cx + 34, y + 6);
    ctx.font = '900 22px ui-monospace, monospace';
    ctx.textAlign = "right";
    ctx.fillText(fmtRp(r.amount), cx + cw - 34, y + 6);
    y += rowH;
  });

  // Garis putus-putus
  ctx.save();
  ctx.setLineDash([8, 6]);
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#0b0b0f";
  ctx.beginPath();
  ctx.moveTo(cx + 24, y);
  ctx.lineTo(cx + cw - 24, y);
  ctx.stroke();
  ctx.restore();
  y += 30;

  if (taxPct > 0) {
    ctx.fillStyle = "#475569";
    ctx.font = '700 19px ui-monospace, monospace';
    ctx.textAlign = "left";
    ctx.fillText(`Subtotal`, cx + 30, y);
    ctx.textAlign = "right";
    ctx.fillText(fmtRp(subtotal), cx + cw - 30, y);
    y += 30;
    ctx.textAlign = "left";
    ctx.fillText(`Pajak / Service (${taxPct}%)`, cx + 30, y);
    ctx.textAlign = "right";
    ctx.fillText(fmtRp(taxVal), cx + cw - 30, y);
    y += 38;
  }

  // Kotak Grand Total hijau neon
  ctx.fillStyle = "#22c55e";
  ctx.fillRect(cx + 24, y - 16, cw - 48, 62);
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = "#000";
  ctx.strokeRect(cx + 24, y - 16, cw - 48, 62);
  ctx.fillStyle = "#0b0b0f";
  ctx.font = '900 24px "InterExtraBold", sans-serif';
  ctx.textAlign = "left";
  ctx.fillText("TOTAL TAGIHAN", cx + 42, y + 16);
  ctx.font = '900 26px ui-monospace, monospace';
  ctx.textAlign = "right";
  ctx.fillText(fmtRp(grandTotal), cx + cw - 42, y + 16);

  // Footer note
  ctx.fillStyle = "#64748b";
  ctx.font = '700 15px ui-monospace, monospace';
  ctx.textAlign = "center";
  ctx.fillText(note, W / 2, cy + ch - 22);

  return canvas.toBuffer("image/jpeg", 92);
}

async function handler(m, { sock, text, prefix }) {
  const usedPrefix = prefix || ".";
  const raw = String(text || "").trim();

  if (!raw) {
    return m.reply(
      `✦ 「 🧾 *HITUNG PATUNGAN (SPLIT BILL)* 」\n\n` +
        `1. *Bagi rata:*\n` +
        `   • \`${usedPrefix}patungan 240000 4\`\n` +
        `   • \`${usedPrefix}patungan 240k 4 10%\` (+pajak/service 10%)\n\n` +
        `2. *Beda pesanan per orang:*\n` +
        `   • \`${usedPrefix}patungan Budi:45k, Ani:35k, Dika:50k +10%\``,
    );
  }

  let taxPct = 0;
  let cleaned = raw;
  const taxMatch = cleaned.match(/(?:^|\s)\+?(\d+(?:\.\d+)?)%(?:\s|$)/);
  if (taxMatch) {
    taxPct = Math.max(0, Math.min(100, parseFloat(taxMatch[1])));
    cleaned = cleaned.replace(taxMatch[0], " ").trim();
  }

  await m.react("⏳").catch(() => {});
  try {
    let rows = [];
    let subtotal = 0;
    let title = "STRUK PATUNGAN";
    let note = "@ITSME.CUYA • LUNASIN YA BIAR BERKAH";

    if (cleaned.includes(":")) {
      // Mode per orang: Budi:45k, Ani:35k
      const parts = cleaned.split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean);
      const items = [];
      for (const p of parts) {
        const [name, amtStr] = p.split(":");
        const amt = parseAmount(amtStr);
        if (!name?.trim() || Number.isNaN(amt) || amt <= 0) continue;
        items.push({ name: name.trim(), base: amt });
      }
      if (!items.length) {
        await m.react("❌").catch(() => {});
        return m.reply(`⚠️ Format salah. Contoh: \`${usedPrefix}patungan Budi:45k, Ani:35k +10%\``);
      }
      subtotal = items.reduce((s, x) => s + x.base, 0);
      const mult = 1 + taxPct / 100;
      rows = items.map((x) => ({
        label: x.name,
        amount: Math.ceil((x.base * mult) / 100) * 100,
      }));
      note = `${items.length} ORANG • DIBULATKAN KE Rp 100 TERDEKAT`;
    } else {
      // Mode bagi rata: 240000 4
      const tokens = cleaned.split(/\s+/);
      const total = parseAmount(tokens[0]);
      const people = parseInt(tokens[1], 10);
      if (Number.isNaN(total) || total <= 0 || Number.isNaN(people) || people < 1 || people > 50) {
        await m.react("❌").catch(() => {});
        return m.reply(`⚠️ Format salah. Contoh: \`${usedPrefix}patungan 240000 4 10%\``);
      }
      subtotal = total;
      const grand = total * (1 + taxPct / 100);
      const perPerson = Math.ceil(grand / people / 100) * 100;
      rows = [
        { label: `Jumlah Orang`, amount: 0 },
        { label: `Bayar / Orang (${people}x)`, amount: perPerson },
      ];
      // Rapikan rows untuk bagi rata
      rows = [{ label: `Per Orang (÷ ${people})`, amount: perPerson }];
      note = `BAGI RATA ${people} ORANG • DIBULATKAN KE Rp 100`;
    }

    const taxVal = subtotal * (taxPct / 100);
    const grandTotal = subtotal + taxVal;

    const imgBuf = renderReceipt({
      title,
      rows,
      subtotal,
      taxPct,
      taxVal,
      grandTotal,
      note,
    });

    const summary = rows.map((r) => `• ${r.label}: *${fmtRp(r.amount)}*`).join("\n");
    await sock.sendMessage(
      m.chat,
      {
        image: imgBuf,
        caption: `🧾 *HASIL PATUNGAN*\n\n${summary}\n\n• Total Tagihan: *${fmtRp(grandTotal)}*${taxPct > 0 ? ` (termasuk ${taxPct}%)` : ""}`,
      },
      { quoted: m },
    );
    await m.react("✅").catch(() => {});
  } catch (err) {
    await m.react("❌").catch(() => {});
    return m.reply(`❌ Gagal menghitung patungan: ${err?.message || err}`);
  }
}

export { pluginConfig as config, handler };
export default { config: pluginConfig, handler };
