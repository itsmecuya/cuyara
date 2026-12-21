/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
 */
import { ElysiaRuntime } from '../../src/lib/system/bridge.js'
import axios from 'axios'
import { Agent } from 'undici'
import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { Readable, Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { resolvePublicHttpsTarget, createPinnedLookup } from '../../src/lib/system/safe-remote-audio.js'
import { getRuntimeTempDir } from '../../src/lib/system/runtime-env.js'

const ytdl = ElysiaRuntime.ytdl
const MAX_PROVIDER_BYTES = 2 * 1024 * 1024
const MAX_VIDEO_BYTES = 200 * 1024 * 1024
const MAX_REDIRECTS = 3

const pluginConfig = {
  accessLevel: 'PUBLIC_ALLOWED', name: 'ytmp4', alias: ['ytm4', 'videoyt'],
  category: 'download', description: 'Download video YouTube',
  usage: '.ytmp4 <url>', example: '.ytmp4 https://youtube.com/watch?v=xxx',
  cooldown: 20, energi: 2, isEnabled: true
}

function validateYouTubeUrl(input) {
  let url
  try { url = new URL(input) } catch { throw new Error('URL YouTube tidak valid.') }
  const host = url.hostname.toLowerCase()
  const allowed = host === 'youtu.be' || host === 'youtube.com' || host.endsWith('.youtube.com')
  if (url.protocol !== 'https:' || !allowed || url.username || url.password || url.port) {
    throw new Error('Gunakan URL HTTPS YouTube yang valid.')
  }
  return url.toString()
}

async function getVideoDownloadUrl(url) {
  try {
    const { data } = await axios.get(
      `https://my.izuka-api.xyz/api/downloader/ytmp4?url=${encodeURIComponent(url)}`,
      { timeout: 45000, maxContentLength: MAX_PROVIDER_BYTES, maxBodyLength: MAX_PROVIDER_BYTES }
    )
    if (data?.status && Array.isArray(data?.result?.video_normal)) {
      const videos = data.result.video_normal.filter(v => v?.ext === 'mp4' && typeof v.url === 'string')
      videos.sort((a, b) => (Number.parseInt(b.quality, 10) || 0) - (Number.parseInt(a.quality, 10) || 0))
      if (videos[0]?.url) return videos[0].url
    }
  } catch (error) {
    console.error('[YTMP4 Izuka API Error]', error.message)
  }
  let fallback
  let timeout
  try {
    fallback = await Promise.race([
      ytdl(url, 'mp4'),
      new Promise((_, reject) => { timeout = setTimeout(() => reject(new Error('Provider YouTube timeout.')), 60000) })
    ])
  } finally {
    clearTimeout(timeout)
  }
  if (fallback?.status && fallback?.dl) return fallback.dl
  throw new Error(fallback?.mess || 'Gagal mendapatkan video download URL.')
}

async function downloadVideoToTemp(rawUrl) {
  let current
  try { current = new URL(rawUrl) } catch { throw new Error('URL unduhan video tidak valid.') }
  const dir = getRuntimeTempDir('tmp')
  await fs.promises.mkdir(dir, { recursive: true })
  const filePath = path.join(dir, `ytmp4_${randomUUID()}.mp4`)
  const signal = AbortSignal.timeout(180000)
  let received = 0
  let saved = false
  try {
    for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects++) {
      const { hostname, addresses } = await resolvePublicHttpsTarget(current.toString())
      const dispatcher = new Agent({ connect: { lookup: createPinnedLookup(hostname, addresses) } })
      try {
        const response = await fetch(current, { dispatcher, redirect: 'manual', signal, headers: { 'user-agent': 'Mozilla/5.0' } })
        if ([301, 302, 303, 307, 308].includes(response.status)) {
          const location = response.headers.get('location')
          await response.body?.cancel().catch(() => {})
          if (!location || redirects === MAX_REDIRECTS) throw new Error('Redirect video YouTube melebihi batas.')
          current = new URL(location, current)
          continue
        }
        if (!response.ok || !response.body) throw new Error(`Video YouTube gagal diunduh (HTTP ${response.status}).`)
        const declared = Number(response.headers.get('content-length') || 0)
        if (declared > MAX_VIDEO_BYTES) {
          await response.body.cancel().catch(() => {})
          throw new Error('Video YouTube melebihi batas 200 MB.')
        }
        const limiter = new Transform({
          transform(chunk, encoding, callback) {
            received += chunk.length
            if (received > MAX_VIDEO_BYTES) return callback(new Error('Video YouTube melebihi batas 200 MB.'))
            callback(null, chunk)
          }
        })
        await pipeline(Readable.fromWeb(response.body), limiter, fs.createWriteStream(filePath, { flags: 'wx' }), { signal })
        if (!received) throw new Error('Video YouTube kosong.')
        saved = true
        return { filePath, size: received }
      } finally {
        await dispatcher.close().catch(() => {})
      }
    }
    throw new Error('Redirect video YouTube tidak valid.')
  } finally {
    if (!saved) await fs.promises.unlink(filePath).catch(() => {})
  }
}

async function handler(m, { sock }) {
  const rawUrl = m.text?.trim()
  if (!rawUrl) return m.reply(`Contoh: ${m.prefix}ytmp4 https://youtube.com/watch?v=xxx`)
  let url
  try { url = validateYouTubeUrl(rawUrl) } catch (error) { return m.reply('❌ ' + error.message) }
  let tempFile = ''
  await m.react('🕕')
  try {
    const downloadUrl = await getVideoDownloadUrl(url)
    const downloaded = await downloadVideoToTemp(downloadUrl)
    tempFile = downloaded.filePath
    await sock.sendMessage(m.chat, {
      video: { url: tempFile }, mimetype: 'video/mp4',
      caption: `📦 Ukuran: ${(downloaded.size / 1024 / 1024).toFixed(2)} MB`
    }, { quoted: m })
    await m.react('✅')
  } catch (error) {
    console.error('[YTMP4]', error)
    await m.react('❌')
    await m.reply('Gagal mengunduh video.')
  } finally {
    if (tempFile) await fs.promises.unlink(tempFile).catch(() => {})
  }
}

export { pluginConfig as config, handler }
