/**
———–·「 Information 」·–———
✧ bot name: @ITSME.CUYA
✧ getsc & website: @ITSME.CUYAspace.my.id
✧ creator/dev: @ITSME.CUYA
✧ channel: Insstagram.com/Itsme.Cuya
————–· 「 YT : @ITSME.CUYA 」·–————
 */
import { createRequire } from "node:module";
import { downloadMediaMessage, getContentType } from "@rexxhayanasi/elaina-baileys";

const require = createRequire(import.meta.url);
const { makePoster, parseSongs } = require("../../src/lib/features/auralys-poster.cjs");

const pluginConfig = {
  name: "auralys",
  alias: ["posterlagu", "auralysposter", "musicposter"],
  category: "canvas",
  description: "Membuat poster lagu 3D gaya Auralys (4 kartu pemutar musik 3D mengelilingi foto, cover otomatis Deezer/iTunes)",
  usage: ".auralys <lagu1> | <lagu2> | <lagu3> | <lagu4> [--nocut]",
  example: ".auralys blank space taylor swift | about you the 1975 | sempurna andra | hati-hati di jalan tulus",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 10,
  energi: 2,
  isEnabled: true,
};

async function handler(m, { sock }) {
  let rawText = String(m.text || "").trim();
  const noCut = /--nocut\b/i.test(rawText);
  rawText = rawText.replace(/--nocut\b/gi, "").trim();

  const targetMsg = m.quoted?.message ? m.quoted : m;
  const msgType = getContentType(targetMsg?.message || {});

  if (msgType !== "imageMessage") {
    return m.reply(
      `🎵 *ᴀᴜʀᴀʟʏs 3ᴅ ᴍᴜsɪᴄ ᴘᴏsᴛᴇʀ*\n\n` +
        `Kirim atau reply *foto* dengan daftar 1–4 lagu:\n` +
        `> \`${m.prefix}auralys lagu 1 | lagu 2 | lagu 3 | lagu 4\`\n` +
        `> Tambahkan \`--nocut\` jika tanpa efek potongan karakter.`
    );
  }

  const { songs } = parseSongs(rawText);
  if (!songs.length) {
    return m.reply(
      `❌ Masukkan minimal 1 judul lagu!\n> Contoh: \`${m.prefix}auralys about you the 1975 | blank space taylor swift\``
    );
  }

  await m.react("🕕");
  try {
    const photoBuffer = await downloadMediaMessage(
      { key: targetMsg.key, message: targetMsg.message },
      "buffer",
      {}
    );
    const pngBuffer = await makePoster({
      photo: photoBuffer,
      songs,
      cut: !noCut,
      format: "png",
    });

    await sock.sendMessage(
      m.chat,
      {
        image: pngBuffer,
        caption: `✨ *Auralys 3D Music Poster*\n🎵 Lagu: ${songs.join(" • ")}`,
      },
      { quoted: m }
    );
    await m.react("✅");
  } catch (err) {
    await m.react("❌");
    return m.reply(`❌ Gagal membuat poster Auralys: ${err?.message || err}`);
  }
}

export { pluginConfig as config, handler };
