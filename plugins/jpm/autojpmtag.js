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
const jpmStartJob = ElysiaRuntime.jpmStartJob;
const getMedia = ElysiaRuntime.getMedia;
const mediaContent = ElysiaRuntime.mediaContent;
const splitInterval = ElysiaRuntime.splitInterval;
const tagList = ElysiaRuntime.tagList;
const JPM_MIN_INTERVAL = ElysiaRuntime.JPM_MIN_INTERVAL;

const pluginConfig = {
    name: "autojpmtag",
    alias: [],
    category: "jpm",
    description: "Fitur jpm autojpmtag",
    usage: ".autojpmtag",
    example: ".autojpmtag",
    isOwner: true,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

  async function handler(m, { sock, text, reply, example }) {
      const media = await getMedia(m)
      const { interval, teks } = splitInterval(text)
      if (!teks && !media) return example('5m pesan auto broadcast tag  (interval: 30s / 5m / 1h / 60000)')
      if (interval < JPM_MIN_INTERVAL) return reply(`❌ Interval minimal ${JPM_MIN_INTERVAL / 1000} detik.`)

      const delay = jpmCfg().delayJpmTag
      await reply(`*▢ AUTO JPM TAG AKTIF*\n• Interval : setiap ${interval / 1000} detik\n• Delay antar grup : ${delay}ms\n\nHentikan dengan *stopautojpmtag*`)

      jpmStartJob('autoJpmTag', interval, async isStopped => {
          const groups = await jpmGroups(sock, { auto: true })
          await jpmLoop(groups, delay, g => {
              const tag = tagList(g)
              const caption = `${teks}\n${tag.text}`
              return sock.sendMessage(g.id, media ? mediaContent(media, caption, tag.mentions) : { text: caption, mentions: tag.mentions })
          }, isStopped)
      })
  }

export { pluginConfig as config, handler }
