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
  name: "fx_8daudio",
  alias: [],
  category: "audiofx",
  description: 'Efek audio 8D berputar kiri-kanan',
  usage: '.fx_8daudio (reply audio)',
  example: '.fx_8daudio (reply audio)',
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  await runAudioEffect(m, sock, 'apulsator=hz=0.125', 'Efek audio 8D berputar kiri-kanan');
}

export { pluginConfig as config, handler };
