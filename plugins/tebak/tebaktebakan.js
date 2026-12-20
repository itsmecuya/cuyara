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
  name: "tebaktebakan",
  alias: ['ttebakan'],
  category: "tebak",
  description: "Main kuis Tebak-Tebakan berhadiah Koin & EXP",
  usage: ".tebaktebakan",
  example: ".tebaktebakan",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 3, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  const item = pickRandom(TEBAK_BANKS.tebaktebakan);
  await startTebakSession(sock, m, {
    gameId: "tebaktebakan",
    title: "Tebak-Tebakan",
    emoji: "😄",
    question: item.q,
    clueText: item.clue || "",
    answer: item.a,
    explanation: item.exp || "",
    durationSec: 60,
    rewardKoin: 1400,
    rewardExp: 280,
  });
}

export { pluginConfig as config, handler };
