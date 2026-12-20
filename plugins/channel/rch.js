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
    name: "rch",
    alias: ["reactch"],
    category: "channel",
    description: "rch <url pesan channel> <emoji>",
    usage: ".rch <url pesan channel> <emoji>",
    example: ".rch <url pesan channel> <emoji>",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

  async function handler(m, { text, prefix, command, reply }) {
      const p = prefix || '.'
      const cmd = command || 'rch'

      if (!text) {
          return reply(`❌ *Format Salah!*\n\nContoh:\n> ${p}${cmd} https://whatsapp.com/channel/0029VabymHd4CrfnqPLPzk3n/489 👍`)
      }

      const args = text.trim().split(/\s+/)
      const url = args[0]
      const reaction = args[1] || '👍'

      if (!url.includes('whatsapp.com/channel/')) {
          return reply('❌ URL harus berupa link pesan WhatsApp Channel yang valid.')
      }

      try {
          const api = `https://api-cloud.my.id/tools/rchv2?link=${encodeURIComponent(url)}&emoji=${encodeURIComponent(reaction)}`

          const res = await fetch(api)
          const json = await res.json()

          if (!json.status && json.status !== 200 && !json.success) {
              throw new Error(json.message || json.msg || 'Gagal mengirim reaction.')
          }

          return reply(
              `✅ *Reaction berhasil dikirim!*\n\n` +
              `💬 Reaction : ${reaction}\n` +
              `📢 Channel : WhatsApp Channel\n` +
              `📝 Status : Berhasil mengirim react ke pesan channel`
          )
      } catch (error) {
          console.error('[RCH ERROR]', error)
          return reply('❌ *GAGAL*\n\n> ' + (error.message || error))
      }
  }

export { pluginConfig as config, handler }
