/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { ElysiaRuntime } from '../../src/lib/system/bridge.js'

const jpmSetCfg = ElysiaRuntime.jpmSetCfg;

const pluginConfig = {
    name: "setdelayswgc",
    alias: [],
    category: "jpm",
    description: "Fitur jpm setdelayswgc",
    usage: ".setdelayswgc",
    example: ".setdelayswgc",
    isOwner: true,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

  async function handler(m, { text, reply, example }) {
      const ms = parseInt(text)
      if (isNaN(ms) || ms < 1000) return example('<ms>  (minimal 1000, contoh: 60000)')
      jpmSetCfg('delayAutoSwgc', ms)
      return reply(`*▢ DELAY SWGC*\n• Delay : ${ms}ms\n• Status : Berhasil diubah\n• Info : berlaku untuk autoswgc berikutnya`)
  }

export { pluginConfig as config, handler }
