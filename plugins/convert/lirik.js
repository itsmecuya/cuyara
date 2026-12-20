/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import axios from "axios";

const pluginConfig = {
  name: "lirik",
  alias: ["lyrics"],
  category: "convert",
  description: "Cari full lirik lagu beserta foto cover, title, artist, dan album",
  usage: ".lyrics <judul lagu>",
  example: ".lyrics Hindia Evaluasi",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 0,
  isEnabled: true,
};

async function fetchSongArtwork(trackName, artistName, query) {
  const terms = [
    [trackName, artistName].filter(Boolean).join(" ").trim(),
    query,
  ].filter(Boolean);

  for (const term of terms) {
    try {
      const { data } = await axios.get("https://itunes.apple.com/search", {
        params: { term, entity: "song", limit: 3 },
        timeout: 10000,
      });
      const hit = Array.isArray(data?.results) ? data.results[0] : null;
      if (hit?.artworkUrl100) {
        return {
          image: hit.artworkUrl100.replace(/100x100bb/i, "600x600bb"),
          album: hit.collectionName || "",
          artist: hit.artistName || "",
          title: hit.trackName || "",
        };
      }
    } catch {}
  }
  return null;
}

async function handler(m, { sock, text, args, usedPrefix = ".", command = "lyrics" }) {
  const query = (text || (args || []).join(" ") || m.quoted?.text || "").trim();
  if (!query) {
    return m.reply(
      `🎵 *PENCARIAN LIRIK LAGU*\n\n` +
        `Ketik judul lagu atau penyanyi:\n` +
        `Contoh: *${usedPrefix + command} Hindia Evaluasi*`,
    );
  }

  await m.react("⏳");
  try {
    const { data } = await axios.get("https://lrclib.net/api/search", {
      params: { q: query },
      timeout: 15000,
      headers: { "User-Agent": "ElysiaAssistant/3.0 (https://github.com/itsme-cuya)" },
    });

    if (!Array.isArray(data) || !data.length) {
      await m.react("❌");
      return m.reply(`❌ Lirik untuk *"${query}"* tidak ditemukan.`);
    }

    const best = data.find((item) => item.plainLyrics) || data[0];
    const rawLyrics = (best.plainLyrics || best.syncedLyrics || "").trim();
    const lyrics = best.plainLyrics
      ? rawLyrics
      : rawLyrics.replace(/^\[\d{2}:\d{2}(?:\.\d{2,3})?\]\s*/gm, "").trim();

    if (!lyrics) {
      await m.react("❌");
      return m.reply(`❌ Lirik teks belum tersedia untuk lagu *${best.trackName || query}*.`);
    }

    const meta = await fetchSongArtwork(best.trackName, best.artistName, query);
    const title = best.trackName || meta?.title || "Judul Tidak Diketahui";
    const artist = best.artistName || meta?.artist || "-";
    const album = best.albumName || meta?.album || "-";

    const header =
      `🎶 *${title}*\n` +
      `👤 *Artist* : ${artist}\n` +
      `💿 *Album* : ${album}`;

    const fullText = `${header}\n\n${lyrics}\n\n_CUYARA Assistant_`;

    if (meta?.image && sock) {
      if (fullText.length <= 3500) {
        await sock.sendMessage(
          m.chat,
          { image: { url: meta.image }, caption: fullText },
          { quoted: m },
        );
      } else {
        await sock.sendMessage(
          m.chat,
          { image: { url: meta.image }, caption: `${header}\n\n_Lirik lengkap di bawah..._` },
          { quoted: m },
        );
        await m.reply(`${lyrics}\n\n_CUYARA Assistant_`);
      }
      await m.react("✅");
      return;
    }

    await m.react("✅");
    return m.reply(fullText);
  } catch (e) {
    await m.react("❌");
    return m.reply(`❌ *Gagal mencari lirik:* ${e.message}`);
  }
}

export { pluginConfig as config, handler };
