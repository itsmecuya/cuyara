/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { ElysiaRuntime } from '../../src/lib/system/bridge.js'

const saveDB = ElysiaRuntime.saveDB;

const pluginConfig = {
    name: "autodl",
    alias: [],
    category: "download",
    description: "autodl on/off",
    usage: ".autodl on/off",
    example: ".autodl on/off",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

  const ON = /^(on|1|true|aktif|nyala)$/i
  const OFF = /^(off|0|false|mati|nonaktif)$/i

  async function handler(m, { text, jid, prefix, isAdmin, isOwner, reply }) {
      const cfg = (global.db.groups ||= {})
      const chat = (cfg[jid] ||= {})
      const arg = String(text || '').trim().split(/\s+/)[0]

      if (!ON.test(arg) && !OFF.test(arg)) {
          return reply(
              `*▢ AUTO DOWNLOAD*\nStatus chat ini: ${chat.autodl ? '✅ ON' : '❌ OFF'}\n\n` +
              `${prefix}autodl on  → link otomatis diunduh\n${prefix}autodl off\n\n` +
              `Mendukung: TikTok, Instagram, YouTube, Facebook, Twitter/X.`
          )
      }
      if (m.isGroup && !isAdmin && !isOwner) return reply(global.mess.admin)

      const on = ON.test(arg)
      chat.autodl = on
      saveDB(global.db)
      return reply(on
          ? '✅ Auto-download *aktif*. Kirim link TikTok / IG / YouTube / FB / X dan bot akan mengunduhnya.'
          : '❌ Auto-download *dimatikan* di chat ini.')
  }

export { pluginConfig as config, handler }
