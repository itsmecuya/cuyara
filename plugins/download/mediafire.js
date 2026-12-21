/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { ElysiaRuntime } from '../../src/lib/system/bridge.js'
import axios from 'axios'
import * as cheerio from 'cheerio'
import path from 'node:path'
import { createWriteStream } from 'node:fs'
import { unlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { randomUUID } from 'node:crypto'
import { Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'

const mediafire = ElysiaRuntime.mediafire

const pluginConfig = {
  name: "mediafire",
  alias: ["mf", "mfdl"],
  category: "download",
  description: "mediafire",
  usage: ".mediafire",
  example: ".mediafire",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 1,
  isEnabled: true
}

const MAX_PAGE_BYTES = 2 * 1024 * 1024
const MAX_FILE_BYTES = 100 * 1024 * 1024
const TIMEOUT_MS = 30_000
const headers = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.9',
  'Referer': 'https://www.mediafire.com/',
  'Upgrade-Insecure-Requests': '1'
}

function assertMediaFireUrl(value) {
  const url = new URL(value)
  if (url.protocol !== 'https:' || !(url.hostname === 'mediafire.com' || url.hostname.endsWith('.mediafire.com')) || url.username || url.password) {
    throw new Error('URL MediaFire tidak valid atau host tidak tepercaya.')
  }
  return url
}

async function requestMediaFire(url, options = {}) {
  let current = assertMediaFireUrl(url)
  for (let redirects = 0; redirects <= 5; redirects++) {
    let response
    try {
      response = await axios.get(current.toString(), {
        ...options,
        headers,
        maxRedirects: 0,
        timeout: TIMEOUT_MS,
        validateStatus: status => status >= 200 && status < 400
      })
    } catch (error) {
      if (error.response?.status) throw new Error(\`MediaFire HTTP \${error.response.status}\`)
      throw error
    }
    if (![301, 302, 303, 307, 308].includes(response.status)) return response
    const location = response.headers.location
    if (redirects === 5 || !location) throw new Error('Redirect MediaFire tidak valid atau terlalu banyak.')
    current = assertMediaFireUrl(new URL(location, current).toString())
  }
  throw new Error('Gagal mengikuti redirect MediaFire.')
}

function sizeToMB(size) {
  if (!size) return 0
  const value = String(size).toUpperCase()
  if (value.includes('GB')) return parseFloat(value) * 1024
  if (value.includes('MB')) return parseFloat(value)
  if (value.includes('KB')) return parseFloat(value) / 1024
  return 0
}

async function mediafiredl(url) {
  const res = await requestMediaFire(url, { maxContentLength: MAX_PAGE_BYTES, responseType: 'text' })
  const $ = cheerio.load(res.data)
  const download = $('#download_link > a.input.popsok').attr('href') || null
  const filename = $('.dl-btn-label').first().text().trim() || 'file'
  const filesize = $('#download_link > a.input.popsok').text().match(/\(([^)]+)\)/)?.[1] || '-'
  const filetype = $('.dl-info .filetype span').first().text().trim() || '-'
  const uploaded = $('.details li').eq(1).find('span').text().trim() || '-'
  return { filename, filetype, filesize, uploaded, download }
}

async function downloadMediaFireFile(url) {
  let current = assertMediaFireUrl(url)
  let response
  for (let redirects = 0; redirects <= 5; redirects++) {
    response = await axios.get(current.toString(), {
      responseType: 'stream',
      maxRedirects: 0,
      timeout: TIMEOUT_MS,
      maxContentLength: MAX_FILE_BYTES,
      validateStatus: status => status >= 200 && status < 400,
      headers
    })
    if (![301, 302, 303, 307, 308].includes(response.status)) break
    response.data?.destroy?.()
    const location = response.headers.location
    if (redirects === 5 || !location) throw new Error('Redirect unduhan MediaFire tidak valid atau terlalu banyak.')
    current = assertMediaFireUrl(new URL(location, current).toString())
  }
  if (!response || response.status < 200 || response.status >= 300) {
    response?.data?.destroy?.()
    throw new Error('Gagal mengunduh file MediaFire.')
  }
  const declared = Number(response.headers['content-length'] || 0)
  if (Number.isFinite(declared) && declared > MAX_FILE_BYTES) {
    response.data.destroy()
    throw new Error('File MediaFire melebihi batas 100 MB.')
  }

  const tmpPath = path.join(tmpdir(), \`cuyara-mediafire-\${randomUUID()}.tmp\`)
  let received = 0
  const limiter = new Transform({
    transform(chunk, encoding, callback) {
      received += chunk.length
      if (received > MAX_FILE_BYTES) return callback(new Error('File MediaFire melebihi batas 100 MB.'))
      callback(null, chunk)
    }
  })
  try {
    await pipeline(response.data, limiter, createWriteStream(tmpPath, { flags: 'wx', mode: 0o600 }))
    return { tmpPath, received }
  } catch (error) {
    await unlink(tmpPath).catch(() => {})
    throw error
  }
}

async function handler(m, { conn, text, usedPrefix, command }) {
  if (!text) throw \`Contoh:\\n\${usedPrefix + command} https://www.mediafire.com/file/xxxxx\`
  await m.react('🕒')

  let tmpPath
  try {
    const res = await mediafiredl(text)
    if (!res.download) throw new Error('Link download tidak ditemukan.')
    const sizeMB = sizeToMB(res.filesize)
    if (sizeMB > 100) throw new Error(\`File terlalu besar (\${res.filesize}). Batas maksimal: 100 MB.\`)

    const downloadUrl = assertMediaFireUrl(res.download).toString()
    const ext = path.extname(new URL(downloadUrl).pathname).slice(1).replace(/[^a-zA-Z0-9]/g, '').slice(0, 12) || 'bin'
    const safeBase = path.basename(res.filename || 'file').replace(/[<>:"\\/\\\\|?*\x00-\x1F]/g, '_').slice(0, 150) || 'file'
    const fileName = safeBase.includes('.') ? safeBase : \`\${safeBase}.\${ext}\`

    const downloaded = await downloadMediaFireFile(downloadUrl)
    tmpPath = downloaded.tmpPath
    await conn.sendMessage(m.chat, {
      document: { url: tmpPath },
      mimetype: 'application/octet-stream',
      fileName,
      caption: \`📦 MediaFire Downloader\\n📝 Nama: \${res.filename}\\n📁 Tipe: \${res.filetype}\\n📏 Ukuran: \${res.filesize}\\n📅 Upload: \${res.uploaded}\`
    }, { quoted: m })
  } catch (error) {
    await m.reply(typeof error === 'string' ? error : (error.message || '❌ Gagal mengambil file MediaFire.'))
  } finally {
    if (tmpPath) await unlink(tmpPath).catch(() => {})
  }
}

export { pluginConfig as config, handler }
