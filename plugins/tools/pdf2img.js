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
import { spawn } from 'node:child_process'
import { getRuntimeTempDir } from '../../src/lib/system/runtime-env.js'
import { isNativeMediaBridgeConfigured, renderNativePdfPage } from '../../src/lib/system/native-media-bridge.js'

const pluginConfig = {
    name: "pdf2img",
    alias: [],
    category: "tools",
    description: "pdf2img",
    usage: ".pdf2img",
    example: ".pdf2img",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 1,
    isEnabled: true
}

  const fs = (__m => __m.default ?? __m)((await import('fs')))
  const path = (__m => __m.default ?? __m)((await import('path')))
const { downloadMediaMessage } = (await import('@rexxhayanasi/elaina-baileys'))

  const MAX_PDF_BYTES = 20 * 1024 * 1024;
  const MAX_PDF_PAGES = 30;
  const MAX_RENDER_BYTES = 50 * 1024 * 1024;
  const PDF_RENDER_TIMEOUT_MS = 60_000;

  function renderPdf(inputPath, outputPattern, tempDir) {
      return new Promise((resolve, reject) => {
          const child = spawn('gs', [
              '-dNOPAUSE', '-dBATCH', '-dSAFER', '-dMaxBitmap=67108864', '-sDEVICE=jpeg', '-r120', '-dJPEGQ=75',
              '-dFIXEDMEDIA', '-dPDFFitPage', '-dDEVICEWIDTHPOINTS=612', '-dDEVICEHEIGHTPOINTS=792',
              '-dFirstPage=1', `-dLastPage=${MAX_PDF_PAGES + 1}`,
              `-sOutputFile=${outputPattern}`, inputPath
          ], { stdio: ['ignore', 'ignore', 'pipe'] });
          let stderr = '';
          let settled = false;
          const outputGuard = setInterval(() => {
              try {
                  const prefix = path.basename(outputPattern).replace('%d.jpg', '');
                  let total = 0;
                  for (const name of fs.readdirSync(tempDir)) {
                      if (!name.startsWith(prefix) || !name.endsWith('.jpg')) continue;
                      total += fs.statSync(path.join(tempDir, name)).size;
                      if (total > MAX_RENDER_BYTES) {
                          child.kill('SIGKILL');
                          finish(new Error('Total hasil gambar melebihi batas 50 MB'));
                          return;
                      }
                  }
              } catch (error) {
                  child.kill('SIGKILL');
                  finish(error);
              }
          }, 250);
          outputGuard.unref?.();
          const finish = error => {
              if (settled) return;
              settled = true;
              clearTimeout(timer);
              clearInterval(outputGuard);
              error ? reject(error) : resolve();
          };
          child.stderr.on('data', chunk => { stderr = (stderr + chunk.toString()).slice(-4096); });
          child.once('error', error => finish(new Error(`Ghostscript tidak tersedia: ${error.message}`)));
          child.once('close', code => code === 0 ? finish() : finish(new Error(stderr || `Ghostscript exit ${code}`)));
          const timer = setTimeout(() => {
              child.kill('SIGKILL');
              finish(new Error('Konversi PDF melewati batas waktu 60 detik'));
          }, PDF_RENDER_TIMEOUT_MS);
          timer.unref?.();
      });
  }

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
      const innerMsg = rawMsg.documentMessage || rawMsg.documentWithCaptionMessage?.message?.documentMessage;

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

  async function handler(m, { sock, conn, usedPrefix, command, reply }) {
      const client = conn || sock || elysiaGlobal.mainSock;
      const qmsg = m.quoted ? m.quoted : m;

      const mime = qmsg.mimetype || qmsg.msg?.mimetype || (qmsg.message?.documentMessage?.mimetype) || (qmsg.message?.documentWithCaptionMessage?.message?.documentMessage?.mimetype) || '';

      if (!/application\/pdf/i.test(mime)) {
          let help = `*${toSmallCaps('PDF to Image Converter')}*\n\n` +
              `*${toSmallCaps('Kirim atau reply dokumen PDF dengan perintah')}* *${usedPrefix + command}* ʏᴀ ᴋᴀᴋ~\n\n` +
              `• 📌 *${toSmallCaps('Fitur:')}* Mengonversi tiap halaman file PDF menjadi Album Foto gambar JPG!\n` +
              `• *${toSmallCaps('Contoh:')}* Balas dokumen .pdf dengan \`${usedPrefix + command}\``;
          return reply(help);
      }

      await reply(`⏳ *${toSmallCaps('Sedang mengekstrak halaman PDF menjadi gambar album, tunggu sebentar ya kak~')}*`);

      const id = Date.now() + '_' + Math.random().toString(36).substring(7);
      const tempDir = getRuntimeTempDir('tmp');
      fs.mkdirSync(tempDir, { recursive: true });
      const tempPdfPath = path.join(tempDir, `pdf_${id}.pdf`);
      const outputPrefix = path.join(tempDir, `page_${id}_%d.jpg`);
      const nativeOutputPaths = [];

      try {
          const rawPdfMessage = qmsg.message || qmsg.msg || qmsg;
          const documentMessage = rawPdfMessage.documentMessage || rawPdfMessage.documentWithCaptionMessage?.message?.documentMessage;
          const declaredPdfBytes = Number(documentMessage?.fileLength ?? qmsg.fileSize ?? 0);
          if (Number.isFinite(declaredPdfBytes) && declaredPdfBytes > MAX_PDF_BYTES) {
              throw new Error('Ukuran PDF melebihi batas 20 MB');
          }
          const pdfBuffer = await extractMediaBuffer(qmsg, client);
          if (!pdfBuffer) {
              return reply(`❌ *${toSmallCaps('Gagal mengunduh dokumen PDF!')}*`);
          }

          if (pdfBuffer.length > MAX_PDF_BYTES) throw new Error('Ukuran PDF melebihi batas 20 MB');
          fs.writeFileSync(tempPdfPath, pdfBuffer, { flag: 'wx' });

          let pageBuffers = [];
          if (isNativeMediaBridgeConfigured()) {
              const firstPage = await renderNativePdfPage({
                  sourcePath: tempPdfPath,
                  pageIndex: 0,
                  maxWidth: 1440,
                  maxHeight: 1800,
              });
              nativeOutputPaths.push(firstPage.path);
              const totalPages = Number(firstPage.pageCount);
              if (!Number.isInteger(totalPages) || totalPages < 1) throw new Error('Jumlah halaman PDF tidak valid.');
              if (totalPages > MAX_PDF_PAGES) throw new Error(`PDF melebihi batas ${MAX_PDF_PAGES} halaman`);
              let renderedBytes = 0;
              const rendered = [firstPage];
              for (let pageIndex = 1; pageIndex < totalPages; pageIndex++) {
                  const renderedPage = await renderNativePdfPage({
                      sourcePath: tempPdfPath,
                      pageIndex,
                      maxWidth: 1440,
                      maxHeight: 1800,
                  });
                  nativeOutputPaths.push(renderedPage.path);
                  rendered.push(renderedPage);
              }
              for (const item of rendered) {
                  const filePath = item.path;
                  const buf = fs.readFileSync(filePath);
                  renderedBytes += buf.length;
                  try { fs.unlinkSync(filePath); } catch {}
                  if (renderedBytes > MAX_RENDER_BYTES) throw new Error('Total hasil gambar melebihi batas 50 MB');
                  pageBuffers.push(buf);
              }
          } else {
              await renderPdf(tempPdfPath, outputPrefix, tempDir);
              const names = fs.readdirSync(tempDir)
                  .filter(f => f.startsWith(`page_${id}_`) && f.endsWith('.jpg'))
                  .sort((a, b) => {
                      const numA = parseInt(a.replace(`page_${id}_`, '').replace('.jpg', ''), 10);
                      const numB = parseInt(b.replace(`page_${id}_`, '').replace('.jpg', ''), 10);
                      return numA - numB;
                  });
              if (names.length > MAX_PDF_PAGES) throw new Error(`PDF melebihi batas ${MAX_PDF_PAGES} halaman`);
              let renderedBytes = 0;
              for (const name of names) {
                  const filePath = path.join(tempDir, name);
                  const buf = fs.readFileSync(filePath);
                  renderedBytes += buf.length;
                  try { fs.unlinkSync(filePath); } catch {}
                  if (renderedBytes > MAX_RENDER_BYTES) throw new Error('Total hasil gambar melebihi batas 50 MB');
                  pageBuffers.push(buf);
              }
          }

          if (!pageBuffers.length) {
              if (fs.existsSync(tempPdfPath)) fs.unlinkSync(tempPdfPath);
              return reply(`❌ *${toSmallCaps('Tidak ada halaman yang berhasil diekstrak dari PDF!')}*`);
          }
          const totalPages = pageBuffers.length;
          if (fs.existsSync(tempPdfPath)) fs.unlinkSync(tempPdfPath);

          let caption = `🖼️ *${toSmallCaps('Hasil Ekstrak PDF ke Album')}*\n\n` +
              `• 📑 *${toSmallCaps('Total Halaman:')}* ${totalPages} Halaman\n\n` +
              `꒰ © ${global.namebot} ꒱`;

          if (pageBuffers.length > 1) {
              try {
                  const albumMsg = await client.sendMessage(m.chat, {
                      album: {
                          expectedImageCount: pageBuffers.length,
                          expectedVideoCount: 0
                      }
                  }, { quoted: m });

                  for (let i = 0; i < pageBuffers.length; i++) {
                      let pageCaption = `🖼️ *${toSmallCaps('Halaman')} ${i + 1} / ${totalPages}*\n\n꒰ © ${global.namebot} ꒱`;
                      await client.sendMessage(m.chat, {
                          image: pageBuffers[i],
                          caption: i === 0 ? caption.trim() : pageCaption,
                          albumParentKey: albumMsg?.key
                      });
                  }
              } catch (err) {
                  console.warn('[PDF2IMG ALBUM FALLBACK]', err);
                  for (let i = 0; i < pageBuffers.length; i++) {
                      let pageCaption = `🖼️ *${toSmallCaps('Halaman')} ${i + 1} / ${totalPages}*\n\n꒰ © ${global.namebot} ꒱`;
                      await client.sendMessage(m.chat, {
                          image: pageBuffers[i],
                          caption: i === 0 ? caption.trim() : pageCaption
                      }, { quoted: m });
                  }
              }
          } else {
              await client.sendMessage(m.chat, {
                  image: pageBuffers[0],
                  caption: caption.trim()
              }, { quoted: m });
          }
      } catch (e) {
          console.error('[PDF2IMG ERROR]', e);
          if (fs.existsSync(tempPdfPath)) fs.unlinkSync(tempPdfPath);
          for (const filePath of nativeOutputPaths) {
              try { if (fs.existsSync(filePath)) fs.unlinkSync(filePath); } catch {}
          }
          for (const f of fs.readdirSync(tempDir).filter(name => name.startsWith(`page_${id}_`) && name.endsWith('.jpg'))) {
              try { fs.unlinkSync(path.join(tempDir, f)); } catch {}
          }
          reply(`❌ *${toSmallCaps('Terjadi kesalahan saat mengekstrak PDF:')}* ${e.message}`);
      }
  };

  handler.category = 'tools';

export { pluginConfig as config, handler }
