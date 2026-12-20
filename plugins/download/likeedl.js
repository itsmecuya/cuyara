/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { ElysiaRuntime } from '../../src/lib/system/bridge.js'

const te = ElysiaRuntime.te;
const likee = ElysiaRuntime.likee;

  const pluginConfig = {
      name: 'likeedl',
      alias: [],
      category: "download",
      description: 'Download video Likee',
      usage: '.likeedl <url>',
      example: '.likeedl https://likee.video/@xxx',
      isOwner: false,
      isPremium: false,
      isGroup: false,
      isPrivate: false,
      cooldown: 10,
      energi: 1,
      isEnabled: true
  }

  async function handler(m, { sock }) {
      const url = m.text?.trim()

      if (!url) {
          return m.reply(
              `⚠️ *ᴄᴀʀᴀ ᴘᴀᴋᴀɪ*\n\n` +
              `> \`${m.prefix}likeedl <url>\`\n\n` +
              `> Contoh:\n` +
              `> \`${m.prefix}likeedl https://likee.video/@xxx\``
          )
      }

      if (!url.match(/likee\.(video|com)/i)) {
          return m.reply(`❌ URL tidak valid. Gunakan link Likee.`)
      }

      await m.react('🕕')

      try {
          const data = await likee(url)

          if (!data) {
              return m.reply(`❌ Gagal mengambil video. Coba link lain.`)
          }

          const videoUrl = data.without_watermark || data.with_watermark

          if (!videoUrl) {
              return m.reply(`❌ Video tidak ditemukan.`)
          }

          await sock.sendMedia(m.chat, videoUrl, null, m, {
              type: 'video',
              contextInfo: {
                  forwardingScore: 99,
                  isForwarded: true
              }
          })

          await m.react('✅')
      } catch (err) {
          return m.reply(te(m.prefix, m.command, m.pushName))
      }
  }

export { pluginConfig as config, handler }
