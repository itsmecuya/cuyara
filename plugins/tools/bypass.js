/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import fs from 'fs'
import axios from 'axios'
import * as cheerio from 'cheerio'
import { gotScraping } from 'got-scraping'

const pluginConfig = {
    name: "bypass",
    alias: ["bypasssfl", "sfl"],
    category: "tools",
    description: "Bypass shortlink (SFL.gl / SafelinkU, Sub2Unlock, VPLink, Bicolink)",
    usage: ".bypass <url> atau .sfl <url>",
    example: ".sfl https://sfl.gl/xxxxx",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 1,
    isEnabled: true
}

  const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36'
  const sleep = ms => new Promise(r => setTimeout(r, ms))

  const SFL_HOSTS = ['sfl.gl', 'safelinku.com', 'safelinku.net', 'idsly.bid', 'idsly.net']
  const isSflHost = h => SFL_HOSTS.some(d => h === d || h.endsWith('.' + d))

  const PROVIDERS = [
      { name: 'SafelinkU (SFL.gl)', match: isSflHost, run: safelinku },
      { name: 'Sub2Unlock', match: h => /(^|\.)sub2unlock\.[a-z]+$/.test(h), run: sub2unlock },
      { name: 'VPLink', match: h => h === 'vplink.in' || h.endsWith('.vplink.in'), run: vplink },
      { name: 'Bicolink', match: h => h === 'bicolink.com' || h.endsWith('.bicolink.com'), run: bicolink },
  ]

  function isValidExternalDest(candidate, srcHost) {
      if (!candidate || typeof candidate !== 'string') return false
      const u = candidate.trim()
      if (!/^https?:\/\//i.test(u)) return false
      try {
          const h = new URL(u).hostname.toLowerCase()
          if (h === srcHost || isSflHost(h)) return false
          return true
      } catch {
          return false
      }
  }

  function findChromeBinary() {
      const candidates = [
          process.env.CHROME_PATH,
          process.env.PUPPETEER_EXECUTABLE_PATH,
          '/usr/bin/google-chrome',
          '/usr/bin/google-chrome-stable',
          '/usr/bin/chromium',
          '/usr/bin/chromium-browser',
      ]
      return candidates.find(p => p && fs.existsSync(p)) || null
  }

  async function tryBypassApis(url, srcHost) {
      const endpoints = [
          `https://api.bypass.vip/bypass?url=${encodeURIComponent(url)}`,
          `https://api.siputzx.my.id/api/tools/bypass?url=${encodeURIComponent(url)}`,
          `https://api.vreden.my.id/api/tools/bypass?url=${encodeURIComponent(url)}`,
          `https://api.nexray.eu.cc/tools/bypass?url=${encodeURIComponent(url)}`,
          `https://api.agatz.xyz/api/bypass?url=${encodeURIComponent(url)}`,
          `https://api.ryzendesu.vip/api/tool/bypass?url=${encodeURIComponent(url)}`,
      ]

      const extract = (d) => {
          if (!d) return null
          if (typeof d === 'string') return d
          return (
              d?.result?.url ||
              d?.result?.destination ||
              d?.result?.link ||
              (typeof d?.result === 'string' ? d.result : null) ||
              d?.data?.url ||
              d?.data?.destination ||
              d?.data?.link ||
              (typeof d?.data === 'string' ? d.data : null) ||
              d?.destination ||
              d?.url ||
              null
          )
      }

      const settled = await Promise.allSettled(
          endpoints.map(async (ep) => {
              const res = await axios.get(ep, {
                  headers: { 'User-Agent': UA, Accept: 'application/json' },
                  timeout: 12000,
                  validateStatus: () => true,
              })
              const cand = extract(res.data)
              if (isValidExternalDest(cand, srcHost)) return cand.trim()
              throw new Error('invalid')
          })
      )

      for (const r of settled) {
          if (r.status === 'fulfilled' && r.value) return r.value
      }
      return null
  }

  async function safelinku(url) {
      const srcHost = new URL(url).hostname.toLowerCase()

      // Layer 1: Browserless HTTP dengan TLS impersonation (got-scraping) + form /links/go
      try {
          const jar = []
          const addCookies = (headers) => {
              const sc = headers?.['set-cookie'] || []
              for (const c of Array.isArray(sc) ? sc : [sc]) {
                  if (c) jar.push(String(c).split(';')[0])
              }
          }

          const r1 = await gotScraping.get(url, {
              headerGeneratorOptions: { browsers: ['chrome'], operatingSystems: ['windows'] },
              followRedirect: true,
              throwHttpErrors: false,
              timeout: { request: 16000 },
          })
          addCookies(r1.headers)

          if (r1.url && isValidExternalDest(r1.url, srcHost)) {
              return [r1.url]
          }

          const html1 = String(r1.body || '')
          if (html1 && !/Just a moment|cf-browser-verification/i.test(html1)) {
              const $ = cheerio.load(html1)
              const base = new URL(r1.url || url).origin

              const directHref =
                  $('a.get-link, a#get-link, a[id*="go"], a.btn-go').attr('href') ||
                  html1.match(/(?:window\.location(?:\.href)?|destination_url|target_url)\s*=\s*["'](https?:\/\/[^"']+)["']/i)?.[1]
              if (isValidExternalDest(directHref, srcHost)) {
                  return [directHref]
              }

              // Cek base64 URL di query param ?url= / ?go=
              try {
                  const uObj = new URL(r1.url || url)
                  for (const key of ['url', 'go', 'r', 'link', 'target']) {
                      const v = uObj.searchParams.get(key)
                      if (!v) continue
                      if (isValidExternalDest(v, srcHost)) return [v]
                      try {
                          const dec = Buffer.from(v, 'base64').toString('utf8')
                          if (isValidExternalDest(dec, srcHost)) return [dec]
                      } catch {}
                  }
              } catch {}

              // Cek form #go-link (pola standar AdLinkFly / SafelinkU)
              const form = $('#go-link, form[action*="/links/go"]').first()
              if (form.length) {
                  const action = form.attr('action') || '/links/go'
                  const goUrl = action.startsWith('http') ? action : `${base}${action.startsWith('/') ? '' : '/'}${action}`
                  const params = new URLSearchParams()
                  form.find('input[name]').each((_, el) => {
                      params.set($(el).attr('name'), $(el).val() || '')
                  })
                  await sleep(5200)
                  const rGo = await gotScraping.post(goUrl, {
                      body: params.toString(),
                      headers: {
                          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
                          'X-Requested-With': 'XMLHttpRequest',
                          Accept: 'application/json, text/javascript, */*; q=0.01',
                          Origin: base,
                          Referer: r1.url || url,
                          Cookie: jar.join('; '),
                      },
                      throwHttpErrors: false,
                      timeout: { request: 16000 },
                  })
                  try {
                      const j = JSON.parse(rGo.body)
                      const dest = j?.url || j?.data?.url || j?.destination
                      if (isValidExternalDest(dest, srcHost)) return [dest]
                  } catch {}
              }
          }
      } catch {}

      // Layer 2: Multi-endpoint API bypass paralel (100% browserless, tanpa butuh Chrome!)
      const apiHit = await tryBypassApis(url, srcHost)
      if (apiHit) return [apiHit]

      // Layer 3: Puppeteer HANYA jika Chrome/Chromium benar-benar terpasang di server
      const chromeBin = findChromeBinary()
      if (!chromeBin) {
          throw new Error('Link SFL.gl dilindungi Cloudflare/captcha & semua server bypass sedang penuh. Coba lagi sebentar ya.')
      }

      const browser = await launchBrowser(chromeBin)
      try {
          const page = await browser.newPage()
          await page.setUserAgent(UA)
          page.setDefaultNavigationTimeout(45000)

          let found = null
          page.on('response', async res => {
              if (found) return
              const rUrl = res.url()
              if (!/\/links\/go|safelinku|sfl\.gl/i.test(rUrl)) return
              const ct = res.headers()['content-type'] || ''
              if (!ct.includes('json')) return
              try {
                  const j = await res.json()
                  const cand = j?.url || j?.data?.url || j?.destination || j?.target
                  if (isValidExternalDest(cand, srcHost)) found = cand
              } catch {}
          })

          await page.goto(url, { waitUntil: 'domcontentloaded' })

          const until = Date.now() + 28000
          while (!found && Date.now() < until) {
              const curUrl = page.url()
              if (isValidExternalDest(curUrl, srcHost)) {
                  found = curUrl
                  break
              }

              const extracted = await page.evaluate(() => {
                  const a = document.querySelector('a.get-link, a#get-link, a.btn-go, a[href*="http"]:not([href*="sfl.gl"]):not([href*="safelinku"])')
                  if (a && a.href && !a.href.includes('javascript:')) {
                      const txt = (a.textContent || '').toLowerCase()
                      if (txt.includes('get link') || txt.includes('lanjut') || txt.includes('open') || a.classList.contains('get-link')) {
                          return a.href
                      }
                  }
                  const form = document.querySelector('#go-link, form[action*="/links/go"]')
                  if (form) {
                      const btn = form.querySelector('button:not([disabled]), input[type="submit"]:not([disabled])')
                      if (btn) btn.click()
                  }
                  const contBtn = Array.from(document.querySelectorAll('button, a')).find(el => {
                      const t = (el.textContent || '').trim().toLowerCase()
                      return /^(continue|lanjutkan|open link|get link|go to link|verify)$/i.test(t) && el.offsetParent !== null
                  })
                  if (contBtn) contBtn.click()
                  return null
              }).catch(() => null)

              if (isValidExternalDest(extracted, srcHost)) {
                  found = extracted
                  break
              }
              await sleep(1500)
          }

          if (!found) throw new Error('Gagal membypass SFL.gl (terhalang Cloudflare/captcha).')
          return [found]
      } finally {
          await browser.close().catch(() => {})
      }
  }

  async function sub2unlock(url) {
      const base = new URL(url).origin
      const mergeCookies = (jar, res) => {
          for (const c of res.headers['set-cookie'] || []) jar.push(c.split(';')[0])
          return jar
      }

      const r1 = await axios.get(url, { headers: { 'User-Agent': UA }, timeout: 20000 })
      const jar = mergeCookies([], r1)
      let $ = cheerio.load(r1.data)

      const p1 = new URLSearchParams({
          _method: 'POST',
          _csrfToken: $('input[name="_csrfToken"]').val() || '',
          ref: '',
          f_n: 'slc',
          '_Token[fields]': $('input[name="_Token[fields]"]').val() || '',
          '_Token[unlocked]': $('input[name="_Token[unlocked]"]').val() || '',
      })
      const r2 = await axios.post(url, p1.toString(), {
          headers: {
              'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded',
              Cookie: jar.join('; '), Origin: base, Referer: url,
          },
          validateStatus: () => true, timeout: 20000,
      })
      mergeCookies(jar, r2)

      $ = cheerio.load(r2.data)
      const form = $('#go-link')
      if (!form.length) throw new Error('Form #go-link tidak ditemukan (tahap 2).')
      const val = n => form.find(`input[name="${n}"]`).val() || ''

      const p2 = new URLSearchParams({
          _method: 'POST',
          _csrfToken: val('_csrfToken'),
          ad_form_data: val('ad_form_data'),
          '_Token[fields]': val('_Token[fields]'),
          '_Token[unlocked]': val('_Token[unlocked]'),
      })
      const r3 = await axios.post(`${base}/links/go`, p2.toString(), {
          headers: {
              'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded',
              Cookie: jar.join('; '), Origin: base, Referer: url,
              Accept: 'application/json, text/javascript, */*; q=0.01',
              'X-Requested-With': 'XMLHttpRequest',
          },
          validateStatus: () => true, timeout: 20000,
      })

      const out = r3.data?.url
      if (!out) throw new Error('Tidak ada URL pada balasan server.')
      if (/^https?:/i.test(out)) return [out]

      const redirect = new URL(`${base}/${out}`)
      const results = []
      for (const k of ['lnk1', 'lnk2', 'lnk3', 'lnk4', 'lnk5']) {
          const enc = redirect.searchParams.get(k)
          if (!enc) continue
          try { results.push(decodeURIComponent(Buffer.from(enc, 'base64').toString('utf8'))) } catch {}
      }
      if (!results.length) throw new Error('Link tujuan tidak bisa didekode.')
      return results
  }

  async function launchBrowser(executablePath = null) {
      const { default: puppeteer } = await import('puppeteer')
      const bin = executablePath || findChromeBinary()
      if (!bin) {
          throw new Error('Browser Chrome/Chromium tidak tersedia di server panel ini.')
      }
      return puppeteer.launch({
          headless: 'new',
          executablePath: bin,
          args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
      })
  }

  function watchGo(page, onUrl) {
      page.on('response', async res => {
          if (!res.url().includes('/links/go')) return
          try {
              const d = await res.json()
              if (d?.url && d.url !== '#') onUrl(d.url)
          } catch {}
      })
  }

  async function vplink(url) {
      const slug = url.replace(/\/+$/, '').split('/').pop()
      if (!slug) throw new Error('Slug tidak ditemukan.')

      const headers = { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8' }
      const jar = {}
      const save = res => {
          for (const c of res.headers.getSetCookie?.() || []) {
              const [k, ...v] = c.split(';')[0].split('=')
              if (k && v.length) jar[k.trim()] = v.join('=').trim()
          }
      }

      save(await fetch(url, { headers }))
      const r2 = await fetch(`https://jobskiki.in/studyeducates/studyuniversitiess/?studyinsurance=${slug}`, {
          headers: { ...headers, Referer: 'https://sarkarijobcorner.com/educatestudy/learn_more.php' },
      })
      save(r2)
      const m = (await r2.text()).match(/window\.location\.href\s*=\s*["']([^"']+)["']/)
      const jobArt = m ? m[1].replace(/\\\//g, '/') : 'https://jobskiki.in/studyeducates/'

      await fetch('https://jobskiki.in/studyeducates/learn_more.php', {
          headers: { ...headers, Referer: jobArt, Cookie: `PHPSESSID=${jar.PHPSESSID || ''}; _uocat=value` },
      })
      jar.ab = '2'

      const browser = await launchBrowser()
      try {
          const page = await browser.newPage()
          await page.setUserAgent(UA)
          page.setDefaultNavigationTimeout(45000)
          await page.setCookie(...Object.entries(jar).map(([name, value]) => ({ name, value, domain: 'vplink.in', path: '/' })))

          let found = null
          watchGo(page, u => { found = u })

          await page.goto(url, { waitUntil: 'domcontentloaded', referer: 'https://jobskiki.in/studyeducates/learn_more.php' })

          if (!found) {
              found = await page.evaluate(() => {
                  const og = document.querySelector('meta[property="og:url"], meta[name="og:url"]')
                  const c = og?.getAttribute('content')
                  return c && c.startsWith('http') ? c : null
              })
          }

          const until = Date.now() + 15000
          while (!found && Date.now() < until) {
              if (await page.$('#go-link')) {
                  await page.evaluate(() => {
                      const f = document.querySelector('#go-link')
                      const b = f?.querySelector('button, input[type=submit]')
                      if (b) b.click(); else f?.submit()
                  })
              }
              await sleep(1000)
          }
          if (!found) throw new Error('Gagal mengambil URL tujuan.')
          return [found]
      } finally {
          await browser.close().catch(() => {})
      }
  }

  function nonceAnswer(nonce) {
      let sum = 0
      for (let i = 0; i < nonce.length; i++) sum = (sum * 31 + nonce.charCodeAt(i) + i) % 1000000007
      return sum.toString(36)
  }

  async function bicolink(url) {
      const slug = url.replace(/\/+$/, '').split('/').pop()
      if (!slug) throw new Error('Slug tidak ditemukan.')

      const browser = await launchBrowser()
      try {
          const page = await browser.newPage()
          await page.setUserAgent(UA)
          page.setDefaultNavigationTimeout(45000)

          let found = null
          watchGo(page, u => { found = u })

          await page.goto(url, { waitUntil: 'networkidle2' })
          const freeUrl = `https://bicolink.com/al/free/${slug}`
          await page.goto(freeUrl, { waitUntil: 'networkidle2', referer: page.url() })

          const nonce = (await page.content()).match(/var\s+nonce\s*=\s*["']([^"']+)["']/)?.[1]
          if (nonce) {
              await page.evaluate(async (ans, s) => {
                  const fd = new FormData()
                  fd.append('nt_fb', ans)
                  fd.append('nt_dari', 'tantangan')
                  await fetch(`/al/verify/${s}`, { method: 'POST', body: fd, credentials: 'same-origin' })
              }, nonceAnswer(nonce), slug)
              await page.goto(freeUrl, { waitUntil: 'networkidle2' })
          }

          try {
              await page.waitForSelector('#wpsafe-link a', { timeout: 15000 })
              const href = await page.$eval('#wpsafe-link a', el => el.href)
              if (href) await page.goto(href, { waitUntil: 'networkidle2' })
          } catch {}

          const until = Date.now() + 25000
          while (!found && Date.now() < until) {
              if (await page.$('#go-link')) {
                  await sleep(5500)
                  await page.evaluate(() => {
                      const f = document.querySelector('#go-link')
                      const b = f?.querySelector('button, input[type=submit], a')
                      if (b) b.click(); else f?.submit()
                  })
                  await sleep(3000)
                  if (found) break
              }
              if (await page.$('#wpsafe-link a')) {
                  const next = await page.$eval('#wpsafe-link a', el => el.href)
                  if (next && next !== page.url()) {
                      await page.goto(next, { waitUntil: 'networkidle2' })
                      continue
                  }
              }
              await sleep(1000)
          }
          if (!found) throw new Error('Gagal mengambil URL tujuan.')
          return [found]
      } finally {
          await browser.close().catch(() => {})
      }
  }

  async function handler(m, { text, reply, prefix, command }) {
      const quoted = m.quoted?.text || m.quoted?.msg?.text || ''
      const raw = (String(text || '') + ' ' + quoted).match(/https?:\/\/[^\s]+/i)?.[0]

      if (!raw) {
          return reply(
              `🔓 *BYPASS SHORTLINK*\n\n` +
              `Penggunaan: *${prefix + command} <url>*\n` +
              `Contoh: ${prefix + command} https://sfl.gl/xxxxx\n\n` +
              `Didukung: ${PROVIDERS.map(p => p.name).join(', ')}\n` +
              `_Bisa juga pakai .sfl <url> atau membalas pesan berisi link._`
          )
      }

      let host
      try { host = new URL(raw).hostname.toLowerCase() } catch { return reply('❌ URL tidak valid.') }

      const provider = PROVIDERS.find(p => p.match(host))
      if (!provider) return reply(`❌ Domain *${host}* belum didukung.\nDidukung: ${PROVIDERS.map(p => p.name).join(', ')}`)

      await reply(`⏳ Memproses link *${provider.name}*, mohon tunggu...`)

      const t0 = Date.now()
      try {
          const urls = await provider.run(raw)
          const body = urls.length === 1 ? urls[0] : urls.map((u, i) => `${i + 1}. ${u}`).join('\n')
          return reply(
              `✅ *BYPASS BERHASIL*\n\n` +
              `🌐 Provider : ${provider.name}\n` +
              `🔗 Asal     : ${raw}\n` +
              `🎯 Tujuan   :\n${body}\n\n` +
              `⏱ ${((Date.now() - t0) / 1000).toFixed(1)} detik`
          )
      } catch (e) {
          return reply(`❌ Gagal: ${e.message || 'terjadi kesalahan'}`)
      }
  }

export { pluginConfig as config, handler }
export default { config: pluginConfig, handler }
