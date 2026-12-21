/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { ElysiaRuntime } from '../../src/lib/system/bridge.js'
import crypto from 'crypto'
import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { Agent } from 'undici'
import { Readable, Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { resolvePublicHttpsTarget, createPinnedLookup } from '../../src/lib/system/safe-remote-audio.js'
import { getRuntimeTempDir } from '../../src/lib/system/runtime-env.js'

const reactTo = ElysiaRuntime.reactTo;

const pluginConfig = {
    name: "ytsave",
    alias: ["savetube", "ytshortdown"],
    category: "download",
    description: "Fitur download ytsave",
    usage: ".ytsave",
    example: ".ytsave",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 1,
    isEnabled: true
}

  const CDN_FINDER = 'https://media.savetube.vip/api/random-cdn'
  const AES_KEY = Buffer.from('C5D58EF67A7584E4A29F6C35BBC4EB12', 'hex')
  const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36'
  const HOSTS = { savetube: 'https://save-tube.com', ytshortdown: 'https://ytshortdown.com' }
  const MAX_VIDEO_BYTES = 200 * 1024 * 1024
  const MAX_AUDIO_BYTES = 50 * 1024 * 1024
  const MAX_REDIRECTS = 3

  function validateYouTubeUrl(raw) {
      let url
      try { url = new URL(raw) } catch { throw new Error('URL YouTube tidak valid.') }
      const host = url.hostname.toLowerCase()
      const allowed = host === 'youtu.be' || host === 'youtube.com' || host === 'www.youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com'
      if (url.protocol !== 'https:' || !allowed || url.username || url.password || url.port) throw new Error('Gunakan URL HTTPS YouTube yang valid.')
      return url.toString()
  }

  async function downloadMediaToTemp(rawUrl, audio) {
      let current
      try { current = new URL(rawUrl) } catch { throw new Error('URL unduhan YouTube tidak valid.') }
      const maxBytes = audio ? MAX_AUDIO_BYTES : MAX_VIDEO_BYTES
      const dir = getRuntimeTempDir('tmp')
      await fs.promises.mkdir(dir, { recursive: true })
      const filePath = path.join(dir, `ytsave_${randomUUID()}.${audio ? 'mp3' : 'mp4'}`)
      const signal = AbortSignal.timeout(180000)
      let received = 0
      let saved = false
      try {
          for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects++) {
              const { hostname, addresses } = await resolvePublicHttpsTarget(current.toString())
              const dispatcher = new Agent({ connect: { lookup: createPinnedLookup(hostname, addresses) } })
              try {
                  const response = await fetch(current, { dispatcher, redirect: 'manual', signal, headers: { 'user-agent': UA } })
                  if ([301, 302, 303, 307, 308].includes(response.status)) {
                      const location = response.headers.get('location')
                      await response.body?.cancel().catch(() => {})
                      if (!location || redirects === MAX_REDIRECTS) throw new Error('Redirect media YouTube melebihi batas.')
                      current = new URL(location, current)
                      continue
                  }
                  if (!response.ok || !response.body) throw new Error(`Unduhan YouTube gagal (HTTP ${response.status}).`)
                  const contentType = String(response.headers.get('content-type') || '').toLowerCase()
                  if (contentType.includes('text/html') || contentType.includes('application/json')) {
                      await response.body.cancel().catch(() => {})
                      throw new Error('Provider YouTube mengembalikan halaman, bukan media.')
                  }
                  const declared = Number(response.headers.get('content-length') || 0)
                  if (declared > maxBytes) { await response.body.cancel().catch(() => {}); throw new Error('Media YouTube melebihi batas ukuran.') }
                  const limiter = new Transform({
                      transform(chunk, encoding, callback) {
                          received += chunk.length
                          if (received > maxBytes) return callback(new Error('Media YouTube melebihi batas ukuran.'))
                          callback(null, chunk)
                      }
                  })
                  await pipeline(Readable.fromWeb(response.body), limiter, fs.createWriteStream(filePath, { flags: 'wx' }), { signal })
                  if (!received) throw new Error('Media YouTube kosong.')
                  saved = true
                  return { filePath, size: received }
              } finally {
                  await dispatcher.close().catch(() => {})
              }
          }
          throw new Error('Redirect media YouTube tidak valid.')
      } finally {
          if (!saved) await fs.promises.unlink(filePath).catch(() => {})
      }
  }

  const hdr = (host) => ({ 'Content-Type': 'application/json', 'User-Agent': UA, Origin: host, Referer: `${host}/` })

  function decryptPayload(b64) {
      const raw = Buffer.from(String(b64).replace(/\s/g, ''), 'base64')
      if (raw.length < 17) throw new Error('Payload terenkripsi tidak valid.')
      const decipher = crypto.createDecipheriv('aes-128-cbc', AES_KEY, raw.subarray(0, 16))
      return JSON.parse(Buffer.concat([decipher.update(raw.subarray(16)), decipher.final()]).toString('utf8'))
  }

  async function getJson(url, opt) {
      const res = await fetch(url, { ...opt, signal: AbortSignal.timeout(30000) })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return res.json()
  }

  async function download(mediaUrl, { host, audio, quality }) {
      const cdnRes = await getJson(CDN_FINDER, { headers: hdr(host) })
      const cdn = cdnRes?.cdn
      if (!cdn) throw new Error('CDN tidak tersedia.')

      const info = await getJson(`https://${cdn}/v2/info`, { method: 'POST', headers: hdr(host), body: JSON.stringify({ url: mediaUrl }) })
      if (!info.status || !info.data) throw new Error(info.message || 'Video tidak ditemukan atau tidak didukung.')
      const meta = decryptPayload(info.data)

      const type = audio ? 'audio' : 'video'
      const q = String(quality || (audio ? '128' : '720'))
      const dl = await getJson(`https://${cdn}/download`, {
          method: 'POST', headers: hdr(host),
          body: JSON.stringify({ downloadType: type, quality: q, key: meta.key })
      })
      const url = dl?.data?.downloadUrl
      if (!dl.status || !url) throw new Error('Server sedang antre/sibuk atau kualitas tidak tersedia. Coba lagi atau pilih kualitas lain.')

      const qualities = (meta.video_formats || []).map(f => f.quality || f.height).filter(Boolean)
      return { title: meta.title, duration: meta.durationLabel, thumbnail: meta.thumbnail, url, type, quality: q, qualities }
  }

  function parseArgs(text) {
      const parts = String(text || '').trim().split(/\s+/).filter(Boolean)
      const url = parts.find(p => /^https?:\/\//i.test(p)) || ''
      const rest = parts.filter(p => p !== url).map(p => p.toLowerCase().replace(/^--?/, '').replace(/p$/, ''))
      const audio = rest.some(p => p === 'audio' || p === 'mp3')
      const quality = rest.find(p => /^\d{3,4}$/.test(p))
      return { url, audio, quality }
  }

  async function handler(m, { sock, text, prefix, command, reply }) {
      const parsed = parseArgs(text)
      if (!parsed.url) {
          return reply(`Masukkan link YouTube / Shorts.\n\nContoh:\n${prefix}${command} https://youtu.be/dQw4w9WgXcQ\n${prefix}${command} https://youtu.be/dQw4w9WgXcQ 1080\n${prefix}${command} https://youtu.be/dQw4w9WgXcQ audio`)
      }
      let url
      try { url = validateYouTubeUrl(parsed.url) } catch (error) { return reply('❌ ' + error.message) }
      const { audio, quality } = parsed
      let tempFile = ''
      try {
          await reactTo(sock, m, '⏳')
          const r = await download(url, { host: HOSTS[command] || HOSTS.savetube, audio, quality })
          const caption = `*▶️ ${String(r.title || 'YouTube').slice(0, 120)}*\n⏱️ ${r.duration || '-'}\n🎚️ ${r.type === 'audio' ? `MP3 ${r.quality}kbps` : `${r.quality}p`}` +
              (r.type === 'video' && r.qualities.length ? `\n📺 Tersedia: ${[...new Set(r.qualities)].join(', ')}p` : '')
          const downloaded = await downloadMediaToTemp(r.url, audio)
          tempFile = downloaded.filePath
          if (r.type === 'audio') {
              await sock.sendMessage(m.chat, { audio: { url: tempFile }, mimetype: 'audio/mpeg', fileName: `${String(r.title || 'audio').slice(0, 60)}.mp3` }, { quoted: m })
          } else {
              await sock.sendMessage(m.chat, { video: { url: tempFile }, mimetype: 'video/mp4', caption }, { quoted: m })
          }
          await reactTo(sock, m, '✅')
      } catch (e) {
          await reactTo(sock, m, '❌')
          reply(`❌ ${e.message || 'Gagal mengunduh.'}`)
      } finally {
          if (tempFile) await fs.promises.unlink(tempFile).catch(() => {})
      }
  }

  handler.as = 'savetube'

export { pluginConfig as config, handler }
