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
import { runFfmpeg } from '../../src/lib/system/ffmpeg-loader.js'
import { getRuntimeTempDir } from '../../src/lib/system/runtime-env.js'

const pluginConfig = {
    name: "tomp3",
    alias: [],
    category: "convert",
    description: "Fitur convert tomp3",
    usage: ".tomp3",
    example: ".tomp3",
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

async function convertToMp3Buffer(inputBuffer) {
  const tempRoot = getRuntimeTempDir('tmp');
  fs.mkdirSync(tempRoot, { recursive: true });
  const dir = fs.mkdtempSync(path.join(tempRoot, 'elysia-mp3-'));
  const inPath = path.join(dir, 'in.media');
  const outPath = path.join(dir, 'out.mp3');
  try {
    fs.writeFileSync(inPath, inputBuffer);
    await runFfmpeg(['-y', '-i', inPath, '-vn', '-acodec', 'libmp3lame', '-ab', '192k', '-ar', '44100', outPath], { timeoutMs: 120000 });
    if (!fs.existsSync(outPath)) throw new Error('FFmpeg tidak menghasilkan MP3.');
    return fs.readFileSync(outPath);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

async function handler(m, { conn, sock, args, usedPrefix = '.', command = 'tomp3' }) {
  const client = conn || sock
  const media = await downloadFromMsg(m, client)
  if (!media || !/(video|audio)\//i.test(media.mime || '')) {
    return m.reply(`🎵 Kirim atau reply video/voice note dengan perintah *${usedPrefix + command}*`)
  }

  const asDoc = (args[0] || '').toLowerCase() === 'doc'
  await m.react('⏳')
  try {
    const mp3 = await convertToMp3Buffer(media.buffer)
    if (asDoc) {
      await client.sendMessage(
        m.chat,
        { document: mp3, fileName: `audio_${Date.now()}.mp3`, mimetype: 'audio/mpeg', caption: '🎵 *Konversi MP3 Selesai*' },
        { quoted: m }
      )
    } else {
      await client.sendMessage(
        m.chat,
        { audio: mp3, mimetype: 'audio/mpeg', ptt: false },
        { quoted: m }
      )
    }
    await m.react('✅')
  } catch (e) {
    await m.react('❌')
    return m.reply(`❌ *Gagal mengonversi ke MP3:* ${e.message}`)
  }
}

export { pluginConfig as config, handler }
