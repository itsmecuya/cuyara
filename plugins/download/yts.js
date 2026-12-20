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
const pluginConfig = {
    name: "yts",
    alias: [],
    category: "download",
    description: "yts",
    usage: ".yts",
    example: ".yts",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 1,
    isEnabled: true
}

  async function handler(m, { text, conn, usedPrefix, command }) {
    if (!text) throw `Masukkan judul!

Contoh:
${usedPrefix + command} dj 30 detik`

    let search = await yts(text)
    let videos = search.videos.slice(0, 10)

    if (!videos.length) throw 'Video tidak ditemukan.'

    let caption = `*YouTube Search*\n`
    caption += `Query: ${text}\n\n`

    for (let i = 0; i < videos.length; i++) {
      let v = videos[i]
      caption += `*${i + 1}. ${v.title}*\n`
      caption += `⏱ ${v.timestamp} | ${v.views.toLocaleString()}\n`
      caption += `📎 ${v.url}\n\n`
    }

    await conn.sendMessage(m.chat, {
      text: caption,
      contextInfo: {
        externalAdReplyOffOffOff: {
          title: "YouTube Search",
          body: text,
          thumbnailUrl: videos[0].thumbnail,
          sourceUrl: videos[0].url,
          mediaType: 1,
          renderLargerThumbnail: true
        }
      }
    }, { quoted: m })
  }

export { pluginConfig as config, handler }
