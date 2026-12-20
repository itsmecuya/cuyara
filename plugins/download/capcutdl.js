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

const te = ElysiaRuntime.te;

  const pluginConfig = {
      name: 'capcutdl',
      alias: [],
      category: "download",
      description: 'Download video CapCut',
      usage: '.capcutdl <url>',
      example: '.capcutdl https://www.capcut.com/t/xxx',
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
              `> \`${m.prefix}capcutdl <url>\`\n\n` +
              `> Contoh:\n` +
              `> \`${m.prefix}capcutdl https://www.capcut.com/t/xxx\``
          )
      }

      if (!url.match(/capcut\.com/i)) {
          return m.reply(`❌ URL tidak valid. Gunakan link CapCut.`)
      }

      await m.react('🕕')

      try {
          const data = await capcut(url)

          if (!data?.status || !data?.originalVideoUrl) {
              return m.reply(`❌ Gagal mengambil video. Coba link lain.`)
          }

          await sock.sendMedia(m.chat, data.originalVideoUrl, null, m, {
              type: 'video',
              contextInfo: {
                  forwardingScore: 99,
                  isForwarded: true
              }
          })
      } catch (err) {
          return m.reply(te(m.prefix, m.command, m.pushName))
      }
  }

export { pluginConfig as config, handler }
