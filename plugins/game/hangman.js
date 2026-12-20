/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { getActiveGame, setActiveGame, renderHangman } from "../../src/lib/features/elysia-game.js";

const pluginConfig = {
  name: "hangman",
  alias: ["gantung"],
  category: "game",
  description: "Tebak kata huruf demi huruf sebelum nyawa habis",
  usage: ".hangman",
  example: ".hangman",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 5, energi: 0, isEnabled: true,
};

const WORDS = [
  { word: "indonesia", category: "Negara" },
  { word: "astronomi", category: "Sains" },
  { word: "algoritma", category: "Teknologi" },
  { word: "samudra", category: "Alam" },
  { word: "komputer", category: "Teknologi" },
  { word: "perpustakaan", category: "Tempat" },
  { word: "pelangi", category: "Alam" },
  { word: "fotografi", category: "Hobi" },
  { word: "nusantara", category: "Sejarah" },
  { word: "kristal", category: "Benda" },
  { word: "galaksi", category: "Antariksa" },
  { word: "harmoni", category: "Musik" },
];

async function handler(m, { sock }) {
  const active = getActiveGame(m.chat);
  if (active) return m.reply(`⏳ Masih ada game *${active.type}* yang aktif di chat ini! Ketik \`${m.prefix}stopgame\` untuk menghentikan.`);

  const item = WORDS[Math.floor(Math.random() * WORDS.length)];
  const session = {
    type: "hangman",
    startedAt: Date.now(),
    word: item.word,
    category: item.category,
    guessed: new Set(),
    wrong: 0,
  };

  setActiveGame(m.chat, session, 150000, async (cur) => {
    await sock.sendMessage(m.chat, { text: `⏰ Waktu *Hangman* habis! Jawabannya adalah *${cur.word.toUpperCase()}*.` });
  });

  await m.reply(renderHangman(session));
}

export { pluginConfig as config, handler };
