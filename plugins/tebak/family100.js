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
  name: "family100",
  alias: ["f100"],
  category: "tebak",
  description: "Main kuis Family 100 dengan papan jawaban interaktif",
  usage: ".family100",
  example: ".family100",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 5, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  const item = pickRandom(TEBAK_BANKS.family100);
  await startTebakSession(sock, m, {
    gameId: "family100",
    title: "Family 100",
    emoji: "👨‍👩‍👧‍👦",
    question: item.q,
    answers: item.answers,
    durationSec: 120,
    rewardKoin: 1000,
    rewardExp: 200,
  });
}

export { pluginConfig as config, handler };
