/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import fs from "fs"
import path from "path"
import { runFfmpeg } from "../../src/lib/system/ffmpeg-loader.js"
import { getRuntimeTempDir } from "../../src/lib/system/runtime-env.js"
import { prepareWAMessageMedia, generateWAMessageFromContent } from "@rexxhayanasi/elaina-baileys"

const pluginConfig = {
    name: "photolive",
    alias: [],
    category: "convert",
    description: "photolive (reply video)",
    usage: ".photolive (reply video)",
    example: ".photolive (reply video)",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 1,
    isEnabled: true
}


function pickVideo(m) {
  const mType = m.type || m.mtype || ""
  if (mType === "videoMessage" && typeof m.download === "function") return { download: () => m.download() }
  const qType = m.quoted?.type || m.quoted?.mtype || ""
  if (qType === "videoMessage" && typeof m.quoted?.download === "function") return { download: () => m.quoted.download() }
  return null
}

async function firstFrame(videoBuffer) {
  const tmpDir = getRuntimeTempDir("tmp")
  fs.mkdirSync(tmpDir, { recursive: true })
  const id = `${Date.now()}_${Math.floor(Math.random() * 100000)}`
  const input = path.join(tmpDir, `photolive_${id}.mp4`)
  const output = path.join(tmpDir, `photolive_${id}.jpg`)
  try {
    fs.writeFileSync(input, videoBuffer)
    await runFfmpeg(["-y", "-i", input, "-frames:v", "1", "-q:v", "2", output], { timeoutMs: 60000 })
    if (!fs.existsSync(output)) throw new Error("FFmpeg selesai tetapi frame awal tidak dihasilkan.")
    return fs.readFileSync(output)
  } finally {
    for (const file of [input, output]) {
      try { fs.unlinkSync(file) } catch {}
    }
  }
}

async function handler(m, { sock, conn, usedPrefix = ".", prefix, command = "photolive" }) {
  const client = conn || sock
  const p = (prefix || usedPrefix || ".") + command
  const target = pickVideo(m)

  if (!target) {
    return m.reply(
      `📸 *LIVE PHOTO CONVERTER*\n\n` +
      `Ubah video pendek menjadi *Live Photo* WhatsApp (foto diambil otomatis dari frame pertama).\n\n` +
      `📌 *Cara Pakai:*\n` +
      `Kirim atau reply video dengan caption \`${p}\``
    )
  }

  await m.react("⏳")
  try {
    const videoBuffer = await target.download()
    if (!videoBuffer?.length) throw new Error("Gagal mengunduh video.")

    const image = await firstFrame(videoBuffer)

    const [imageMedia, videoMedia] = await Promise.all([
      prepareWAMessageMedia({ image }, { upload: client.waUploadToServer }),
      prepareWAMessageMedia({ video: videoBuffer }, { upload: client.waUploadToServer })
    ])

    const imgMsg = generateWAMessageFromContent(
      m.chat,
      {
        imageMessage: {
          ...imageMedia.imageMessage,
          contextInfo: {
            pairedMediaType: 5,
            statusSourceType: 0
          }
        }
      },
      { userJid: client.user.id }
    )

    await client.relayMessage(m.chat, imgMsg.message, { messageId: imgMsg.key.id })

    await client.relayMessage(
      m.chat,
      {
        videoMessage: {
          ...videoMedia.videoMessage,
          contextInfo: {
            pairedMediaType: 6,
            statusSourceType: 0
          }
        },
        messageContextInfo: {
          messageAssociation: {
            associationType: 12,
            parentMessageKey: imgMsg.key
          }
        }
      },
      {}
    )

    await m.react("✅")
  } catch (e) {
    await m.react("❌")
    return m.reply(`❌ *Gagal membuat Live Photo:* ${e.message}`)
  }
}

export { pluginConfig as config, handler }
