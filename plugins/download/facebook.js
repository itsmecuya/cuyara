/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import axios from 'axios'
import { Agent } from 'undici'
import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { Readable, Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { resolvePublicHttpsTarget, createPinnedLookup } from '../../src/lib/system/safe-remote-audio.js'
import { getRuntimeTempDir } from '../../src/lib/system/runtime-env.js'

const MAX_VIDEO_BYTES = 100 * 1024 * 1024
const MAX_REDIRECTS = 3

function validateFacebookUrl(input) {
  let url
  try { url = new URL(/^https:\/\//i.test(input) ? input : 'https://' + input) } catch { throw new Error('URL Facebook tidak valid.') }
  const host = url.hostname.toLowerCase()
  const allowed = host === 'fb.watch' || host === 'fb.com' || host.endsWith('.fb.com') || host === 'facebook.com' || host.endsWith('.facebook.com')
  if (url.protocol !== 'https:' || !allowed || url.username || url.password) throw new Error('Gunakan URL HTTPS Facebook yang valid.')
  return url.toString()
}

const pluginConfig = {
    name: "facebook",
    alias: ["fb"],
    category: "download",
    description: "facebook",
    usage: ".facebook",
    example: ".facebook",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 1,
    isEnabled: true
}

  async function getToken() {
    const url = "https://fbdownloader.to/id";
    const { data: html } = await axios.get(url, {
      timeout: 15000,
      maxContentLength: 2 * 1024 * 1024,
      maxBodyLength: 2 * 1024 * 1024,
      headers: {
        "User-Agent": "Mozilla/5.0",
        "Accept-Language": "id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7"
      }
    });

    const regex = /k_exp="(.*?)".*?k_token="(.*?)"/s;
    const match = html.match(regex);
    if (!match) throw new Error("Token tidak ditemukan");

    return {
      k_exp: match[1],
      k_token: match[2]
    };
  }

  async function fbDownloader(fbUrl) {
    const { k_exp, k_token } = await getToken();

    const payload = new URLSearchParams({
      k_exp,
      k_token,
      p: "home",
      q: fbUrl,
      lang: "id",
      v: "v2",
      W: ""
    });

    const { data } = await axios.post("https://fbdownloader.to/api/ajaxSearch", payload, {
      timeout: 20000,
      maxContentLength: 2 * 1024 * 1024,
      maxBodyLength: 2 * 1024 * 1024,
      headers: {
        "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
        "User-Agent": "Mozilla/5.0",
        "X-Requested-With": "XMLHttpRequest",
        "Origin": "https://fbdownloader.to",
        "Referer": "https://fbdownloader.to/id"
      }
    });

    if (!data || !data.data) throw new Error("Gagal mengambil data video");

    const html = data.data;
    const results = [];

    const rowRegex = /<td class="video-quality">(.*?)<\/td>[\s\S]*?(?:href="(.*?)"|data-videourl="(.*?)")/g;
    let match;
    while ((match = rowRegex.exec(html)) !== null) {
      const quality = match[1].trim();
      const url = match[2] || match[3];
      if (quality && url) results.push({ quality, url });
    }

    return results;
  }

  async function downloadVideoToTemp(rawUrl) {
    let current = new URL(rawUrl)
    const signal = AbortSignal.timeout(90000)
    const tempDir = getRuntimeTempDir('tmp')
    await fs.promises.mkdir(tempDir, { recursive: true })
    const filePath = path.join(tempDir, `facebook_${randomUUID()}.mp4`)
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
            if (!location || redirects === MAX_REDIRECTS) throw new Error('Redirect video Facebook melebihi batas.')
            current = new URL(location, current)
            continue
          }
          if (!response.ok || !response.body) throw new Error('Video Facebook gagal diunduh (HTTP ' + response.status + ').')
          const declared = Number(response.headers.get('content-length') || 0)
          if (declared > MAX_VIDEO_BYTES) throw new Error('Video melebihi batas 100 MB.')
          const limiter = new Transform({
            transform(chunk, encoding, callback) {
              received += chunk.length
              if (received > MAX_VIDEO_BYTES) return callback(new Error('Video melebihi batas 100 MB.'))
              callback(null, chunk)
            },
          })
          await pipeline(Readable.fromWeb(response.body), limiter, fs.createWriteStream(filePath, { flags: 'wx' }), { signal })
          if (!received) throw new Error('Video kosong.')
          saved = true
          return { filePath, size: received }
        } finally {
          await dispatcher.close().catch(() => {})
        }
      }
      throw new Error('Redirect video Facebook tidak valid.')
    } finally {
      if (!saved) await fs.promises.unlink(filePath).catch(() => {})
    }
  }

  async function handler(m, { conn, text }) {
    if (!text) return m.reply("Masukkan link Facebook terlebih dahulu, contoh:\\n.fb https://facebook.com/...");

    let tempFile = ''
    try {
      const facebookUrl = validateFacebookUrl(text.trim())
      const results = await fbDownloader(facebookUrl)
      if (!results.length) return m.reply("❌ Tidak ada video ditemukan.")

      const videoUrl = new URL(results[0].url, 'https://fbdownloader.to/').toString()
      const downloaded = await downloadVideoToTemp(videoUrl)
      tempFile = downloaded.filePath
      await conn.sendMessage(m.chat, {
        video: { url: tempFile },
        mimetype: 'video/mp4',
        caption: `📥 Download dari Facebook\\nKualitas: ${results[0].quality}\\nUkuran: ${(downloaded.size / 1024 / 1024).toFixed(2)} MB`
      }, { quoted: m })
    } catch (error) {
      await m.reply("❌ Gagal mengunduh video: " + (error?.message || error))
    } finally {
      if (tempFile) await fs.promises.unlink(tempFile).catch(() => {})
    }
  };

export { pluginConfig as config, handler }
