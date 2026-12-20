/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
const pluginConfig = {
    name: "toptv",
    alias: [],
    category: "convert",
    description: "toptv (reply video)",
    usage: ".toptv (reply video)",
    example: ".toptv (reply video)",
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

async function handler(m, { conn, sock, usedPrefix = '.', command = 'toptv' }) {
  const client = conn || sock
  const media = await downloadFromMsg(m, client)
  if (!media || !/^video\//i.test(media.mime || '')) {
    return m.reply(`⭕ Kirim atau reply video pendek dengan perintah *${usedPrefix + command}* untuk mengubahnya menjadi PTV (Video Bulat).`)
  }

  await m.react('⏳')
  try {
    await client.sendMessage(
      m.chat,
      { video: media.buffer, ptv: true, mimetype: 'video/mp4' },
      { quoted: m }
    )
    await m.react('✅')
  } catch (e) {
    await m.react('❌')
    return m.reply(`❌ *Gagal mengirim PTV:* ${e.message}`)
  }
}

export { pluginConfig as config, handler }
