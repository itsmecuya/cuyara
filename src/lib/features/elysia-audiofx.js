/**
———–·「 Information 」·–———
✧ bot name: github.com/itsme-cuya
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { runFfmpeg } from "../system/ffmpeg-loader.js";
import { getRuntimeTempDir } from "../system/runtime-env.js";
import { randomBytes } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";


export async function runAudioEffect(m, sock, filterStr, label) {
  const q = m.quoted || m;
  const mime = String(q?.mimetype || q?.msg?.mimetype || "");
  if (!/audio|video/i.test(mime)) {
    return m.reply(`🎚️ Reply audio atau VN dengan \`${m.prefix}${m.command}\` untuk efek *${label}*!`);
  }
  await m.react?.("🎚️").catch(() => {});
  const id = randomBytes(5).toString("hex");
  const tempDir = getRuntimeTempDir("tmp");
  await fs.mkdir(tempDir, { recursive: true });
  const inPath = path.join(tempDir, `afx_in_${id}.mp3`);
  const outPath = path.join(tempDir, `afx_out_${id}.mp3`);
  try {
    const buf = await q.download?.();
    if (!buf?.length) throw new Error("Gagal mengunduh audio.");
    await fs.writeFile(inPath, buf);
    await runFfmpeg(["-y", "-i", inPath, "-vn", "-af", filterStr, "-b:a", "128k", outPath]);
    const out = await fs.readFile(outPath);
    await sock.sendMessage(m.chat, { audio: out, mimetype: "audio/mpeg", ptt: false }, { quoted: m });
    await m.react?.("✅").catch(() => {});
  } catch (err) {
    await m.react?.("❌").catch(() => {});
    await m.reply(`❌ Gagal memproses efek *${label}*: ${err.message}`);
  } finally {
    await fs.unlink(inPath).catch(() => {});
    await fs.unlink(outPath).catch(() => {});
  }
}
