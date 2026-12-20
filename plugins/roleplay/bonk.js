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
  name: "bonk",
  alias: ['getok'],
  category: "roleplay",
  description: "Aksi roleplay bonk dengan animasi anime",
  usage: ".bonk @user",
  example: ".bonk @user",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 4, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  await executeRpAction(m, sock, {
    action: "bonk",
    emoji: "🔨",
    label: "Bonk",
    needTarget: true,
    affectionDelta: 2,
    templateTarget: '{sender} menggetok kepala {target}! *BONK!* 🔨',
    templateSelf: '{sender} menggetok kepalanya sendiri!',
  });
}

export { pluginConfig as config, handler };
