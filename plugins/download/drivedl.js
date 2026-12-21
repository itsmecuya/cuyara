/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { ElysiaRuntime } from '../../src/lib/system/bridge.js'
import path from 'node:path'
import { createWriteStream } from 'node:fs'
import { unlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { randomUUID } from 'node:crypto'
import { Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import axios from 'axios'

const pluginConfig = {
  name: "drivedl",
  alias: [],
  category: "download",
  description: "drivedl",
  usage: ".drivedl",
  example: ".drivedl",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 1,
  isEnabled: true
}

const MAX_FILE_BYTES = 100 * 1024 * 1024

function extractGDrive(value) {
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || !['drive.google.com', 'docs.google.com'].includes(url.hostname) || url.username || url.password) return null
    const match = url.pathname.match(/\/(?:file\/d|document\/d|spreadsheets\/d|presentation\/d)\/([A-Za-z0-9_-]{10,200})/)
    const id = match?.[1] || url.searchParams.get('id')
    return id && /^[A-Za-z0-9_-]{10,200}$/.test(id) ? id : null
  } catch {
    return null
  }
}

async function formatSize(value) {
  const bytes = Number(value || 0)
  if (!Number.isFinite(bytes) || bytes <= 0) return 'Ukuran tidak diketahui'
  const units = ['B', 'KB', 'MB', 'GB']
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  return `${(bytes / (1024 ** index)).toFixed(index === 0 ? 0 : 2)} ${units[index]}`
}
const DOWNLOAD_TIMEOUT_MS = 60_000

async function handler(m, { args, usedPrefix, command, conn }) {
  const url = args[0]
  if (!url) throw \`Contoh: \${usedPrefix + command} https://drive.google.com/file/d/xxxxxxxxx/view\`

  const fileId = await extractGDrive(url)
  if (!fileId) throw 'URL Google Drive tidak valid!'

  let tmpPath
  try {
    const apiKey = 'AIzaSyAA9ERw-9LZVEohRYtCWka_TQc6oXmvcVU'
    const metaUrl = \`https://www.googleapis.com/drive/v3/files/\${encodeURIComponent(fileId)}?fields=name,size,mimeType&key=\${apiKey}\`
    const downloadUrl = \`https://www.googleapis.com/drive/v3/files/\${encodeURIComponent(fileId)}?alt=media&key=\${apiKey}\`

    const metadata = await axios.get(metaUrl, {
      timeout: 15_000,
      maxContentLength: 1024 * 1024,
      maxRedirects: 0
    })
    const { name, size, mimeType } = metadata.data || {}
    const declaredSize = Number(size || 0)
    if (Number.isFinite(declaredSize) && declaredSize > MAX_FILE_BYTES) {
      throw new Error('Ukuran file Google Drive melebihi batas 100 MB.')
    }

    const safeName = path.basename(String(name || 'google-drive-file')).replace(/[<>:"\\/\\\\|?*\x00-\x1F]/g, '_').slice(0, 180) || 'google-drive-file'
    m.reply(\`Mendownload file...\\n\\n• Nama: \${safeName}\\n• Ukuran: \${await formatSize(size)}\\n• Tipe: \${mimeType || 'application/octet-stream'}\`)

    const response = await axios.get(downloadUrl, {
      responseType: 'stream',
      timeout: DOWNLOAD_TIMEOUT_MS,
      maxContentLength: MAX_FILE_BYTES,
      maxRedirects: 0
    })
    if (response.status !== 200) {
      response.data?.destroy?.()
      throw new Error(\`Gagal mengunduh file: HTTP \${response.status}\`)
    }

    const contentLength = Number(response.headers['content-length'] || 0)
    if (Number.isFinite(contentLength) && contentLength > MAX_FILE_BYTES) {
      response.data.destroy()
      throw new Error('Ukuran file Google Drive melebihi batas 100 MB.')
    }

    tmpPath = path.join(tmpdir(), \`cuyara-drive-\${randomUUID()}.tmp\`)
    let received = 0
    const limiter = new Transform({
      transform(chunk, encoding, callback) {
        received += chunk.length
        if (received > MAX_FILE_BYTES) return callback(new Error('Ukuran file Google Drive melebihi batas 100 MB.'))
        callback(null, chunk)
      }
    })
    await pipeline(response.data, limiter, createWriteStream(tmpPath, { flags: 'wx', mode: 0o600 }))

    await conn.sendMessage(m.chat, {
      document: { url: tmpPath },
      fileName: safeName,
      mimetype: mimeType || 'application/octet-stream',
      caption: \`File berhasil diunduh!\\n\\n• Nama: \${safeName}\\n• Ukuran: \${await formatSize(received)}\`
    }, { quoted: m })
  } catch (err) {
    console.error('[drivedl]', err)
    throw typeof err === 'string' ? err : (err.message || 'Gagal mengunduh file Google Drive.')
  } finally {
    if (tmpPath) await unlink(tmpPath).catch(() => {})
  }
}

export { pluginConfig as config, handler }
