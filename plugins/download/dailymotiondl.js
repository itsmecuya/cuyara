/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { ElysiaRuntime } from '../../src/lib/system/bridge.js'
import fs from 'fs'
import os from 'os'
import { getRuntimeTempDir } from '../../src/lib/system/runtime-env.js'
import path from 'path'
import { runFfmpeg } from '../../src/lib/system/ffmpeg-loader.js'

const DailymotionDL = ElysiaRuntime.DailymotionDL;

  const pluginConfig = {
    name: "dailymotiondl",
    alias: [],
    category: "download",
    description: "Download video dari Dailymotion",
    usage: ".dailymotiondl <url>",
    example: ".dailymotiondl https://www.dailymotion.com/video/xxx",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 15,
    energi: 2,
    isEnabled: true,
  };

  async function handler(m, { sock }) {
    const text = m.text?.trim();
    if (!text) {
      m.react("❌");
      return m.reply(
        `🎬 *Dailymotion Downloader*\n\n` +
          `Download video dari Dailymotion, otomatis dikonversi ke MP4.\n\n` +
          `*PENGGUNAAN:*\n` +
          `> *${m.prefix}dailymotiondl <link>*\n\n` +
          `*CONTOH:*\n` +
          `> *${m.prefix}dailymotiondl https://www.dailymotion.com/video/xxx*\n\n` +
          `_Proses konversi mungkin agak lama_`,
      );
    }

    m.react("🕕");

    try {
      const result = await DailymotionDL(text);

      if (!result.status) {
        m.react("☢");
        return m.reply(`❌ *Dailymotion Gagal*\n\n> ${result.error}`);
      }

      let caption =
        `🎬 *Dailymotion*\n\n` +
        `> 📌 ${result.title}\n` +
        `> ⏱️ Durasi: ${result.duration}\n` +
        `> 📺 Kualitas: ${result.quality}`;

      if (result.thumbnail) {
        await sock.sendMedia(m.chat, result.thumbnail, caption, m, {
          type: "image",
        });
      }

      if (result.video) {
        const tmpDir = getRuntimeTempDir('tmp');
        fs.mkdirSync(tmpDir, { recursive: true });
        const tmpFile = path.join(tmpDir, `dm_${Date.now()}.mp4`);
        try {
          await runFfmpeg(
            ["-y", "-i", result.video, "-c", "copy", "-bsf:a", "aac_adtstoasc", tmpFile],
            { timeoutMs: 120000 },
          );

          const buffer = fs.readFileSync(tmpFile);
          await sock.sendMessage(
            m.chat,
            {
              document: buffer,
              mimetype: "video/mp4",
              fileName:
                (result.title || "video").replace(/[<>:"/\\|?*]/g, "") + ".mp4",
              caption,
            },
            { quoted: m },
          );
        } finally {
          fs.rmSync(tmpFile, { force: true });
        }
      }

      m.react("✅");
    } catch (e) {
      console.error(e);
      m.react("☢");
      m.reply("❌ Gagal mengambil data Dailymotion, coba lagi nanti");
    }
  }

export { pluginConfig as config, handler }
