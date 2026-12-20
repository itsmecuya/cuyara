/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import yts from "yt-search";

const pluginConfig = {
  name: "ytstalk",
  alias: ["stalkyt", "youtubestalk"],
  category: "stalker",
  description: "Cek informasi channel YouTube berdasarkan nama atau handle",
  usage: ".ytstalk <nama channel>",
  example: ".ytstalk MrBeast",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 5, energi: 1, isEnabled: true,
};

async function handler(m, { sock }) {
  const query = String(m.text || "").trim().replace(/^@/, "");
  if (!query) return m.reply(`▶️ Masukkan nama channel YouTube!\n> Contoh: \`${m.prefix}ytstalk MrBeast\``);

  await m.react("🔎");
  try {
    const res = await yts(query);
    const ch = res?.channels?.[0];
    if (!ch) {
      await m.react("❌");
      return m.reply(`❌ Channel YouTube *${query}* tidak ditemukan.`);
    }

    const caption =
      `╭─❖「 ▶️ *YOUTUBE STALKER* 」\n` +
      `│ 📺 Channel    : *${ch.name || "-"}*\n` +
      `│ 👥 Subscriber : *${ch.subCountLabel || Number(ch.subCount || 0).toLocaleString("id-ID")}*\n` +
      `│ 🎬 Video      : *${ch.videoCountLabel || ch.videoCount || "-"}*\n` +
      `│ 🔗 Link       : ${ch.url || "-"}\n` +
      `╰─────────────────────❖`;

    const thumb = ch.image || ch.thumbnail;
    if (thumb) {
      const fullThumb = thumb.startsWith("//") ? `https:${thumb}` : thumb;
      try {
        await sock.sendMessage(m.chat, { image: { url: fullThumb }, caption }, { quoted: m });
        await m.react("✅");
        return;
      } catch {}
    }

    await m.reply(caption);
    await m.react("✅");
  } catch (err) {
    await m.react("❌");
    await m.reply(`❌ Gagal mengambil info YouTube: ${err.message}`);
  }
}

export { pluginConfig as config, handler };
