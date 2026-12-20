/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { processImageWithFfmpeg } from '../../src/lib/system/image-processor.js'

const pluginConfig = {
    name: "blur",
    alias: [],
    category: "convert",
    description: "Fitur convert blur",
    usage: ".blur",
    example: ".blur",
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

async function handler(m, { conn, sock, args, usedPrefix = '.', command = 'blur' }) {
  const client = conn || sock
  const media = await downloadFromMsg(m, client)
  if (!media || !/image\/(jpe?g|png|webp)/i.test(media.mime || '')) {
    return m.reply(`🖼️ Kirim atau reply gambar dengan perintah *${usedPrefix + command} [intensitas 1-50]*\nContoh: \`${usedPrefix + command} 15\``)
  }

  const level = Math.min(50, Math.max(1, Number(args[0]) || 12))
  await m.react('⏳')
  try {
    const out = await processImageWithFfmpeg(media.buffer, [
      '-vf', `boxblur=${level}:1`,
      '-q:v', '3'
    ])

    await client.sendMessage(
      m.chat,
      { image: out, caption: `🌫️ *Efek Blur Selesai* (Intensitas: ${level})` },
      { quoted: m }
    )
    await m.react('✅')
  } catch (e) {
    await m.react('❌')
    return m.reply(`❌ *Gagal memproses gambar:* ${e.message}`)
  }
}

export { pluginConfig as config, handler }
