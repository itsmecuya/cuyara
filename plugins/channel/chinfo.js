/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { ElysiaRuntime } from '../../src/lib/system/bridge.js'
import { parseRef, getCurrent, metadata, link, explain } from './setch.js'

const pluginConfig = {
    name: "chinfo",
    alias: ["infoch"],
    category: "channel",
    description: "chinfo <link saluran>",
    usage: ".chinfo <link saluran>",
    example: ".chinfo <link saluran>",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

  async function handler(m, { sock, text, prefix, reply }) {
      const arg = String(text || '').trim().split(/\s+/)[0]
      try {
          let ref = parseRef(arg)
          if (!ref && !arg && getCurrent()) ref = { type: 'jid', jid: getCurrent().id }
          if (!ref) return reply(`Kirim link saluran.\nContoh: ${prefix || '.'}chinfo https://whatsapp.com/channel/0029VaXXXXXXXXXX`)

          const md = await metadata(sock, ref)
          const date = md.created
              ? new Date(md.created * 1000).toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'long', year: 'numeric' })
              : '-'
          const desc = md.desc ? (md.desc.length > 300 ? `${md.desc.slice(0, 299)}…` : md.desc) : ''

          return reply(
              `ℹ️ *INFO SALURAN*\n\n` +
              `📢 *SALURAN*\n` +
              `Nama : ${md.name}${md.verified ? ' ✅' : ''}\n` +
              `Pengikut : ${md.subs.toLocaleString('id-ID')}\n` +
              `Dibuat : ${date}\n` +
              (md.role ? `Peran bot : ${md.role.toLowerCase()}\n` : '') +
              (md.invite ? `Link : ${link(md.invite)}\n` : '') +
              `\n🆔 *ID (JID)*\n${md.id}` +
              (desc ? `\n\n📝 *DESKRIPSI*\n${desc}` : '')
          )
      } catch (err) {
          console.log('[CH] chinfo:', err.message)
          return reply(`❌ ${explain(err)}`)
      }
  }

export { pluginConfig as config, handler }
