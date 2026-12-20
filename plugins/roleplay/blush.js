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
  name: "blush",
  alias: ['malu'],
  category: "roleplay",
  description: "Aksi roleplay blush dengan animasi anime",
  usage: ".blush [@user]",
  example: ".blush @user",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 4, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  await executeRpAction(m, sock, {
    action: "blush",
    emoji: "😊",
    label: "Blush",
    needTarget: false,
    affectionDelta: 5,
    templateTarget: '{sender} tersipu malu gara-gara {target}! 😊🌸',
    templateSelf: '{sender} wajahnya memerah karena malu-malu! 😊🌸',
  });
}

export { pluginConfig as config, handler };
