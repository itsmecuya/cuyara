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
  name: "hug",
  alias: ['peluk'],
  category: "roleplay",
  description: "Aksi roleplay peluk dengan animasi anime",
  usage: ".hug @user",
  example: ".hug @user",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 4, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  await executeRpAction(m, sock, {
    action: "hug",
    emoji: "🤗",
    label: "Peluk",
    needTarget: true,
    affectionDelta: 8,
    templateTarget: '{sender} memeluk erat {target} dengan penuh kehangatan! 🤗',
    templateSelf: '{sender} memeluk dirinya sendiri sambil tersenyum.',
  });
}

export { pluginConfig as config, handler };
