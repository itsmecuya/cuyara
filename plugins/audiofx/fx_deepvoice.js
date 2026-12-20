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
  name: "fx_deepvoice",
  alias: [],
  category: "audiofx",
  description: 'Efek suara berat Deep Voice',
  usage: '.fx_deepvoice (reply audio)',
  example: '.fx_deepvoice (reply audio)',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  await runAudioEffect(m, sock, 'asetrate=44100*0.75,aresample=44100', 'Efek suara berat Deep Voice');
}

export { pluginConfig as config, handler };
