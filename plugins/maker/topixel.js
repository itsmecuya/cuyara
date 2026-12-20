/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { ElysiaRuntime } from '../../src/lib/system/bridge.js'
import axios from 'axios'
import { processImageWithFfmpeg, probeImageWithFfmpeg } from '../../src/lib/system/image-processor.js'

const config = ElysiaRuntime.config;
const te = ElysiaRuntime.te;
const uploadToTmpFiles = ElysiaRuntime.uploadToTmpFilesOrg;
const uploadToCatbox = ElysiaRuntime.uploadToCatboxFile;

  const pluginConfig = {
    name: "topixel",
    alias: [],
    category: "maker",
    description: "Ubah foto kamu jadi gambar pixel art yang keren",
    usage: ".topixel [level] (reply/kirim foto)",
    example: ".topixel 30",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 10,
    energi: 2,
    isEnabled: true,
  };

  function getBlock(level) {
    const value = Math.min(Math.max(Number(level) || 12, 1), 40);
    return 41 - value;
  }

  async function pixelArt(inputBuffer, level) {
    const meta = await probeImageWithFfmpeg(inputBuffer);
    const block = getBlock(level);
    const smallWidth = Math.max(1, Math.round(meta.width / block));
    const smallHeight = Math.max(1, Math.round(meta.height / block));
    const filter = `scale=${smallWidth}:${smallHeight}:flags=area,scale=${meta.width}:${meta.height}:flags=neighbor`;
    return processImageWithFfmpeg(inputBuffer, ["-vf", filter, "-compression_level", "9"], { format: "png" });
  }

  async function handler(m, { sock }) {
    let media = null;
    const level = m.args[0] || "12";

    if (m.quoted?.message) {
      const type = m.quoted.mtype;
      if (!type || type !== "imageMessage") {
        return m.reply("⚠️ Kak, tolong reply ke pesan gambar ya!");
      }
      media = await m.quoted.download();
    } else if (m.message) {
      const type = m.mtype;
      if (!type || type !== "imageMessage") {
        return m.reply(`👾 *PIXEL ART MAKER*\n\nKirim atau reply foto dengan perintah \`${m.prefix}topixel [level]\` untuk mengubah fotomu menjadi gaya retro pixel art!\n\n_Catatan: Level opsional antara 1-40 (semakin besar semakin kotak-kotak)._`);
      }
      media = await m.download();
    }

    if (!media) return m.reply("❌ Gagal membaca media gambar, coba lagi!");

    await m.react("🕕");

    try {
      const pixelatedBuffer = await pixelArt(media, level);

      await sock.sendMessage(
        m.chat,
        {
          image: pixelatedBuffer,
          caption: `👾 *PIXEL ART BERHASIL!*\n\nIni dia fotomu dalam gaya pixel art retro 8-bit. Keren kan?`
        },
        { quoted: m }
      );

      await m.react("✅");
    } catch (err) {
      await m.react("☢");
      m.reply(te(m.prefix, m.command, m.pushName));
    }
  }

export { pluginConfig as config, handler }
