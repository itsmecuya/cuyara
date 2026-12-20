/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import {
  viewOnceGet,
  viewOnceGetRaw,
  viewOnceStatus,
  extractMediaNodeFromMessage,
  downloadMediaNode,
} from "../../src/lib/features/viewonce-cache.js";

const SUPPORTED = ["imageMessage", "videoMessage", "audioMessage"];

const pluginConfig = {
  name: "rvo",
  alias: ["dwm", "readviewonce"],
  category: "tools",
  description: "Buka pesan media sekali lihat (View Once) foto, video, atau VN",
  usage: ".rvo (reply pesan sekali lihat)",
  example: ".rvo",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 1,
  isEnabled: true,
};

function findStoredMessage(sock, chatId, msgId) {
  if (!sock?.store?.messages || !msgId) return null;
  const direct = sock.store.messages.get(chatId)?.get(msgId);
  if (direct?.message) return direct;
  for (const chatMap of sock.store.messages.values()) {
    const hit = chatMap.get(msgId);
    if (hit?.message) return hit;
  }
  return null;
}

async function handler(m, { sock, command, prefix }) {
  const q = m.quoted;
  const usedPrefix = prefix || ".";

  if (!q) {
    return m.reply(
      `✦ 「 👁️ *READ VIEW ONCE* 」\n\n✧ Reply pesan sekali lihat dengan *${usedPrefix}${command}*`,
    );
  }

  // Layer 1: buffer yang sudah berhasil diunduh saat pesan sekali lihat masuk
  const saved = await viewOnceGet(q.id).catch(() => null);

  // Layer 2: metadata & node mentah yang disimpan viewonce-cache (jika unduhan awal sempat gagal)
  const rawCached = !saved ? viewOnceGetRaw(q.id) : null;

  // Layer 3: pesan asli dari sock.store.messages (belum dipangkas WA)
  const storedMsg = !saved ? findStoredMessage(sock, m.chat, q.id) : null;
  const storedNode =
    storedMsg?.message ? extractMediaNodeFromMessage(storedMsg.message, false) : null;

  // Layer 4: ekstrak langsung dari payload quotedMessage (raw / unwrapped)
  const quotedNode =
    extractMediaNodeFromMessage(q.raw || q.message, false) ||
    extractMediaNodeFromMessage(q.message, false);

  const mtype =
    saved?.meta?.mtype ||
    rawCached?.mtype ||
    storedNode?.mtype ||
    quotedNode?.mtype ||
    q.type;

  const NOT_SAVED =
    "Media sekali lihat itu tidak ditemukan di simpanan bot.\n\n" +
    "Bot hanya bisa menyimpan media sekali lihat yang masuk saat bot online, " +
    'dan WhatsApp menghapus filenya dari server begitu dibuka (status "Dibuka"). ' +
    `Minta pengirim kirim ulang, jangan dibuka dulu, lalu langsung reply dengan *${usedPrefix}${command}*.`;

  if (!saved && !rawCached && !storedNode && !quotedNode) {
    const st = viewOnceStatus(q.id);
    const diag =
      "\n\n_Diagnosa: " +
      (st
        ? `bot ${st}`
        : "bot tidak menerima data media untuk pesan ini (masuk sebelum bot nyala / sudah dibuka / bukan media)") +
      "_";

    if (!q.isMedia || !SUPPORTED.includes(mtype)) {
      return m.reply(
        (mtype && SUPPORTED.includes(mtype)
          ? NOT_SAVED
          : "Yang di-reply bukan media sekali lihat (foto/video/VN), atau " + NOT_SAVED) +
          diag,
      );
    }
  }

  if (!SUPPORTED.includes(mtype)) {
    return m.reply(
      "✦ 「 👁️ *READ VIEW ONCE* 」\n\n✧ Format media tidak didukung (hanya foto, video, atau VN).",
    );
  }

  await m.react("⏳");

  let err = null;
  let media = saved?.buf || null;

  // Coba Layer 2 (rawCached dari viewonce-cache)
  if (!media?.length && rawCached?.node) {
    media = await downloadMediaNode(rawCached.mtype, rawCached.node, {
      sock,
      fullMsg: rawCached.rawMsg,
      retries: 2,
    }).catch((e) => {
      err = e;
      return null;
    });
  }

  // Coba Layer 3 (storedMsg dari sock.store.messages)
  if (!media?.length && storedNode?.node) {
    media = await downloadMediaNode(storedNode.mtype, storedNode.node, {
      sock,
      fullMsg: storedMsg,
      retries: 2,
    }).catch((e) => {
      err = err || e;
      return null;
    });
  }

  // Coba Layer 4 (quotedNode langsung dari contextInfo.quotedMessage)
  if (!media?.length && quotedNode?.node) {
    media = await downloadMediaNode(quotedNode.mtype, quotedNode.node, {
      sock,
      fullMsg: {
        key: q.fakeKey || q.key,
        message: { [quotedNode.mtype]: quotedNode.node },
      },
      retries: 2,
    }).catch((e) => {
      err = err || e;
      return null;
    });
  }

  // Coba Layer 5a (q.download bawaan serialize)
  if (!media?.length && typeof q.download === "function") {
    media = await q.download().catch((e) => {
      err = err || e;
      return null;
    });
  }

  // Coba Layer 5b (relay cadangan tanpa structuredClone agar aman untuk objek Protobuf)
  if (!media?.length) {
    const relayNode = rawCached?.node || storedNode?.node || quotedNode?.node;
    if (relayNode && (relayNode.url || relayNode.directPath) && relayNode.mediaKey) {
      try {
        const cleanNode = { ...relayNode };
        delete cleanNode.viewOnce;
        await sock.relayMessage(m.chat, { [mtype]: cleanNode }, {});
        await m.react("✅");
        return;
      } catch (e) {
        console.error("[RVO] relay cadangan gagal:", e?.message || e);
      }
    }
  }

  if (!media?.length) {
    await m.react("❌");
    const why = String(err?.message || "");
    const st2 = viewOnceStatus(q.id);
    if (/\b(404|410)\b|not found|gone|expired|no valid media url|directpath/i.test(why)) {
      return m.reply(
        "✧ Gagal: media sekali lihat sudah dihapus dari server WhatsApp (biasanya karena sudah dibuka) dan tidak tersimpan di cache bot.\n\n" +
          `Minta pengirim kirim ulang, jangan dibuka dulu, lalu langsung reply dengan *${usedPrefix}${command}*.` +
          `\n\n_Diagnosa: ${st2 ? `bot ${st2}` : "bot tidak pernah menerima pesan ini"} | error: ${why.slice(0, 80)}_`,
      );
    }
    return m.reply(
      `✧ Gagal mengunduh media, coba lagi.\n\n_Diagnosa: ${st2 ? `bot ${st2}` : "media tidak tersedia di cache"}${why ? ` | error: ${why.slice(0, 120)}` : ""}_`,
    );
  }

  const caption =
    saved?.meta?.caption ||
    rawCached?.meta?.caption ||
    storedNode?.node?.caption ||
    quotedNode?.node?.caption ||
    q.message?.[mtype]?.caption ||
    "";
  const mimetype =
    saved?.meta?.mimetype ||
    rawCached?.meta?.mimetype ||
    storedNode?.node?.mimetype ||
    quotedNode?.node?.mimetype ||
    q.message?.[mtype]?.mimetype ||
    "";
  const ptt = saved
    ? !!saved.meta.ptt
    : rawCached
      ? !!rawCached.meta.ptt
      : storedNode
        ? !!storedNode.node?.ptt
        : quotedNode
          ? !!quotedNode.node?.ptt
          : !!q.message?.[mtype]?.ptt;

  try {
    if (mtype === "imageMessage") {
      await sock.sendMessage(m.chat, { image: media, caption }, { quoted: m });
    } else if (mtype === "videoMessage") {
      await sock.sendMessage(
        m.chat,
        { video: media, caption, mimetype: mimetype || "video/mp4" },
        { quoted: m },
      );
    } else {
      await sock.sendMessage(
        m.chat,
        { audio: media, mimetype: mimetype || "audio/ogg; codecs=opus", ptt },
        { quoted: m },
      );
    }
    await m.react("✅");
  } catch (e) {
    await m.react("❌");
    console.error("[RVO]", e);
    return m.reply(`✧ Gagal mengirim media.\n\n> ${e.message}`);
  }
}

export { pluginConfig as config, handler };
export default { config: pluginConfig, handler };
