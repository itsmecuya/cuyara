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
import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { Readable, Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { resolvePublicHttpsTarget, createPinnedLookup } from '../../src/lib/system/safe-remote-audio.js'
import { getRuntimeTempDir } from '../../src/lib/system/runtime-env.js'

const reactTo = ElysiaRuntime.reactTo;

const pluginConfig = {
    name: "webtoapk",
    alias: ["web2apk"],
    category: "tools",
    description: "Fitur tools webtoapk",
    usage: ".webtoapk",
    example: ".webtoapk",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 1,
    isEnabled: true
}

  const BASE_URL = 'https://webappcreator.amethystlab.org'
  const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36'
  const BUILD_TIMEOUT_MS = 300_000
  const POLL_TIMEOUT_MS = 600_000
  const POLL_INTERVAL_MS = 5_000
  const MAX_APK_BYTES = 100 * 1024 * 1024
  const MAX_ICON_BYTES = 5 * 1024 * 1024
  const MAX_REDIRECTS = 3

  const DEFAULT_ICON = Buffer.from(
    '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2d420000000049454e44ae426082',
    'hex'
  )

  const activeChats = new Set()
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

  function absUrl(u) {
    const parsed = new URL(String(u || ''), BASE_URL)
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) throw new Error('URL APK harus HTTPS yang valid.')
    return parsed.toString()
  }

  async function getBuildStatus(projectId) {
    const id = String(projectId).trim()
    const res = await fetch(`${BASE_URL}/api/build-status/${encodeURIComponent(id)}`, {
      headers: { 'User-Agent': UA, Accept: 'application/json' },
      signal: AbortSignal.timeout(30_000),
    })

    if (res.status === 404) {
      try {
        const head = await fetch(`${BASE_URL}/download/${encodeURIComponent(id)}.apk`, {
          method: 'HEAD',
          headers: { 'User-Agent': UA },
          signal: AbortSignal.timeout(15_000),
        })
        if (head.ok) return { projectId: id, status: 'completed', downloadUrl: `${BASE_URL}/download/${id}.apk` }
      } catch {  }
      throw new Error(`Build "${id}" tidak ditemukan (HTTP 404)`)
    }
    if (!res.ok) throw new Error(`Gagal cek status build: HTTP ${res.status}`)

    const data = await res.json()
    if (data.status === 'completed') data.downloadUrl = `${BASE_URL}/download/${id}.apk`
    return data
  }

  async function buildApk({ websiteUrl, appName, packageName, icon, iconName, iconType }) {
    const pkg = packageName || `com.${appName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'web'}.app`

    const form = new FormData()
    form.append('websiteUrl', websiteUrl)
    form.append('appName', appName)
    form.append('packageName', pkg)
    form.append('versionName', '1.0.0')
    form.append('versionCode', '1')
    form.append('icon', new Blob([icon], { type: iconType }), iconName)

    const res = await fetch(`${BASE_URL}/api/build-apk`, {
      method: 'POST',
      headers: { 'User-Agent': UA, Origin: BASE_URL, Referer: `${BASE_URL}/` },
      body: form,
      signal: AbortSignal.timeout(BUILD_TIMEOUT_MS),
    })

    const raw = await res.text()
    let data
    try { data = JSON.parse(raw) } catch { throw new Error(`Server membalas non-JSON: ${raw.slice(0, 120)}`) }
    if (!res.ok) throw new Error(`Build ditolak: ${data.error || raw.slice(0, 120)}`)

    if (!data.projectId && data.downloadUrl) {
      const m = data.downloadUrl.match(/\/download\/([a-zA-Z0-9\-_]+)\.apk/)
      if (m) data.projectId = m[1]
    }
    if (data.downloadUrl) {
      data.downloadUrl = absUrl(data.downloadUrl)
      if (!data.status) data.status = 'completed'
    }
    return { ...data, packageName: pkg }
  }

  async function waitForBuild(first) {
    if (first.downloadUrl || first.status === 'completed') return first
    if (!first.projectId) throw new Error('Server tidak mengembalikan projectId / link download')

    const t0 = Date.now()
    while (Date.now() - t0 < POLL_TIMEOUT_MS) {
      const st = await getBuildStatus(first.projectId)
      if (st.status === 'completed' || st.downloadUrl) return st
      if (st.status === 'failed' || st.error) throw new Error(`Kompilasi APK gagal: ${st.error || 'unknown'}`)
      await sleep(POLL_INTERVAL_MS)
    }
    throw new Error(`Build kelamaan (>${Math.round(POLL_TIMEOUT_MS / 1000)} detik)`)
  }

  async function downloadApk(url) {
    let current = new URL(absUrl(url))
    const controller = AbortSignal.timeout(180_000)
    const tempDir = getRuntimeTempDir('tmp')
    await fs.promises.mkdir(tempDir, { recursive: true })
    const filePath = path.join(tempDir, `webtoapk_${randomUUID()}.apk`)
    let received = 0
    let saved = false
    try {
      for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects++) {
        const { hostname, addresses } = await resolvePublicHttpsTarget(current.toString())
        const dispatcher = new Agent({ connect: { lookup: createPinnedLookup(hostname, addresses) } })
        let response
        try {
          response = await fetch(current, {
            dispatcher,
            redirect: 'manual',
            headers: { 'User-Agent': UA, Referer: `${BASE_URL}/` },
            signal: controller,
          })
          if ([301, 302, 303, 307, 308].includes(response.status)) {
            const location = response.headers.get('location')
            await response.body?.cancel().catch(() => {})
            if (!location || redirects === MAX_REDIRECTS) throw new Error('Redirect unduhan APK melebihi batas.')
            current = new URL(location, current)
            continue
          }
          if (!response.ok || !response.body) throw new Error(`Gagal unduh APK: HTTP ${response.status}`)
          const declared = Number(response.headers.get('content-length') || 0)
          if (declared > MAX_APK_BYTES) throw new Error('APK terlalu besar untuk dikirim (>100MB)')
          const limiter = new Transform({
            transform(chunk, encoding, callback) {
              received += chunk.length
              if (received > MAX_APK_BYTES) return callback(new Error('APK melebihi batas 100 MB.'))
              callback(null, chunk)
            },
          })
          await pipeline(Readable.fromWeb(response.body), limiter, fs.createWriteStream(filePath, { flags: 'wx' }), { signal: controller })
          if (received < 1000) throw new Error('File APK kosong / rusak')
          saved = true
          return { filePath, size: received }
        } finally {
          await dispatcher.close().catch(() => {})
        }
      }
      throw new Error('Redirect unduhan APK tidak valid.')
    } finally {
      if (!saved) await fs.promises.unlink(filePath).catch(() => {})
    }
  }

  function sniffImage(buf) {
    if (!Buffer.isBuffer(buf) || buf.length < 12) return null
    if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return { type: 'image/png', ext: 'png' }
    if (buf[0] === 0xff && buf[1] === 0xd8) return { type: 'image/jpeg', ext: 'jpg' }
    if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return { type: 'image/webp', ext: 'webp' }
    return null
  }

  function parseInput(text) {
    const raw = String(text || '').trim()
    if (!raw) return null
    const [left, pkgPart] = raw.split('|').map((s) => s.trim())
    const m = left.match(/^(\S+)\s+(.+)$/)
    if (!m) return { url: left, name: '', pkg: pkgPart || '' }
    return { url: m[1], name: m[2].trim(), pkg: pkgPart || '' }
  }

  const normalizeUrl = (u) => (/^https?:\/\//i.test(u) ? u : `https://${u}`)

  async function handler(m, { sock, text, prefix, command, reply }) {
    const p = prefix || '.'
    const cmd = command || 'webtoapk'
    const input = parseInput(text)

    if (!input || !input.url || !input.name) {
      return reply(
        '📱 *WEBSITE KE APK*\n\n' +
        'Ubah website jadi aplikasi Android (WebView).\n\n' +
        '*Cara pakai:*\n' +
        `> ${p}${cmd} <url> <nama aplikasi>\n` +
        `> ${p}${cmd} <url> <nama aplikasi> | <package>\n\n` +
        '*Contoh:*\n' +
        `> ${p}${cmd} https://example.com Toko Saya\n` +
        `> ${p}${cmd} https://example.com Toko Saya | com.toko.saya\n\n` +
        '*Info:*\n' +
        '> Reply / kirim gambar bareng command buat ikon aplikasi (opsional)\n' +
        '> Proses build ±1–5 menit'
      )
    }

    let websiteUrl
    try {
      websiteUrl = (await resolvePublicHttpsTarget(new URL(normalizeUrl(input.url)).toString())).url.toString()
      if (websiteUrl.length > 2048) throw new Error('URL terlalu panjang.')
    } catch (error) {
      return reply('❌ URL website harus HTTPS publik: ' + (error?.message || 'URL tidak valid.'))
    }

    const appName = input.name.slice(0, 40)
    let packageName = input.pkg || undefined
    if (packageName && !/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/i.test(packageName)) {
      return reply('❌ Nama package tidak valid.\n\n> Contoh: com.toko.saya')
    }

    if (activeChats.has(m.chat)) return reply('⏳ Masih ada proses build di chat ini, tunggu selesai dulu ya.')
    activeChats.add(m.chat)
    let apkFilePath = ''
    await reactTo(sock, m, '⏳')

    try {
      let icon = DEFAULT_ICON
      let iconInfo = { type: 'image/png', ext: 'png' }
      const imgSrc = (m.quoted?.mtype === 'imageMessage' && m.quoted.download) ? m.quoted
        : (m.mtype === 'imageMessage' && m.download) ? m : null
      if (imgSrc) {
        try {
          const buf = await imgSrc.download()
          const info = sniffImage(buf)
          if (info && buf.length <= MAX_ICON_BYTES) { icon = buf; iconInfo = info }
        } catch {  }
      }

      await reply(
        `🔨 *Build dimulai*\n\n` +
        `> Nama   : ${appName}\n` +
        `> Website: ${websiteUrl}\n` +
        `> Package: ${packageName || 'otomatis'}\n` +
        `> Ikon   : ${imgSrc && icon !== DEFAULT_ICON ? 'custom' : 'default'}\n\n` +
        'Lagi dikompilasi di server cloud, tunggu 1–5 menit ya...'
      )

      const first = await buildApk({
        websiteUrl,
        appName,
        packageName,
        icon,
        iconName: `icon.${iconInfo.ext}`,
        iconType: iconInfo.type,
      })
      const done = await waitForBuild(first)

      const apk = await downloadApk(done.downloadUrl)
      apkFilePath = apk.filePath
      const safeName = appName.replace(/[\\/:*?"<>|]/g, '').trim() || 'app'

      await sock.sendMessage(m.chat, {
        document: { url: apk.filePath },
        mimetype: 'application/vnd.android.package-archive',
        fileName: `${safeName}.apk`,
        caption:
          `✅ *APK berhasil dibuat*\n\n` +
          `> Nama   : ${appName}\n` +
          `> Package: ${first.packageName}\n` +
          `> Ukuran : ${(apk.size / 1024 / 1024).toFixed(2)} MB`,
      }, { quoted: m })

      await reactTo(sock, m, '✅')
    } catch (err) {
      console.error('[WEBTOAPK ERROR]', err)
      await reactTo(sock, m, '❌')
      const msg = err?.name === 'TimeoutError' || /aborted|timeout/i.test(String(err?.message))
        ? 'Server build kelamaan merespons (timeout). Coba lagi nanti.'
        : (err?.message || 'Gagal membuat APK.')
      return reply(`❌ *Gagal membuat APK*\n\n> ${msg}`)
    } finally {
      activeChats.delete(m.chat)
      if (apkFilePath) await fs.promises.unlink(apkFilePath).catch(() => {})
    }
  }

export { pluginConfig as config, handler }
