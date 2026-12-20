/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { executeRpAction } from "../../src/lib/features/elysia-roleplay.js";

const pluginConfig = {
  name: "poke",
  alias: ['colek'],
  category: "roleplay",
  description: "Aksi roleplay colek dengan animasi anime",
  usage: ".poke @user",
  example: ".poke @user",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 4, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  await executeRpAction(m, sock, {
    action: "poke",
    emoji: "👉",
    label: "Colek",
    needTarget: true,
    affectionDelta: 4,
    templateTarget: '{sender} mencolek pipi {target} dengan jahil! 👉✨',
    templateSelf: '{sender} mencolek angin.',
  });
}

export { pluginConfig as config, handler };
