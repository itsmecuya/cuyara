/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { ElysiaRuntime } from '../../src/lib/system/bridge.js'
import { Agent } from 'undici'
import { lookup as dnsLookup } from 'node:dns/promises'
import { isIP } from 'node:net'
import { createPinnedLookup, isPublicAddress } from '../../src/lib/system/safe-remote-audio.js'

const pluginConfig = {
    name: "fetch",
    alias: ["geturl", "urlfetch", "fetchfile"],
    category: "tools",
    description: "Fitur tools get",
    usage: ".get",
    example: ".get",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

  const MAX_BYTES = 20 * 1024 * 1024
  const MAX_TEXT = 3500
  const MAX_REDIRECT = 5

  async function resolvePublicTarget(url) {
      if (!/^https?:$/.test(url.protocol) || url.username || url.password) {
          throw new Error('Hanya URL http / https publik tanpa kredensial yang didukung.')
      }
      const rawHost = url.hostname.toLowerCase()
      const host = rawHost.startsWith('[') && rawHost.endsWith(']') ? rawHost.slice(1, -1) : rawHost
      if (!host || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local')) {
          throw new Error('Alamat itu tidak diizinkan (jaringan internal).')
      }
      const family = isIP(host)
      const addresses = family
          ? [{ address: host, family }]
          : await dnsLookup(host, { all: true, verbatim: true })
      if (!addresses.length || addresses.some(({ address }) => !isPublicAddress(address))) {
          throw new Error('Alamat itu tidak diizinkan (jaringan internal).')
      }
      return { host, addresses }
  }

  async function fetchSafe(start) {
      let url = start
      for (let i = 0; i <= MAX_REDIRECT; i++) {
          const { host, addresses } = await resolvePublicTarget(url)
          const dispatcher = new Agent({
              connect: { lookup: createPinnedLookup(host, addresses) }
          })
          let res
          try {
              res = await fetch(url, {
                  dispatcher,
                  redirect: 'manual',
                  signal: AbortSignal.timeout(20_000),
                  headers: { 'user-agent': 'Mozilla/5.0 (compatible; BaseBot)', accept: '*/*' }
              })
          } catch (error) {
              await dispatcher.close().catch(() => {})
              throw error
          }
          const loc = res.headers.get('location')
          if (res.status >= 300 && res.status < 400 && loc) {
              await res.body?.cancel().catch(() => {})
              await dispatcher.close()
              url = new URL(loc, url)
              continue
          }
          return { res, url, dispatcher }
      }
      throw new Error('Terlalu banyak redirect.')
  }

  async function readBody(res) {
      const declared = Number(res.headers.get('content-length') || 0)
      if (declared > MAX_BYTES) {
          await res.body?.cancel().catch(() => {})
          throw new Error('Ukuran file melebihi 20 MB.')
      }
      if (!res.body) throw new Error('Respons URL tidak memiliki isi.')
      const reader = res.body.getReader()
      const chunks = []
      let size = 0
      try {
          while (true) {
              const { done, value } = await reader.read()
              if (done) break
              size += value.byteLength
              if (size > MAX_BYTES) {
                  await reader.cancel()
                  throw new Error('Ukuran file melebihi 20 MB.')
              }
              chunks.push(Buffer.from(value))
          }
          return Buffer.concat(chunks, size)
      } catch (error) {
          await reader.cancel().catch(() => {})
          throw error
      } finally {
          reader.releaseLock()
      }
  }

  function fileNameOf(res, url, fallbackExt) {
      const cd = res.headers.get('content-disposition') || ''
      const fromHeader = cd.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i)?.[1]
      const fromUrl = decodeURIComponent(url.pathname.split('/').filter(Boolean).pop() || '')
      const name = (fromHeader || fromUrl || 'file').replace(/[\\/:*?"<>|]/g, '_')
      return /\.[a-z0-9]{1,5}$/i.test(name) ? name : `${name}.${fallbackExt}`
  }

  const TEXT_EXT = /\.(txt|md|json|js|mjs|cjs|ts|jsx|tsx|html?|css|csv|xml|ya?ml|log|sh|py|php|java|c|cpp|h|go|rs|sql|ini|env|conf|toml)$/i

  async function deliver(m, sock, jid, { buffer, mime, filename }) {
      const isText = /^text\/|json|xml|javascript|yaml|csv/.test(mime) || TEXT_EXT.test(filename)

      if (isText) {
          let out = buffer.toString('utf8')
          if (/json/.test(mime) || /\.json$/i.test(filename)) { try { out = JSON.stringify(JSON.parse(out), null, 2) } catch {} }
          await m.reply(out.slice(0, 65536) || '(kosong)')
          return sock.sendMessage(jid, {
              document: Buffer.from(out, 'utf8'),
              fileName: filename,
              mimetype: mime && mime !== 'application/octet-stream' ? mime : 'text/plain'
          }, { quoted: m })
      }

      const caption = [
          '乂 *FETCH URL*',
          '',
          `📦 *Name:* ${filename}`,
          `📄 *Type:* ${mime}`,
          `📏 *Size:* ${(buffer.length / 1024 / 1024).toFixed(2)} MB`
      ].join('\n')

      if (mime === 'image/webp') return sock.sendMessage(jid, { sticker: buffer }, { quoted: m })
      if (/^image\//.test(mime)) return sock.sendMessage(jid, { image: buffer, mimetype: mime, caption }, { quoted: m })
      if (/^video\//.test(mime)) return sock.sendMessage(jid, { video: buffer, mimetype: mime, caption, fileName: filename }, { quoted: m })
      if (/^audio\//.test(mime)) return sock.sendMessage(jid, { audio: buffer, mimetype: mime, fileName: filename, ptt: false }, { quoted: m })
      return sock.sendMessage(jid, { document: buffer, mimetype: mime, fileName: filename, caption }, { quoted: m })
  }

  const EXT_OF = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'video/mp4': 'mp4', 'audio/mpeg': 'mp3', 'audio/ogg': 'ogg', 'application/pdf': 'pdf', 'application/zip': 'zip' }

  async function handler(m, { sock, jid, text, prefix, command }) {
      const urlInText = (text || '').match(/https?:\/\/\S+/i)?.[0]
      const file = !urlInText ? (m.isMedia ? m : (m.quoted?.isMedia ? m.quoted : null)) : null

      if (file) {
          const declared = Number(String(file.fileLength?.toString?.() ?? file.fileLength ?? 0))
          if (declared > MAX_BYTES) return m.reply('Ukuran file melebihi 20 MB.')

          let buffer
          try {
              buffer = await file.download()
          } catch (e) {
              return m.reply(`Gagal mengunduh file: ${e?.message || e}`)
          }
          if (buffer.length > MAX_BYTES) return m.reply('Ukuran file melebihi 20 MB.')

          const mime = String(file.mimetype || 'application/octet-stream').split(';')[0].trim().toLowerCase()
          const filename = file.fileName || `file.${EXT_OF[mime] || 'bin'}`
          return deliver(m, sock, jid, { buffer, mime, filename })
      }

      const input = urlInText || (m.quoted?.text || '').match(/https?:\/\/\S+/i)?.[0]
      if (!input) {
          return m.reply(`Contoh:\n${prefix || '.'}${command} https://example.com/file.pdf\n\nAtau reply / kirim file (pdf, js, zip, dll) dengan caption *${prefix || '.'}${command}*`)
      }

      let target
      try { target = new URL(input) } catch { return m.reply('URL tidak valid.') }

      let res, url, dispatcher, buffer
      try {
          ({ res, url, dispatcher } = await fetchSafe(target))
          buffer = await readBody(res)
      } catch (e) {
          return m.reply(`Gagal mengambil / membaca URL: ${e?.message || e}`)
      } finally {
          await dispatcher?.close().catch(() => {})
      }

      const mime = (res.headers.get('content-type') || 'application/octet-stream').split(';')[0].trim().toLowerCase()

      const isText = /^text\/|json|xml|javascript|yaml|csv/.test(mime)
      const ext = /json/.test(mime) ? 'json' : /html/.test(mime) ? 'html' : isText ? 'txt' : (EXT_OF[mime] || 'bin')
      await deliver(m, sock, jid, { buffer, mime, filename: fileNameOf(res, url, ext) })
  }

export { pluginConfig as config, handler }
