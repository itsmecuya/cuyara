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
const sendGroupStatus = ElysiaRuntime.sendGroupStatus;

const pluginConfig = {
    name: "swgcall",
    alias: [],
    category: "jpm",
    description: "Fitur jpm swgcall",
    usage: ".swgcall",
    example: ".swgcall",
    isOwner: true,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

  async function handler(m, { sock, text, reply, example }) {
      if (global.__jpmRunning) return reply('❌ Masih ada proses JPM/SWGC yang berjalan. Tunggu selesai atau ketik *stopjpm*.')

      const media = await getMedia(m, ['image', 'video', 'audio'])
      const caption = text || media?.caption || m.quoted?.text || ''
      if (!caption && !media) return example('teks status  (atau reply foto/video/audio)')

      const groups = await jpmGroups(sock)
      if (!groups.length) return reply('❌ Tidak ada grup yang bisa dikirimi status.')

      const delay = jpmCfg().delayJpm
      const tipe = media ? ({ image: 'Foto', video: 'Video', audio: 'Audio' }[media.kind] || 'Media') : 'Teks'
      await reply(
          `*▢ PROSES SWGC ALL*\n` +
          `• Total grup : ${groups.length}\n` +
          `• Tipe : ${tipe}\n` +
          `• Delay : ${delay}ms\n\n` +
          `Hentikan dengan *stopjpm*`
      )

      const { ok, fail } = await jpmLoop(groups, delay, g =>
          sendGroupStatus(sock, g.id, { text: caption, media }))

      return reply(
          `*▢ SWGC ALL SELESAI*\n` +
          `• Total grup : ${groups.length}\n` +
          `• Berhasil : ${ok} grup\n` +
          `• Gagal : ${fail} grup` +
          (ok + fail < groups.length ? `\n• Dilewati (dihentikan) : ${groups.length - ok - fail} grup` : '')
      )
  }

export { pluginConfig as config, handler }
