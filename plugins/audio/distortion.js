/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { unlinkSync, readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs'
import { runFfmpeg } from '../../src/lib/system/ffmpeg-loader.js'
import { getRuntimeTempDir } from '../../src/lib/system/runtime-env.js'

const pluginConfig = {
    name: "distortion",
    alias: [],
    category: "audio",
    description: "distortion",
    usage: ".distortion",
    example: ".distortion",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 1,
    isEnabled: true
}

const { join } = (await import('path'))
async function handler(m, { conn, sock, usedPrefix, command, reply }) {
    const client = conn || sock
    try {
      let q = m.quoted ? m.quoted : m
      let mime = (q.msg || q).mimetype || q.mimetype || q.mediaType || (q.msg || q).mtype || q.mtype || ""
      if (q.mtype === "audioMessage" || q.msg?.audioMessage || q.message?.audioMessage) {
        mime = mime || "audio/mp4"
      }

      if (!/audio/.test(mime)) {
        return (reply || m.reply)(`*[INFO] Reply audio atau VN dengan perintah ${usedPrefix + command}*`)
      }

      let tmpDir = getRuntimeTempDir('tmp')
      if (!existsSync(tmpDir)) mkdirSync(tmpDir, { recursive: true })

      let getRandom = (ext) => `${Math.floor(Math.random() * 100000)}_${Date.now()}${ext}`
      let inputPath = join(tmpDir, getRandom(".mp3"))
      let outputPath = join(tmpDir, getRandom(".mp3"))

      let ownsInputPath = false
      let media = null
      if (typeof q.download === "function") {
        media = await q.download().catch(() => null)
      }
      if (!media && typeof m.quoted?.download === "function") {
        media = await m.quoted.download().catch(() => null)
      }

      if (typeof media === "string") {
        inputPath = media
      } else if (Buffer.isBuffer(media)) {
        writeFileSync(inputPath, media)
        ownsInputPath = true
      } else {
        return (reply || m.reply)("❌ Gagal mengunduh audio. Balas (reply) pesan audio atau VN!")
      }

      try {
        await runFfmpeg([
          "-hide_banner", "-loglevel", "error", "-y", "-i", inputPath,
          "-af", "acompressor=threshold=0.1:ratio=20:attack=1:release=10,acrusher=level_in=8:level_out=18:bits=8:mode=log:aa=1",
          outputPath,
        ], { timeoutMs: 120000 });
        const buff = readFileSync(outputPath);
        await client.sendMessage(m.chat, {
          audio: buff,
          mimetype: "audio/mpeg",
          ptt: false,
        }, { quoted: m });
      } catch (error) {
        console.error("[AUDIO EFFECT]", error);
        return (reply || m.reply)("❌ Gagal memproses efek audio!");
      } finally {
        try { if (ownsInputPath && existsSync(inputPath)) unlinkSync(inputPath); } catch {}
        try { if (existsSync(outputPath)) unlinkSync(outputPath); } catch {}
      }
    } catch (e) {
      console.error(e);
      (reply || m.reply)("❌ Terjadi kesalahan pada fitur audio effect.")
    }
  }

export { pluginConfig as config, handler }
