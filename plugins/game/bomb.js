/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { getActiveGame, setActiveGame, renderBombBoard } from "../../src/lib/features/elysia-game.js";

const pluginConfig = {
  name: "bomb",
  alias: ["tebakbom", "mines"],
  category: "game",
  description: "Buka kotak harta karun 3x3 tanpa terkena bom tersembunyi",
  usage: ".bomb",
  example: ".bomb",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 5, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  const active = getActiveGame(m.chat);
  if (active) return m.reply(`⏳ Masih ada game *${active.type}* yang aktif di chat ini! Ketik \`${m.prefix}stopgame\` untuk berhenti.`);

  const session = {
    type: "bomb",
    startedAt: Date.now(),
    player: m.sender,
    bombIndex: Math.floor(Math.random() * 9),
    opened: new Set(),
    pot: 0,
  };

  setActiveGame(m.chat, session, 120000, async () => {
    await sock.sendMessage(m.chat, { text: "⏰ Sesi *Tebak Bom* berakhir karena waktu habis." });
  });

  await m.reply(renderBombBoard(session));
}

export { pluginConfig as config, handler };
