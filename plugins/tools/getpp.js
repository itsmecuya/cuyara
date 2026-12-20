/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { ElysiaRuntime } from "../../src/lib/system/bridge.js";
import { resolveAnyLidToJid } from "../../src/lib/core/lid.js";

const toPN = ElysiaRuntime.toPN;

const pluginConfig = {
  name: "getpp",
  alias: ["pp", "profilepic", "avatar"],
  category: "tools",
  description: "Mengambil foto profil WhatsApp target (mention/reply/nomor)",
  usage: ".getpp @user1 @user2 ...",
  example: ".getpp @user",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 0,
  isEnabled: true,
};

const MAX = 10;
const normNum = (jid) =>
  String(jid || "")
    .split("@")[0]
    .split(":")[0]
    .replace(/[^0-9]/g, "");

async function resolveTargetJid(sock, jid, participants = []) {
  const rawLid = String(jid || "").endsWith("@lid")
    ? String(jid)
    : `${normNum(jid)}@lid`;
  const validPn = (cand) => {
    if (!cand || String(cand).endsWith("@lid")) return "";
    const n = normNum(cand);
    return n && n.length <= 14 ? `${n}@s.whatsapp.net` : "";
  };

  const part = participants.find(
    (p) =>
      p.id === jid ||
      p.id === rawLid ||
      p.lid === rawLid ||
      normNum(p.id) === normNum(jid) ||
      normNum(p.lid) === normNum(jid)
  );

  let out =
    validPn(part?.phoneNumber) ||
    validPn(part?.jid) ||
    validPn(part?.id) ||
    validPn(resolveAnyLidToJid(jid, participants)) ||
    "";

  if (!out) {
    try {
      const mapped = await sock.signalRepository?.lidMapping?.getPNForLID?.(rawLid);
      if (mapped) out = validPn(mapped);
    } catch {}
  }
  if (!out) {
    try {
      const pn = await toPN?.(sock, jid);
      if (pn) out = validPn(pn);
    } catch {}
  }

  // Pertahankan @lid asli jika PN belum terpetakan agar mention tetap menampilkan nama user asli
  return out || (String(jid || "").endsWith("@lid") ? String(jid) : rawLid);
}

async function fetchPP(sock, rawJid, resolvedJid) {
  const rawFn = sock._rawProfilePictureUrl || sock.profilePictureUrl.bind(sock);
  const tries = [...new Set([resolvedJid, rawJid].filter(Boolean))];
  for (const j of tries) {
    for (const type of ["image", "preview"]) {
      try {
        const url = await rawFn(j, type);
        if (!url || /pp%20kosong|ejy4ky|Mek743AGot|default/i.test(url)) continue;
        const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
        if (!res.ok) continue;
        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.length > 500) return buf;
      } catch {}
    }
  }
  return null;
}

async function handler(m, { sock, reply }) {
  const chat = m.chat;
  let participants = m.groupMetadata?.participants || [];
  if (m.isGroup && !participants.length) {
    try {
      const meta = await sock.groupMetadata(chat);
      participants = meta?.participants || [];
    } catch {}
  }

  let targets = [...(m.mentionedJid || [])];
  if (!targets.length && m.quoted?.sender) targets.push(m.quoted.sender);
  if (!targets.length && m.args?.[0]) {
    let n = String(m.args[0]).replace(/[^0-9]/g, "");
    if (n.startsWith("0")) n = "62" + n.slice(1);
    if (n.length >= 8) targets.push(`${n}@s.whatsapp.net`);
  }
  if (!targets.length) targets.push(m.sender);
  targets = [...new Set(targets)];

  const over = targets.length > MAX;
  if (over) targets = targets.slice(0, MAX);

  const results = await Promise.all(
    targets.map(async (rawJid) => {
      const jid = await resolveTargetJid(sock, rawJid, participants);
      const buf = await fetchPP(sock, rawJid, jid);
      return { jid, rawJid, buf };
    })
  );

  const ok = results.filter((r) => r.buf);
  const fail = results.filter((r) => !r.buf);

  if (!ok.length) {
    return reply(
      `❌ Tidak ada foto profil yang bisa diambil (kosong atau disembunyikan):\n${fail.map((f) => "• @" + normNum(f.jid)).join("\n")}`,
      { mentions: fail.map((f) => f.jid) }
    );
  }

  const cap = (r) => `Foto profil @${normNum(r.jid)}`;
  const mentions = ok.map((r) => r.jid);

  if (ok.length === 1) {
    await sock.sendMessage(
      chat,
      { image: ok[0].buf, caption: cap(ok[0]), mentions },
      { quoted: m }
    );
  } else {
    try {
      await sock.sendMessage(
        chat,
        {
          album: ok.map((r) => ({
            image: r.buf,
            caption: cap(r),
            mentions: [r.jid],
          })),
        },
        { quoted: m }
      );
    } catch {
      for (const r of ok) {
        await sock
          .sendMessage(
            chat,
            { image: r.buf, caption: cap(r), mentions: [r.jid] },
            { quoted: m }
          )
          .catch(() => {});
      }
    }
  }

  const notes = [];
  if (fail.length)
    notes.push(
      `⚠️ Tanpa foto / disembunyikan: ${fail.map((f) => "@" + normNum(f.jid)).join(", ")}`
    );
  if (over) notes.push(`ℹ️ Maksimal ${MAX} orang sekali ambil.`);
  if (notes.length) {
    await sock.sendMessage(
      chat,
      { text: notes.join("\n"), mentions: fail.map((f) => f.jid) },
      { quoted: m }
    );
  }
}

export { pluginConfig as config, handler };
