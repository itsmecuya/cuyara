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
const jpmJobs = ElysiaRuntime.jpmJobs;

const pluginConfig = {
    name: "jpmstatus",
    alias: [],
    category: "jpm",
    description: "Fitur jpm jpmstatus",
    usage: ".jpmstatus",
    example: ".jpmstatus",
    isOwner: true,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

  const onoff = v => (v ? '🟢 Aktif' : '🔴 Nonaktif')

  async function handler(m, { sock, reply }) {
      const jobs = jpmJobs()
      const cfg = jpmCfg()

      let total = 0
      let banned = 0
      try {
          total = Object.keys(await sock.groupFetchAllParticipating()).length
          banned = Object.values(global.db.groups || {}).filter(g => g.banned).length
      } catch {}

      return reply(
          `*▢ STATUS JPM*\n` +
          `• Auto JPM : ${onoff(jobs.autoJpm)}\n` +
          `• Auto JPM Tag : ${onoff(jobs.autoJpmTag)}\n` +
          `• Auto SWGC : ${onoff(jobs.autoSwgc)}\n` +
          `• Push Kontak : ${onoff(jobs.pushRunning)}\n` +
          `• Delay JPM : ${cfg.delayJpm}ms\n` +
          `• Delay JPM Tag : ${cfg.delayJpmTag}ms\n` +
          `• Delay Auto SWGC : ${cfg.delayAutoSwgc}ms\n` +
          `• Delay Push Kontak : ${cfg.delayPushKontak}ms\n` +
          `• Total grup : ${total} grup\n` +
          `• Grup banchat (dilewati) : ${banned} grup`
      )
  }

export { pluginConfig as config, handler }
