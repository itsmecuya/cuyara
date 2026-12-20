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
    name: "setdelayjpmtag",
    alias: [],
    category: "jpm",
    description: "Fitur jpm setdelayjpmtag",
    usage: ".setdelayjpmtag",
    example: ".setdelayjpmtag",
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
      if (isNaN(ms) || ms < 500) return example('<ms>  (minimal 500, contoh: 3000)')
      jpmSetCfg('delayJpmTag', ms)
      return reply(`*▢ DELAY JPM TAG*\n• Delay : ${ms}ms\n• Status : Berhasil diubah`)
  }

export { pluginConfig as config, handler }
