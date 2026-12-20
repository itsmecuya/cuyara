/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { ElysiaRuntime } from '../../src/lib/system/bridge.js'
import yts from 'yt-search'
import fetch from 'node-fetch'

const safeJson = ElysiaRuntime.safeJson;

const pluginConfig = {
    name: "playvid",
    alias: [],
    category: "download",
    description: "playvid",
    usage: ".playvid",
    example: ".playvid",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 1,
    isEnabled: true
}

  async function handler(m, { conn, text }) {
     if (!text) throw `Contoh:\n.playvid dj remix|360\n.ytmp4 dj remix|720`

     await m.reply(global.wait)

     let [query, resolusi] = text.split('|')
     resolusi = resolusi || '360'

     let url = query

     if (!/^https?:\/\//.test(query)) {
        let search = await yts(query)
        let vid = search.videos[0]
        if (!vid) throw 'Video tidak ditemukan'
        url = vid.url
     }

     let api = `https://api.nexray.web.id/downloader/ytmp4?url=${encodeURIComponent(url)}&resolusi=${resolusi}`

     let res = await fetch(api)
     let json = await safeJson(res, { status: false })

     if (!json.status) throw 'Gagal mengambil video'

     let data = json.result

     let caption = `*${data.title}*
Durasi: ${data.duration}s
Resolusi: ${data.resolusi}p
🍹 Nih videonya wok~`

     await conn.sendMessage(m.chat, {
        video: { url: data.url },
        caption
     }, { quoted: m })
  }

export { pluginConfig as config, handler }
