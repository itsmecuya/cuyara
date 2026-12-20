/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { ElysiaRuntime } from '../../src/lib/system/bridge.js'

const sendPremiumSticker = ElysiaRuntime.sendPremiumSticker;

const pluginConfig = {
    name: "sprem",
    alias: [],
    category: "sticker",
    description: "sprem",
    usage: ".sprem",
    example: ".sprem",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

  async function handler(m, { sock, jid, reply }) {
      const q = m.quoted
      if (q?.mtype !== 'stickerMessage') return reply('Reply sticker WEBP biasa dulu.')
      if (q.mimetype !== 'image/webp') return reply('Ini bukan sticker WEBP biasa. Untuk lottie/application/was beda cara.')

      try {
          const buffer = await q.download()
          await sendPremiumSticker(sock, jid, buffer, { isAnimated: q.isAnimated, quoted: m })
      } catch (e) {
          console.error('[SPREM]', e)
          reply('Gagal inject atribut sticker. Cek console.')
      }
  }

export { pluginConfig as config, handler }
