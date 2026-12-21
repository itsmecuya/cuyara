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
import { Transform, Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'

const pluginConfig = {
  name: "gitclone",
  alias: [],
  category: "download",
  description: "gitclone",
  usage: ".gitclone",
  example: ".gitclone",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 1,
  isEnabled: true
}

const MAX_ARCHIVE_BYTES = 100 * 1024 * 1024
const ALLOWED_HOSTS = new Set(['api.github.com', 'github.com', 'codeload.github.com'])

function assertGitHubUrl(value) {
  const url = new URL(value)
  if (url.protocol !== 'https:' || !ALLOWED_HOSTS.has(url.hostname) || url.username || url.password) {
    throw new Error('Redirect arsip GitHub tidak tepercaya.')
  }
  return url
}

async function requestGitHub(url, method = 'GET') {
  let current = assertGitHubUrl(url)
  for (let redirects = 0; redirects <= 3; redirects++) {
    const response = await fetch(current, {
      method,
      redirect: 'manual',
      signal: AbortSignal.timeout(20_000),
      headers: { 'User-Agent': 'CUYARA-Pro' }
    })
    if (![301, 302, 303, 307, 308].includes(response.status)) return { response, url: current }
    const location = response.headers.get('location')
    await response.body?.cancel().catch(() => {})
    if (!location || redirects === 3) throw new Error('Redirect arsip GitHub tidak valid atau terlalu banyak.')
    current = assertGitHubUrl(new URL(location, current).toString())
  }
  throw new Error('Gagal mengikuti redirect GitHub.')
}

async function handler(m, { conn, args, usedPrefix, command }) {
  if (!args[0]) throw \`Example user \${usedPrefix}\${command} https://github.com/ImYanXiao/Elaina-MultiDevice\`
  let input
  try { input = new URL(args[0]) } catch { throw 'Url Tidak Valid!' }
  if (input.protocol !== 'https:' || input.hostname !== 'github.com' || input.username || input.password) throw 'Url Tidak Valid!'

  const segments = input.pathname.split('/').filter(Boolean)
  if (segments.length < 2) throw 'Url Tidak Valid!'
  const [user, rawRepo] = segments
  const repo = rawRepo.replace(/\.git$/i, '')
  if (!/^[A-Za-z0-9_.-]{1,100}$/.test(user) || !/^[A-Za-z0-9_.-]{1,100}$/.test(repo)) throw 'Url Tidak Valid!'

  const url = \`https://api.github.com/repos/\${encodeURIComponent(user)}/\${encodeURIComponent(repo)}/zipball\`
  let tmpPath
  try {
    const { response: head, url: finalUrl } = await requestGitHub(url, 'HEAD')
    const disposition = head.headers.get('content-disposition')
    if (!head.ok || !disposition) throw new Error('Repo tidak ditemukan atau bersifat private!')
    const rawFilename = disposition.match(/filename="?([^";]+)"?/i)?.[1] || \`\${repo}.zip\`
    const filename = path.basename(rawFilename).replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 160) || 'repository.zip'
    const declared = Number(head.headers.get('content-length') || 0)
    if (Number.isFinite(declared) && declared > MAX_ARCHIVE_BYTES) throw new Error('Arsip repository melebihi batas 100 MB.')

    await m.reply('D o w n l o a d i n g. . .')
    const { response } = await requestGitHub(finalUrl.toString(), 'GET')
    if (!response.ok || !response.body) throw new Error(\`Gagal mengunduh arsip GitHub (HTTP \${response.status}).\`)
    const contentLength = Number(response.headers.get('content-length') || 0)
    if (Number.isFinite(contentLength) && contentLength > MAX_ARCHIVE_BYTES) {
      await response.body.cancel().catch(() => {})
      throw new Error('Arsip repository melebihi batas 100 MB.')
    }

    tmpPath = path.join(tmpdir(), \`cuyara-gitclone-\${randomUUID()}.zip\`)
    let received = 0
    const limiter = new Transform({
      transform(chunk, encoding, callback) {
        received += chunk.length
        if (received > MAX_ARCHIVE_BYTES) return callback(new Error('Arsip repository melebihi batas 100 MB.'))
        callback(null, chunk)
      }
    })
    await pipeline(Readable.fromWeb(response.body), limiter, createWriteStream(tmpPath, { flags: 'wx', mode: 0o600 }))
    await conn.sendFile(m.chat, tmpPath, filename, null, m)
  } catch (error) {
    throw error.message || 'Gagal mengunduh repository GitHub.'
  } finally {
    if (tmpPath) await unlink(tmpPath).catch(() => {})
  }
}

export { pluginConfig as config, handler }
