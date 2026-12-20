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
  name: "cuddle",
  alias: ['manja'],
  category: "roleplay",
  description: "Aksi roleplay cuddle dengan animasi anime",
  usage: ".cuddle @user",
  example: ".cuddle @user",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 4, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  await executeRpAction(m, sock, {
    action: "cuddle",
    emoji: "🫶",
    label: "Cuddle",
    needTarget: true,
    affectionDelta: 9,
    templateTarget: '{sender} bersandar manja di samping {target}! 🫶',
    templateSelf: '{sender} bergelung nyaman sendirian.',
  });
}

export { pluginConfig as config, handler };
