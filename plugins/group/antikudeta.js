/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import config from "../../config.js";
import { getDatabase } from "../../src/lib/data/database.js";
import { resolveAnyLidToJid } from "../../src/lib/core/lid.js";

const pluginConfig = {
  name: "antikudeta",
  alias: ["antidemote", "kudeta"],
  category: "group",
  description:
    "Proteksi anti-kudeta grup: pelaku un-admin langsung diturunkan, peringatan 2x otomatis kick",
  usage: ".antikudeta <on|off|reset>",
  example: ".antikudeta on",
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

const normNum = (j) =>
  String(j || "")
    .split("@")[0]
    .split(":")[0]
    .replace(/[^0-9]/g, "");

export async function handleAntiKudeta(event, sock, db) {
  try {
    if (!event || event.action !== "demote" || !event.id?.endsWith("@g.us")) {
      return false;
    }

    const groupId = event.id;
    const groupData = db.getGroup(groupId) || {};
    if (groupData.antikudeta !== "on") return false;

    const actorRaw = event.author;
    if (!actorRaw) return false;

    const meta = await sock.groupMetadata(groupId).catch(() => null);
    if (!meta) return false;

    const participants = meta.participants || [];
    const me = sock.authState?.creds?.me || sock.user || {};
    const botIds = new Set(
      [normNum(me.id), normNum(me.lid), normNum(sock.user?.id), normNum(sock.user?.lid)].filter(Boolean)
    );

    const botPart = participants.find(
      (p) =>
        botIds.has(normNum(p.id)) ||
        botIds.has(normNum(p.lid)) ||
        botIds.has(normNum(p.jid)) ||
        botIds.has(normNum(p.phoneNumber))
    );
    if (!botPart || !["admin", "superadmin"].includes(botPart.admin)) return false;

    const rawActorLid = String(actorRaw).endsWith("@lid")
      ? String(actorRaw)
      : `${normNum(actorRaw)}@lid`;
    const actorPart = participants.find(
      (p) =>
        p.id === actorRaw ||
        p.id === rawActorLid ||
        p.lid === rawActorLid ||
        normNum(p.id) === normNum(actorRaw) ||
        normNum(p.lid) === normNum(actorRaw)
    );
    const validPn = (j) => {
      if (!j || String(j).endsWith("@lid")) return "";
      const n = normNum(j);
      return n && n.length <= 14 ? `${n}@s.whatsapp.net` : "";
    };
    let actorResolved =
      validPn(actorPart?.phoneNumber) ||
      validPn(actorPart?.jid) ||
      validPn(actorPart?.id) ||
      validPn(resolveAnyLidToJid(actorRaw, participants)) ||
      "";
    if (!actorResolved) {
      try {
        const mapped = await sock.signalRepository?.lidMapping?.getPNForLID?.(rawActorLid);
        if (mapped) actorResolved = validPn(mapped);
      } catch {}
    }
    // Jika PN tidak tersedia, pertahankan @lid asli agar WhatsApp me-mention nama asli user (bukan @192729292)
    const mentionJid = actorResolved || actorRaw;
    const actorNum = normNum(mentionJid) || normNum(actorRaw);

    // Abaikan jika pelaku adalah bot sendiri, pemilik grup, atau owner bot
    if (botIds.has(actorNum) || botIds.has(normNum(actorRaw))) return false;
    if (meta.owner && (normNum(meta.owner) === actorNum || normNum(meta.owner) === normNum(actorRaw))) {
      return false;
    }
    if (config.isOwner?.(actorResolved) || config.isOwner?.(actorRaw)) return false;

    const victims = (event.participants || [])
      .map((p) => (typeof p === "object" && p !== null ? p.id || p.jid : p))
      .filter((v) => v && normNum(v) !== actorNum && normNum(v) !== normNum(actorRaw));

    if (!victims.length) return false;

    // 1. Turunkan jabatan admin pelaku & kembalikan jabatan korban
    try {
      await sock.groupParticipantsUpdate(groupId, [actorRaw], "demote");
    } catch {}
    for (const v of victims) {
      if (!botIds.has(normNum(v))) {
        await sock.groupParticipantsUpdate(groupId, [v], "promote").catch(() => {});
      }
    }

    // 2. Hitung peringatan (maks 2x -> kick)
    const warns = { ...(groupData.kudetaWarns || {}) };
    const nextWarn = (Number(warns[actorNum]) || 0) + 1;

    if (nextWarn >= 2) {
      delete warns[actorNum];
      db.setGroup(groupId, { kudetaWarns: warns });

      await sock.sendMessage(groupId, {
        text:
          `╭─❖「 🚫 *ANTI KUDETA — KICK (2/2)* 」\n` +
          `│ 👤 Pelaku  : @${actorNum}\n` +
          `│ ⚠️ Status  : Melanggar *2/2* (Un-Admin)\n` +
          `│ 🔨 Tindakan: Jabatan dicabut & langsung dikeluarkan!\n` +
          `╰─────────────────────❖`,
        mentions: [mentionJid],
      });

      await sock.groupParticipantsUpdate(groupId, [actorRaw], "remove").catch(() => {});
    } else {
      warns[actorNum] = nextWarn;
      db.setGroup(groupId, { kudetaWarns: warns });

      await sock.sendMessage(groupId, {
        text:
          `╭─❖「 🛡️ *ANTI KUDETA — PERINGATAN (${nextWarn}/2)* 」\n` +
          `│ 👤 Pelaku  : @${actorNum}\n` +
          `│ ⚠️ Aksi    : Terdeteksi melakukan un-admin member\n` +
          `│ 🔻 Sanksi  : Jabatan admin pelaku langsung dicabut!\n` +
          `│ 📌 Info    : *1x lagi* melanggar akan otomatis di-kick!\n` +
          `╰─────────────────────❖`,
        mentions: [mentionJid],
      });
    }

    return true;
  } catch (err) {
    console.error("[AntiKudeta]", err?.message || err);
    return false;
  }
}

async function handler(m) {
  const db = getDatabase();
  const groupData = db.getGroup(m.chat) || {};
  const sub = String(m.args?.[0] || "").toLowerCase();

  if (sub === "on") {
    db.setGroup(m.chat, { antikudeta: "on" });
    return m.reply(
      `🛡️ *ANTI KUDETA AKTIF*\n\n` +
        `> Admin yang melakukan un-admin akan langsung diturunkan jabatannya.\n` +
        `> Peringatan: *0/2* — melanggar *2x* otomatis di-kick!`
    );
  }

  if (sub === "off") {
    db.setGroup(m.chat, { antikudeta: "off" });
    return m.reply(`🛡️ *ANTI KUDETA NONAKTIF* di grup ini.`);
  }

  if (sub === "reset") {
    db.setGroup(m.chat, { kudetaWarns: {} });
    return m.reply(`🔄 Semua catatan peringatan *Anti Kudeta* di grup ini sudah direset ke 0/2.`);
  }

  const status = groupData.antikudeta === "on" ? "🟢 AKTIF" : "🔴 NONAKTIF";
  return m.reply(
    `╭─❖「 🛡️ *ANTI KUDETA GRUP* 」\n` +
      `│ Status : *${status}*\n` +
      `│ Aturan : Un-admin → langsung turun jabatan\n` +
      `│ Batas  : Peringatan *2/2* → langsung kick\n` +
      `├───〔 *PERINTAH* 〕\n` +
      `│ • \`${m.prefix}antikudeta on\`\n` +
      `│ • \`${m.prefix}antikudeta off\`\n` +
      `│ • \`${m.prefix}antikudeta reset\`\n` +
      `╰─────────────────────❖`
  );
}

export { pluginConfig as config, handler };
