/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { getActiveGame, clearActiveGame } from "../../src/lib/features/elysia-game.js";

const pluginConfig = {
  name: "stopgame",
  alias: ["gamenyerah", "endgame"],
  category: "game",
  description: "Menghentikan sesi game yang sedang berjalan di chat ini",
  usage: ".stopgame",
  example: ".stopgame",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m) {
  const active = getActiveGame(m.chat);
  if (!active) return m.reply("❌ Tidak ada game aktif di chat ini.");
  clearActiveGame(m.chat);
  await m.reply(`🏳️ Sesi game *${active.type}* berhasil dihentikan.`);
}

export { pluginConfig as config, handler };
