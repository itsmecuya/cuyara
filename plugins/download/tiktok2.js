/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
 */
import { ElysiaRuntime } from '../../src/lib/system/bridge.js'
import axios from 'axios'
import * as cheerio from 'cheerio'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { Agent } from 'undici'
import { Readable, Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { generateWAMessage, generateWAMessageFromContent, jidNormalizedUser } from '@rexxhayanasi/elaina-baileys'
import { resolvePublicHttpsTarget, createPinnedLookup } from '../../src/lib/system/safe-remote-audio.js'
import { getRuntimeTempDir } from '../../src/lib/system/runtime-env.js'

const te = ElysiaRuntime.te
const PROVIDER_TIMEOUT_MS = 20000
const MAX_PROVIDER_BYTES = 2 * 1024 * 1024
const MAX_VIDEO_BYTES = 100 * 1024 * 1024
const MAX_IMAGE_BYTES = 15 * 1024 * 1024
const MAX_AUDIO_BYTES = 25 * 1024 * 1024
const MAX_TOTAL_SLIDE_BYTES = 60 * 1024 * 1024
const MAX_SLIDES = 20
const MAX_REDIRECTS = 3
const TEMP_DIR = () => getRuntimeTempDir('tmp')

const headers = {
  'Content-Type': 'application/x-www-form-urlencoded',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  Origin: 'https://savett.cc',
  Referer: 'https://savett.cc/en1/download',
  'User-Agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Mobile Safari/537.36'
}

function validateTikTokUrl(input) {
  let url
  try { url = new URL(input) } catch { throw new Error('URL TikTok tidak valid.') }
  const host = url.hostname.toLowerCase()
  if (url.protocol !== 'https:' || !(host === 'tiktok.com' || host.endsWith('.tiktok.com')) ||
      url.username || url.password || url.port) {
    throw new Error('Gunakan URL HTTPS TikTok yang valid.')
  }
  return url.toString()
}

async function getToken() {
  const res = await axios.get('https://savett.cc/en1/download', {
    timeout: PROVIDER_TIMEOUT_MS,
    maxContentLength: MAX_PROVIDER_BYTES,
    maxBodyLength: MAX_PROVIDER_BYTES,
    headers: { 'User-Agent': headers['User-Agent'] }
  })
  const csrf = res.data.match(/name="csrf_token" value="([^"]+)"/)?.[1]
  const cookies = res.headers['set-cookie'] || []
  if (!csrf) throw new Error('Token layanan TikTok tidak ditemukan.')
  return { csrf, cookie: cookies.map(v => v.split(';')[0]).join('; ') }
}

async function fetchTikTok(url, csrf, cookie) {
  const res = await axios.post(
    'https://savett.cc/en1/download',
    `csrf_token=${encodeURIComponent(csrf)}&url=${encodeURIComponent(url)}`,
    {
      timeout: PROVIDER_TIMEOUT_MS,
      maxContentLength: MAX_PROVIDER_BYTES,
      maxBodyLength: MAX_PROVIDER_BYTES,
      headers: { ...headers, Cookie: cookie }
    }
  )
  if (typeof res.data !== 'string' || Buffer.byteLength(res.data) > MAX_PROVIDER_BYTES) {
    throw new Error('Respons layanan TikTok tidak valid atau terlalu besar.')
  }
  return res.data
}

function parseResponse(html) {
  const $ = cheerio.load(html)
  const stats = []
  $('#video-info .my-1 span').each((_, el) => stats.push($(el).text().trim()))
  const data = {
    username: $('#video-info h3').first().text().trim().slice(0, 100),
    views: stats[0] || null, likes: stats[1] || null, bookmarks: stats[2] || null,
    comments: stats[3] || null, shares: stats[4] || null,
    duration: $('#video-info p.text-muted').first().text().replace(/Duration:/i, '').trim().slice(0, 50) || null,
    type: null, downloads: { nowm: [], wm: [] }, mp3: [], slides: []
  }
  const slides = $('.carousel-item[data-data]')
  if (slides.length) {
    data.type = 'photo'
    slides.each((_, el) => {
      if (data.slides.length >= MAX_SLIDES) return
      try {
        const json = JSON.parse($(el).attr('data-data').replace(/&quot;/g, '"'))
        if (Array.isArray(json.URL)) {
          for (const raw of json.URL) {
            if (data.slides.length >= MAX_SLIDES) break
            if (typeof raw === 'string' && raw.length <= 4096) data.slides.push({ index: data.slides.length + 1, url: raw })
          }
        }
      } catch {}
    })
    return data
  }
  data.type = 'video'
  $('#formatselect option').each((_, el) => {
    const label = $(el).text().toLowerCase()
    const raw = $(el).attr('value')
    if (!raw) return
    try {
      const json = JSON.parse(raw.replace(/&quot;/g, '"'))
      const urls = Array.isArray(json.URL) ? json.URL : [json.URL]
      for (const item of urls) {
        if (typeof item !== 'string' || item.length > 4096) continue
        if (label.includes('mp4') && !label.includes('watermark')) data.downloads.nowm.push(item)
        if (label.includes('watermark')) data.downloads.wm.push(item)
        if (label.includes('mp3')) data.mp3.push(item)
      }
    } catch {}
  })
  return data
}

async function savett(url) {
  const { csrf, cookie } = await getToken()
  return parseResponse(await fetchTikTok(url, csrf, cookie))
}

async function downloadToTemp(rawUrl, { maxBytes, extension, referer = 'https://www.tiktok.com/' }) {
  let current
  try { current = new URL(rawUrl) } catch { throw new Error('URL media dari provider tidak valid.') }
  const tempDir = TEMP_DIR()
  await fs.promises.mkdir(tempDir, { recursive: true })
  const filePath = path.join(tempDir, `tiktok2_${randomUUID()}.${extension}`)
  const signal = AbortSignal.timeout(90000)
  let received = 0
  let saved = false
  try {
    for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects++) {
      const { hostname, addresses } = await resolvePublicHttpsTarget(current.toString())
      const dispatcher = new Agent({ connect: { lookup: createPinnedLookup(hostname, addresses) } })
      try {
        const response = await fetch(current, {
          dispatcher, redirect: 'manual', signal,
          headers: { 'user-agent': headers['User-Agent'], referer }
        })
        if ([301, 302, 303, 307, 308].includes(response.status)) {
          const location = response.headers.get('location')
          await response.body?.cancel().catch(() => {})
          if (!location || redirects === MAX_REDIRECTS) throw new Error('Redirect media TikTok melebihi batas.')
          current = new URL(location, current)
          continue
        }
        if (!response.ok || !response.body) throw new Error(`Media TikTok gagal diunduh (HTTP ${response.status}).`)
        const declared = Number(response.headers.get('content-length') || 0)
        if (declared > maxBytes) {
          await response.body.cancel().catch(() => {})
          throw new Error('Ukuran media TikTok melebihi batas.')
        }
        const limiter = new Transform({
          transform(chunk, encoding, callback) {
            received += chunk.length
            if (received > maxBytes) return callback(new Error('Ukuran media TikTok melebihi batas.'))
            callback(null, chunk)
          }
        })
        await pipeline(Readable.fromWeb(response.body), limiter, fs.createWriteStream(filePath, { flags: 'wx' }), { signal })
        if (!received) throw new Error('Media TikTok kosong.')
        saved = true
        return { filePath, size: received }
      } finally {
        await dispatcher.close().catch(() => {})
      }
    }
    throw new Error('Redirect media TikTok tidak valid.')
  } finally {
    if (!saved) await fs.promises.unlink(filePath).catch(() => {})
  }
}

const pluginConfig = {
  name: 'tiktok2', alias: [], category: 'download',
  description: 'Download video/slide TikTok tanpa watermark',
  usage: '.tiktok2 <url>', example: '.tiktok2 https://vt.tiktok.com/xxx',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 10, energi: 1, isEnabled: true
}

async function handler(m, { sock }) {
  const rawUrl = m.text?.trim()
  if (!rawUrl) return m.reply(
    `╭┈┈⬡「 🎵 *ᴛɪᴋᴛᴏᴋ ᴅᴏᴡɴʟᴏᴀᴅ* 」\\n┃ ㊗ ᴜsᴀɢᴇ: \`${m.prefix}tiktok2 <url>\`\\n╰┈┈⬡\\n\\n> Contoh: ${m.prefix}tiktok2 https://vt.tiktok.com/xxx`
  )
  let inputUrl
  try { inputUrl = validateTikTokUrl(rawUrl) } catch (error) { return m.reply('❌ ' + error.message) }
  const tempFiles = []
  await m.react('⏱️')
  try {
    const result = await savett(inputUrl)
    const caption =
      `✅ *Done kak*\\n\\n👤 *${result.username || '-'}*\\n👁️ Views: ${result.views || '-'} | ❤️ Likes: ${result.likes || '-'}\\n💬 Comments: ${result.comments || '-'} | 🔗 Shares: ${result.shares || '-'}\\n⏱️ Duration: ${result.duration || '-'}`

    if (result.type === 'video' && result.downloads.nowm.length) {
      const media = await downloadToTemp(result.downloads.nowm[0], { maxBytes: MAX_VIDEO_BYTES, extension: 'mp4' })
      tempFiles.push(media.filePath)
      await sock.sendMessage(m.chat, {
        video: { url: media.filePath }, mimetype: 'video/mp4',
        caption: `${caption}\\n📦 ${(media.size / 1024 / 1024).toFixed(2)} MB`
      }, { quoted: m })
      await m.react('✅')
      return
    }

    if (result.type === 'photo' && result.slides.length) {
      await m.reply(`📸 *Mengirim ${result.slides.length} slide...*`)
      const mediaList = []
      let totalBytes = 0
      for (const slide of result.slides) {
        if (mediaList.length >= MAX_SLIDES) break
        try {
          const media = await downloadToTemp(slide.url, { maxBytes: MAX_IMAGE_BYTES, extension: 'jpg' })
          totalBytes += media.size
          if (totalBytes > MAX_TOTAL_SLIDE_BYTES) {
            await fs.promises.unlink(media.filePath).catch(() => {})
            throw new Error('Total ukuran slide melebihi batas 60 MB.')
          }
          tempFiles.push(media.filePath)
          mediaList.push({ image: { url: media.filePath }, caption: mediaList.length === 0 ? caption : '' })
        } catch (error) {
          if (totalBytes > MAX_TOTAL_SLIDE_BYTES) throw error
          console.error('[TikTok2] Slide download failed:', error.message)
        }
      }
      if (!mediaList.length) throw new Error('Gagal mengunduh gambar slide.')
      const opener = generateWAMessageFromContent(m.chat, {
        messageContextInfo: { messageSecret: crypto.randomBytes(32) },
        albumMessage: { expectedImageCount: mediaList.length, expectedVideoCount: 0 }
      }, {
        userJid: jidNormalizedUser(sock.user.id), quoted: m, upload: sock.waUploadToServer
      })
      await sock.relayMessage(opener.key.remoteJid, opener.message, { messageId: opener.key.id })
      for (const content of mediaList) {
        const msg = await generateWAMessage(opener.key.remoteJid, content, { upload: sock.waUploadToServer })
        msg.message.messageContextInfo = {
          messageSecret: crypto.randomBytes(32),
          messageAssociation: { associationType: 1, parentMessageKey: opener.key }
        }
        await sock.relayMessage(msg.key.remoteJid, msg.message, { messageId: msg.key.id })
      }
      if (result.mp3.length) {
        const audio = await downloadToTemp(result.mp3[0], { maxBytes: MAX_AUDIO_BYTES, extension: 'mp3' })
        tempFiles.push(audio.filePath)
        await sock.sendMessage(m.chat, {
          audio: { url: audio.filePath }, mimetype: 'audio/mpeg'
        }, { quoted: m })
      }
      await m.react('✅')
      return
    }

    if (result.mp3.length) {
      const audio = await downloadToTemp(result.mp3[0], { maxBytes: MAX_AUDIO_BYTES, extension: 'mp3' })
      tempFiles.push(audio.filePath)
      await sock.sendMessage(m.chat, {
        audio: { url: audio.filePath }, mimetype: 'audio/mpeg'
      }, { quoted: m })
      await m.react('✅')
      return
    }
    throw new Error('Tidak ada media yang dapat diunduh.')
  } catch (error) {
    console.error('[TikTokDL2] Error:', error)
    await m.react('❌')
    await m.reply(te(m.prefix, m.command, m.pushName))
  } finally {
    await Promise.all(tempFiles.map(file => fs.promises.unlink(file).catch(() => {})))
  }
}

export { pluginConfig as config, handler }
