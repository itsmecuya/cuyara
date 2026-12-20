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
  name: "slap",
  alias: ['tampar'],
  category: "roleplay",
  description: "Aksi roleplay tampar dengan animasi anime",
  usage: ".slap @user",
  example: ".slap @user",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 4, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  await executeRpAction(m, sock, {
    action: "slap",
    emoji: "👋",
    label: "Tampar",
    needTarget: true,
    affectionDelta: -2,
    templateTarget: '{sender} menampar {target} dengan penuh drama! 👋💥',
    templateSelf: '{sender} menepuk pipinya sendiri biar sadar!',
  });
}

export { pluginConfig as config, handler };
