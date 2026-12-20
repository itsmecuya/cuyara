/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { giveTebakHint } from "../../src/lib/features/elysia-tebak.js";

const pluginConfig = {
  name: "hint",
  alias: ["clue", "bantuan"],
  category: "tebak",
  description: "Minta petunjuk huruf untuk sesi tebak-tebakan yang aktif",
  usage: ".hint",
  example: ".hint",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m) {
  await giveTebakHint(m);
}

export { pluginConfig as config, handler };
