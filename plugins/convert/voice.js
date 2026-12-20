/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import fs from 'fs'
import path from 'path'
import { runFfmpeg } from "../../src/lib/system/ffmpeg-loader.js"
import { getRuntimeTempDir } from "../../src/lib/system/runtime-env.js"

const pluginConfig = {
    name: "voice",
    alias: [],
    category: "convert",
    description: "voice (reply audio/video)",
    usage: ".voice (reply audio/video)",
    example: ".voice (reply audio/video)",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}


async function downloadFromMsg(m, sock) {
  const q = m.quoted || m
  const mime = q.mimetype || q.msg?.mimetype || q.message?.[q.type]?.mimetype || ''
  if (typeof q.download === 'function') {
    const buf = await q.download().catch(() => null)
    if (buf && buf.length) return { buffer: buf, mime, quoted: q }
  }
  if (typeof m.download === 'function' && q === m) {
    const buf = await m.download().catch(() => null)
    if (buf && buf.length) return { buffer: buf, mime, quoted: m }
  }
  if (sock?.downloadMediaMessage) {
    const buf = await sock.downloadMediaMessage(q).catch(() => null)
    if (buf && buf.length) return { buffer: buf, mime, quoted: q }
  }
  return null
}

async function convertToOpusWithWaveform(inputBuffer) {
  const tempRoot = getRuntimeTempDir('tmp')
  fs.mkdirSync(tempRoot, { recursive: true })
  const dir = fs.mkdtempSync(path.join(tempRoot, 'elysia-voice-'))
  const inPath = path.join(dir, 'in.media')
  const outPath = path.join(dir, 'out.ogg')
  try {
    fs.writeFileSync(inPath, inputBuffer)
    const result = await runFfmpeg([
      '-y', '-i', inPath,
      '-vn', '-c:a', 'libopus',
      '-b:a', '64k', '-vbr', 'on',
      outPath
    ], { timeoutMs: 120000 })
    if (result.code !== 0 || !fs.existsSync(outPath)) {
      throw new Error((result.stderr || '').split('\n').slice(-2).join(' ') || 'FFmpeg gagal mengonversi Voice Note.')
    }
    const audio = fs.readFileSync(outPath)
    const bars = 64
    const step = Math.max(1, Math.floor(audio.length / bars))
    const wf = new Uint8Array(bars)
    for (let i = 0; i < bars; i++) {
      let sum = 0
      for (let j = 0; j < Math.min(step, 32); j++) {
        sum += Math.abs((audio[i * step + j] || 128) - 128)
      }
      wf[i] = Math.min(100, Math.max(8, Math.round((sum / Math.min(step, 32)) * 1.4)))
    }
    return { audio, waveform: wf }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
}

async function handler(m, { conn, sock, usedPrefix = '.', command = 'voice' }) {
  const client = conn || sock
  const media = await downloadFromMsg(m, client)
  if (!media || !/(audio|video)\//i.test(media.mime || '')) {
    return m.reply(`🎤 Kirim atau reply audio/video dengan perintah *${usedPrefix + command}* untuk menjadikannya Voice Note bergelombang (Waveform).`)
  }

  await m.react('⏳')
  try {
    const { audio, waveform } = await convertToOpusWithWaveform(media.buffer)
    await client.sendMessage(
      m.chat,
      { audio, mimetype: 'audio/ogg; codecs=opus', ptt: true, waveform },
      { quoted: m }
    )
    await m.react('✅')
  } catch (e) {
    await m.react('❌')
    return m.reply(`❌ *Gagal memproses Voice Note:* ${e.message}`)
  }
}

export { pluginConfig as config, handler }
