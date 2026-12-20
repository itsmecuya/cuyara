/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { ElysiaRuntime } from '../../src/lib/system/bridge.js'
import path from 'path'
import fs from 'fs'
import axios from 'axios'
import os from 'os'
import { getRuntimeTempDir } from '../../src/lib/system/runtime-env.js'
import { runFfmpeg } from '../../src/lib/system/ffmpeg-loader.js'

const TeraBoxDL = ElysiaRuntime.TeraBoxDL;

  const pluginConfig = {
    name: "terabox",
    alias: [],
    category: "download",
    description: "Download video/file dari TeraBox",
    usage: ".terabox <url>",
    example: ".terabox https://terabox.com/s/xxx",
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
        `📦 *TeraBox Downloader*\n\n` +
          `Download video atau file dari TeraBox.\n\n` +
          `*PENGGUNAAN:*\n` +
          `> *${m.prefix}terabox <link>*\n\n` +
          `*CONTOH:*\n` +
          `> *${m.prefix}terabox https://terabox.com/s/xxx*\n\n` +
          `_File dikirim sebagai dokumen, mungkin agak lama_`,
      );
    }

    m.react("🕕");

    try {
      const result = await TeraBoxDL(text);

      if (!result.status) {
        m.react("☢");
        return m.reply(`❌ *TeraBox Gagal*\n\n> ${result.error}`);
      }

      let caption =
        `📦 *TeraBox*\n\n` +
        `> 📌 ${result.file_name}\n` +
        `> 📏 Size: ${result.file_size}\n` +
        `> ⏱️ Durasi: ${result.duration}`;

      if (result.thumbnail) {
        await sock.sendMedia(m.chat, result.thumbnail, caption, m, {
          type: "image",
        });
      }

      if (result.stream_url && result.stream_url.endsWith(".m3u8")) {
        const tmpDir = getRuntimeTempDir('tmp');
        fs.mkdirSync(tmpDir, { recursive: true });
        const tmpFile = path.join(tmpDir, `tb_${Date.now()}.mp4`);
        try {
          await runFfmpeg(
            ["-y", "-i", result.stream_url, "-c", "copy", "-bsf:a", "aac_adtstoasc", tmpFile],
            { timeoutMs: 120000 },
          );

          const buffer = fs.readFileSync(tmpFile);
          await sock.sendMessage(
            m.chat,
            {
              document: buffer,
              mimetype: "video/mp4",
              fileName:
                (result.file_name || "video").replace(/[<>:"/\\|?*]/g, "") + ".mp4",
              caption,
            },
            { quoted: m },
          );
        } finally {
          fs.rmSync(tmpFile, { force: true });
        }
      } else if (result.download_url) {
        const res = await axios.get(result.download_url, {
          responseType: "arraybuffer",
          timeout: 120000,
          maxContentLength: 200 * 1024 * 1024,
        });

        const ext = result.extension || ".mp4";
        const fileName =
          (result.file_name || "file").replace(/[<>:"/\\|?*]/g, "") + ext;

        await sock.sendMessage(
          m.chat,
          {
            document: Buffer.from(res.data),
            mimetype: "application/zip",
            fileName,
            caption,
          },
          { quoted: m },
        );
      }

      m.react("✅");
    } catch (e) {
      console.error(e);
      m.react("☢");
      m.reply("❌ Gagal mengambil data TeraBox, coba lagi nanti");
    }
  }

export { pluginConfig as config, handler }
