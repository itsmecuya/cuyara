/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { ElysiaRuntime } from '../../src/lib/system/bridge.js'
import { need, pickTarget, assertCanPost, setCurrent, getCurrent, explain } from './setch.js'

const pluginConfig = {
    name: "chname",
    alias: [],
    category: "channel",
    description: "chname <nama>",
    usage: ".chname <nama>",
    example: ".chname <nama>",
    isOwner: true,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

  async function handler(m, { sock, text, prefix, reply }) {
      const p = prefix || '.'
      try {
          const t = await pickTarget(sock, String(text || ''), p)
          assertCanPost(t)
          need(sock, 'newsletterUpdateName')
          if (!t.rest) return reply(`Isi nama baru.\nContoh: ${p}chname Info CUYARA Assistant`)
          if (t.rest.length > 100) return reply('Nama saluran maksimal 100 karakter.')
          await sock.newsletterUpdateName(t.id, t.rest)
          if (getCurrent()?.id === t.id) setCurrent({ ...getCurrent(), name: t.rest })
          return reply(`✅ Nama saluran diubah menjadi *${t.rest}*.`)
      } catch (err) {
          console.log('[CH] chname:', err.message)
          return reply(`❌ ${explain(err)}`)
      }
  }

export { pluginConfig as config, handler }
