/**
 * CUYARA Pro — Douyin downloader with bounded provider responses and streamed media.
 */
import { Agent } from 'undici'
import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { Readable, Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { resolvePublicHttpsTarget, createPinnedLookup } from '../../src/lib/system/safe-remote-audio.js'
import { getRuntimeTempDir } from '../../src/lib/system/runtime-env.js'

const BASE = 'https://snapdouyin.app'
const UA = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'
const MAX_PROVIDER_BYTES = 2 * 1024 * 1024
const MAX_MEDIA_BYTES = 200 * 1024 * 1024
const MAX_REDIRECTS = 3
const pluginConfig = {
  name: 'douyin', alias: [], category: 'download', description: 'Download video Douyin',
  usage: '.douyin <url> [nomor kualitas]', example: '.douyin https://v.douyin.com/xxxx',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 10, energi: 1, isEnabled: true
}

const calculateHash = (url, salt) => Buffer.from(url).toString('base64') +
  (url.length + 1000) + Buffer.from(salt).toString('base64')
const parseCookies = list => list?.length ? list.map(cookie => cookie.split(';')[0]).join('; ') : ''

function validateDouyinUrl(input) {
  let url
  try { url = new URL(input) } catch { throw new Error('URL Douyin tidak valid.') }
  const host = url.hostname.toLowerCase()
  if (url.protocol !== 'https:' || url.username || url.password ||
      !(host === 'douyin.com' || host.endsWith('.douyin.com') || host === 'iesdouyin.com' || host.endsWith('.iesdouyin.com'))) {
    throw new Error('Gunakan URL HTTPS Douyin yang valid.')
  }
  return url.toString()
}

async function boundedJson(response) {
  if (!response.ok) throw new Error(`Provider gagal (HTTP ${response.status}).`)
  const declared = Number(response.headers.get('content-length') || 0)
  if (declared > MAX_PROVIDER_BYTES) throw new Error('Respons provider melebihi batas 2 MB.')
  if (!response.body) throw new Error('Respons provider kosong.')
  const chunks = []
  let size = 0
  for await (const chunk of response.body) {
    size += chunk.length
    if (size > MAX_PROVIDER_BYTES) {
      await response.body.cancel().catch(() => {})
      throw new Error('Respons provider melebihi batas 2 MB.')
    }
    chunks.push(Buffer.from(chunk))
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

async function getSessionAndToken() {
  const response = await fetch(BASE + '/', { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(20_000) })
  if (!response.ok) throw new Error(`Halaman provider gagal (HTTP ${response.status}).`)
  const declared = Number(response.headers.get('content-length') || 0)
  if (declared > MAX_PROVIDER_BYTES) throw new Error('Halaman provider melebihi batas 2 MB.')
  if (!response.body) throw new Error('Halaman provider kosong.')
  const chunks = []
  let size = 0
  for await (const chunk of response.body) {
    size += chunk.length
    if (size > MAX_PROVIDER_BYTES) throw new Error('Halaman provider melebihi batas 2 MB.')
    chunks.push(Buffer.from(chunk))
  }
  const html = Buffer.concat(chunks).toString('utf8')
  const cookie = parseCookies(response.headers.getSetCookie?.() || [])
  const match = html.match(/id="token"[^>]*value="([^"]+)"/)
  if (!match) throw new Error('Token provider tidak ditemukan.')
  return { cookie, token: match[1] }
}

async function getVideoData(videoUrl) {
  const { cookie: initialCookie, token } = await getSessionAndToken()
  const body = new URLSearchParams({ url: videoUrl, token, hash: calculateHash(videoUrl, 'aio-dl') })
  const response = await fetch(BASE + '/wp-json/mx-downloader/video-data/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: BASE, Referer: BASE + '/', Cookie: initialCookie, 'User-Agent': UA },
    body, signal: AbortSignal.timeout(30_000)
  })
  const data = await boundedJson(response)
  if (data.error) throw new Error(String(data.error).slice(0, 300))
  data._cookie = parseCookies(response.headers.getSetCookie?.() || []) || initialCookie
  return data
}

async function downloadMediaToTemp(rawUrl, cookie, extension) {
  let current
  try { current = new URL(rawUrl) } catch { throw new Error('URL media tidak valid.') }
  const ext = /^(mp4|mov|webm|mp3|m4a|aac|jpg|jpeg|png|webp)$/i.test(extension) ? extension.toLowerCase() : 'bin'
  const tempDir = getRuntimeTempDir('tmp')
  await fs.promises.mkdir(tempDir, { recursive: true })
  const filePath = path.join(tempDir, `douyin_${randomUUID()}.${ext}`)
  const signal = AbortSignal.timeout(120_000)
  let saved = false
  try {
    for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects++) {
      const { hostname, addresses } = await resolvePublicHttpsTarget(current.toString())
      const dispatcher = new Agent({ connect: { lookup: createPinnedLookup(hostname, addresses) } })
      try {
        const target = new URL(current)
        target.searchParams.set('bandwidth_saving', '1')
        const response = await fetch(target, { dispatcher, redirect: 'manual', signal, headers: {
          accept: '*/*', Cookie: cookie || '', 'User-Agent': UA
        } })
        if ([301, 302, 303, 307, 308].includes(response.status)) {
          const location = response.headers.get('location')
          await response.body?.cancel().catch(() => {})
          if (!location || redirects === MAX_REDIRECTS) throw new Error('Redirect media melebihi batas.')
          current = new URL(location, current)
          continue
        }
        if (!response.ok || !response.body) throw new Error(`Download media gagal (HTTP ${response.status}).`)
        const declared = Number(response.headers.get('content-length') || 0)
        if (declared > MAX_MEDIA_BYTES) throw new Error('Media melebihi batas 200 MB.')
        let received = 0
        const limiter = new Transform({ transform(chunk, encoding, callback) {
          received += chunk.length
          if (received > MAX_MEDIA_BYTES) return callback(new Error('Media melebihi batas 200 MB.'))
          callback(null, chunk)
        } })
        await pipeline(Readable.fromWeb(response.body), limiter, fs.createWriteStream(filePath, { flags: 'wx' }), { signal })
        if (!received) throw new Error('File media kosong.')
        saved = true
        return { filePath, size: received, extension: ext }
      } finally {
        await dispatcher.close().catch(() => {})
      }
    }
    throw new Error('Redirect media tidak valid.')
  } finally {
    if (!saved) await fs.promises.unlink(filePath).catch(() => {})
  }
}

async function handler(m, { sock }) {
  const args = String(m.text || m.quoted?.text || '').trim().split(/\s+/).filter(Boolean)
  const rawUrl = args.find(value => /^https:\/\//i.test(value))
  const idxArg = args.find(value => /^\d+$/.test(value))
  if (!rawUrl) return m.reply(`📌 Contoh: *${m.prefix + m.command} https://v.douyin.com/xxxx*`)
  let tempFile = ''
  m.react('🕕')
  try {
    const url = validateDouyinUrl(rawUrl)
    const data = await getVideoData(url)
    const medias = Array.isArray(data.medias) ? data.medias.slice(0, 20) : []
    if (!medias.length) throw new Error('Media tidak ditemukan.')
    let media
    if (idxArg !== undefined) {
      media = medias[Number(idxArg) - 1]
      if (!media) return m.reply('Nomor kualitas tidak valid. Pilih nomor 1 sampai ' + medias.length + '.')
    } else media = medias.find(item => /mp4/i.test(item.extension)) || medias[0]
    if (!media.url) throw new Error('URL media tidak tersedia.')
    const downloaded = await downloadMediaToTemp(media.url, data._cookie, media.extension)
    tempFile = downloaded.filePath
    const caption = `🎬 *DOUYIN DOWNLOADER*\n\n- Judul: ${String(data.title || '-').slice(0, 300)}\n- Durasi: ${data.duration || '-'}\n- Kualitas: ${media.quality || '-'}\n- Ukuran: ${(downloaded.size / 1024 / 1024).toFixed(2)} MB`
    const ext = downloaded.extension
    const content = /^(mp4|mov|webm)$/.test(ext)
      ? { video: { url: tempFile }, mimetype: 'video/mp4', caption }
      : /^(mp3|m4a|aac)$/.test(ext)
        ? { audio: { url: tempFile }, mimetype: 'audio/mpeg' }
        : /^(jpg|jpeg|png|webp)$/.test(ext)
          ? { image: { url: tempFile }, caption }
          : { document: { url: tempFile }, mimetype: 'application/octet-stream', fileName: `douyin.${ext}`, caption }
    await sock.sendMessage(m.chat, content, { quoted: m })
    if (idxArg === undefined && medias.length > 1) {
      const list = medias.map((item, index) => `${index + 1}. ${item.quality || '-'} (${item.extension || 'file'})`).join('\n')
      await m.reply(`💡 Kualitas lain:\n${list}\n\nPakai: *${m.prefix + m.command} <url> <nomor>*`)
    }
    m.react('✅')
  } catch (error) {
    console.error('[Douyin] Error:', error)
    m.react('❌')
    await m.reply(`❌ *Gagal mengunduh*\n\n> ${error?.message || error}`)
  } finally {
    if (tempFile) await fs.promises.unlink(tempFile).catch(() => {})
  }
}

export { pluginConfig as config, handler }
