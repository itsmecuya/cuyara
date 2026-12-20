/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { ElysiaRuntime } from '../../src/lib/system/bridge.js'

const KODE_BAHASA = ElysiaRuntime.KODE_BAHASA;
const sleep = ElysiaRuntime.sleep;

const pluginConfig = {
    name: "kodebahasa",
    alias: [],
    category: "tools",
    description: "kodebahasa",
    usage: ".kodebahasa",
    example: ".kodebahasa",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

  async function handler(m, { reply }) {
      await reply(KODE_BAHASA)
      await sleep(2500)
      await reply('Kode bahasa ini dipakai untuk menentukan terjemahan dari bahasa apa ke bahasa apa. Contoh: id|en berarti dari Indonesia ke Inggris.')
  }

export { pluginConfig as config, handler }
