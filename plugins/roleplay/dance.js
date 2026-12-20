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
  name: "dance",
  alias: ['joget'],
  category: "roleplay",
  description: "Aksi roleplay dance dengan animasi anime",
  usage: ".dance [@user]",
  example: ".dance @user",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 4, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  await executeRpAction(m, sock, {
    action: "dance",
    emoji: "💃",
    label: "Dance",
    needTarget: false,
    affectionDelta: 5,
    templateTarget: '{sender} mengajak {target} berdansa ria bersama! 💃✨',
    templateSelf: '{sender} sedang asyik berjoget dengan penuh semangat! 💃✨',
  });
}

export { pluginConfig as config, handler };
