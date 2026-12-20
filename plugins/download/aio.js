/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { ElysiaRuntime } from '../../src/lib/system/bridge.js'

const aiodl = ElysiaRuntime.aiodl;
const te = ElysiaRuntime.te;
const saluranCtx = ElysiaRuntime.saluranCtx;

  const pluginConfig = {
    name: "aio",
    alias: [],
    category: "download",
    description:
      "All in one downloader (IG, TikTok, FB, Twitter, YouTube, Pinterest, CapCut, dll)",
    usage: ".aio <url>",
    example: ".aio https://instagram.com/p/xxx",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 10,
    energi: 1,
    isEnabled: true,
  };

  async function handler(m, { sock }) {
    const url = m.text?.trim();

    if (!url) {
      return m.reply(
        `📥 *ᴀʟʟ ɪɴ ᴏɴᴇ ᴅᴏᴡɴʟᴏᴀᴅᴇʀ*\n\n` +
          `> Download dari berbagai platform!\n\n` +
          `╭┈┈⬡「 🌐 *ᴘʟᴀᴛꜰᴏʀᴍ* 」\n` +
          `┃ • Instagram\n` +
          `┃ • TikTok\n` +
          `┃ • Facebook\n` +
          `┃ • Twitter/X\n` +
          `┃ • YouTube\n` +
          `┃ • Pinterest\n` +
          `┃ • CapCut\n` +
          `┃ • Threads / Reddit\n` +
          `╰┈┈┈┈┈┈┈┈⬡\n\n` +
          `> *Contoh:* ${m.prefix}aio https://instagram.com/p/xxx`,
      );
    }

    if (!url.startsWith("http")) {
      return m.reply(`❌ URL tidak valid! Harus dimulai dengan http/https`);
    }

    await m.react("🕕");

    try {
      const result = await aiodl(url);

      if (!result?.media?.length) {
        await m.react("❌");
        return m.reply(`❌ Gagal mengambil media. Pastikan URL valid.`);
      }

      for (const item of result.media) {
        if (item.type === "video") {
          await sock.sendMessage(
            m.chat,
            {
              video: { url: item.url },
              caption: result.title || "",
              mimetype: "video/mp4",
            },
            { quoted: m },
          );
        } else if (item.type === "audio") {
          await sock.sendMessage(
            m.chat,
            {
              audio: { url: item.url },
              mimetype: "audio/mpeg",
            },
            { quoted: m },
          );
        } else {
          await sock.sendMessage(
            m.chat,
            {
              image: { url: item.url },
              caption: result.title || "",
            },
            { quoted: m },
          );
        }
        break;
      }

      await m.react("✅");
    } catch (error) {
      await m.react("☢");
      m.reply(te(m.prefix, m.command, m.pushName));
    }
  }

export { pluginConfig as config, handler }
