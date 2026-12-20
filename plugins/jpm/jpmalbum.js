/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { ElysiaRuntime } from '../../src/lib/system/bridge.js'
import crypto from 'crypto'
import { generateWAMessage, generateWAMessageFromContent, jidNormalizedUser } from '@rexxhayanasi/elaina-baileys'

const jpmGroups = ElysiaRuntime.jpmGroups;
const jpmCfg = ElysiaRuntime.jpmCfg;
const jpmLoop = ElysiaRuntime.jpmLoop;
const getMedia = ElysiaRuntime.getMedia;

const pluginConfig = {
    name: "jpmalbum",
    alias: ["jpmab", "jaseralbum"],
    category: "jpm",
    description: "Fitur jpm jpmalbum",
    usage: ".jpmalbum",
    example: ".jpmalbum",
    isOwner: true,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

  const MAX = 10
  const buf = () => (global.__jpmAlbum ||= [])

  async function sendAlbum(sock, groupId, list, caption) {
      const userJid = jidNormalizedUser(sock.user.id)
      const opener = generateWAMessageFromContent(groupId, {
          messageContextInfo: { messageSecret: crypto.randomBytes(32) },
          albumMessage: {
              expectedImageCount: list.filter(v => v.kind === 'image').length,
              expectedVideoCount: list.filter(v => v.kind === 'video').length
          }
      }, { userJid, upload: sock.waUploadToServer })
      await sock.relayMessage(opener.key.remoteJid, opener.message, { messageId: opener.key.id })

      for (const [i, media] of list.entries()) {
          const msg = await generateWAMessage(groupId, {
              [media.kind]: media.buffer,
              caption: i === 0 ? caption : '',
              mimetype: media.mime || (media.kind === 'video' ? 'video/mp4' : 'image/jpeg')
          }, { upload: sock.waUploadToServer })
          msg.message.messageContextInfo = {
              messageSecret: crypto.randomBytes(32),
              messageAssociation: { associationType: 1, parentMessageKey: opener.key }
          }
          await sock.relayMessage(msg.key.remoteJid, msg.message, { messageId: msg.key.id })
      }
  }

  async function handler(m, { sock, text, prefix, reply }) {
      const [first = '', ...rest] = String(text || '').trim().split(/\s+/)
      const act = first.toLowerCase()

      if (act === 'add') {
          const media = await getMedia(m)
          if (!media) return reply(`❌ Reply foto/video dengan *${prefix}jpmalbum add*.`)
          if (buf().length >= MAX) return reply(`❌ Album penuh (maks ${MAX} media).`)
          buf().push(media)
          return reply(`✅ Media ditambahkan. Antrean album: ${buf().length}/${MAX}\nKirim dengan *${prefix}jpmalbum <caption>*`)
      }
      if (act === 'reset') { global.__jpmAlbum = []; return reply('✅ Antrean album dikosongkan.') }
      if (act === 'list') return reply(`*▢ ANTREAN ALBUM*\n• Media : ${buf().length}/${MAX}`)

      const list = [...buf()]
      const quoted = await getMedia(m)
      if (quoted && !list.length) list.push(quoted)
      if (!list.length) return reply(`*▢ JPM ALBUM*\n\n1. Reply foto/video lalu *${prefix}jpmalbum add* (ulangi per media)\n2. Kirim: *${prefix}jpmalbum <caption>*\n\nAtau reply satu media langsung dengan *${prefix}jpmalbum <caption>*.`)
      if (global.__jpmRunning) return reply('❌ JPM sedang berjalan. Ketik *stopjpm* untuk menghentikan.')

      const caption = [first, ...rest].join(' ').trim()
      const groups = await jpmGroups(sock)
      if (!groups.length) return reply('❌ Tidak ada grup yang bisa dituju.')
      const delay = jpmCfg().delayJpm
      await reply(`*▢ JPM ALBUM*\n• Media : ${list.length}\n• Target : ${groups.length} grup\n• Delay : ${delay}ms\n\nHentikan dengan *stopjpm*`)

      const { ok, fail } = await jpmLoop(groups, delay, g => sendAlbum(sock, g.id, list, caption))
      global.__jpmAlbum = []
      return reply(`*▢ JPM ALBUM SELESAI*\n• Berhasil : ${ok} grup\n• Gagal : ${fail} grup`)
  }

export { pluginConfig as config, handler }
