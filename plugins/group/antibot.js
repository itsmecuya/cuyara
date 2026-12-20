/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { getDatabase } from "../../src/lib/data/database.js";
import {
  findParticipantByNumber,
  getParticipantJid,
  resolveAnyLidToJid,
  isLid,
  isLidConverted,
  decodeAndNormalize,
} from "../../src/lib/core/lid.js";
import config from "../../config.js";

const pluginConfig = {
  name: ["antibot", "botdetect"],
  alias: [],
  category: "group",
  description: "Deteksi dan kick bot WhatsApp (baileys) dari grup",
  usage: ".antibot <on/off>",
  example: ".antibot on",
  isOwner: false,
  isPremium: false,
  isGroup: true,
  isPrivate: false,
  isAdmin: true,
  isBotAdmin: true,
  cooldown: 5,
  energi: 0,
  isEnabled: true,
};

function gpMsg(key, replacements = {}) {
  const defaults = {
    antibot: "🤖 *AntiBot* — @%user% terdeteksi sebagai bot dan di-kick.",
  };
  let text = config.groupProtection?.[key] || defaults[key] || "";
  for (const [k, v] of Object.entries(replacements)) {
    text = text.replace(new RegExp(`%${k}%`, "g"), v);
  }
  return text;
}

function extractMessageId(m) {
  return String(m?.key?.id || m?.id || "").trim();
}

function extractSenderDevice(m) {
  const participant = String(m?.key?.participant || "");
  const match = participant.match(/:(\d+)@/);
  if (!match) return null;
  const value = Number.parseInt(match[1], 10);
  return Number.isNaN(value) ? null : value;
}

function isUnknownPushName(pushName) {
  const value = String(pushName || "")
    .trim()
    .toLowerCase();
  return !value || ["unknown", "undefined", "null"].includes(value);
}

// Tipe pesan balasan tombol/list yang dikirim MANUSIA saat menekan menu bot
const HUMAN_BUTTON_RESPONSE_TYPES = [
  "buttonsResponseMessage",
  "templateButtonReplyMessage",
  "listResponseMessage",
  "interactiveResponseMessage",
];

function analyzeBotMessage(m) {
  const messageId = extractMessageId(m);
  if (!messageId) {
    return { isBot: false, score: 0, reasons: [], confidence: "low" };
  }

  if (
    messageId.startsWith("WAMID.") ||
    messageId.startsWith("false_") ||
    messageId.startsWith("true_")
  ) {
    return { isBot: false, score: 0, reasons: [], confidence: "low" };
  }

  // Jangan pernah deteksi klik tombol/list menu dari user manusia sebagai bot!
  const msg = m?.message || {};
  const actualMsg =
    msg.ephemeralMessage?.message ||
    msg.viewOnceMessage?.message ||
    msg.viewOnceMessageV2?.message ||
    msg;

  if (
    m?.isButtonReply ||
    HUMAN_BUTTON_RESPONSE_TYPES.includes(m?.type) ||
    HUMAN_BUTTON_RESPONSE_TYPES.includes(m?.mtype) ||
    HUMAN_BUTTON_RESPONSE_TYPES.some((t) => Boolean(actualMsg?.[t] || msg?.[t]))
  ) {
    return { isBot: false, score: 0, reasons: ["human-button-click"], confidence: "low" };
  }

  let score = 0;
  const reasons = [];
  const idUpper = messageId.toUpperCase();

  if (idUpper.startsWith("BAE5")) {
    score += 5;
    reasons.push("id-BAE5");
  } else if (idUpper.startsWith("3EB0") && idUpper.length === 22) {
    score += 4;
    reasons.push("id-3EB0");
  } else if (idUpper.startsWith("B24E")) {
    score += 5;
    reasons.push("id-B24E");
  } else if (idUpper.startsWith("94DD")) {
    score += 5;
    reasons.push("id-94DD");
  } else if (idUpper.startsWith("B1E")) {
    score += 5;
    reasons.push("id-B1E");
  } else if (/^[A-F0-9]{28,40}$/i.test(messageId)) {
    score += 2;
    reasons.push("id-upper-hex");
  } else if (messageId.length === 16) {
    score += 3;
    reasons.push("id-length-16");
  } else if (messageId.length < 20 && !messageId.includes("-")) {
    score += 2;
    reasons.push("id-length-suspicious");
  }

  if (
    /[a-z]/.test(messageId) &&
    !messageId.startsWith("3EB0") &&
    !messageId.includes("-")
  ) {
    score += 4;
    reasons.push("id-lowercase-signature");
  }

  const len = messageId.length;
  if (
    len !== 16 &&
    len !== 20 &&
    len !== 22 &&
    len !== 32 &&
    !messageId.includes("-")
  ) {
    score += 3;
    reasons.push("id-length-unusual");
  }

  if (m?.isBaileys === true) {
    score += 5;
    reasons.push("flag-isBaileys");
  }

  const textMsg =
    m?.text ||
    actualMsg?.conversation ||
    actualMsg?.extendedTextMessage?.text ||
    "";
  const contextInfo =
    actualMsg?.extendedTextMessage?.contextInfo ||
    actualMsg?.imageMessage?.contextInfo ||
    actualMsg?.videoMessage?.contextInfo ||
    {};

  if (contextInfo.externalAdReply) {
    score += 6;
    reasons.push("custom-ad-reply");
  }

  if (contextInfo.isForwarded && contextInfo.forwardingScore > 100) {
    score += 3;
    reasons.push("fake-forward-score");
  }

  if (/[\u200B-\u200D\uFEFF]/.test(textMsg)) {
    score += 3;
    reasons.push("invisible-characters");
  }

  // Hanya deteksi pesan keluar khas bot (BUKAN response klik tombol manusia)
  const botMessageTypes = [
    "buttonsMessage",
    "templateMessage",
    "listMessage",
    "interactiveMessage",
  ];

  for (const type of botMessageTypes) {
    if (actualMsg[type]) {
      score += 6;
      reasons.push(`message-type-${type}`);
      break;
    }
  }

  if (msg.deviceSentMessage) {
    score += 1;
    reasons.push("message-deviceSent");
    if (msg.deviceSentMessage?.message) {
      score += 1;
      reasons.push("message-deviceWrapper");
    }
  }

  const senderDevice = extractSenderDevice(m);
  if (Number.isInteger(senderDevice) && senderDevice > 20) {
    score += 2;
    reasons.push("participant-highDevice");
  }

  const lowerPushName = String(m?.pushName || "").toLowerCase();
  if (isUnknownPushName(m?.pushName)) {
    score += 1;
    reasons.push("pushname-unknown");
  } else if (/(bot|system|admin|owner|host|panel)/i.test(lowerPushName)) {
    score += 2;
    reasons.push("pushname-suspicious");
  }

  const confidence = score >= 6 ? "high" : score >= 4 ? "medium" : "low";
  return {
    isBot: score >= 5,
    score,
    reasons,
    confidence,
    messageId,
    senderDevice,
  };
}

function resolveDisplayJid(m, targetParticipant, participants = []) {
  const candidates = [
    targetParticipant?.phoneNumber,
    targetParticipant?.jid,
    m?.key?.participantAlt,
    m?.sender,
    targetParticipant?.id,
  ].filter(Boolean);

  for (const c of candidates) {
    const norm = decodeAndNormalize(String(c));
    if (norm && norm.endsWith("@s.whatsapp.net") && !isLid(norm) && !isLidConverted(norm)) {
      return norm;
    }
  }

  const resolved = resolveAnyLidToJid(m?.sender || targetParticipant?.id || "", participants);
  if (resolved && !isLid(resolved) && !isLidConverted(resolved)) {
    return decodeAndNormalize(resolved);
  }
  return targetParticipant ? getParticipantJid(targetParticipant) : m?.sender || "";
}

function handler(m) {
  const db = getDatabase();
  const args = m.args[0]?.toLowerCase();
  const groupData = db.getGroup(m.chat) || {};
  const current = groupData.antibot || false;

  if (!args || args === "status") {
    return m.reply(
      `🤖 *AntiBot*\n\n` +
        `> Status: ${current ? "✅ Aktif" : "❌ Nonaktif"}\n\n` +
        `> Deteksi: *Smart Heuristic*\n\n` +
        `> \`.antibot on/off\``,
    );
  }

  if (args === "on") {
    db.setGroup(m.chat, { ...groupData, antibot: true });
    db.save();
    m.react("✅");
    return m.reply(`✅ *AntiBot diaktifkan*`);
  }

  if (args === "off") {
    db.setGroup(m.chat, { ...groupData, antibot: false });
    db.save();
    m.react("❌");
    return m.reply(`❌ *AntiBot dinonaktifkan*`);
  }

  return m.reply(`❌ Gunakan \`.antibot on\` atau \`.antibot off\``);
}

function isBotMessage(m) {
  const result = analyzeBotMessage(m);
  return {
    isBot: result.isBot,
    reason: result.reasons[0] || null,
    score: result.score,
    reasons: result.reasons,
    confidence: result.confidence,
  };
}

async function detectBot(m, sock) {
  if (!m.isGroup) return false;
  if (m.fromMe || m.isOwner || m.isPartner) return false;

  const db = getDatabase();
  const groupData = db.getGroup(m.chat);
  if (!groupData?.antibot) return false;

  const result = isBotMessage(m);
  if (!result.isBot) return false;

  const botJid = m.sender;
  if (!botJid) return false;

  const groupMeta = m.groupMetadata;
  if (!groupMeta) return false;

  const myNumber = sock.user?.id?.split(":")[0] || sock.user?.id?.split("@")[0];
  const myJid = myNumber + "@s.whatsapp.net";
  if (botJid === myJid) return false;

  const participants = groupMeta.participants || [];
  const botParticipant = findParticipantByNumber(participants, myJid);
  if (!botParticipant?.admin) return false;

  const targetParticipant = findParticipantByNumber(participants, botJid);
  if (targetParticipant?.admin) return false;

  const targetJidToKick = targetParticipant
    ? targetParticipant.id || getParticipantJid(targetParticipant)
    : botJid;

  const mentionJid = resolveDisplayJid(m, targetParticipant, participants);
  const mentionUser = String(mentionJid || botJid).split("@")[0].split(":")[0];

  try {
    try {
      await sock.sendMessage(m.chat, { delete: m.key });
    } catch {
      await sock.sendMessage(m.chat, {
        delete: {
          remoteJid: m.chat,
          fromMe: false,
          id: m.key?.id || m.id,
          participant: m.key?.participant || m.sender,
        },
      });
    }
    await sock.groupParticipantsUpdate(m.chat, [targetJidToKick], "remove");

    await sock.sendMessage(m.chat, {
      text: gpMsg("antibot", { user: mentionUser }),
      mentions: [mentionJid || targetJidToKick],
    });

    return true;
  } catch {
    return false;
  }
}

export { pluginConfig as config, handler, detectBot, isBotMessage };
