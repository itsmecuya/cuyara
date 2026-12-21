/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { ElysiaRuntime } from '../../src/lib/system/bridge.js'
const elysiaGlobal = ElysiaRuntime.elysiaGlobal;
import { downloadMediaMessage } from '@rexxhayanasi/elaina-baileys'
import { processImageWithFfmpeg, probeImageWithFfmpeg } from '../../src/lib/system/image-processor.js'

const MAX_IMAGES = 10;
const MAX_IMAGE_BYTES = 12 * 1024 * 1024;
const MAX_TOTAL_IMAGE_BYTES = 30 * 1024 * 1024;
const MAX_IMAGE_PIXELS = 40_000_000;
const MAX_CONVERTED_BYTES = 30 * 1024 * 1024;
const MAX_PDF_BYTES = 40 * 1024 * 1024;

const pluginConfig = {
    name: "img2pdf",
    alias: [],
    category: "tools",
    description: "Fitur tools img2pdf",
    usage: ".img2pdf",
    example: ".img2pdf",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 1,
    isEnabled: true
}

  const PDFDocument = (__m => __m.default ?? __m)((await import('pdfkit')))
  // Image normalization uses the shared FFmpegKitNext bridge on Android.
const toSmallCaps = (str) => {
      const smallCapsMap = {
          a: 'ᴀ', b: 'ʙ', c: 'ᴄ', d: 'ᴅ', e: 'ᴇ', f: 'ғ', g: 'ɢ', h: 'ʜ', i: 'ɪ',
          j: 'ᴊ', k: 'ᴋ', l: 'ʟ', m: 'ᴍ', n: 'ɴ', o: 'ᴏ', p: 'ᴘ', q: 'ǫ', r: 'ʀ',
          s: 's', t: 'ᴛ', u: 'ᴜ', v: 'ᴠ', w: 'ᴡ', x: 'x', y: 'ʏ', z: 'ᴢ'
      };
      return str.toLowerCase().split('').map(c => smallCapsMap[c] || c).join('');
  };

  const extractMediaBuffer = async (msgObj, client) => {
      if (!msgObj) return null;
      if (Buffer.isBuffer(msgObj)) return msgObj;
      if (typeof msgObj.download === 'function') {
          try {
              const buf = await msgObj.download();
              if (buf && Buffer.isBuffer(buf)) return buf;
          } catch (_) {}
      }

      const rawMsg = msgObj.message || msgObj.msg || msgObj;
      const innerMsg = rawMsg.imageMessage || rawMsg.documentMessage || rawMsg.viewOnceMessageV2?.message?.imageMessage || rawMsg.viewOnceMessage?.message?.imageMessage;

      if (innerMsg) {
          try {
              const buf = await downloadMediaMessage(
                  { key: msgObj.key || {}, message: rawMsg },
                  'buffer',
                  {},
                  { logger: console, reuploadRequest: client?.updateMediaMessage }
              );
              if (buf && Buffer.isBuffer(buf)) return buf;
          } catch (_) {}
      }
      return null;
  };

  async function handler(m, { sock, conn, text, usedPrefix, command, reply }) {
      const client = conn || sock || elysiaGlobal.mainSock;
      const qmsg = m.quoted ? m.quoted : m;

      let targetMessages = [];

      if (m.quoted) {
          const qId = m.quoted.id || m.quoted.key?.id;
          const qFake = m.quoted.fakeObj || {};
          const qFakeMsg = qFake.message || qFake.msg || {};
          const qMsgObj = m.quoted.message || m.quoted.msg || {};

          const cachedAlbum = qId ? elysiaGlobal.albumCache?.get(qId) : null;
          const isAlbumReply =
              m.quoted.mtype === 'albumMessage' ||
              Boolean(qMsgObj?.albumMessage) ||
              Boolean(qFakeMsg?.albumMessage) ||
              Boolean(m.quoted.albumMessage) ||
              (Array.isArray(m.quoted.messages) && m.quoted.messages.length > 1) ||
              (Array.isArray(m.quoted.medias) && m.quoted.medias.length > 1) ||
              (Array.isArray(m.quoted.album) && m.quoted.album.length > 1) ||
              (Boolean(cachedAlbum?.isAlbum) && (cachedAlbum.parentId === qId || m.quoted.mtype === 'albumMessage'));

          if (isAlbumReply) {
              if (cachedAlbum && Array.isArray(cachedAlbum.messages) && cachedAlbum.messages.length > 0) {
                  targetMessages = cachedAlbum.messages;
              } else if (Array.isArray(m.quoted.messages) && m.quoted.messages.length > 0) {
                  targetMessages = m.quoted.messages;
              } else if (Array.isArray(m.quoted.medias) && m.quoted.medias.length > 0) {
                  targetMessages = m.quoted.medias;
              } else if (Array.isArray(m.quoted.album) && m.quoted.album.length > 0) {
                  targetMessages = m.quoted.album;
              } else if (qFakeMsg?.albumMessage?.messages || qMsgObj?.albumMessage?.messages) {
                  targetMessages = qFakeMsg?.albumMessage?.messages || qMsgObj?.albumMessage?.messages;
              } else {
                  targetMessages = [m.quoted];
              }
          } else {
              targetMessages = [m.quoted];
          }
      } else {
          targetMessages = [m];
      }

      const isImageCandidate = (msg) => {
          if (!msg) return false;
          if (msg.mtype === 'imageMessage') return true;
          const mime = msg.mimetype || msg.msg?.mimetype || (msg.message?.imageMessage?.mimetype) || '';
          return /image\/(png|jpe?g|webp|bmp)/i.test(mime);
      };

      const validMediaMsgs = targetMessages.filter(isImageCandidate);

      if (!validMediaMsgs.length) {
          let help = `*${toSmallCaps('Image to PDF Converter')}*\n\n` +
              `*${toSmallCaps('Kirim atau reply foto / album foto')}* *${usedPrefix + command} [namafile]* ʏᴀ ᴋᴀᴋ~\n\n` +
              `• 📌 *${toSmallCaps('Fitur:')}* Mendukung 1 foto atau banyak foto (Album Message) sekaligus!\n` +
              `• *${toSmallCaps('Contoh:')}* \`${usedPrefix + command} Dokumen_Tugas\``;
          return reply(help);
      }

      if (validMediaMsgs.length > MAX_IMAGES) return reply(`⚠️ Maksimal ${MAX_IMAGES} gambar untuk satu PDF.`);
      await reply(`⏳ *${toSmallCaps('Sedang mengubah')}* ${validMediaMsgs.length} *${toSmallCaps('gambar menjadi PDF, tunggu sebentar ya kak~')}*`);

      try {
          const imageBuffers = [];
          let totalInputBytes = 0;
          let totalConvertedBytes = 0;
          for (const msg of validMediaMsgs) {
              const declaredBytes = Number(msg.msg?.fileLength ?? msg.fileLength ?? msg.msg?.fileSize ?? msg.fileSize ?? 0);
              if (Number.isFinite(declaredBytes) && declaredBytes > MAX_IMAGE_BYTES) throw new Error('Setiap gambar dibatasi maksimal 12 MB.');
              const buf = await extractMediaBuffer(msg, client);
              if (buf) {
                  if (buf.length > MAX_IMAGE_BYTES) throw new Error('Setiap gambar dibatasi maksimal 12 MB.');
                  totalInputBytes += buf.length;
                  if (totalInputBytes > MAX_TOTAL_IMAGE_BYTES) throw new Error('Total ukuran gambar dibatasi maksimal 30 MB.');
                  const metadata = await probeImageWithFfmpeg(buf, { maxPixels: MAX_IMAGE_PIXELS });
                  if (!metadata.width || !metadata.height || metadata.width * metadata.height > MAX_IMAGE_PIXELS) {
                      throw new Error('Resolusi gambar melewati batas aman 40 megapiksel.');
                  }
                  // PDFKit supports PNG directly; retaining alpha avoids black backgrounds.
                  const convertedPng = await processImageWithFfmpeg(
                      buf,
                      ["-compression_level", "6"],
                      { format: "png", inputArgs: ["-max_pixels", String(MAX_IMAGE_PIXELS)] },
                  );
                  totalConvertedBytes += convertedPng.length;
                  if (totalConvertedBytes > MAX_CONVERTED_BYTES) throw new Error('Total gambar hasil normalisasi melebihi 30 MB.');
                  imageBuffers.push({
                      buffer: convertedPng,
                      width: metadata.width,
                      height: metadata.height
                  });
              }
          }

          if (!imageBuffers.length) {
              return reply(`❌ *${toSmallCaps('Gagal mengunduh gambar!')}*`);
          }

          const customFileName = (text || '').trim().replace(/[^a-zA-Z0-9_\- ]/g, '') || `angela_doc_${Date.now()}`;
          const finalPdfName = customFileName.endsWith('.pdf') ? customFileName : `${customFileName}.pdf`;

          const doc = new PDFDocument({ autoFirstPage: false });
          const chunks = [];
          const pdfBufferPromise = new Promise((resolve, reject) => {
              let totalBytes = 0;
              doc.on('data', (chunk) => {
                  totalBytes += chunk.length;
                  if (totalBytes > MAX_PDF_BYTES) {
                      doc.destroy(new Error('PDF hasil melebihi batas 40 MB.'));
                      return;
                  }
                  chunks.push(chunk);
              });
              doc.once('end', () => resolve(Buffer.concat(chunks)));
              doc.once('error', reject);
          });

          for (const img of imageBuffers) {
              doc.addPage({ size: [img.width, img.height], margin: 0 });
              doc.image(img.buffer, 0, 0, { width: img.width, height: img.height });
          }
          doc.end();
          const pdfBuffer = await pdfBufferPromise;

          let caption = `📄 *${toSmallCaps('Berhasil Membuat Dokumen PDF')}*\n\n` +
              `• 📝 *${toSmallCaps('Nama File:')}* ${finalPdfName}\n` +
              `• 🖼️ *${toSmallCaps('Total Halaman:')}* ${imageBuffers.length} Halaman\n` +
              `• 📦 *${toSmallCaps('Ukuran:')}* ${(pdfBuffer.length / 1024).toFixed(2)} KB\n\n` +
              `꒰ © ${global.namebot} ꒱`;

          await client.sendMessage(m.chat, {
              document: pdfBuffer,
              mimetype: 'application/pdf',
              fileName: finalPdfName,
              caption: caption.trim()
          }, { quoted: m });
      } catch (e) {
          console.error('[IMG2PDF ERROR]', e);
          reply(`❌ *${toSmallCaps('Terjadi kesalahan saat membuat PDF:')}* ${e.message}`);
      }
  };

  handler.category = 'tools';

export { pluginConfig as config, handler }
