/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { ElysiaRuntime } from '../../src/lib/system/bridge.js'
import { unlinkSync, readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs'
import { spawn } from 'child_process'

const pluginConfig = {
    name: "cut",
    alias: [],
    category: "audio",
    description: "cutaudio",
    usage: ".cutaudio",
    example: ".cutaudio",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 1,
    isEnabled: true
}

const { join } = (await import('path'))
const TIME_REGEX = /^(\d{1,2}:)?[0-5]?\d:[0-5]\d(\.\d+)?$|^\d+(\.\d+)?$/

  async function handler(m, { conn, sock, args, usedPrefix, command, reply }) {
      const client = conn || sock
      try {
          let q = m.quoted ? m.quoted : m
          let mime = (q.msg || q).mimetype || q.mimetype || q.mediaType || (q.msg || q).mtype || q.mtype || ''
          if (q.mtype === 'audioMessage' || q.msg?.audioMessage || q.message?.audioMessage) {
              mime = mime || 'audio/mp4'
          }

          if (!/audio/.test(mime)) {
              return (reply || m.reply)(`Balas vn/audio yang ingin diubah dengan caption *${usedPrefix + command}*`)
          }

          if (!args[0] || !args[1] || !TIME_REGEX.test(args[0].trim()) || !TIME_REGEX.test(args[1].trim())) {
              return (reply || m.reply)(`Format waktu tidak valid!\nContoh: *${usedPrefix + command} 00:00:10 00:00:30*`)
          }

          const startPos = args[0].trim()
          const duration = args[1].trim()

          let tmpDir = join(process.cwd(), 'database', 'tmp')
          if (!existsSync(tmpDir)) mkdirSync(tmpDir, { recursive: true })

          let getRandom = (ext) => `${Date.now()}_${Math.floor(Math.random() * 10000)}${ext}`
          let inputPath = join(tmpDir, getRandom('.mp3'))
          let outputPath = join(tmpDir, getRandom('.mp3'))

          let media = null
          if (typeof q.download === 'function') {
              media = await q.download().catch(() => null)
          }
          if (!media && typeof m.quoted?.download === 'function') {
              media = await m.quoted.download().catch(() => null)
          }
          if (!media && client?.downloadAndSaveMediaMessage) {
              media = await client.downloadAndSaveMediaMessage(q).catch(() => null)
          }
          if (!media && client?.downloadMediaMessage) {
              media = await client.downloadMediaMessage(q).catch(() => null)
          }

          if (typeof media === 'string') {
              inputPath = media
          } else if (Buffer.isBuffer(media)) {
              writeFileSync(inputPath, media)
          } else {
              return (reply || m.reply)('❌ Gagal mengunduh audio.')
          }

          const cleanup = () => {
              try { if (existsSync(inputPath)) unlinkSync(inputPath) } catch {}
              try { if (existsSync(outputPath)) unlinkSync(outputPath) } catch {}
          }

          const ff = spawn('ffmpeg', [
              '-hide_banner',
              '-loglevel', 'error',
              '-y',
              '-ss', startPos,
              '-i', inputPath,
              '-t', duration,
              '-c', 'copy',
              outputPath
          ])

          const timer = setTimeout(() => {
              try { ff.kill('SIGKILL') } catch {}
              cleanup();
              (reply || m.reply)('❌ Pemrosesan audio melebihi batas waktu (timeout).')
          }, 30000)

          ff.on('close', async (code) => {
              clearTimeout(timer)
              try {
                  if (code !== 0 || !existsSync(outputPath)) {
                      cleanup()
                      return (reply || m.reply)('❌ Gagal memotong audio.')
                  }

                  let buff = readFileSync(outputPath)
                  cleanup()

                  await client.sendMessage(m.chat, {
                      audio: buff,
                      mimetype: 'audio/mpeg',
                      ptt: false
                  }, { quoted: m })
              } catch {
                  cleanup();
                  (reply || m.reply)('Error processing file')
              }
          })

          ff.on('error', () => {
              clearTimeout(timer)
              cleanup();
              (reply || m.reply)('❌ Gagal menjalankan FFmpeg.')
          })
      } catch (e) {
          console.error(e);
          (reply || m.reply)('❌ Terjadi kesalahan saat memotong audio.')
      }
  }

export { pluginConfig as config, handler }
