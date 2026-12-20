/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { ElysiaRuntime } from '../../src/lib/system/bridge.js'
import { capcut } from 'btch-downloader'
import fetch from 'node-fetch'

const pluginConfig = {
    name: "capcut",
    alias: [],
    category: "download",
    description: "capcut",
    usage: ".capcut",
    example: ".capcut",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 1,
    isEnabled: true
}

  async function getCapcutVideo(url) {
    const res = await fetch(
      "https://capdownloader.com/wp-json/aio-dl/video-data/",
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "origin": "https://capdownloader.com",
          "referer": "https://capdownloader.com/",
          "user-agent": "Mozilla/5.0"
        },
        body: JSON.stringify({ url })
      }
    )

    if (!res.ok) throw "Server tidak merespon"

    const data = await res.json().catch(() => ({}))
    const video = data?.medias?.[0]?.url

    if (!video) throw "Media tidak tersedia"

    return video
  }

  async function handler(m, { text, conn }) {
    if (!text) throw "Masukkan link CapCut"
    if (!/capcut\.com/.test(text)) throw "Link tidak valid"

    await m.react("✨")

    try {
      const videoUrl = await getCapcutVideo(text)

      await conn.sendMessage(
        m.chat,
        { video: { url: videoUrl } },
        { quoted: m }
      )

      await m.react("✅")
    } catch (e) {
      console.log(e)
      await m.react("❌")
      m.reply("Gagal mengambil video")
    }
  }

export { pluginConfig as config, handler }
