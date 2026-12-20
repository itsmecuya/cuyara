/**
———–·「 Information 」·–———
✧ bot name: github.com/itsme-cuya
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

/**
 * rich-fix.js — memastikan kartu rich (HTML / AI rich / tabel / kode) langsung tampil di HP penerima.
 *
 * Masalah: WhatsApp menahan pesan richResponseMessage yang baru diterima sampai penerima menekan "Unduh",
 * sehingga di HP penerima kartu terlihat tidak muncul (meski di HP pengirim tampil).
 *
 * Solusi (dipasang sekali di sock.relayMessage, berlaku untuk semua plugins/rich/*, builder AIRich, sendAIRich, dll):
 *  1. Pesan rich diberi messageId sendiri bila belum ada (dibutuhkan untuk edit).
 *  2. JSON di unifiedResponse di-escape ke \uXXXX supaya aman dibaca parser klien WhatsApp.
 *  3. Setelah terkirim, pesan yang sama langsung di-edit otomatis (protocolMessage tipe 14 di dalam
 *     botForwardedMessage) sehingga klien menganggapnya sudah terunduh dan langsung dirender.
 *
 * Matikan: global.richAutoRender = false
 */
import { randomBytes } from "crypto";
import * as baileysLib from "@rexxhayanasi/elaina-baileys";

const EDIT_DELAY_MS = 250;

function newId(sock) {
  try {
    if (typeof baileysLib.generateMessageIDV2 === "function") {
      return baileysLib.generateMessageIDV2(sock?.user?.id);
    }
    if (typeof baileysLib.generateMessageID === "function") {
      return baileysLib.generateMessageID();
    }
  } catch {}
  return "3EB0" + randomBytes(14).toString("hex").toUpperCase();
}

const escapeNonAscii = (s) =>
  s.replace(/[\u007f-\uffff]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));

function richOf(message) {
  const r = message?.botForwardedMessage?.message?.richResponseMessage;
  if (!r?.unifiedResponse) return null;
  const d = r.unifiedResponse.data;
  return d && d.length ? r : null;
}

function editTargetOf(message) {
  const p = message?.botForwardedMessage?.message?.protocolMessage;
  return p?.key?.id || null;
}

// Data bisa berupa base64 dari JSON (kartu HTML / AIRich) atau JSON mentah (sendRichResponse)
function escapeUnified(rich) {
  try {
    const u = rich.unifiedResponse;
    let d = u.data;
    if (Buffer.isBuffer(d) || d instanceof Uint8Array) {
      d = Buffer.from(d).toString("utf8");
    }
    if (typeof d !== "string") return;
    const asRaw = d.trimStart().startsWith("{");
    const text = asRaw ? d : Buffer.from(d, "base64").toString("utf8");
    if (!text.trimStart().startsWith("{")) return;
    const escaped = escapeNonAscii(JSON.stringify(JSON.parse(text)));
    u.data = asRaw ? escaped : Buffer.from(escaped).toString("base64");
  } catch (e) {
    console.log("[RICHFIX] gagal escape data rich:", e.message);
  }
}

function buildEdit(jid, id, message) {
  return {
    botForwardedMessage: {
      message: {
        protocolMessage: {
          key: { remoteJid: jid, fromMe: true, id },
          type: 14,
          editedMessage: message,
        },
      },
    },
  };
}

const enabled = () => global.richAutoRender !== false;

export function installRichFix(sock) {
  if (!sock || sock.__richFix || typeof sock.relayMessage !== "function") return sock;
  sock.__richFix = true;
  const orig = sock.relayMessage.bind(sock);
  const pending = new Map();

  sock.relayMessage = async function relayMessage(jid, message, opts = {}) {
    const target = editTargetOf(message);
    if (target && pending.has(target)) {
      clearTimeout(pending.get(target));
      pending.delete(target);
    }

    const rich = enabled() ? richOf(message) : null;
    if (rich) {
      escapeUnified(rich);
      if (!opts?.messageId) {
        opts = { ...(opts || {}), messageId: newId(sock) };
      }
    }

    const res = await orig(jid, message, opts);

    try {
      if (rich) {
        const id = opts.messageId || (typeof res === "string" ? res : null);
        if (id && !pending.has(id)) {
          const t = setTimeout(() => {
            pending.delete(id);
            orig(jid, buildEdit(jid, id, message), { messageId: newId(sock) }).catch((err) =>
              console.log("[RICHFIX] edit otomatis gagal:", err?.message || err),
            );
          }, EDIT_DELAY_MS);
          t.unref?.();
          pending.set(id, t);
          if (pending.size > 200) pending.delete(pending.keys().next().value);
        }
      }
    } catch (err) {
      console.log("[RICHFIX]", err.message);
    }
    return res;
  };
  return sock;
}

export default { installRichFix };
