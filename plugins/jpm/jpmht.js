/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { ElysiaRuntime } from '../../src/lib/system/bridge.js'

const jpmGroups = ElysiaRuntime.jpmGroups;
const jpmCfg = ElysiaRuntime.jpmCfg;
const jpmLoop = ElysiaRuntime.jpmLoop;
const getMedia = ElysiaRuntime.getMedia;
const mediaContent = ElysiaRuntime.mediaContent;
const tagList = ElysiaRuntime.tagList;

const pluginConfig = {
    name: "jpmht",
    alias: [],
    category: "jpm",
    description: "Fitur jpm jpmht",
    usage: ".jpmht",
    example: ".jpmht",
    isOwner: true,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

  async function handler(m, { sock, text, reply, example }) {
      const media = await getMedia(m, ['image', 'video', 'document', 'audio'])
      const caption = text || media?.caption || m.quoted?.text || ''
      if (!caption && !media) return example('pesan  (atau kirim/reply foto, video, dokumen, audio)')

      const groups = await jpmGroups(sock)
      const cfg = jpmCfg()
      const delay = cfg.delayJpmTag
      const tipe = media ? media.kind.toUpperCase() + (caption ? ' + Teks' : '') : 'Teks (HideTag)'
      await reply(`*▢ PROSES JPM HIDETAG*\n• Total grup : ${groups.length}\n• Tipe : ${tipe}\n• Delay : ${delay}ms`)

      const { ok, fail } = await jpmLoop(groups, delay, g => {
          const { mentions } = tagList(g)
          return sock.sendMessage(g.id, media ? mediaContent(media, caption, mentions) : { text: caption, mentions })
      })

      return reply(`*▢ JPM HIDETAG SELESAI*\n• Berhasil : ${ok} grup\n• Gagal : ${fail} grup`)
  }

export { pluginConfig as config, handler }
