import { tryGetCanvas } from '../../src/lib/system/canvas-loader.js'

let createCanvas = null
let loadImage = null
let GlobalFonts = null
async function ensureCanvas() {
  if (createCanvas) return
  const canvasModule = await tryGetCanvas()
  if (!canvasModule) throw new Error('Canvas native dependency tidak tersedia pada perangkat ini.')
  createCanvas = canvasModule.createCanvas; loadImage = canvasModule.loadImage; GlobalFonts = canvasModule.GlobalFonts
  
}
/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

const EMOJI_FONT = join(process.cwd(), 'assets', 'fonts', 'NotoColorEmoji.ttf');
try { GlobalFonts.registerFromPath(EMOJI_FONT, 'Noto Color Emoji'); } catch (_) {}

// Render emoji as real images (WEmoji/Apple-style) so they do not become □.
const EMOJI_JSON_URL = 'https://media.githubusercontent.com/media/Ditzzx-vibecoder/entahlah/main/emoji-apple.json';
let emojiMap = null;
let emojiLoadPromise = null;

function emojiToUnicode(emoji) {
  return [...emoji].map(c => c.codePointAt(0).toString(16)).join('-');
}

async function loadEmojiMap() {
  if (emojiMap) return emojiMap;
  if (emojiLoadPromise) return emojiLoadPromise;
  emojiLoadPromise = (async () => {
    const axios = (await import('axios')).default;
    const res = await axios.get(EMOJI_JSON_URL, {
      responseType: 'arraybuffer',
      headers: { 'User-Agent': 'Mozilla/5.0' },
      maxRedirects: 5,
      timeout: 15000,
    });
    emojiMap = JSON.parse(Buffer.from(res.data).toString('utf-8'));
    return emojiMap;
  })();
  try { return await emojiLoadPromise; } catch (e) { emojiLoadPromise = null; throw e; }
}

function isEmojiSegment(segment) {
  return /\p{Extended_Pictographic}|\p{Emoji_Presentation}/u.test(segment);
}

function graphemes(text) {
  if (typeof Intl !== 'undefined' && Intl.Segmenter) {
    return [...new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(String(text))].map(x => x.segment);
  }
  return [...String(text)];
}

async function getEmojiImage(emoji) {
  const map = await loadEmojiMap();
  const base = emojiToUnicode(emoji);
  const variants = [base, base.replace(/-fe0f/g, ''), base.toUpperCase(), base.replace(/-fe0f/g, '').toUpperCase()];
  for (const v of variants) {
    if (map[v]) return loadImage(Buffer.from(map[v], 'base64'));
  }
  return null;
}

async function measureMixed(ctx, text, fontSize) {
  const parts = graphemes(text);
  let width = 0;
  for (const part of parts) {
    if (isEmojiSegment(part)) width += fontSize * 1.05;
    else width += ctx.measureText(part).width;
  }
  return width;
}

async function drawMixedText(ctx, text, x, y, fontSize) {
  const parts = graphemes(text);
  let currentX = x;
  ctx.textBaseline = 'middle';
  for (const part of parts) {
    if (isEmojiSegment(part)) {
      const size = fontSize * 1.05;
      const img = await getEmojiImage(part).catch(() => null);
      if (img) {
        ctx.drawImage(img, currentX, y - size / 2, size, size);
      } else {
        ctx.fillText(part, currentX, y);
      }
      currentX += size;
    } else {
      ctx.fillText(part, currentX, y);
      currentX += ctx.measureText(part).width;
    }
  }
  return currentX;
}

const pluginConfig = {
  name: 'vosv2',
  alias: ['vos2'],
  category: 'canvas',
  description: 'Membuat gambar kata-kata tema Windows Media Player HD tanpa nama dan foto profil.',
  usage: '.vosv2 isi kata kata',
  example: '.vosv2 Jangan menyerah, terus melangkah!',
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 1,
  isEnabled: true,
};

const TEMPLATE = join(process.cwd(), 'assets', 'vosv2-template.jpg');
const W = 886;
const H = 1536;

let templateCache;

async function getTemplate() {
  if (templateCache !== undefined) return templateCache;
  try { templateCache = await readFile(TEMPLATE); }
  catch { templateCache = null; }
  return templateCache;
}

async function wrapText(ctx, text, maxWidth, fontSize) {
  const paragraphs = String(text || '').split(/\n/);
  const lines = [];

  for (const paragraph of paragraphs) {
    const words = paragraph.trim().split(/\s+/).filter(Boolean);
    if (!words.length) {
      lines.push('');
      continue;
    }

    let line = '';
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (await measureMixed(ctx, test, fontSize) <= maxWidth) {
        line = test;
        continue;
      }

      if (line) lines.push(line);
      line = '';

      // Break long words by grapheme so emoji stay intact.
      for (const ch of graphemes(word)) {
        const part = line + ch;
        if (!line || await measureMixed(ctx, part, fontSize) <= maxWidth) {
          line = part;
        } else {
          lines.push(line);
          line = ch;
        }
      }
    }
    if (line) lines.push(line);
  }

  return lines.length ? lines : [''];
}

async function fitQuote(ctx, quote) {
  const maxWidth = 390;
  const maxHeight = 370;

  for (let size = 78; size >= 34; size -= 2) {
    ctx.font = `700 ${size}px Arial, sans-serif`;
    const lines = await wrapText(ctx, quote, maxWidth, size);
    const lineHeight = Math.round(size * 1.18);
    if (lines.length * lineHeight <= maxHeight) {
      return { size, lines, lineHeight };
    }
  }

  ctx.font = '700 34px Arial, sans-serif';
  return {
    size: 34,
    lines: await wrapText(ctx, quote, maxWidth, 34),
    lineHeight: 40,
  };
}

function drawFallbackVosv2(ctx) {
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#101b2d');
  bg.addColorStop(0.55, '#263b58');
  bg.addColorStop(1, '#080e18');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#18283d';
  ctx.fillRect(0, 0, W, 100);
  ctx.fillStyle = '#f4f7fb';
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Windows Media Player', 48, 62);
  ctx.fillStyle = '#a9bfd3';
  ctx.font = '18px Arial, sans-serif';
  ctx.fillText('Now Playing', 54, 178);

  ctx.fillStyle = '#f5f7fa';
  ctx.fillRect(70, 480, 746, 560);
  ctx.strokeStyle = '#c6d0da';
  ctx.lineWidth = 3;
  ctx.strokeRect(70, 480, 746, 560);

  ctx.fillStyle = '#e8edf3';
  ctx.fillRect(92, 505, 702, 54);
  ctx.fillStyle = '#26384e';
  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.fillText('Now Playing', 116, 540);

  ctx.fillStyle = '#111827';
  ctx.font = '16px Arial, sans-serif';
  ctx.fillText('CUYARA • Media Player', 70, 1090);

  ctx.fillStyle = '#172b45';
  ctx.fillRect(70, 1140, 746, 150);
  ctx.fillStyle = '#d9e5f2';
  ctx.fillRect(120, 1185, 646, 5);
  for (let i = 0; i < 5; i += 1) {
    ctx.fillStyle = '#d9e5f2';
    ctx.beginPath();
    ctx.arc(310 + i * 68, 1245, 20, 0, Math.PI * 2);
    ctx.fill();
  }
}

async function drawVosv2(quote) {
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');
  const templateBuffer = await getTemplate();
  if (templateBuffer) {
    const template = await loadImage(templateBuffer);
    ctx.drawImage(template, 0, 0, W, H);
  } else {
    drawFallbackVosv2(ctx);
  }

  const fitted = await fitQuote(ctx, quote);
  ctx.fillStyle = '#050505';
  ctx.font = `700 ${fitted.size}px Arial, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  // Text position matches the sample: left side of the white player panel.
  const x = 120;
  const areaY = 655;
  const areaH = 275;
  const total = fitted.lines.length * fitted.lineHeight;
  let y = areaY + areaH / 2 - total / 2 + fitted.lineHeight / 2;

  for (const line of fitted.lines) {
    await drawMixedText(ctx, line, x, y, fitted.size);
    y += fitted.lineHeight;
  }

  return canvas.encode('png');
}

async function handler(m, { sock, text }) {
  await ensureCanvas()
  const quote = String(text || '').trim();
  if (!quote) {
    return m.reply(
      `🖼️ *VOSV2 HD*\n\n` +
      `Buat gambar kata-kata dengan tema Windows Media Player.\n\n` +
      `*Format:*\n> ${m.prefix}vosv2 isi kata kata\n\n` +
      `*Contoh:*\n> ${m.prefix}vosv2 Jangan menyerah, terus melangkah!\n\n` +
      `_Tidak menggunakan nama atau foto profil._`
    );
  }

  if (quote.length > 500) {
    return m.reply('❌ Kata-katanya terlalu panjang. Maksimal 500 karakter agar tetap jelas di gambar.');
  }

  await m.react('🕕');
  try {
    const result = await drawVosv2(quote);
    await sock.sendMedia(m.chat, result, null, m, { type: 'image' });
    await m.react('✅');
  } catch (error) {
    console.error('[VOSV2] Error:', error?.stack || error);
    await m.react('❌');
    await m.reply('❌ Gagal membuat gambar VOSV2. Coba lagi sebentar.');
  }
}

export { pluginConfig as config, handler };
