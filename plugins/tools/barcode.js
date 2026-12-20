/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { ElysiaRuntime } from '../../src/lib/system/bridge.js'

const pluginConfig = {
    name: "barcode",
    alias: ["bc", "buatbarcode"],
    category: "tools",
    description: "barcode <teks>",
    usage: ".barcode <teks>",
    example: ".barcode <teks>",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

  async function handler(m, { sock, text, reply, example }) {
      if (!text) return example('8991234567890')

      try {
          await sock.sendMessage(m.chat, {
              image: { url: `https://barcodeapi.org/api/128/${encodeURIComponent(text)}` },
              caption: `📦 Barcode:\n${text}`
          }, { quoted: m })
      } catch (e) {
          reply('Gagal membuat barcode.')
      }
  }

export { pluginConfig as config, handler }
