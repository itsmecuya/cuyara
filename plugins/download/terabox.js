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
import fs from 'node:fs'
import axios from 'axios'
import { randomUUID } from 'node:crypto'
import { Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { getRuntimeTempDir } from '../../src/lib/system/runtime-env.js'
import { runFfmpeg } from '../../src/lib/system/ffmpeg-loader.js'

const TeraBoxDL = ElysiaRuntime.TeraBoxDL
const MAX_FILE_BYTES = 200 * 1024 * 1024
const DOWNLOAD_TIMEOUT_MS = 120_000

const pluginConfig = {
  name: "terabox",
  alias: [],
  category: "download",
  description: "Download video/file dari TeraBox",
  usage: ".terabox <url>",
  example: ".terabox https://terabox.com/s/xxx",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 15,
  energi: 2,
  isEnabled: true,
}

async function downloadToFile(url, filePath) {
  const response = await axios.get(url, {
    responseType: 'stream',
    timeout: DOWNLOAD_TIMEOUT_MS,
    maxRedirects: 5,
    maxContentLength: MAX_FILE_BYTES,
    validateStatus: status => status >= 200 && status < 300,
  })
  const declaredSize = Number(response.headers['content-length'] || 0)
  if (Number.isFinite(declaredSize) && declaredSize > MAX_FILE_BYTES) {
    response.data.destroy()
    throw new Error('File TeraBox melebihi batas 200 MB.')
  }

  let received = 0
  const limiter = new Transform({
    transform(chunk, encoding, callback) {
      received += chunk.length
      if (received > MAX_FILE_BYTES) {
        callback(new Error('File TeraBox melebihi batas 200 MB.'))
        return
      }
      callback(null, chunk)
    },
  })
  await pipeline(response.data, limiter, fs.createWriteStream(filePath, { flags: 'wx' }))
  return received
}

async function handler(m, { sock }) {
  const text = m.text?.trim()
  if (!text) {
    m.react("❌")
    return m.reply(
      `📦 *TeraBox Downloader*\n\n` +
      `Download video atau file dari TeraBox.\n\n` +
      `*PENGGUNAAN:*\n` +
      `> *${m.prefix}terabox <link>*\n\n` +
      `*CONTOH:*\n` +
      `> *${m.prefix}terabox https://terabox.com/s/xxx*\n\n` +
      `_Batas ukuran file 200 MB._`
    )
  }

  m.react("🕕")
  let tmpFile
  try {
    const result = await TeraBoxDL(text)
    if (!result.status) {
      m.react("☢")
      return m.reply(`❌ *TeraBox Gagal*\n\n> ${result.error}`)
    }

    const caption =
      `📦 *TeraBox*\n\n` +
      `> 📌 ${result.file_name}\n` +
      `> 📏 Size: ${result.file_size}\n` +
      `> ⏱️ Durasi: ${result.duration}`

    if (result.thumbnail) {
      await sock.sendMedia(m.chat, result.thumbnail, caption, m, { type: "image" })
    }

    const tmpDir = getRuntimeTempDir('tmp')
    fs.mkdirSync(tmpDir, { recursive: true })
    tmpFile = path.join(tmpDir, `terabox_${randomUUID()}.tmp`)

    let fileName
    let mimeType
    if (result.stream_url && result.stream_url.endsWith(".m3u8")) {
      const outputFile = `${tmpFile}.mp4`
      await runFfmpeg(
        ["-y", "-i", result.stream_url, "-c", "copy", "-bsf:a", "aac_adtstoasc", "-fs", String(MAX_FILE_BYTES), outputFile],
        { timeoutMs: DOWNLOAD_TIMEOUT_MS },
      )
      const outputStat = await fs.promises.stat(outputFile)
      if (!outputStat.isFile() || outputStat.size > MAX_FILE_BYTES) {
        throw new Error('Hasil konversi TeraBox melebihi batas 200 MB.')
      }
      await fs.promises.rename(outputFile, tmpFile)
      fileName = `${(result.file_name || "video").replace(/[<>:"/\\\\|?*\\x00-\\x1F]/g, "").slice(0, 160) || "video"}.mp4`
      mimeType = "video/mp4"
    } else if (result.download_url) {
      const ext = String(result.extension || ".bin").replace(/[^.A-Za-z0-9]/g, "").slice(0, 12) || ".bin"
      await downloadToFile(result.download_url, tmpFile)
      fileName = `${(result.file_name || "file").replace(/[<>:"/\\\\|?*\\x00-\\x1F]/g, "").slice(0, 160) || "file"}${ext}`
      mimeType = "application/octet-stream"
    } else {
      throw new Error('Tautan unduhan TeraBox tidak tersedia.')
    }

    await sock.sendMessage(
      m.chat,
      {
        document: { url: tmpFile },
        mimetype: mimeType,
        fileName,
        caption,
      },
      { quoted: m },
    )
    m.react("✅")
  } catch (e) {
    console.error(e)
    m.react("☢")
    m.reply("❌ Gagal mengambil data TeraBox, coba lagi nanti")
  } finally {
    if (tmpFile) {
      await fs.promises.unlink(tmpFile).catch(() => {})
      await fs.promises.unlink(`${tmpFile}.mp4`).catch(() => {})
    }
  }
}

export { pluginConfig as config, handler }
