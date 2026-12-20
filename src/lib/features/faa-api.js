/**
———–·「 Information 」·–———
✧ bot name: @ITSME.CUYA
✧ getsc & website: @ITSME.CUYAspace.my.id
✧ creator/dev: @ITSME.CUYA
✧ channel: Insstagram.com/Itsme.Cuya
————–· 「 YT : @ITSME.CUYA 」·–————
 */
import axios from "axios";
import fs from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { requireFfmpegPath } from "../system/ffmpeg-loader.js";
import { getRuntimeTempDir } from "../system/runtime-env.js";

const execFileAsync = promisify(execFile);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let faaQueue = Promise.resolve();
function enqueueFaaTask(taskFn, minDelayMs = 1500) {
  const next = faaQueue.then(async () => {
    const res = await taskFn();
    await sleep(minDelayMs);
    return res;
  });
  faaQueue = next.catch(() => {});
  return next;
}

function randomPublicIp() {
  const rand = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
  return `${rand(36, 182)}.${rand(10, 250)}.${rand(1, 254)}.${rand(1, 254)}`;
}

function buildFaaHeaders() {
  const ip = randomPublicIp();
  return {
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    Accept: "*/*",
    "Accept-Language": "id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7",
    Referer: "https://api-faa.my.id/",
    Origin: "https://api-faa.my.id",
    "X-Forwarded-For": ip,
    "X-Real-IP": ip,
    "CF-Connecting-IP": ip,
  };
}

function looksLikeHtmlOrText(buf, ct = "") {
  if (!buf || !buf.length) return true;
  if (ct.includes("text/html") || ct.includes("text/plain")) return true;
  const head = buf.subarray(0, 64).toString("utf-8").trim().toLowerCase();
  if (
    head.startsWith("<!doctype") ||
    head.startsWith("<html") ||
    head.startsWith("<head") ||
    head.startsWith("<body") ||
    head.startsWith("<script") ||
    head.startsWith("error") ||
    head.startsWith("cannot ")
  ) {
    return true;
  }
  return false;
}

export async function fetchFaaMediaBuffer(apiUrl, timeout = 45000, maxRetries = 3) {
  return enqueueFaaTask(async () => {
    let lastErr = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const res = await axios.get(apiUrl, {
          responseType: "arraybuffer",
          timeout,
          headers: buildFaaHeaders(),
          validateStatus: (s) => s >= 200 && s < 500 && s !== 429,
        });

        const buf = Buffer.from(res.data);
        const ct = String(res.headers?.["content-type"] || "").toLowerCase();

        if (res.status >= 400) {
          throw new Error(`Server API merespons HTTP ${res.status}`);
        }

        if (ct.includes("application/json") || (buf.length > 2 && buf[0] === 0x7b)) {
          let parsed = null;
          try {
            parsed = JSON.parse(buf.toString("utf-8"));
          } catch {}

          if (parsed && typeof parsed === "object") {
            if (parsed.status === false || parsed.error) {
              throw new Error(parsed.message || parsed.error || "API mengembalikan status gagal.");
            }
            const candidate =
              parsed.result?.url ||
              parsed.result?.audio ||
              parsed.result?.video ||
              parsed.result?.image ||
              parsed.result?.download ||
              (typeof parsed.result === "string" ? parsed.result : null) ||
              parsed.data?.url ||
              (typeof parsed.data === "string" ? parsed.data : null) ||
              parsed.url ||
              parsed.audio ||
              parsed.video ||
              parsed.image;

            if (typeof candidate === "string") {
              if (/^https?:\/\//i.test(candidate)) {
                const mediaRes = await axios.get(candidate, {
                  responseType: "arraybuffer",
                  timeout,
                  headers: buildFaaHeaders(),
                });
                const mBuf = Buffer.from(mediaRes.data);
                const mCt = String(mediaRes.headers?.["content-type"] || "").toLowerCase();
                if (looksLikeHtmlOrText(mBuf, mCt)) {
                  throw new Error("URL media dari API mengembalikan halaman HTML bukan file media.");
                }
                return mBuf;
              }
              const b64 = candidate.includes(",") ? candidate.split(",").pop() : candidate;
              const dec = Buffer.from(b64, "base64");
              if (looksLikeHtmlOrText(dec)) {
                throw new Error("Data base64 dari API bukan file media yang valid.");
              }
              return dec;
            }
          }
        }

        if (looksLikeHtmlOrText(buf, ct)) {
          throw new Error("Server API sedang gangguan / mengembalikan halaman HTML.");
        }

        if (!buf || buf.length < 100) {
          throw new Error("Response media dari server terlalu kecil atau kosong.");
        }
        return buf;
      } catch (err) {
        lastErr = err;
        const status = err?.response?.status;
        if (status === 429 || /429|rate|sibuk/i.test(String(err?.message))) {
          await sleep(2200 * attempt);
          continue;
        }
        if (attempt < maxRetries) {
          await sleep(1200 * attempt);
          continue;
        }
      }
    }

    throw lastErr || new Error("Gagal mengambil media dari API.");
  });
}

/**
 * Mengunggah gambar ke beberapa host cadangan dan mengembalikan semua URL yang berhasil.
 */
export async function uploadImageCandidateUrls(buffer, filename = "image.jpg", mime = "image/jpeg") {
  const urls = [];

  // 1. Catbox.moe
  try {
    const fd = new FormData();
    fd.append("reqtype", "fileupload");
    fd.append("fileToUpload", new Blob([buffer], { type: mime }), filename);
    const r = await fetch("https://catbox.moe/user/api.php", { method: "POST", body: fd });
    const t = (await r.text()).trim();
    if (/^https?:\/\//i.test(t)) urls.push(t);
  } catch {}

  // 2. TmpFiles.org (direct dl)
  try {
    const fd = new FormData();
    fd.append("file", new Blob([buffer], { type: mime }), filename);
    const r = await fetch("https://tmpfiles.org/api/v1/upload", { method: "POST", body: fd });
    const j = await r.json().catch(() => null);
    const u = j?.data?.url?.replace("tmpfiles.org/", "tmpfiles.org/dl/");
    if (u && /^https?:\/\//i.test(u)) urls.push(u);
  } catch {}

  // 3. Uguu.se
  try {
    const fd = new FormData();
    fd.append("files[]", new Blob([buffer], { type: mime }), filename);
    const r = await fetch("https://uguu.se/upload.php", { method: "POST", body: fd });
    const j = await r.json().catch(() => null);
    const u = j?.files?.[0]?.url;
    if (u && /^https?:\/\//i.test(u)) urls.push(u);
  } catch {}

  // 4. CDN Zass
  try {
    const fd = new FormData();
    fd.append("file", new Blob([buffer], { type: mime }), filename);
    const r = await fetch("https://cdn.zass.in/upload", { method: "POST", body: fd });
    const j = await r.json().catch(() => null);
    if (j?.url && /^https?:\/\//i.test(j.url)) urls.push(j.url);
  } catch {}

  if (!urls.length) {
    throw new Error("Gagal mengunggah gambar ke server penyimpanan sementara.");
  }
  return urls;
}

export async function uploadImageMultiHost(buffer, filename = "image.jpg", mime = "image/jpeg") {
  const urls = await uploadImageCandidateUrls(buffer, filename, mime);
  return urls[0];
}

export async function convertAudioToOpusBuffer(inputBuffer) {
  const ffmpegBin = await requireFfmpegPath();
  const tempDir = getRuntimeTempDir("temp");
  await fs.mkdir(tempDir, { recursive: true });
  const uid = randomBytes(6).toString("hex");
  const inPath = path.join(tempDir, `tts_in_${uid}.bin`);
  const outPath = path.join(tempDir, `tts_out_${uid}.ogg`);

  try {
    await fs.writeFile(inPath, inputBuffer);
    await execFileAsync(
      ffmpegBin,
      [
        "-y",
        "-i", inPath,
        "-vn",
        "-af", "aresample=48000:async=1:first_pts=0",
        "-c:a", "libopus",
        "-b:a", "64k",
        "-vbr", "on",
        "-compression_level", "10",
        "-ac", "1",
        "-ar", "48000",
        "-application", "audio",
        "-f", "ogg",
        outPath,
      ],
      { maxBuffer: 32 * 1024 * 1024, timeout: 60000 }
    );
    const oggBuf = await fs.readFile(outPath);
    if (!oggBuf || oggBuf.length < 150) {
      throw new Error("Hasil konversi Opus kosong.");
    }
    return oggBuf;
  } finally {
    await fs.unlink(inPath).catch(() => {});
    await fs.unlink(outPath).catch(() => {});
  }
}

export async function fetchTtsOpusBuffer(text) {
  const cleanText = String(text || "").trim().slice(0, 500);
  const endpoints = [
    `https://api.streamelements.com/kappa/v2/speech?voice=id-ID-Standard-A&text=${encodeURIComponent(cleanText)}`,
    `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(cleanText)}&tl=id&client=tw-ob`,
    `https://api-faa.my.id/faa/tts-legkap?text=${encodeURIComponent(cleanText)}`,
  ];

  let lastErr = null;
  for (const ep of endpoints) {
    try {
      const rawBuf = ep.includes("api-faa.my.id")
        ? await fetchFaaMediaBuffer(ep, 20000, 1)
        : Buffer.from(
            (
              await axios.get(ep, {
                responseType: "arraybuffer",
                timeout: 20000,
                headers: {
                  "User-Agent":
                    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
                  Referer: "https://translate.google.com/",
                },
              })
            ).data
          );

      if (!rawBuf || rawBuf.length < 200 || looksLikeHtmlOrText(rawBuf)) {
        throw new Error("Respons audio TTS tidak valid.");
      }
      const opusBuf = await convertAudioToOpusBuffer(rawBuf);
      return opusBuf;
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error("Gagal membuat audio TTS.");
}
