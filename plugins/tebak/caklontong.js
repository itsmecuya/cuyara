/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { TEBAK_BANKS, pickRandom, startTebakSession } from "../../src/lib/features/elysia-tebak.js";

const pluginConfig = {
  name: "caklontong",
  alias: ['clontong'],
  category: "tebak",
  description: "Main kuis Cak Lontong berhadiah Koin & EXP",
  usage: ".caklontong",
  example: ".caklontong",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  const item = pickRandom(TEBAK_BANKS.caklontong);
  await startTebakSession(sock, m, {
    gameId: "caklontong",
    title: "Cak Lontong",
    emoji: "🤣",
    question: item.q,
    clueText: item.clue || "",
    answer: item.a,
    explanation: item.exp || "",
    durationSec: 60,
    rewardKoin: 2000,
    rewardExp: 400,
  });
}

export { pluginConfig as config, handler };
