/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { surrenderTebak } from "../../src/lib/features/elysia-tebak.js";

const pluginConfig = {
  name: "nyerah",
  alias: ["surrender", "menyerah"],
  category: "tebak",
  description: "Menyerah dari sesi tebak-tebakan aktif dan lihat jawabannya",
  usage: ".nyerah",
  example: ".nyerah",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m) {
  await surrenderTebak(m);
}

export { pluginConfig as config, handler };
