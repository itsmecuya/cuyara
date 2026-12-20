/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { ElysiaRuntime } from '../../src/lib/system/bridge.js'
import { runFfmpeg } from '../../src/lib/system/ffmpeg-loader.js'
import { randomBytes } from 'node:crypto'
import fs from 'fs'
import path from 'path'
import { getRuntimeTempDir } from '../../src/lib/system/runtime-env.js'
let _bratGen = null;
async function getBratGen() {
    if (!_bratGen) {
        ({ bratGen: _bratGen } = await import('brat-canvas'));
    }
    return _bratGen;
}

const config = ElysiaRuntime.config;
const te = ElysiaRuntime.te;

  const pluginConfig = {
      name: 'bratvid',
      alias: ["bvid"],
      category: "sticker",
      description: 'Membuat sticker brat animated',
      usage: '.bratvid <text>',
      example: '.bratvid Hai semua',
      isOwner: false,
      isPremium: false,
      isGroup: false,
      isPrivate: false,
      cooldown: 15,
      energi: 1,
      isEnabled: true
  }

  async function handler(m, { sock }) {
      const text = m.args.join(' ').trim();
      if (!text) {
          return m.reply(`🎬 *ʙʀᴀᴛ ᴀɴɪᴍᴀᴛᴇᴅ*\n\n> Masukkan teks\n\n\`Contoh: ${m.prefix}bratvid Hai semua\``);
      }
      if (text.length > 180) return m.reply('❌ Teks terlalu panjang. Maksimal 180 karakter.');

      await m.react('🕕');
      const tempRoot = getRuntimeTempDir('tmp');
      await fs.promises.mkdir(tempRoot, { recursive: true });
      const workDir = await fs.promises.mkdtemp(path.join(tempRoot, `brat-${randomBytes(5).toString('hex')}-`));
      const outputPath = path.join(workDir, 'brat-animated.webp');

      try {
          const bratGen = await getBratGen();
          const words = text.split(/\s+/).filter(Boolean);
          const prefixes = [];
          const animatedWords = words.length > 24 ? words.slice(0, 23) : words;
          for (let i = 1; i <= animatedWords.length; i += 1) {
              prefixes.push(animatedWords.slice(0, i).join(' '));
          }
          if (words.length > 24) prefixes.push(text);
          if (prefixes.length === 1) prefixes.push(text);

          for (let i = 0; i < prefixes.length; i += 1) {
              const frame = await bratGen(prefixes[i], { W: 512, H: 512, theme: 'brat' });
              const frameBuffer = Buffer.isBuffer(frame) ? frame : Buffer.from(frame || []);
              if (frameBuffer.length < 32) {
                  throw new Error(`Brat Canvas tidak menghasilkan frame ${i + 1} yang valid.`);
              }
              await fs.promises.writeFile(path.join(workDir, `frame-${String(i + 1).padStart(4, '0')}.png`), frameBuffer);
          }

          await runFfmpeg([
              '-y', '-hide_banner', '-nostdin', '-loglevel', 'error',
              '-framerate', '3', '-i', path.join(workDir, 'frame-%04d.png'),
              '-c:v', 'libwebp', '-lossless', '1', '-q:v', '80',
              '-loop', '0', '-an', '-vsync', '0',
              outputPath,
          ], { timeoutMs: 180000, maxBuffer: 16 * 1024 * 1024 });

          const animatedWebp = await fs.promises.readFile(outputPath);
          if (animatedWebp.length < 32 || animatedWebp.toString('ascii', 0, 4) !== 'RIFF' ||
              animatedWebp.toString('ascii', 8, 12) !== 'WEBP') {
              throw new Error('FFmpeg tidak menghasilkan stiker WebP animasi yang valid.');
          }

          await sock.sendVideoAsSticker(m.chat, outputPath, m, {
              packname: config.sticker.packname,
              author: config.sticker.author
          });
          await m.react('✅');
      } catch (error) {
          console.error('[bratvid]', error);
          await m.react('❌');
          return m.reply(te(m.prefix, m.command, m.pushName));
      } finally {
          await fs.promises.rm(workDir, { recursive: true, force: true }).catch(() => {});
      }
  }

export { pluginConfig as config, handler }
