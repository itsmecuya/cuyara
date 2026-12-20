import pino from "pino";
import { downloadMediaMessage, jidNormalizedUser, normalizeMessageContent } from "@rexxhayanasi/elaina-baileys";
import config from "../../../config.js";
import { getDatabase } from "../data/database.js";
import { resolveFromSock } from "../core/lid.js";

const defaults = config.features.autoStory;
const logger = pino({ level: "error" });
const messages = {
  id: {
    viewed: (name, number) => `✅ Status dari ${name} (${number}) sudah dibaca.`,
    media: (name, number) => `📥 Status media dari ${name} (${number})`,
    failed: "⚠️ Status terbaca, tetapi medianya gagal disimpan.",
    help: "Gunakan .autostory [status|on|off|autoread on/off|autolike on/off|download on/off|blacklist add/del nomor|whitelist add/del nomor|lang id/en]",
    updated: "✅ Pengaturan Auto Story diperbarui.",
  },
  en: {
    viewed: (name, number) => `✅ Status from ${name} (${number}) was read.`,
    media: (name, number) => `📥 Media status from ${name} (${number})`,
    failed: "⚠️ Status was read, but its media could not be saved.",
    help: "Use .autostory [status|on|off|autoread on/off|autolike on/off|download on/off|blacklist add/del number|whitelist add/del number|lang id/en]",
    updated: "✅ Auto Story settings updated.",
  },
};

export function getAutoStorySettings(db = getDatabase()) {
  return { ...defaults, ...(db.setting("autoStory") || {}) };
}

export function setAutoStorySettings(db, patch) {
  const next = { ...getAutoStorySettings(db), ...patch };
  db.setting("autoStory", next);
  return next;
}

const numberFromJid = (jid) => jid?.split("@")[0]?.split(":")[0] || "";
export const shouldSendStoryReadReceipt = (state, controls = {}) =>
  !!state.autoReadStatus && !controls.silent;
const unwrapStatusContent = (message) => {
  let content = normalizeMessageContent(message) || message;
  const wrappers = ["ephemeralMessage", "viewOnceMessage", "viewOnceMessageV2", "viewOnceMessageV2Extension", "documentWithCaptionMessage", "deviceSentMessage"];
  for (let depth = 0; depth < 6; depth++) {
    const wrapper = wrappers.find((key) => content?.[key]?.message);
    if (!wrapper) break;
    content = content[wrapper].message;
  }
  return content;
};

export async function handleAutoStoryStatus(msg, sock, controls = {}) {
  const state = getAutoStorySettings();
  const content = unwrapStatusContent(msg.message);
  if (controls.enabled === false || !content || content.reactionMessage || content.protocolMessage || !msg.key?.id) return;

  const rawJid = [msg.key?.participant, msg.key?.participantAlt, msg.key?.remoteJidAlt]
    .find((jid) => jid && !jid.endsWith("@lid")) || msg.key?.participant || msg.key?.participantAlt || msg.key?.remoteJidAlt;
  if (!rawJid) return;
  const sender = rawJid.endsWith("@lid") ? await resolveFromSock(rawJid, sock) : rawJid;
  if (!sender || jidNormalizedUser(sender) === jidNormalizedUser(sock.user.id)) return;

  const number = numberFromJid(sender);
  if (state.blacklist.includes(number) || (state.whitelist.length && !state.whitelist.includes(number))) return;

  const receiptJid = [msg.key?.participant, msg.key?.participantAlt, msg.key?.remoteJidAlt]
    .find((jid) => jid && !jid.endsWith("@lid")) || sender;
  const selfJid = `${numberFromJid(sock.user?.id)}@s.whatsapp.net`;
  if (shouldSendStoryReadReceipt(state, controls)) {
    try {
      await sock.sendReceipt("status@broadcast", receiptJid, [msg.key.id], "read");
    } catch (error) {
      logger.error({ err: error }, "gagal menandai status telah dibaca");
    }
  }
  if ((controls.autoLike ?? state.autoLikeStatus) && state.emojis.length) {
    try {
      await sock.sendMessage("status@broadcast", {
        react: {
          key: { remoteJid: "status@broadcast", id: msg.key.id, participant: receiptJid, fromMe: false },
          text: state.emojis[Math.floor(Math.random() * state.emojis.length)],
        },
      }, { statusJidList: [sender, selfJid] });
    } catch (error) {
      logger.error({ err: error }, "gagal menyukai status");
    }
  }

  const locale = messages[state.language] || messages.id;
  const name = msg.pushName || "WhatsApp";
  const caption = content.imageMessage?.caption || content.videoMessage?.caption || content.ptvMessage?.caption || content.extendedTextMessage?.text || content.conversation || "";
  const mediaType = content.imageMessage ? "image" : content.videoMessage || content.ptvMessage ? "video" : content.audioMessage ? "audio" : null;
  let bufferPromise;
  const story = {
    ts: Number(msg.messageTimestamp) * 1000 || Date.now(),
    number,
    name,
    kind: mediaType || "text",
    text: caption,
    mime: content.imageMessage?.mimetype || content.videoMessage?.mimetype || content.ptvMessage?.mimetype || content.audioMessage?.mimetype,
    ptt: !!content.audioMessage?.ptt,
    getBuffer: () => (bufferPromise ||= downloadMediaMessage(
      msg,
      "buffer",
      {},
      { logger: pino({ level: "fatal" }), reuploadRequest: sock.updateMediaMessage },
    ).then(Buffer.from)),
  };
  if (!state.downloadMediaStatus || !mediaType) {
    if (state.autoReadStatus) {
      await sock.sendMessage(selfJid, { text: `${locale.viewed(name, number)}${caption ? `\n\n${caption}` : ""}` });
    }
    return story;
  }

  try {
    const buffer = await story.getBuffer();
    if (mediaType === "audio") {
      await sock.sendMessage(selfJid, { text: `${locale.media(name, number)}${caption ? `\n\n${caption}` : ""}` });
      await sock.sendMessage(selfJid, { audio: Buffer.from(buffer), mimetype: story.mime || "audio/ogg; codecs=opus", ptt: false });
    } else {
      await sock.sendMessage(selfJid, { [mediaType]: Buffer.from(buffer), caption: `${locale.media(name, number)}${caption ? `\n\n${caption}` : ""}` });
    }
  } catch {
    await sock.sendMessage(selfJid, {
      text: `${locale.failed}${caption ? `\n\n${caption}` : ""}`,
    });
  }
  return story;
}

export { messages as autoStoryMessages };
