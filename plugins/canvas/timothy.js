/**
———–·「 Information 」·–———
✧ bot name: @ITSME.CUYA
✧ getsc & website: @ITSME.CUYAspace.my.id
✧ creator/dev: @ITSME.CUYA
✧ channel: Insstagram.com/Itsme.Cuya
————–· 「 YT : @ITSME.CUYA 」·–————
 */
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { generate } = require("../../src/lib/features/timothy-canvas.cjs");

const pluginConfig = {
  name: "timothy",
  alias: ["katatimothy", "timothyquote"],
  category: "canvas",
  description: "Membuat poster quote motivasi ala Timothy Ronald (Judul | Deskripsi)",
  usage: ".timothy <judul>|<deskripsi>",
  example: ".timothy lu gak capek hidup begitu?|Hidup Cuma Sekali, Jangan Jadi Pecundang",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 1,
  isEnabled: true,
};

async function handler(m, { sock }) {
  const raw = String(m.text || m.quoted?.text || "").trim();
  if (!raw) {
    return m.reply(
      `💼 *ᴄᴀɴᴠᴀs ᴋᴀᴛᴀ ᴛɪᴍᴏᴛʜʏ*\n\n` +
        `> Format: \`${m.prefix}timothy <judul>|<deskripsi>\`\n` +
        `> Contoh: \`${m.prefix}timothy lu gak capek hidup begitu?|Hidup Cuma Sekali, Jangan Jadi Pecundang\``
    );
  }

  const [headline, ...rest] = raw.includes("|")
    ? raw.split("|")
    : [raw, "Hidup Cuma Sekali, Jangan Jadi Pecundang"];
  const description = rest.join("|").trim();

  await m.react("🕕");
  try {
    const buffer = await generate(headline.trim(), description);
    await sock.sendMessage(
      m.chat,
      { image: buffer, caption: `💼 *Kata Timothy*` },
      { quoted: m }
    );
    await m.react("✅");
  } catch (err) {
    await m.react("❌");
    return m.reply(`❌ Gagal membuat canvas Timothy: ${err?.message || err}`);
  }
}

export { pluginConfig as config, handler };
