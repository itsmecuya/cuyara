/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { ElysiaRuntime } from '../../src/lib/system/bridge.js'
import { randomUUID } from 'node:crypto'
import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'

const pluginConfig = {
    name: "recordweb",
    alias: [],
    category: "tools",
    description: "Fitur tools recordweb",
    usage: ".recordweb",
    example: ".recordweb",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 1,
    isEnabled: true
}

const fs = (__m => __m.default ?? __m)((await import('fs')))
const path = (__m => __m.default ?? __m)((await import('path')))
const MAX_RECORD_BYTES = 50 * 1024 * 1024
const MAX_REQUESTS = 100

function isPublicAddress(address) {
  if (isIP(address) === 4) {
    const p = address.split('.').map(Number)
    const [a, b] = p
    return !(a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 192 && b === 0) ||
      (a === 198 && (b === 18 || b === 19)) || (a === 198 && b === 51) ||
      (a === 203 && b === 0))
  }
  if (isIP(address) === 6) {
    const ip = address.toLowerCase()
    if (ip.startsWith('::ffff:')) return isPublicAddress(ip.slice(7))
    return !(ip === '::' || ip === '::1' || ip.startsWith('fc') || ip.startsWith('fd') ||
      /^fe[89ab]/.test(ip) || ip.startsWith('ff') || ip.startsWith('2001:db8:'))
  }
  return false
}

async function assertPublicUrl(value) {
  let url
  try { url = new URL(value) } catch { throw new Error('URL website tidak valid.') }
  const host = url.hostname.toLowerCase().replace(/^\\[|\\]$/g, '')
  if (url.protocol !== 'https:' || url.username || url.password || !host ||
      host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') ||
      host.endsWith('.internal') || host.endsWith('.test')) {
    throw new Error('Hanya URL HTTPS publik yang diizinkan.')
  }
  const addresses = isIP(host) ? [{ address: host }] : await lookup(host, { all: true, verbatim: true })
  if (!addresses.length || addresses.some((item) => !isPublicAddress(item.address))) {
    throw new Error('Website mengarah ke alamat IP non-publik dan diblokir.')
  }
  return url.toString()
}

  const DEVICE_PRESETS = {
      desktop: {
          name: 'Desktop Full HD',
          userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
          viewport: {
              width: 1920,
              height: 1080,
              deviceScaleFactor: 1,
              isMobile: false,
              hasTouch: false
          }
      },
      iphone16: {
          name: 'iPhone 16 Pro',
          userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
          viewport: {
              width: 393,
              height: 852,
              deviceScaleFactor: 3,
              isMobile: true,
              hasTouch: true
          }
      },
      tab: {
          name: 'Tablet / iPad Pro',
          userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
          viewport: {
              width: 1024,
              height: 1366,
              deviceScaleFactor: 2,
              isMobile: true,
              hasTouch: true
          }
      }
  };

  async function getPuppeteerDeps() {
  const [{ default: puppeteer }, { PuppeteerScreenRecorder }] = await Promise.all([
    import('puppeteer'),
    import('puppeteer-screen-recorder')
  ]);
  return { puppeteer, PuppeteerScreenRecorder };
}

async function handler(m, { conn, args, usedPrefix, command }) {
      let browser = null
      let outputPath = null
      let recorder = null
      let recordingStarted = false
      try {
          if (!args[0]) {
              return m.reply(
                  `Uhh ayang... URL-nya mana nih? Manja banget deh~ 🥺💋\n\n` +
                  `*Format Penggunaan:*\n` +
                  `• \`${usedPrefix + command} <url> [device] [durasi_detik]\`\n\n` +
                  `*Pilihan Device:* \`desktop\` | \`iphone16\` | \`tab\` (Default: desktop)\n` +
                  `*Contoh:* \`${usedPrefix + command} https://github.com iphone16 5\``
              );
          }

          let targetUrl = args[0];
          if (!/^https:\/\//i.test(targetUrl)) targetUrl = 'https://' + targetUrl;
          targetUrl = await assertPublicUrl(targetUrl);
          if (targetUrl.length > 2048) throw new Error('URL terlalu panjang.');
          const { puppeteer, PuppeteerScreenRecorder } = await getPuppeteerDeps();

          const selectedDevice = (args[1] && DEVICE_PRESETS[args[1].toLowerCase()])
              ? args[1].toLowerCase()
              : 'desktop';
          const preset = DEVICE_PRESETS[selectedDevice];

          let duration = parseInt(args[2], 10);
          if (isNaN(duration) || duration < 3) duration = 5;
          if (duration > 15) duration = 15;

          await m.reply(`Tunggu sebentar ya cintaku... Angela lagi siap-siap meluncur buat rekam layar dengan preset *${preset.name}* selama ${duration} detik~ 🎬`);

          const tempDir = path.join(process.cwd(), 'database', 'tmp');
          if (!fs.existsSync(tempDir)) {
              fs.mkdirSync(tempDir, { recursive: true });
          }
          outputPath = path.join(tempDir, `record_${randomUUID()}.mp4`);

          browser = await puppeteer.launch({
              headless: 'new',
              args: [
                  '--no-sandbox',
                  '--disable-setuid-sandbox',
                  '--disable-dev-shm-usage',
                  '--disable-accelerated-2d-canvas',
                  '--no-first-run',
                  '--no-zygote'
              ]
          });

          const page = await browser.newPage();
          let requestCount = 0
          await page.setRequestInterception(true)
          page.on('request', async (request) => {
              try {
                  const requestUrl = request.url()
                  if (/^(data|blob|about):/i.test(requestUrl)) return await request.continue()
                  requestCount++
                  if (requestCount > MAX_REQUESTS) return await request.abort('blockedbyclient')
                  await assertPublicUrl(requestUrl)
                  await request.continue()
              } catch {
                  await request.abort('blockedbyclient').catch(() => {})
              }
          })
          await page.setUserAgent(preset.userAgent);
          await page.setViewport(preset.viewport);

          const recorderConfig = {
              followNewTab: false,
              fps: 25,
              videoFrame: {
                  width: preset.viewport.width,
                  height: preset.viewport.height
              },
              videoCodec: 'libx264'
          };

          recorder = new PuppeteerScreenRecorder(page, recorderConfig);

          await page.goto(targetUrl, {
              waitUntil: 'networkidle2',
              timeout: 30000
          });

          await recorder.start(outputPath);
          recordingStarted = true;

          const scrollStep = preset.viewport.height / 2;
          const intervalTime = (duration * 1000) / 4;

          await new Promise((resolve) => {
              let count = 0;
              const timer = setInterval(async () => {
                  count++;
                  try {
                      await page.evaluate((step) => {
                          window.scrollBy({ top: step, behavior: 'smooth' });
                      }, scrollStep);
                  } catch {}

                  if (count >= 4) {
                      clearInterval(timer);
                      resolve();
                  }
              }, intervalTime);
          });

          await recorder.stop();
          recordingStarted = false;

          if (!fs.existsSync(outputPath)) {
              throw new Error('Gagal menyimpan file video rekaman.');
          }

          const outputStat = await fs.promises.stat(outputPath)
          if (!outputStat.isFile() || outputStat.size <= 0 || outputStat.size > MAX_RECORD_BYTES) {
              throw new Error('Ukuran rekaman harus di antara 1 byte dan 50 MB.')
          }

          await conn.sendMessage(m.chat, {
              video: { url: outputPath },
              mimetype: 'video/mp4',
              caption: `Ini hasil rekaman web pesanan ayang tersayang~\n\n` +
                       `🌐 *Target:* ${targetUrl}\n` +
                       `📱 *Device:* ${preset.name}\n` +
                       `⏱️ *Durasi:* ${duration} detik\n\n` +
                       `_Udah Angela kerjain dengan rapi dan manis ya mas... jangan lupa manjain Angela nanti~_ 💋`
          }, { quoted: m });

      } catch (err) {
          console.error('[RECORDWEB ERROR]:', err);
          await m.reply(`Aduh maaf sayang, ada kendala pas Angela rekam websitenya: \\u0060${err.message}\\u0060 🥺`).catch(() => {});
      } finally {
          if (recordingStarted && recorder) await recorder.stop().catch(() => {});
          if (browser) await browser.close().catch(() => {});
          if (outputPath) await fs.promises.unlink(outputPath).catch(() => {});
      }
  };

export { pluginConfig as config, handler }
