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
  name: "kiss",
  alias: ['cium'],
  category: "roleplay",
  description: "Aksi roleplay cium dengan animasi anime",
  usage: ".kiss @user",
  example: ".kiss @user",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 4, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  await executeRpAction(m, sock, {
    action: "kiss",
    emoji: "💋",
    label: "Cium",
    needTarget: true,
    affectionDelta: 10,
    templateTarget: '{sender} memberikan kecupan manis kepada {target}! 💋',
    templateSelf: '{sender} mengirim flying kiss ke udara!',
  });
}

export { pluginConfig as config, handler };
