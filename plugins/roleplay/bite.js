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
  name: "bite",
  alias: ['gigit'],
  category: "roleplay",
  description: "Aksi roleplay gigit dengan animasi anime",
  usage: ".bite @user",
  example: ".bite @user",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 4, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  await executeRpAction(m, sock, {
    action: "bite",
    emoji: "🦷",
    label: "Gigit",
    needTarget: true,
    affectionDelta: 3,
    templateTarget: '{sender} menggigit gemas lengan {target}! *Chomp!* 🦷',
    templateSelf: '{sender} menggigit jarinya sendiri.',
  });
}

export { pluginConfig as config, handler };
