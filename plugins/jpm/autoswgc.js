/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { ElysiaRuntime } from '../../src/lib/system/bridge.js'

const jpmCfg = ElysiaRuntime.jpmCfg;
const jpmStartJob = ElysiaRuntime.jpmStartJob;
const getMedia = ElysiaRuntime.getMedia;
const sendGroupStatus = ElysiaRuntime.sendGroupStatus;

const pluginConfig = {
    name: "autoswgc",
    alias: [],
    category: "jpm",
    description: "Fitur jpm autoswgc",
    usage: ".autoswgc",
    example: ".autoswgc",
    isOwner: true,
    isPremium: false,
    isGroup: true,
    isPrivate: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

  async function handler(m, { sock, jid, text, reply, example }) {
      const media = await getMedia(m, ['image', 'video', 'audio'])
      const caption = text || media?.caption || m.quoted?.text || ''
      if (!caption && !media) return example('teks  (atau reply foto/video/audio)')

      const delay = jpmCfg().delayAutoSwgc
      await reply(`*▢ AUTO SWGC AKTIF*\n• Grup : ${jid}\n• Interval : setiap ${delay / 1000} detik\n\nHentikan dengan *stopswgc*`)

      jpmStartJob('autoSwgc', delay, async () => {
          await sendGroupStatus(sock, jid, { text: caption, media })
      })
  }

export { pluginConfig as config, handler }
