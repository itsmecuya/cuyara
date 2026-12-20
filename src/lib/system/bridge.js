/**
———–·「 Information 」·–———
✧ bot name: github.com/itsme-cuya
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
/**
 * ╭──────────────────────────────────────────────❖
 * │ ✦ CUYARA Assistant — System Bridge
 * │ ✦ Location   : src/lib/system/bridge.js
 * │ ✦ Architect  : @ITSME.CUYA
 * ╰──────────────────────────────────────────────❖
 */
import _elysiaConfig from '../../../config.js'
import { ElysiaEngine } from './elysia-engine.js'
import { ElysiaRpgKernel } from './rpg-kernel.js'
import { ElysiaGuildKernel } from './social-kernel.js'
import { ElysiaMediaKernel } from './media-scraper.js'

export const ElysiaRuntime = Object.assign(
  { config: _elysiaConfig },
  ElysiaEngine,
  ElysiaRpgKernel,
  ElysiaGuildKernel,
  ElysiaMediaKernel
)

export const bridge = ElysiaRuntime

export {
  _elysiaConfig,
  ElysiaEngine,
  ElysiaRpgKernel,
  ElysiaGuildKernel,
  ElysiaMediaKernel
}

export default ElysiaRuntime
