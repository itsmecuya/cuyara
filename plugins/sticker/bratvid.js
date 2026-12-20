/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { ElysiaRuntime } from '../../src/lib/system/bridge.js'
import fs from 'fs'
import path from 'path'
import { getRuntimeTempDir } from '../../src/lib/system/runtime-env.js'
let _bratVid = null;
async function getBratVid() {
    if (!_bratVid) {
        ({ bratVid: _bratVid } = await import('brat-canvas/video'));
    }
    return _bratVid;
}

const config = ElysiaRuntime.config;
const te = ElysiaRuntime.te;

  const pluginConfig = {
      name: 'bratvid',
      alias: ["bvid"],
      category: "sticker",
      description: 'Membuat sticker brat animated',
      usage: '.bratvid <text>',
      example: '.bratvid Hai semua',
      isOwner: false,
      isPremium: false,
      isGroup: false,
      isPrivate: false,
      cooldown: 15,
      energi: 1,
      isEnabled: true
  }

  async function handler(m, { sock }) {
      const text = m.args.join(' ')
      if (!text) {
          return m.reply(`🎬 *ʙʀᴀᴛ ᴀɴɪᴍᴀᴛᴇᴅ*\n\n> Masukkan teks\n\n\`Contoh: ${m.prefix}bratvid Hai semua\``)
      }

      m.react('🕕')

      try {
          const tempDir = getRuntimeTempDir('tmp')
          await fs.promises.mkdir(tempDir, { recursive: true })
          const tempFile = path.join(tempDir, `brat-${Date.now()}.webp`)
          const bratVid = await getBratVid()
          const url = await bratVid(text, {
              outputFormat: 'mp4',
          })
          await fs.promises.writeFile(tempFile, url)
          await sock.sendVideoAsSticker(m.chat, tempFile, m, {
              packname: config.sticker.packname,
              author: config.sticker.author
          })
          await fs.promises.unlink(tempFile)
          m.react('✅')
      } catch (error) {
          m.react('☢')
          m.reply(te(m.prefix, m.command, m.pushName))
      }
  }

export { pluginConfig as config, handler }
