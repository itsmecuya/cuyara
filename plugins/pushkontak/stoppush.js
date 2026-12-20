/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { ElysiaRuntime } from '../../src/lib/system/bridge.js'

const jpmJobs = ElysiaRuntime.jpmJobs;

const pluginConfig = {
    name: "stoppush",
    alias: ["stoppushkontak", "stoppus"],
    category: "pushkontak",
    description: "Fitur pushkontak stoppush",
    usage: ".stoppush",
    example: ".stoppush",
    isOwner: true,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

  async function handler(m, { reply }) {
      const jobs = jpmJobs()
      if (!jobs.pushRunning) return reply('❌ Push kontak tidak sedang berjalan.')
      jobs.pushRunning = false
      return reply('*▢ PUSH KONTAK*\n• Status : Dihentikan')
  }

export { pluginConfig as config, handler }
