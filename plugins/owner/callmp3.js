/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import * as baileys from "@rexxhayanasi/elaina-baileys";
import yts from "yt-search";
import { youtube } from "btch-downloader";
import axios from "axios";
import fs from "fs";
import path from "path";
import { runFfmpeg } from "../../src/lib/system/ffmpeg-loader.js";
import { ElysiaRuntime } from "../../src/lib/system/bridge.js";

const makeVoipClient = baileys.makeVoipClient || baileys.default?.makeVoipClient;
const TEMP_DIR = path.join(process.cwd(), "storage", "temp");

let voipClient = null;
let voipSock = null;

const pluginConfig = {
  name: "callmp3",
  alias: [],
  category: "owner",
  description: "Telepon nomor WhatsApp sambil memutar lagu dari YouTube",
  usage: ".callmp3 <nomor> | <judul lagu>",
  example: ".callmp3 628123456789 | on my way",
  isOwner: true,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 0,
  isEnabled: true,
};

async function getAudioDurationSec(filePath, fallbackSec = 180) {
  try {
    const result = await runFfmpeg([
      "-hide_banner", "-i", filePath, "-t", "0.001", "-f", "null", "-"
    ], { timeoutMs: 10000 });
    const diagnostic = String(result.stderr || result.stdout || "");
    const match = diagnostic.match(/Duration:\\s*(\\d+):(\\d+):(\\d+(?:\\.\\d+)?)/);
    if (!match) return fallbackSec;
    return Math.max(1, Math.ceil(Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3])));
  } catch (error) {
    const diagnostic = String(error?.stderr || error?.message || "");
    const match = diagnostic.match(/Duration:\\s*(\\d+):(\\d+):(\\d+(?:\\.\\d+)?)/);
    if (!match) return fallbackSec;
    return Math.max(1, Math.ceil(Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3])));
  }
}

async function getYoutubeAudioUrl(videoUrl) {
  try {
    const dl = await youtube(videoUrl);
    const url = dl?.mp3 || dl?.link || dl?.result?.mp3 || dl?.result?.link;
    if (url) return url;
  } catch {}

  try {
    const fallback = await ElysiaRuntime.ytdl(videoUrl, "mp3");
    if (fallback?.status && fallback?.dl) return fallback.dl;
  } catch {}

  return null;
}

async function hasWrtc() {
  try {
    await import("@roamhq/wrtc");
    return true;
  } catch {
    return false;
  }
}

async function handler(m, { sock, text, command, prefix } = {}) {
  if (!m.isOwner) return m.reply("❌ Khusus owner.");

  if (!makeVoipClient) {
    return m.reply("❌ Versi `@rexxhayanasi/elaina-baileys` kamu belum menyediakan `makeVoipClient`.");
  }

  const cmdPrefix = prefix || m.prefix || ".";
  const cmdName = command || m.command || "callmp3";
  const rawText = String(text || m.text || "").trim();

  if (!rawText) {
    return m.reply(
      `Format: ${cmdPrefix}${cmdName} 628xxx | judul lagu\n` +
      `Contoh: ${cmdPrefix}${cmdName} 628123456789 | on my way`
    );
  }

  const [targetRaw, ...judulArr] = rawText.split("|");
  const target = targetRaw?.replace(/\D/g, "");
  const judul = judulArr.join("|").trim();

  if (!target || target.length < 10) return m.reply("❌ Nomor tidak valid.");
  if (!judul) return m.reply("❌ Judul lagu kosong.");

  if (!(await hasWrtc())) {
    return m.reply(
      "❌ Runtime ini belum menyediakan modul native WebRTC (`@roamhq/wrtc`).\n\n" +
      "Fitur `.callmp3` memerlukan WebRTC untuk membuat panggilan WhatsApp. " +
      "Pada server panel, pastikan dependency terpasang dan binary native cocok dengan OS/arsitektur. " +
      "Pada build Android saat ini, adapter WebRTC native belum tersedia.\n\n" +
      "Plugin tetap terdaftar dan dapat dipanggil; fitur panggilan baru bisa dijalankan setelah runtime WebRTC yang kompatibel tersedia."
    );
  }

  let filePath = null;
  try {
    await m.react?.("⏳").catch?.(() => {});
    await m.reply(`🔍 Mencari lagu: *${judul}*...`);

    const search = await yts(judul);
    const video = search?.videos?.[0];
    if (!video) return m.reply("❌ Lagu tidak ditemukan.");

    await m.reply(`⬇️ Mendownload audio: *${video.title}*...`);
    const audioUrl = await getYoutubeAudioUrl(video.url);
    if (!audioUrl) return m.reply("❌ Gagal mendapatkan link audio.");

    if (!fs.existsSync(TEMP_DIR)) fs.mkdirSync(TEMP_DIR, { recursive: true });
    filePath = path.join(TEMP_DIR, `call_${Date.now()}.mp3`);

    const res = await axios.get(audioUrl, { responseType: "stream", timeout: 60000 });
    const writer = fs.createWriteStream(filePath);
    res.data.pipe(writer);
    await new Promise((resolve, reject) => {
      writer.on("finish", resolve);
      writer.on("error", reject);
      res.data.on("error", reject);
    });

    const durasiDetik = (await getAudioDurationSec(filePath, video.seconds || 180)) + 3;

    if (!voipClient || voipSock !== sock) {
      voipClient = await makeVoipClient(sock);
      voipSock = sock;
    }

    await m.reply(`📞 Memanggil *${target}* sambil memutar *${video.title}* (${durasiDetik} detik)...`);

    const call = await voipClient.call(target, {
      durationMs: durasiDetik * 1000,
      audioSource: filePath,
    });

    let isCleaned = false;
    const cleanup = () => {
      if (isCleaned) return;
      isCleaned = true;
      if (global.activeCall === call) global.activeCall = null;
      if (global.activeCallCleanup === cleanup) global.activeCallCleanup = null;

      try {
        if (filePath && fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
          console.log(`[CALLMP3] File dihapus: ${filePath}`);
        }
      } catch {}

      try {
        if (call && typeof call.terminate === "function") {
          call.terminate();
          console.log("[CALLMP3] Stream berhasil dimatikan paksa.");
        }
      } catch {}
    };

    global.activeCall = call;
    global.activeCallCleanup = cleanup;

    call.on?.("ended", () => {
      console.log("[CALLMP3] Panggilan berakhir.");
      cleanup();
    });

    call.on?.("error", (err) => {
      console.error("[CALLMP3] Error:", err?.message || err);
      cleanup();
    });

    await m.react?.("✅").catch?.(() => {});
  } catch (e) {
    console.error("[CALLMP3]", e);
    try {
      if (filePath && fs.existsSync(filePath)) fs.unlinkSync(filePath);
    } catch {}
    await m.react?.("❌").catch?.(() => {});
    return m.reply(`❌ Error: ${e?.message || e}`);
  }
}

export { pluginConfig as config, handler };
export default { config: pluginConfig, handler };
