/**
———–·「 Information 」·–———
✧ bot name: @ITSME.CUYA
✧ getsc & website: @ITSME.CUYAspace.my.id
✧ creator/dev: @ITSME.CUYA
✧ channel: Insstagram.com/Itsme.Cuya
————–· 「 YT : @ITSME.CUYA 」·–————
 */
import { getActiveGame, setActiveGame, clearActiveGame } from "../../src/lib/features/elysia-game.js";
import {
  createInitialChessState,
  buildChessMpRichHtml,
  processTypedChessMove,
} from "../../src/lib/features/chess-mp.js";
import { sendHtmlCard } from "../../src/lib/features/rich-engine.js";

const pluginConfig = {
  name: "caturmp",
  alias: ["catur", "chessmp", "caturpvp", "catur2p"],
  category: "rich",
  description: "Catur Multiplayer Rich via ketikan chat (anti-curang: lawan tidak bisa memencet/menggerakkan bidak kita)",
  usage: ".caturmp @lawan | ketik e2e4 di chat | .caturmp menyerah",
  example: ".caturmp @user",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 3,
  energi: 1,
  isEnabled: true,
};

async function handler(m, { sock }) {
  const args = String(m.text || "").trim().split(/\s+/).filter(Boolean);
  const sub = (args[0] || "").toLowerCase();
  const active = getActiveGame(m.chat);

  if (sub === "nyerah" || sub === "menyerah" || sub === "resign" || sub === "stop") {
    if (!active || active.type !== "chess") {
      return m.reply("❌ Tidak ada sesi Catur Multiplayer aktif di chat ini.");
    }
    if (m.sender !== active.white && m.sender !== active.black && !m.isOwner) {
      return m.reply("❌ Kamu bukan pemain dalam sesi catur ini!");
    }
    const winner = m.sender === active.white ? active.black : active.white;
    clearActiveGame(m.chat);
    return sock.sendMessage(
      m.chat,
      {
        text: `🏳️ *@${m.sender.split("@")[0]}* menyerah!\n🏆 Pemenang Catur Multiplayer: *@${winner.split("@")[0]}*`,
        mentions: [m.sender, winner],
      },
      { quoted: m }
    );
  }

  if (sub === "board" || sub === "papan") {
    if (!active || active.type !== "chess") {
      return m.reply("❌ Tidak ada sesi Catur Multiplayer aktif di chat ini.");
    }
    const html = buildChessMpRichHtml(active);
    await sendHtmlCard(sock, m, html, "Catur Multiplayer", "♟️", { quoted: m });
    return;
  }

  const moveCandidate =
    /^(o-o-o|o-o|0-0-0|0-0|[a-h][1-8]-?[a-h][1-8][qrbn]?)$/i.test(sub)
      ? sub
      : /^(move|jalan|langkah)$/i.test(sub) && args[1]
        ? args[1]
        : null;

  if (moveCandidate && active?.type === "chess") {
    await processTypedChessMove(m, sock, active, moveCandidate, clearActiveGame);
    return;
  }

  const opponent =
    (Array.isArray(m.mentionedJid) && m.mentionedJid[0]) ||
    m.quoted?.sender ||
    null;

  if (!opponent || opponent === m.sender) {
    if (active?.type === "chess") {
      const html = buildChessMpRichHtml(active);
      await sendHtmlCard(sock, m, html, "Catur Multiplayer", "♟️", { quoted: m });
      return;
    }
    return m.reply(
      `♟️ *ᴄᴀᴛᴜʀ ᴍᴜʟᴛɪᴘʟᴀʏᴇʀ ʀɪᴄʜ (ᴀɴᴛɪ-ᴄᴜʀᴀɴɢ)*\n\n` +
        `Papan tampil dalam bentuk *Kartu Rich HTML*, tapi langkah dikontrol lewat *ketikan chat* sesuai giliran agar lawan tidak bisa memencet bidakmu!\n\n` +
        `> 1. Mulai duel: \`${m.prefix}caturmp @lawan\`\n` +
        `> 2. Melangkah: langsung ketik \`e2e4\` atau \`g1f3\` di chat\n` +
        `> 3. Rokade: ketik \`o-o\` atau \`o-o-o\`\n` +
        `> 4. Lihat papan lagi: \`${m.prefix}caturmp papan\`\n` +
        `> 5. Menyerah: \`${m.prefix}caturmp menyerah\``
    );
  }

  if (active) {
    return m.reply(
      `⏳ Masih ada game *${active.type}* yang berjalan di chat ini! Ketik \`${m.prefix}stopgame\` atau \`${m.prefix}caturmp menyerah\` untuk menghentikan.`
    );
  }

  const whiteName = (m.pushName || String(m.sender).split("@")[0]).slice(0, 18);
  const blackName = "@" + String(opponent).split("@")[0];
  const session = createInitialChessState(m.sender, opponent, whiteName, blackName);

  setActiveGame(m.chat, session, 900000, async () => {
    await sock.sendMessage(m.chat, {
      text: "⏰ Sesi *Catur Multiplayer* berakhir karena tidak ada langkah selama 15 menit.",
    });
  });

  const html = buildChessMpRichHtml(session, `Giliran ${whiteName} (PUTIH) melangkah`);
  await sendHtmlCard(sock, m, html, "Catur Multiplayer Dimulai", "♟️", { quoted: m });

  await sock.sendMessage(
    m.chat,
    {
      text:
        `╭─❖「 ♟️ *CATUR MULTIPLAYER RICH* 」\n` +
        `│ ♔ Putih : @${m.sender.split("@")[0]} _(Jalan Duluan)_\n` +
        `│ ♚ Hitam : @${opponent.split("@")[0]}\n` +
        `│ 🔒 Mode  : *Anti-Curang (Ketik di Chat)*\n` +
        `╰─────────────────────❖\n` +
        `> Tap bidak di kartu atas untuk cek koordinat, lalu *ketik langsung langkahmu di chat* (contoh: \`e2e4\` atau \`g1f3\`)!\n` +
        `> Ketik \`${m.prefix}caturmp menyerah\` untuk menyerah.`,
      mentions: [m.sender, opponent],
    }
  );
}

export { pluginConfig as config, handler };
