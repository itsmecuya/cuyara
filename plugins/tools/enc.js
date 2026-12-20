/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { ElysiaRuntime } from '../../src/lib/system/bridge.js'

const obfuscateJs = ElysiaRuntime.obfuscateJs;

const pluginConfig = {
    name: "enc",
    alias: [],
    category: "tools",
    description: "enc <code>",
    usage: ".enc <code>",
    example: ".enc <code>",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

  async function handler(m, { sock, text, reply }) {
      if (!text) return reply('Masukkan kode JavaScript yang ingin di-obfuscate')

      try {
          const code = await obfuscateJs(text)

          await sock.sendMessage(m.chat, {
              document: Buffer.from(code),
              fileName: `obfuscated-${Date.now()}.js`,
              mimetype: 'application/javascript'
          }, { quoted: m })
      } catch (e) {
          console.error(e)
          reply(e.friendly ? e.message : 'Gagal meng-obfuscate kode')
      }
  }

export { pluginConfig as config, handler }
