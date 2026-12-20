/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { runAudioEffect } from "../../src/lib/features/elysia-audiofx.js";
const pluginConfig = {
  name: "fx_slowed",
  alias: [],
  category: "audiofx",
  description: 'Efek audio Slowed Reverb santai',
  usage: '.fx_slowed (reply audio)',
  example: '.fx_slowed (reply audio)',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  await runAudioEffect(m, sock, 'asetrate=44100*0.85,aresample=44100,aecho=0.8:0.88:60:0.4', 'Efek audio Slowed Reverb santai');
}

export { pluginConfig as config, handler };
