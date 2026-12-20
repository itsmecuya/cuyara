/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { ElysiaRuntime } from '../../src/lib/system/bridge.js'

const jpmStopJob = ElysiaRuntime.jpmStopJob;

const pluginConfig = {
    name: "stopautojpmtag",
    alias: [],
    category: "jpm",
    description: "Fitur jpm stopautojpmtag",
    usage: ".stopautojpmtag",
    example: ".stopautojpmtag",
    isOwner: true,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

  async function handler(m, { reply }) {
      if (!jpmStopJob('autoJpmTag')) return reply('❌ Auto JPM Tag tidak sedang berjalan.')
      return reply('*▢ AUTO JPM TAG*\n• Status : Dihentikan')
  }

export { pluginConfig as config, handler }
