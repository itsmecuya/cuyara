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
    name: "qrcode",
    alias: ["buatqr"],
    category: "tools",
    description: "qrcode",
    usage: ".qrcode",
    example: ".qrcode",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

  async function handler(m, { sock, text, reply, example }) {
      if (!text) return example('<teks>')

      try {
          await sock.sendMessage(m.chat, {
              image: { url: `https://quickchart.io/qr?text=${encodeURIComponent(text)}` },
              caption: '¯\\_(ツ)_/¯'
          }, { quoted: m })
      } catch (e) {
          reply('Gagal membuat QR code.')
      }
  }

export { pluginConfig as config, handler }
