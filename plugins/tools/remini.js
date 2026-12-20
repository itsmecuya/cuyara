/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { ElysiaRuntime } from '../../src/lib/system/bridge.js'

const pluginConfig = {
    name: "remini",
    alias: ["hdvideo"],
    category: "tools",
    description: "hdvideo",
    usage: ".hdvideo",
    example: ".hdvideo",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 1,
    isEnabled: true
}

import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { runFfmpeg as runFfmpegNative } from '../../src/lib/system/ffmpeg-loader.js'
import { getRuntimeTempDir } from '../../src/lib/system/runtime-env.js'

  const MAX_BYTES = 50 * 1024 * 1024
  const MAX_SECONDS = 60
  const MAX_LONG_SIDE = 1920
  const FFMPEG_TIMEOUT = 8 * 60 * 1000
  const DOC_THRESHOLD = 45 * 1024 * 1024

  let busy = false

  const formatBytes = (bytes) => {
    if (!bytes) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB']
    const i = Math.min(sizes.length - 1, Math.floor(Math.log(bytes) / Math.log(k)))
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`
  }

  const formatDuration = (seconds) => {
    const s = Math.max(0, Math.round(seconds || 0))
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
  }

  const parseFps = (rate) => {
    const mt = String(rate || '').match(/^(\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/)
    if (!mt || !Number(mt[2])) return null
    const v = Number(mt[1]) / Number(mt[2])
    return v > 0 ? Math.round(v * 100) / 100 : null
  }

  const probe = async (file) => {
    let diagnostic = "";
    try {
      const result = await runFfmpeg([
        "-hide_banner", "-i", file, "-t", "0.001", "-f", "null", "-"
      ], { timeoutMs: 60000, maxBuffer: 10 * 1024 * 1024 });
      diagnostic = String(result.stderr || result.stdout || "");
    } catch (error) {
      diagnostic = String(error?.stderr || error?.message || "");
      if (!/Duration:|Video:/.test(diagnostic)) throw error;
    }

    const durationMatch = diagnostic.match(/Duration:\\s*(\\d+):(\\d+):(\\d+(?:\\.\\d+)?)/);
    const videoMatch = diagnostic.match(/Video:[^\\n]*?(\\d{2,5})x(\\d{2,5})/);
    if (!videoMatch) throw new Error("Video tidak terbaca (tidak ada stream video).");

    const fpsMatch = diagnostic.match(/(?:,|\\s)(\\d+(?:\\.\\d+)?)\\s*fps\\b/i)
      || diagnostic.match(/(?:,|\\s)(\\d+(?:\\.\\d+)?)\\s*tbr\\b/i);
    const duration = durationMatch
      ? Number(durationMatch[1]) * 3600 + Number(durationMatch[2]) * 60 + Number(durationMatch[3])
      : 0;

    return {
      width: Number(videoMatch[1]),
      height: Number(videoMatch[2]),
      fps: fpsMatch ? Number(fpsMatch[1]) : null,
      duration,
      audio: /Audio:/i.test(diagnostic)
    };
  }

  const targetSize = (w, h) => {
    const long = Math.max(w, h)
    const scale = Math.min(2, MAX_LONG_SIDE / long)
    if (scale <= 1) return { w, h, scaled: false }
    const even = n => Math.max(2, Math.round(n / 2) * 2)
    return { w: even(w * scale), h: even(h * scale), scaled: true }
  }

  const runFfmpeg = (input, output, filter, hasAudio) => runFfmpegNative([
    '-y', '-hide_banner', '-nostdin',
    '-loglevel', 'error',
    '-i', input,
    '-vf', filter,
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p',
    ...(hasAudio ? ['-c:a', 'aac', '-b:a', '128k'] : ['-an']),
    '-movflags', '+faststart',
    output
  ], { maxBuffer: 10 * 1024 * 1024, timeoutMs: FFMPEG_TIMEOUT })

  async function handler(m, { sock, conn, usedPrefix, command, reply }) {
    const client = sock || conn
    const q = m.quoted ? m.quoted : m
    const mime = (q.msg || q).mimetype || q.mtype || ''

    if (!/video|gif/.test(mime)) {
      return reply(
        `🎞️ *HD VIDEO*\n\n` +
        `Balas atau kirim video dengan caption:\n` +
        `• \`${usedPrefix + command}\`\n\n` +
        `Video diperbesar sampai 2x (maks Full HD), dipertajam, dikurangi noise, dan warnanya dibuat lebih hidup.\n\n` +
        `_Batas: ${formatBytes(MAX_BYTES)}, durasi ${MAX_SECONDS} detik. Ini filter ffmpeg, bukan AI, jadi hasil terbaik muncul di video yang resolusinya kecil atau agak buram._`
      )
    }

    if (busy) return reply('⏳ Masih ada video lain yang diproses. Coba lagi sebentar ya.')
    busy = true

    const id = `${Date.now()}_${crypto.randomBytes(4).toString('hex')}`
    const tempDir = getRuntimeTempDir('tmp')
    fs.mkdirSync(tempDir, { recursive: true })
    const tmpIn = path.join(tempDir, `hdv_in_${id}.mp4`)
    const tmpOut = path.join(tempDir, `hdv_out_${id}.mp4`)
    const started = Date.now()

    try {
      let media
      if (typeof q.download === 'function') media = await q.download()
      else if (typeof client?.downloadMediaMessage === 'function') media = await client.downloadMediaMessage(q)

      if (!media || !Buffer.isBuffer(media)) {
        return reply('❌ Gagal mengunduh video. Pastikan video bisa diputar.')
      }
      if (media.length > MAX_BYTES) {
        return reply(`❌ Video terlalu besar (${formatBytes(media.length)}). Maksimal ${formatBytes(MAX_BYTES)}.`)
      }

      await fs.promises.writeFile(tmpIn, media)

      let meta
      try {
        meta = await probe(tmpIn)
      } catch (e) {
        if (e?.code === 'ENOENT') return reply('❌ Native FFmpeg belum tersedia di runtime bot.')
        throw e
      }

      if (meta.duration > MAX_SECONDS) {
        return reply(`❌ Durasi video terlalu panjang (${formatDuration(meta.duration)}). Maksimal ${MAX_SECONDS} detik.`)
      }

      await reply(global.mess?.wait || '⏳ Memproses video, mohon tunggu...')

      const t = targetSize(meta.width, meta.height)
      const scale = t.scaled ? `scale=${t.w}:${t.h}:flags=lanczos,` : ''
      const chains = [
        `${scale}hqdn3d=1:0.8:6:6,unsharp=5:5:0.8:5:5:0.4,eq=contrast=1.06:saturation=1.10:brightness=0.02`,
        `${scale}unsharp=5:5:0.8:5:5:0.4`,
        t.scaled ? `scale=${t.w}:${t.h}:flags=bicubic` : 'null'
      ]

      let lastErr = null
      for (const [i, chain] of chains.entries()) {
        try {
          await runFfmpeg(tmpIn, tmpOut, chain, meta.audio)
          if (fs.existsSync(tmpOut) && fs.statSync(tmpOut).size > 1024) { lastErr = null; break }
          throw new Error('Hasil video kosong.')
        } catch (e) {
          lastErr = e
          console.warn(`[HDVIDEO] filter #${i + 1} gagal:`, String(e?.stderr || e?.message || e).slice(0, 200))
          await fs.promises.unlink(tmpOut).catch(() => null)
        }
      }
      if (lastErr) throw new Error('Semua filter ffmpeg gagal. Coba video lain.')

      const out = await probe(tmpOut)
      const outBuffer = await fs.promises.readFile(tmpOut)
      const took = ((Date.now() - started) / 1000).toFixed(1)

      const caption =
        `🎞️ *HD VIDEO*\n\n` +
        `• 📐 *Resolusi:* \`${meta.width}x${meta.height} ➔ ${out.width}x${out.height}\`\n` +
        `• ⏱️ *Durasi:* \`${formatDuration(out.duration)}\`${out.fps ? `  • 🎬 *FPS:* \`${out.fps}\`` : ''}\n` +
        `• 📦 *Ukuran:* \`${formatBytes(media.length)} ➔ ${formatBytes(outBuffer.length)}\`\n` +
        `• ⚙️ *Proses:* \`${took}s\`` +
        (t.scaled ? '' : `\n\n_Video sudah Full HD atau lebih, jadi hanya dipertajam tanpa diperbesar._`)

      if (outBuffer.length > DOC_THRESHOLD) {
        return await client.sendMessage(m.chat, {
          document: outBuffer,
          mimetype: 'video/mp4',
          fileName: `hd_${Date.now()}.mp4`,
          caption
        }, { quoted: m })
      }

      return await client.sendMessage(m.chat, { video: outBuffer, mimetype: 'video/mp4', caption }, { quoted: m })
    } catch (err) {
      console.error('[HDVIDEO ERROR]', err)
      return reply(`❌ Gagal memproses video: ${err?.message || err}`)
    } finally {
      busy = false
      await fs.promises.unlink(tmpIn).catch(() => null)
      await fs.promises.unlink(tmpOut).catch(() => null)
    }
  }

export { pluginConfig as config, handler }
