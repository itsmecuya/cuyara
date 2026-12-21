/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import QRCode from 'qrcode'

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
      const value = String(text || '').trim()
      if (!value) return example('<teks>')
      if (value.length > 4096) return reply('❌ Teks QR terlalu panjang. Maksimal 4.096 karakter.')

      try {
          const qrBuffer = await QRCode.toBuffer(value, {
              type: 'png',
              errorCorrectionLevel: 'M',
              margin: 2,
              width: 512,
          })
          await sock.sendMessage(m.chat, {
              image: qrBuffer,
              mimetype: 'image/png',
              caption: '¯\\_(ツ)_/¯'
          }, { quoted: m })
      } catch (e) {
          return reply(`Gagal membuat QR code: ${e?.message || e}`)
      }
  }

export { pluginConfig as config, handler }
