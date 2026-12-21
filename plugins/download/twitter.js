/**
 * CUYARA Pro — Twitter/X downloader with bounded, DNS-pinned streaming.
 */
import { Agent } from 'undici'
import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { Readable, Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { resolvePublicHttpsTarget, createPinnedLookup } from '../../src/lib/system/safe-remote-audio.js'
import { getRuntimeTempDir } from '../../src/lib/system/runtime-env.js'

const MAX_VIDEO_BYTES = 100 * 1024 * 1024
const MAX_PROVIDER_BYTES = 2 * 1024 * 1024
const MAX_REDIRECTS = 3
const TIMEOUT_MS = 90_000

const pluginConfig = {
  name: 'twitter', alias: [], category: 'download', description: 'Download video Twitter/X',
  usage: '.twitter <url>', example: '.twitter https://x.com/...', isOwner: false,
  isPremium: false, isGroup: false, isPrivate: false, cooldown: 5, energi: 1, isEnabled: true
}

function validateTwitterUrl(input) {
  let url
  try { url = new URL(input) } catch { throw new Error('URL Twitter/X tidak valid.') }
  const host = url.hostname.toLowerCase()
  if (url.protocol !== 'https:' || url.username || url.password ||
      !(host === 'x.com' || host.endsWith('.x.com') || host === 'twitter.com' ||
        host.endsWith('.twitter.com') || host === 't.co')) {
    throw new Error('Gunakan URL HTTPS Twitter/X yang valid.')
  }
  return url.toString()
}

async function readBoundedText(response, maxBytes = MAX_PROVIDER_BYTES) {
  if (!response.ok) throw new Error(`Provider gagal (HTTP ${response.status}).`)
  const declared = Number(response.headers.get('content-length') || 0)
  if (declared > maxBytes) throw new Error('Respons provider terlalu besar.')
  if (!response.body) throw new Error('Respons provider kosong.')
  const chunks = []
  let size = 0
  for await (const chunk of response.body) {
    size += chunk.length
    if (size > maxBytes) {
      await response.body.cancel().catch(() => {})
      throw new Error('Respons provider melebihi batas ukuran.')
    }
    chunks.push(Buffer.from(chunk))
  }
  return Buffer.concat(chunks).toString('utf8')
}

async function downloadToTemp(rawUrl) {
  let current = new URL(rawUrl)
  const tempDir = getRuntimeTempDir('tmp')
  await fs.promises.mkdir(tempDir, { recursive: true })
  const filePath = path.join(tempDir, `twitter_${randomUUID()}.mp4`)
  const signal = AbortSignal.timeout(TIMEOUT_MS)
  let saved = false
  try {
    for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects++) {
      const { hostname, addresses } = await resolvePublicHttpsTarget(current.toString())
      const dispatcher = new Agent({ connect: { lookup: createPinnedLookup(hostname, addresses) } })
      try {
        const response = await fetch(current, { dispatcher, redirect: 'manual', signal, headers: {
          'user-agent': 'Mozilla/5.0', referer: 'https://savetwitter.net/'
        } })
        if ([301, 302, 303, 307, 308].includes(response.status)) {
          const location = response.headers.get('location')
          await response.body?.cancel().catch(() => {})
          if (!location || redirects === MAX_REDIRECTS) throw new Error('Redirect video melebihi batas.')
          current = new URL(location, current)
          continue
        }
        if (!response.ok || !response.body) throw new Error(`Gagal mengunduh video (HTTP ${response.status}).`)
        const declared = Number(response.headers.get('content-length') || 0)
        if (declared > MAX_VIDEO_BYTES) throw new Error('Video melebihi batas 100 MB.')
        let received = 0
        const limiter = new Transform({ transform(chunk, encoding, callback) {
          received += chunk.length
          if (received > MAX_VIDEO_BYTES) return callback(new Error('Video melebihi batas 100 MB.'))
          callback(null, chunk)
        } })
        await pipeline(Readable.fromWeb(response.body), limiter, fs.createWriteStream(filePath, { flags: 'wx' }), { signal })
        if (!received) throw new Error('File video kosong.')
        saved = true
        return { filePath, size: received }
      } finally {
        await dispatcher.close().catch(() => {})
      }
    }
    throw new Error('Redirect video tidak valid.')
  } finally {
    if (!saved) await fs.promises.unlink(filePath).catch(() => {})
  }
}

async function handler(m, { conn, text, usedPrefix, command }) {
  if (!text) return m.reply(`Contoh: ${usedPrefix + command} https://x.com/...`)
  let tempFile = ''
  try {
    const inputUrl = validateTwitterUrl(text.trim())
    await conn.sendMessage(m.chat, { react: { text: '⏳', key: m.key } })
    const body = new URLSearchParams({ q: inputUrl, lang: 'id', cftoken: '' })
    const response = await fetch('https://savetwitter.net/api/ajaxSearch', {
      method: 'POST', signal: AbortSignal.timeout(20_000),
      headers: {
        'User-Agent': 'Mozilla/5.0', 'Content-Type': 'application/x-www-form-urlencoded',
        'X-Requested-With': 'XMLHttpRequest', Origin: 'https://savetwitter.net',
        Referer: 'https://savetwitter.net/id3'
      }, body
    })
    const json = JSON.parse(await readBoundedText(response))
    const html = json?.data
    if (typeof html !== 'string' || !html) throw new Error('Data video tidak ditemukan.')
    const title = (html.match(/<h3>(.*?)<\/h3>/)?.[1] || 'Twitter Video').replace(/[<>]/g, '').trim() || 'Twitter Video'
    const duration = html.match(/<p>(\d+:\d+)<\/p>/)?.[1] || '-'
    const mp4 = [...html.matchAll(/href="(https:\/\/dl\.snapcdn\.app\/get\?token=[^"]+)".*?MP4\s*\(([^)]+)\)/g)]
      .map(match => ({ url: match[1], quality: match[2] }))
    if (!mp4.length) throw new Error('Video tidak ditemukan.')
    const best = mp4[0]
    const downloaded = await downloadToTemp(best.url)
    tempFile = downloaded.filePath
    await conn.sendMessage(m.chat, {
      video: { url: tempFile }, mimetype: 'video/mp4',
      caption: `*🐦 Twitter/X Downloader*\n\n*📌 Judul:* ${title}\n*⏱️ Durasi:* ${duration}\n*🎞️ Kualitas:* ${best.quality}\n*📦 Ukuran:* ${(downloaded.size / 1024 / 1024).toFixed(2)} MB`
    }, { quoted: m })
  } catch (error) {
    await m.reply(`*Gagal memproses video Twitter/X*\n\n${error?.message || error}`)
  } finally {
    if (tempFile) await fs.promises.unlink(tempFile).catch(() => {})
    await conn.sendMessage(m.chat, { react: { text: '', key: m.key } }).catch(() => {})
  }
}

export { pluginConfig as config, handler }
