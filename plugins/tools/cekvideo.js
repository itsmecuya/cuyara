/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { runFfmpeg } from '../../src/lib/system/ffmpeg-loader.js'
import { getRuntimeTempDir } from '../../src/lib/system/runtime-env.js'

const pluginConfig = {
    name: "cekvideo",
    alias: ["video"],
    category: "tools",
    description: "cekvideo",
    usage: ".cekvideo",
    example: ".cekvideo",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 1,
    isEnabled: true
}

const { promisify } = (await import('node:util'))
  const fs = (__m => __m.default ?? __m)((await import('node:fs')))
  const path = (__m => __m.default ?? __m)((await import('node:path')))
  const crypto = (__m => __m.default ?? __m)((await import('node:crypto')))


  const formatBytes = (bytes, decimals = 2) => {
      if (!bytes || bytes === 0) return '0 Bytes';
      const k = 1024;
      const dm = decimals < 0 ? 0 : decimals;
      const sizes = ['Bytes', 'KB', 'MB', 'GB'];
      const i = Math.floor(Math.log(bytes) / Math.log(k));
      return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
  };

  const formatDuration = (seconds) => {
      const sec = Math.floor(seconds || 0);
      const h = Math.floor(sec / 3600);
      const m = Math.floor((sec % 3600) / 60);
      const s = sec % 60;
      if (h > 0) return `${h} jam ${m} mnt ${s} dtk`;
      if (m > 0) return `${m} mnt ${s} dtk`;
      return `${s} detik`;
  };

  async function handler(m, { usedPrefix, command, reply }) {
      const q = m.quoted ? m.quoted : m;
      const mime = (q.msg || q).mimetype || q.mtype || '';

      if (!/video|gif/.test(mime)) {
          return reply(`Kirim atau reply video/GIF dengan caption *${usedPrefix + command}*`);
      }

      reply(global.mess?.loading || '⏳ _Menganalisis metadata video..._');

      let tmpFile = null;
      try {
          const media = await q.download();
          if (!media || !Buffer.isBuffer(media)) {
              return reply('❌ ɢᴀɢᴀʟ mendownload media video.');
          }

          const tmpName = `vid_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.mp4`;
          const tmpDir = getRuntimeTempDir('tmp');
          await fs.promises.mkdir(tmpDir, { recursive: true });
          tmpFile = path.join(tmpDir, tmpName);
          await fs.promises.writeFile(tmpFile, media);

          const probe = await runFfmpeg([
              '-hide_banner', '-i', tmpFile, '-t', '0.001', '-f', 'null', '-'
          ], { timeoutMs: 30000, maxBuffer: 10 * 1024 * 1024 });
          const diagnostic = `${probe.stderr || ''}\n${probe.stdout || ''}`;
          const durationMatch = diagnostic.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/i);
          const duration = durationMatch
              ? Number(durationMatch[1]) * 3600 + Number(durationMatch[2]) * 60 + Number(durationMatch[3])
              : 0;
          const videoLine = diagnostic.split('\n').find(line => /Video:/i.test(line)) || '';
          const audioLine = diagnostic.split('\n').find(line => /Audio:/i.test(line)) || '';
          const videoMatch = videoLine.match(/Video:\s*([^,\s]+).*?(\d{2,5})x(\d{2,5})/i);
          const audioMatch = audioLine.match(/Audio:\s*([^,\s]+)/i);
          const fpsMatch = videoLine.match(/(\d+(?:\.\d+)?)\s*fps\b/i)
              || videoLine.match(/(\d+(?:\.\d+)?)\s*tbr\b/i);
          const bitrateMatch = diagnostic.match(/bitrate:\s*(\d+)\s*kb\/s/i);
          const formatMatch = diagnostic.match(/Input #0,\s*([^,\s]+)/i);
          const width = videoMatch ? Number(videoMatch[2]) : 0;
          const height = videoMatch ? Number(videoMatch[3]) : 0;
          const fps = fpsMatch ? Math.round(Number(fpsMatch[1])) : '-';
          const vCodec = videoMatch ? videoMatch[1].toUpperCase() : '-';
          const aCodec = audioMatch ? audioMatch[1].toUpperCase() : 'Tidak ada audio';
          const bitRate = bitrateMatch ? `${bitrateMatch[1]} kbps` : '-';
          const size = formatBytes(media.length);
          const formatName = formatMatch ? formatMatch[1].toUpperCase() : 'MEDIA';


          const width = vStream.width || 0;
          const height = vStream.height || 0;
          const duration = parseFloat(fmt.duration || vStream.duration || 0);
          const fpsRaw = vStream.r_frame_rate || vStream.avg_frame_rate || '0/1';
          const [fNom, fDenom] = fpsRaw.split('/').map(Number);
          const fps = fDenom && fNom ? Math.round(fNom / fDenom) : '-';
          const vCodec = (vStream.codec_name || '-').toUpperCase();
          const aCodec = (aStream.codec_name || 'Tidak ada audio').toUpperCase();
          const bitRate = fmt.bit_rate ? `${Math.round(fmt.bit_rate / 1000)} kbps` : '-';
          const size = media.length ? formatBytes(media.length) : formatBytes(fmt.size || 0);
          const formatName = (fmt.format_long_name || fmt.format_name || 'MP4').split(',')[0];

          const totalPixels = width && height ? (width * height).toLocaleString('id-ID') : '-';
          const aspect = width && height ? `${(width / height).toFixed(2)} (${width}:${height})` : '-';

          const teks = `🎬 *VIDEO SPEC & METADATA IDENTIFIER*\n\n` +
              `• 📐 *Resolusi (Px):* ${width} x ${height} px\n` +
              `• 🔍 *Total Pixel:* ${totalPixels} Pixels\n` +
              `• 🖼️ *Aspect Ratio:* ${aspect}\n` +
              `• ⏱️ *⏱️ *ᴅᴜʀᴀsɪ:** ${formatDuration(duration)} (${duration.toFixed(1)}s)\n` +
              `• 🎞️ *Frame Rate (FPS):* ${fps} FPS\n` +
              `• 📦 *Format Container:* ${formatName}\n` +
              `• 🎥 *Video Codec:* ${vCodec}\n` +
              `• 🔊 *Audio Codec:* ${aCodec}\n` +
              `• ⚡ *Bitrate:* ${bitRate}\n` +
              `• 💾 *Ukuran File:* ${size}\n\n` +
              `_Identifikasi video berhasil!_`;

          reply(teks);
      } catch (err) {
          console.error('[cekvideo error]:', err);
          reply(`❌ ɢᴀɢᴀʟ membaca metadata video: ${err.message || err}`);
      } finally {
          if (tmpFile && fs.existsSync(tmpFile)) {
              await fs.promises.unlink(tmpFile).catch(() => null);
          }
      }
  };

  handler.category = 'tools';

export { pluginConfig as config, handler }
