/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { ElysiaRuntime } from '../../src/lib/system/bridge.js'
import fetch from 'node-fetch'

const pluginConfig = {
    name: "douyin2",
    alias: [],
    category: "download",
    description: "douyin2",
    usage: ".douyin2",
    example: ".douyin2",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 1,
    isEnabled: true
}

  async function handler(m, { conn, args }) {
    if (!args[0]) {
      return m.reply('Masukkan link Douyin!\n\nContoh:\n.douyin https://v.douyin.com/xxxxx')
    }

    try {
      let url = encodeURIComponent(args[0])
      let api = `https://api-faa.my.id/faa/douyin-down?url=${url}`

      let res = await fetch(api)
      let json = await res.json()

      if (!json.status || !json.result) {
        throw 'Gagal mengambil data Douyin'
      }

      let data = json.result
      let title = data.title || '-'
      let thumbnail = data.thumbnail
      let medias = data.medias || []

      let video = medias.find(v => v.type === 'video')

      if (!video?.url) {
        return m.reply('Video tidak ditemukan')
      }

      let caption = `
*DOUYIN DOWNLOADER*

📌 *Judul:* ${title}
`.trim()

      let thumbBuffer = null
      if (thumbnail) {
        let t = await fetch(thumbnail)
        thumbBuffer = await t.buffer()
      }

      await conn.sendMessage(m.chat, {
        video: { url: video.url },
        caption,
        jpegThumbnail: thumbBuffer
      }, { quoted: m })
    } catch (e) {
      console.error(e)
      m.reply('Terjadi kesalahan saat mengambil video')
    }
  }

export { pluginConfig as config, handler }
