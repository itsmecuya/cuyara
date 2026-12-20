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
    name: "music",
    alias: ["soundcloud"],
    category: "download",
    description: "music",
    usage: ".music",
    example: ".music",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 1,
    isEnabled: true
}

  async function handler(m, { conn, text }) {
    if (!text) throw 'Masukkan judul lagu atau link SoundCloud!'

    await m.react('🕒')

    try {
      let res = await fetch(
        'https://kaizenapi.my.id/api/downloader/soundcloud?limit=1&query=' +
          encodeURIComponent(text)
      )

      let json = await res.json()

      if (!json.status || json.result.length === 0)
        throw 'Lagu tidak ditemukan.'

      let data = json.result[0]

      let caption = `SOUNDCLOUD DOWNLOADER

Judul: ${data.title}
Artis: ${data.artist}
Plays: ${data.plays}
Durasi: ${data.duration_seconds}s
URL: ${data.url}`

      await conn.sendMessage(
        m.chat,
        {
          image: { url: data.artwork },
          caption
        },
        { quoted: m }
      )

      await conn.sendMessage(
        m.chat,
        {
          audio: { url: data.stream_url },
          mimetype: 'audio/mpeg',
          fileName: `${data.title}.mp3`
        },
        { quoted: m }
      )
    } catch (e) {
      throw 'Yahh error.'
    }
  }

export { pluginConfig as config, handler }
