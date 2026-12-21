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

const fallbackToMp3Buffer = ElysiaRuntime.fallbackToMp3Buffer
const ytdl = ElysiaRuntime.ytdl
const MAX_PROVIDER_BYTES = 2 * 1024 * 1024
const MAX_AUDIO_BYTES = 50 * 1024 * 1024
const MAX_REDIRECTS = 3

const pluginConfig = {
  accessLevel: 'PUBLIC_ALLOWED', name: 'ytmp3', alias: ['ytm3', 'musikyt'],
  category: 'download', description: 'Download audio YouTube',
  usage: '.ytmp3 <url>', example: '.ytmp3 https://youtube.com/watch?v=xxx',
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

function safeTitle(value) {
  const title = String(value || 'audio').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 100)
  return title || 'audio'
}

async function getAudioDownload(url) {
  try {
    const { data } = await axios.get(
      `https://my.izuka-api.xyz/api/downloader/ytmp3?url=${encodeURIComponent(url)}`,
      { timeout: 45000, maxContentLength: MAX_PROVIDER_BYTES, maxBodyLength: MAX_PROVIDER_BYTES }
    )
    const download = data?.result?.download_url
    const title = safeTitle(data?.result?.title)
    if (typeof download === 'string' && download.length <= 4096) return { download, title }
  } catch (error) {
    console.error('[YTMP3 Izuka API Error]', error.message)
  }

  let fallback
  let timeout
  try {
    fallback = await Promise.race([
      ytdl(url, 'mp3'),
      new Promise((_, reject) => { timeout = setTimeout(() => reject(new Error('Provider YouTube timeout.')), 60000) })
    ])
  } finally {
    clearTimeout(timeout)
  }
  if (fallback?.status && typeof fallback?.dl === 'string') {
    return { download: fallback.dl, title: safeTitle(fallback.title), isFallback: true }
  }
  throw new Error(fallback?.mess || 'Gagal mendapatkan audio download URL.')
}

async function downloadAudioToTemp(rawUrl) {
  let current
  try { current = new URL(rawUrl) } catch { throw new Error('URL unduhan audio tidak valid.') }
  const dir = getRuntimeTempDir('tmp')
  await fs.promises.mkdir(dir, { recursive: true })
  const filePath = path.join(dir, `ytmp3_${randomUUID()}.mp3`)
  const signal = AbortSignal.timeout(90000)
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
          if (!location || redirects === MAX_REDIRECTS) throw new Error('Redirect audio YouTube melebihi batas.')
          current = new URL(location, current)
          continue
        }
        if (!response.ok || !response.body) throw new Error(`Audio YouTube gagal diunduh (HTTP ${response.status}).`)
        const declared = Number(response.headers.get('content-length') || 0)
        if (declared > MAX_AUDIO_BYTES) {
          await response.body.cancel().catch(() => {})
          throw new Error('Audio YouTube melebihi batas 50 MB.')
        }
        const limiter = new Transform({
          transform(chunk, encoding, callback) {
            received += chunk.length
            if (received > MAX_AUDIO_BYTES) return callback(new Error('Audio YouTube melebihi batas 50 MB.'))
            callback(null, chunk)
          }
        })
        await pipeline(Readable.fromWeb(response.body), limiter, fs.createWriteStream(filePath, { flags: 'wx' }), { signal })
        if (!received) throw new Error('Audio YouTube kosong.')
        saved = true
        return { filePath, size: received }
      } finally {
        await dispatcher.close().catch(() => {})
      }
    }
    throw new Error('Redirect audio YouTube tidak valid.')
  } finally {
    if (!saved) await fs.promises.unlink(filePath).catch(() => {})
  }
}

async function handler(m, { sock }) {
  const rawUrl = m.text?.trim()
  if (!rawUrl) return m.reply(`Contoh: ${m.prefix}ytmp3 https://youtube.com/watch?v=xxx`)
  let url
  try { url = validateYouTubeUrl(rawUrl) } catch (error) { return m.reply('❌ ' + error.message) }

  let tempFile = ''
  await m.react('🕕')
  try {
    const result = await getAudioDownload(url)
    if (result.isFallback) {
      // The shared converter streams and DNS-pins the source, caps the input/output,
      // and removes its temporary conversion files on every exit path.
      const mp3Buffer = await fallbackToMp3Buffer(result.download)
      if (!Buffer.isBuffer(mp3Buffer) || !mp3Buffer.length || mp3Buffer.length > MAX_AUDIO_BYTES) {
        throw new Error('Hasil MP3 fallback kosong atau melebihi batas 50 MB.')
      }
      await sock.sendMessage(m.chat, {
        audio: mp3Buffer, mimetype: 'audio/mpeg', ptt: false,
        fileName: `${result.title}.mp3`
      }, { quoted: m })
    } else {
      const downloaded = await downloadAudioToTemp(result.download)
      tempFile = downloaded.filePath
      await sock.sendMessage(m.chat, {
        audio: { url: tempFile }, mimetype: 'audio/mpeg', ptt: false,
        fileName: `${result.title}.mp3`
      }, { quoted: m })
    }
    await m.react('✅')
  } catch (error) {
    console.error('[YTMP3]', error)
    await m.react('❌')
    await m.reply('Gagal mengunduh audio.')
  } finally {
    if (tempFile) await fs.promises.unlink(tempFile).catch(() => {})
  }
}

export { pluginConfig as config, handler }
