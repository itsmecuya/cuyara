/**
 * Shared URL Audio Fetcher for Audio Stickers (.audiosticker, .audiosticker2, .s2)
 * Supports TikTok, YouTube, Instagram, Facebook, Twitter/X, and direct audio/video URLs.
 */
import axios from "axios";
import { ttdl, youtube, igdl, fbdown, twitter } from "btch-downloader";
import { ElysiaRuntime } from "../system/bridge.js";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

export function extractUrlFromText(text) {
  const raw = String(text || "").trim();
  const match = raw.match(/https?:\/\/[^\s<>()]+/i);
  if (!match) return { url: null, restText: raw };
  const url = match[0].replace(/[.,;!?]+$/, "");
  const restText = raw.replace(match[0], "").replace(/\s+/g, " ").trim();
  return { url, restText };
}

export function extractUrlFromMessage(m, rawText = "") {
  const primary = extractUrlFromText(rawText || m?.text || "");
  if (primary.url) return primary;

  const q = m?.quoted;
  const qMsg = q?.message || q?.msg || {};
  const quotedCandidates = [
    q?.text,
    q?.body,
    q?.caption,
    qMsg?.conversation,
    qMsg?.extendedTextMessage?.text,
    qMsg?.extendedTextMessage?.canonicalUrl,
    qMsg?.imageMessage?.caption,
    qMsg?.videoMessage?.caption,
  ];

  for (const cand of quotedCandidates) {
    const res = extractUrlFromText(cand);
    if (res.url) {
      return { url: res.url, restText: primary.restText };
    }
  }
  return primary;
}

async function downloadBufferFromUrl(mediaUrl, referer = "") {
  const headers = { "User-Agent": UA };
  if (referer) headers.Referer = referer;
  const res = await axios.get(mediaUrl, {
    responseType: "arraybuffer",
    timeout: 45000,
    maxContentLength: 50 * 1024 * 1024,
    headers,
  });
  const buf = Buffer.from(res.data);
  if (!buf.length) throw new Error("Media kosong");
  const ct = String(res.headers?.["content-type"] || "");
  if (/text\/html/i.test(ct)) {
    throw new Error("URL mengembalikan halaman HTML, bukan audio/video");
  }
  return { buffer: buf, contentType: ct };
}

function guessExt(contentType = "", url = "") {
  const s = `${contentType} ${url}`.toLowerCase();
  if (/ogg|opus/.test(s)) return "ogg";
  if (/mp4|m4a|aac/.test(s)) return "mp4";
  if (/wav/.test(s)) return "wav";
  if (/webm/.test(s)) return "webm";
  return "mp3";
}

async function fetchTikTokMediaUrl(url) {
  // 1. Primary: tikwm.com API (fast, gives direct music mp3 + play mp4)
  try {
    const { data } = await axios.get(
      `https://www.tikwm.com/api/?url=${encodeURIComponent(url)}`,
      { timeout: 20000, headers: { "User-Agent": UA } }
    );
    const d = data?.data;
    if (d) {
      const audioUrl = d.music || d.music_info?.play || d.play || d.wmplay;
      if (audioUrl) {
        return {
          mediaUrl: audioUrl,
          title: d.title || d.music_info?.title || "TikTok Audio",
          referer: "https://www.tikwm.com/",
        };
      }
    }
  } catch {}

  // 2. Fallback: btch-downloader ttdl
  try {
    const res = await ttdl(url);
    const audioCandidate = Array.isArray(res?.audio) ? res.audio[0] : res?.audio;
    const videoCandidate = Array.isArray(res?.video) ? res.video[0] : res?.video;
    const mediaUrl = audioCandidate || videoCandidate || res?.music || res?.play;
    if (mediaUrl) {
      return {
        mediaUrl,
        title: res?.title || "TikTok Audio",
        referer: "https://www.tiktok.com/",
      };
    }
  } catch {}

  throw new Error("Gagal mengambil audio dari link TikTok tersebut.");
}

async function fetchYouTubeMediaUrl(url) {
  try {
    const dl = await youtube(url);
    const mediaUrl = dl?.mp3 || dl?.link || dl?.result?.mp3 || dl?.result?.link;
    if (mediaUrl) return { mediaUrl, title: dl?.title || "YouTube Audio" };
  } catch {}

  try {
    const fallback = await ElysiaRuntime.ytdl(url, "mp3");
    if (fallback?.status && fallback?.dl) {
      return { mediaUrl: fallback.dl, title: fallback.title || "YouTube Audio" };
    }
  } catch {}

  throw new Error("Gagal mengambil audio dari link YouTube tersebut.");
}

async function fetchInstagramMediaUrl(url) {
  try {
    const res = await igdl(url);
    const list = Array.isArray(res) ? res : res?.result || res?.data || [];
    const first = Array.isArray(list) ? list[0] : list;
    const mediaUrl = first?.url || first?.download_url || first;
    if (typeof mediaUrl === "string" && /^https?:\/\//i.test(mediaUrl)) {
      return { mediaUrl, title: "Instagram Audio" };
    }
  } catch {}
  throw new Error("Gagal mengambil audio dari link Instagram tersebut.");
}

async function fetchFacebookMediaUrl(url) {
  try {
    const res = await fbdown(url);
    const mediaUrl = res?.HD || res?.Normal_video || res?.hd || res?.sd || res?.url;
    if (mediaUrl) return { mediaUrl, title: "Facebook Audio" };
  } catch {}
  throw new Error("Gagal mengambil audio dari link Facebook tersebut.");
}

async function fetchTwitterMediaUrl(url) {
  try {
    const res = await twitter(url);
    const mediaUrl =
      res?.url?.[0]?.hd ||
      res?.url?.[0]?.sd ||
      res?.HD ||
      res?.SD ||
      (typeof res?.url === "string" ? res.url : null);
    if (mediaUrl) return { mediaUrl, title: "Twitter/X Audio" };
  } catch {}
  throw new Error("Gagal mengambil audio dari link Twitter/X tersebut.");
}

/**
 * Fetches audio/video buffer from a social media URL (TikTok, YouTube, IG, FB, X) or direct media URL.
 * Returns { buffer, ext, title }
 */
export async function fetchAudioFromUrl(rawUrl) {
  const url = String(rawUrl || "").trim();
  if (!/^https?:\/\//i.test(url)) {
    throw new Error("Link tidak valid.");
  }

  let resolved = null;
  if (/tiktok\.com/i.test(url)) {
    resolved = await fetchTikTokMediaUrl(url);
  } else if (/youtube\.com|youtu\.be/i.test(url)) {
    resolved = await fetchYouTubeMediaUrl(url);
  } else if (/instagram\.com/i.test(url)) {
    resolved = await fetchInstagramMediaUrl(url);
  } else if (/facebook\.com|fb\.watch/i.test(url)) {
    resolved = await fetchFacebookMediaUrl(url);
  } else if (/twitter\.com|x\.com/i.test(url)) {
    resolved = await fetchTwitterMediaUrl(url);
  } else {
    resolved = { mediaUrl: url, title: "Audio URL" };
  }

  const { buffer, contentType } = await downloadBufferFromUrl(
    resolved.mediaUrl,
    resolved.referer || ""
  );
  const ext = guessExt(contentType, resolved.mediaUrl);
  return { buffer, ext, title: resolved.title || "Audio" };
}


async function fetchTikTokVideoUrl(url) {
  try {
    const { data } = await axios.get(
      `https://www.tikwm.com/api/?url=${encodeURIComponent(url)}`,
      { timeout: 20000, headers: { "User-Agent": UA } }
    );
    const d = data?.data;
    if (d) {
      const videoUrl = d.play || d.wmplay || d.hdplay;
      if (videoUrl) {
        return {
          mediaUrl: videoUrl,
          title: d.title || "TikTok Video",
          referer: "https://www.tikwm.com/",
        };
      }
    }
  } catch {}

  try {
    const res = await ttdl(url);
    const videoCandidate = Array.isArray(res?.video) ? res.video[0] : res?.video;
    const mediaUrl = videoCandidate || res?.play || res?.hdplay;
    if (mediaUrl) {
      return {
        mediaUrl,
        title: res?.title || "TikTok Video",
        referer: "https://www.tiktok.com/",
      };
    }
  } catch {}

  throw new Error("Gagal mengunduh video dari link TikTok tersebut.");
}

async function fetchYouTubeVideoUrl(url) {
  try {
    const dl = await youtube(url);
    const mediaUrl = dl?.mp4 || dl?.result?.mp4 || dl?.link;
    if (mediaUrl) return { mediaUrl, title: dl?.title || "YouTube Video" };
  } catch {}

  try {
    const fallback = await ElysiaRuntime.ytdl(url, "mp4");
    if (fallback?.status && fallback?.dl) {
      return { mediaUrl: fallback.dl, title: fallback.title || "YouTube Video" };
    }
  } catch {}

  throw new Error("Gagal mengunduh video dari link YouTube tersebut.");
}

/**
 * Fetches MP4/video buffer (with audio) from TikTok, YouTube, IG, FB, Twitter/X, or direct video URL.
 * Returns { buffer, ext, title }
 */
export async function fetchVideoFromUrl(rawUrl) {
  const url = String(rawUrl || "").trim();
  if (!/^https?:\/\//i.test(url)) {
    throw new Error("Link tidak valid.");
  }

  let resolved = null;
  if (/tiktok\.com/i.test(url)) {
    resolved = await fetchTikTokVideoUrl(url);
  } else if (/youtube\.com|youtu\.be/i.test(url)) {
    resolved = await fetchYouTubeVideoUrl(url);
  } else if (/instagram\.com/i.test(url)) {
    resolved = await fetchInstagramMediaUrl(url);
  } else if (/facebook\.com|fb\.watch/i.test(url)) {
    resolved = await fetchFacebookMediaUrl(url);
  } else if (/twitter\.com|x\.com/i.test(url)) {
    resolved = await fetchTwitterMediaUrl(url);
  } else {
    resolved = { mediaUrl: url, title: "Video URL" };
  }

  const { buffer, contentType } = await downloadBufferFromUrl(
    resolved.mediaUrl,
    resolved.referer || ""
  );
  const ext = guessExt(contentType, resolved.mediaUrl);
  return { buffer, ext, title: resolved.title || "Video" };
}
