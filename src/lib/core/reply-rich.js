/**
———–·「 Information 」·–———
✧ bot name: github.com/itsme-cuya
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */

import fs from "fs";
import path from "path";
import * as baileysLib from "@rexxhayanasi/elaina-baileys";
import { randomUUID, randomBytes } from "crypto";
import config from "../../../config.js";
import { _rcEnabled, rememberButtons, safeJson } from "./serialize.js";
import { installRichFix } from "./rich-fix.js";

const _rcCfg = () => ({
  url: config.info?.website || "https://github.com/itsme-cuya",
  title: config.bot?.name || "CUYARA Assistant",
  description: `Created by ${config.owner?.name || config.bot?.developer || "@ITSME.CUYA"}`,
  image: config.thumbUrl?.small || config.thumbUrl?.reply || config.thumbUrl?.quoted || "",
});

let _rcThumb = null;
let _rcThumbSrc = "";
let _rcLoading = null;

async function _rcLoadThumb(src) {
  try {
    let buf;
    if (/^https?:\/\//i.test(src)) {
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), 8000);
      const res = await fetch(src, { signal: ctl.signal }).finally(() => clearTimeout(t));
      if (!res.ok) throw new Error("HTTP " + res.status);
      buf = Buffer.from(await res.arrayBuffer());
    } else {
      buf = fs.readFileSync(path.resolve(src));
    }
    const { default: sharp } = await import("sharp");
    _rcThumb = await sharp(buf).resize(300, 300, { fit: "cover" }).jpeg({ quality: 70 }).toBuffer();
  } catch (e) {
    console.error("[replycard] gagal memuat gambar, kartu tanpa foto:", e.message);
    _rcThumb = null;
  }
}

export function preloadReplyCard() {
  const src = _rcCfg().image || "";
  if (src === _rcThumbSrc && (_rcLoading || !src)) return _rcLoading;
  _rcThumbSrc = src;
  if (!src) {
    _rcThumb = null;
    return null;
  }
  _rcLoading = _rcLoadThumb(src);
  return _rcLoading;
}

export function buildReplyCard(
  text,
  { quoted, mentions, contextInfo, title, description, url, thumbnail } = {},
) {
  preloadReplyCard();
  const c = _rcCfg();
  const link = url || c.url;
  const ctx = { ...(contextInfo || {}) };
  delete ctx.previewThumbnail;
  delete ctx.externalAdReply;
  if (mentions?.length) ctx.mentionedJid = mentions;
  const qKey = quoted?.key || quoted?.raw?.key;
  const qMsg = quoted?.message || quoted?.raw?.message;
  if (qKey?.id && qMsg) {
    ctx.stanzaId = qKey.id;
    ctx.participant = qKey.participant || quoted?.sender || qKey.remoteJid;
    ctx.quotedMessage = qMsg;
  }
  const thumb = Buffer.isBuffer(thumbnail) ? thumbnail : _rcThumb;
  return {
    extendedTextMessage: {
      text: `${link}\n\n${text}`,
      matchedText: link,
      description: description ?? c.description,
      title: title || c.title,
      previewType: 0,
      ...(thumb ? { jpegThumbnail: thumb } : {}),
      inviteLinkGroupTypeV2: 0,
      ...(Object.keys(ctx).length ? { contextInfo: ctx } : {}),
    },
  };
}

const _CARD_KEYS = new Set([
  "text",
  "mentions",
  "contextInfo",
  "edit",
  "ai",
  "viewOnce",
  "linkPreview",
  "footer",
]);

export function replyCardFor(sock, jid, content, options) {
  if (!_rcEnabled()) return null;
  if (!content || typeof content.text !== "string" || !content.text.trim()) return null;
  if (typeof sock.relayMessage !== "function") return null;
  const j = String(jid || "");
  if (j.endsWith("@newsletter") || j === "status@broadcast") return null;
  if (Object.keys(content).some((k) => !_CARD_KEYS.has(k) && content[k] !== undefined)) return null;
  if (content.footer && typeof content.footer !== "string") return null;

  const ctx = content.contextInfo ? { ...content.contextInfo } : undefined;
  const ad = ctx?.externalAdReply;
  if (ctx) delete ctx.externalAdReply;

  return {
    quoted: options?.quoted?.key ? options.quoted : undefined,
    mentions: content.mentions,
    contextInfo: ctx && Object.keys(ctx).length ? ctx : undefined,
    title: ad?.title,
    description: ad?.body,
    sourceUrl: ad?.sourceUrl,
    thumbnail: Buffer.isBuffer(ad?.thumbnail) ? ad.thumbnail : undefined,
    footer: typeof content.footer === "string" ? content.footer : undefined,
    edit: content.edit,
  };
}

export function sendReplyCard(sock, jid, text, opts = {}) {
  const bodyText = opts.footer ? `${text ?? ""}\n\n${opts.footer}` : String(text ?? "");
  const card = buildReplyCard(bodyText, {
    quoted: opts.quoted,
    mentions: opts.mentions,
    contextInfo: opts.contextInfo,
    title: opts.title,
    description: opts.description,
    url: opts.sourceUrl,
    thumbnail: opts.thumbnail,
  });

  if (opts.edit) {
    const editKey = opts.edit?.key || opts.edit;
    const edit = () =>
      sock
        .relayMessage(
          jid,
          {
            protocolMessage: {
              key: editKey,
              type: 14,
              editedMessage: card,
              timestampMs: Date.now(),
            },
          },
          { additionalAttributes: { edit: "1" } },
        )
        .then(() => ({ key: editKey, message: card }));
    const plain = () =>
      sock
        .relayMessage(
          jid,
          {
            protocolMessage: {
              key: editKey,
              type: 14,
              editedMessage: { conversation: String(text ?? "") },
              timestampMs: Date.now(),
            },
          },
          { additionalAttributes: { edit: "1" } },
        )
        .then(() => ({ key: editKey, message: { conversation: String(text ?? "") } }));
    const run = () =>
      edit().catch((e) => {
        console.error("[replycard] edit kartu gagal, edit teks biasa:", e?.message || e);
        return plain();
      });
    return sock.enqueueSend ? sock.enqueueSend(jid, run) : run();
  }

  const messageId =
    baileysLib.generateMessageIDV2?.(sock.user?.id) ||
    baileysLib.generateMessageID?.() ||
    "3EB0" + randomBytes(14).toString("hex").toUpperCase();
  const done = () => ({ key: { remoteJid: jid, fromMe: true, id: messageId }, message: card });
  const send = () => sock.relayMessage(jid, card, { messageId });
  return sock.enqueueSend ? sock.enqueueSend(jid, send).then(done) : send().then(done);
}

const KEYWORDS = new Set([
  "break", "case", "catch", "continue", "debugger", "default", "delete", "do",
  "else", "finally", "for", "function", "if", "in", "instanceof", "new",
  "return", "switch", "this", "throw", "try", "typeof", "var", "void",
  "while", "with", "true", "false", "null", "undefined", "NaN", "Infinity",
  "class", "const", "let", "super", "extends", "export", "import", "yield",
  "static", "constructor", "of", "async", "await", "get", "set", "implements",
  "interface", "package", "private", "protected", "public", "enum", "throws",
  "transient",
]);
const HIGHLIGHT = { DEFAULT: 0, KEYWORD: 1, METHOD: 2, STR: 3, NUMBER: 5 };

export function tokenizeCode(src = "") {
  const tokens = [];
  const len = src.length;
  let i = 0;
  const push = (content, type) => {
    const last = tokens[tokens.length - 1];
    if (type === "DEFAULT" && last?.type === "DEFAULT") last.content += content;
    else tokens.push({ content, type });
  };

  while (i < len) {
    const ch = src[i];
    if (/\s/.test(ch)) {
      const s = i;
      while (i < len && /\s/.test(src[i])) i++;
      push(src.slice(s, i), "DEFAULT");
    } else if (ch === '"' || ch === "'" || ch === "`") {
      const s = i++;
      while (i < len && src[i] !== ch) {
        if (src[i] === "\\") i++;
        i++;
      }
      i++;
      push(src.slice(s, i), "STR");
    } else if (/[0-9]/.test(ch)) {
      const s = i;
      while (i < len && /[0-9.]/.test(src[i])) i++;
      push(src.slice(s, i), "NUMBER");
    } else if (/[a-zA-Z_$]/.test(ch)) {
      const s = i;
      while (i < len && /[a-zA-Z0-9_$]/.test(src[i])) i++;
      const word = src.slice(s, i);
      if (KEYWORDS.has(word)) {
        push(word, "KEYWORD");
        continue;
      }
      let j = i;
      while (j < len && /\s/.test(src[j])) j++;
      push(word, src[j] === "(" ? "METHOD" : "DEFAULT");
    } else {
      push(ch, "DEFAULT");
      i++;
    }
  }
  return tokens;
}

const asSource = (src) => {
  if (Buffer.isBuffer(src)) return src;
  if (src && typeof src === "object" && src.url) return src;
  return { url: String(src) };
};

const uploadMedia = async (sock, type, src, extra = {}) => {
  return baileysLib.prepareWAMessageMedia(
    { [type]: asSource(src), ...extra },
    { upload: sock.waUploadToServer },
  );
};

const J = (o) => JSON.stringify(o);

function normalizeSections(b) {
  const sections = b.sections || [
    { title: b.sectionTitle || b.title || "Menu", rows: b.rows || [] },
  ];
  return sections.map((s) => ({
    title: s.title || "",
    ...(s.highlight_label || s.highlight
      ? { highlight_label: s.highlight_label || s.highlight }
      : {}),
    rows: (s.rows || []).map((r) => ({
      header: r.header || "",
      title: String(r.title ?? r.text ?? r.id ?? ""),
      description: r.description || r.desc || "",
      id: String(r.id ?? r.title ?? ""),
    })),
  }));
}

export function toNativeButton(b) {
  if (!b || typeof b !== "object") throw new Error("Tombol tidak valid");
  if (b.name && b.buttonParamsJson) {
    return {
      name: b.name,
      buttonParamsJson:
        typeof b.buttonParamsJson === "string" ? b.buttonParamsJson : J(b.buttonParamsJson),
    };
  }

  const type = String(b.type || "").toLowerCase().replace(/^cta_/, "");
  const label = b.text ?? b.display_text ?? b.title ?? "";

  switch (type) {
    case "reply":
    case "quick_reply":
      return {
        name: "quick_reply",
        buttonParamsJson: J({ display_text: label, id: String(b.id ?? label) }),
      };
    case "url":
      return {
        name: "cta_url",
        buttonParamsJson: J({
          display_text: label,
          url: b.url,
          merchant_url: b.merchant_url || b.url,
        }),
      };
    case "copy":
      return {
        name: "cta_copy",
        buttonParamsJson: J({
          display_text: label,
          copy_code: String(b.code ?? b.copy_code ?? ""),
          id: String(b.id ?? ""),
        }),
      };
    case "call": {
      const phone = String(b.phone ?? b.phone_number ?? b.id ?? "");
      return {
        name: "cta_call",
        buttonParamsJson: J({ display_text: label, phone_number: phone, id: phone }),
      };
    }
    case "address":
    case "address_message":
      return {
        name: "address_message",
        buttonParamsJson: J({ display_text: label || "Alamat", id: String(b.id ?? label) }),
      };
    case "location":
    case "send_location":
      return {
        name: "send_location",
        buttonParamsJson: J({ display_text: label || "Kirim Lokasi" }),
      };
    case "list":
    case "select":
    case "single_select":
      return {
        name: "single_select",
        buttonParamsJson: J({ title: label || "Pilih", sections: normalizeSections(b) }),
      };
    case "webview":
    case "open_webview":
      return {
        name: "open_webview",
        buttonParamsJson: J({ title: label, link: { in_app_webview: true, url: b.url } }),
      };
    case "reminder":
      return {
        name: "cta_reminder",
        buttonParamsJson: J({ display_text: label || "Ingatkan Saya", id: String(b.id ?? label) }),
      };
    case "cancel_reminder":
      return {
        name: "cta_cancel_reminder",
        buttonParamsJson: J({
          display_text: label || "Batalkan Pengingat",
          id: String(b.id ?? label),
        }),
      };
    default:
      throw new Error(`Tipe tombol tidak dikenal: ${b.type}`);
  }
}

export function buttonsToText(buttons = [], { labels = false } = {}) {
  const lines = [];
  for (const raw of buttons) {
    let nb;
    try {
      nb = toNativeButton(raw);
    } catch {
      continue;
    }
    let p = {};
    try {
      p = JSON.parse(nb.buttonParamsJson);
    } catch {}
    switch (nb.name) {
      case "single_select":
        for (const s of p.sections || []) {
          for (const r of s.rows || []) {
            const id = r.id || r.title;
            const label = labels && r.title && r.title !== id ? ` — ${r.title}` : "";
            lines.push(`▢ ${id}${label}${r.description ? ` _(${r.description})_` : ""}`);
          }
        }
        break;
      case "quick_reply": {
        const id = p.id || p.display_text;
        lines.push(
          `▢ ${id}${labels && p.display_text && p.display_text !== id ? ` — ${p.display_text}` : ""}`,
        );
        break;
      }
      case "cta_url":
        lines.push(`🔗 ${p.display_text}: ${p.url}`);
        break;
      case "open_webview":
        lines.push(`🔗 ${p.title}: ${p.link?.url}`);
        break;
      case "cta_copy":
        lines.push(`📋 ${p.display_text}: ${p.copy_code}`);
        break;
      case "cta_call":
        lines.push(`📞 ${p.display_text}: ${p.phone_number}`);
        break;
      default:
        break;
    }
  }
  return lines.join("\n");
}

function buildButtonContext(o, sock) {
  const ctx = {};
  if (o.mentions?.length) ctx.mentionedJid = o.mentions;
  const nl = o.newsletter;
  if (nl) {
    ctx.isForwarded = true;
    ctx.forwardingScore = nl.score ?? 999;
    ctx.forwardedNewsletterMessageInfo = {
      newsletterName: nl.name || config.saluran?.name || config.bot?.name || "CUYARA Assistant",
      newsletterJid: nl.jid || config.saluran?.id || "120363432723285710@newsletter",
      serverMessageId: nl.serverMessageId ?? 143,
    };
  }
  if (o.business && sock.user?.id) {
    ctx.businessMessageForwardInfo = {
      businessOwnerJid: sock.decodeJid ? sock.decodeJid(sock.user.id) : sock.user.id,
    };
  }
  Object.assign(ctx, o.contextInfo || {});
  return Object.keys(ctx).length ? ctx : undefined;
}

export async function sendRichButtons(sock, jid, o = {}, relay = {}) {
  const { generateWAMessageFromContent, proto } = baileysLib;
  const {
    text = "",
    title = "",
    subtitle = "",
    footer = "",
    image,
    video,
    buttons = [],
  } = o;
  if (!buttons.length) throw new Error("Tidak ada tombol");

  const nativeButtons = buttons.slice(0, 10).map(toNativeButton);
  const header = { title, subtitle, hasMediaAttachment: false };
  if (image || video) {
    const media = await uploadMedia(sock, image ? "image" : "video", image || video);
    Object.assign(header, media, { hasMediaAttachment: true });
  }

  const IM = proto.Message.InteractiveMessage;
  const interactiveMessage = IM.create({
    header: IM.Header.create(header),
    body: IM.Body.create({ text: text || " " }),
    footer: IM.Footer.create({ text: footer || config.bot?.name || "CUYARA Assistant" }),
    nativeFlowMessage: IM.NativeFlowMessage.create({
      buttons: nativeButtons,
      messageParamsJson: "",
    }),
    contextInfo: buildButtonContext(o, sock),
  });

  const msg = generateWAMessageFromContent(
    jid,
    {
      viewOnceMessage: {
        message: {
          messageContextInfo: { deviceListMetadata: {}, deviceListMetadataVersion: 2 },
          interactiveMessage,
        },
      },
    },
    { quoted: relay.quoted || o.quoted, userJid: sock.user?.id },
  );

  const additionalNodes = [
    {
      tag: "biz",
      attrs: {},
      content: [
        {
          tag: "interactive",
          attrs: { type: "native_flow", v: "1" },
          content: [{ tag: "native_flow", attrs: { v: "9", name: "mixed" } }],
        },
      ],
    },
  ];
  if (!String(jid).endsWith("@g.us") && global.buttonPrivateBotNode === true) {
    additionalNodes.push({ tag: "bot", attrs: { biz_bot: "1" } });
  }

  await sock.relayMessage(jid, msg.message, { messageId: msg.key.id, additionalNodes });
  rememberButtons(
    msg.key.id,
    nativeButtons.flatMap((nb) => {
      const p = safeJson(nb.buttonParamsJson);
      if (nb.name === "single_select") {
        return (p.sections || []).flatMap((sec) =>
          (sec.rows || []).map((r) => ({ label: r.title, id: r.id || r.title })),
        );
      }
      return p.display_text && p.id ? [{ label: p.display_text, id: p.id }] : [];
    }),
  );
  return msg;
}

function normalizeTables(data) {
  const list = [...(data.tables || []), ...(data.table ? [data.table] : [])];
  return list
    .filter((t) => t?.headers?.length)
    .map((t) => ({
      title: t.title || "Tabel",
      headers: t.headers.map(String),
      rows: (t.rows || []).map((r) => r.map((c) => String(c ?? ""))),
      a2ui: t.a2ui ?? data.a2ui ?? true,
    }));
}

export async function sendRichResponse(sock, jid, data = {}, options = {}) {
  const submessages = [];
  const sections = [];
  const sources = [];

  if (data.text) {
    submessages.push({ messageType: 2, messageText: data.text });
    sections.push({
      view_model: {
        primitive: { text: data.text, __typename: "GenAIMarkdownTextUXPrimitive" },
        __typename: "GenAISingleLayoutViewModel",
      },
    });
  }

  for (const t of normalizeTables(data)) {
    submessages.push({
      messageType: 4,
      tableMetadata: {
        title: t.title,
        rows: [{ items: t.headers, isHeading: true }, ...t.rows.map((items) => ({ items }))],
      },
    });
    if (t.a2ui) {
      sections.push({
        view_model: {
          primitive: {
            title: t.title,
            rows: [
              { is_header: true, cells: t.headers },
              ...t.rows.map((cells) => ({ is_header: false, cells })),
            ],
            __typename: "GenATableUXPrimitive",
          },
          __typename: "GenAISingleLayoutViewModel",
        },
      });
    }
  }

  if (data.code?.code) {
    const language = data.code.language || "javascript";
    const tokens = tokenizeCode(data.code.code);
    submessages.push({
      messageType: 5,
      codeMetadata: {
        codeLanguage: language,
        codeBlocks: tokens.map((t) => ({
          codeContent: t.content,
          highlightType: HIGHLIGHT[t.type] || 0,
        })),
      },
    });
    sections.push({
      view_model: {
        primitive: { language, code_blocks: tokens, __typename: "GenAICodeUXPrimitive" },
        __typename: "GenAISingleLayoutViewModel",
      },
    });
  }

  if (data.reels?.length) {
    const reels = await Promise.all(
      data.reels.map(async (item) => {
        const [video, thumb, profile] = await Promise.all([
          uploadMedia(sock, "video", item.videoUrl, {
            mimetype: "video/mp4",
            fileName: `${Date.now()}reel.mp4`,
          }),
          uploadMedia(sock, "image", item.thumbnailUrl, {
            mimetype: "image/jpeg",
            fileName: `${Date.now()}thumbnail.jpg`,
          }),
          uploadMedia(sock, "image", item.profileIconUrl, {
            mimetype: "image/jpeg",
            fileName: `${Date.now()}profile.jpg`,
          }),
        ]);
        return {
          title: item.title || "Reel",
          description: item.description || "Video",
          profileIconUrl: profile.imageMessage?.url || item.profileIconUrl,
          thumbnailUrl: thumb.imageMessage?.url || item.thumbnailUrl,
          videoUrl: video.videoMessage?.url || item.videoUrl,
        };
      }),
    );

    submessages.push({
      messageType: 9,
      contentItemsMetadata: {
        contentType: 1,
        itemsMetadata: reels.map((r) => ({
          reelItem: {
            title: r.title,
            profileIconUrl: r.profileIconUrl,
            thumbnailUrl: r.thumbnailUrl,
            videoUrl: r.videoUrl,
          },
        })),
      },
    });
    sections.push({
      view_model: {
        primitives: reels.map((r) => ({
          reels_url: r.videoUrl,
          thumbnail_url: r.thumbnailUrl,
          creator: r.title,
          avatar_url: r.profileIconUrl,
          reels_title: r.description,
          likes_count: 0,
          shares_count: 0,
          view_count: 0,
          reel_source: "IG",
          is_verified: false,
          __typename: "GenAIReelPrimitive",
        })),
        __typename: "GenAIHScrollLayoutViewModel",
      },
    });
    reels.forEach((r, idx) =>
      sources.push({
        provider: "UNKNOWN",
        thumbnailCDNURL: r.thumbnailUrl,
        sourceProviderURL: r.videoUrl,
        sourceQuery: "",
        faviconCDNURL: r.profileIconUrl,
        citationNumber: idx + 1,
        sourceTitle: r.title,
      }),
    );
  }

  if (data.footer) {
    sections.push({
      view_model: {
        primitive: { text: data.footer, __typename: "GenAIMetadataTextPrimitive" },
        __typename: "GenAISingleLayoutViewModel",
      },
    });
  }

  if (!submessages.length) {
    throw new Error("sendRichResponse: tidak ada konten (text/table/code/reels)");
  }

  const q = options.quoted || data.quoted;
  const qKey = q?.key || q?.raw?.key;
  const qMsg = q?.message || q?.raw?.message;
  const qCtx =
    qKey?.id && qMsg
      ? {
          stanzaId: qKey.id,
          participant: qKey.participant || q?.sender || qKey.remoteJid,
          remoteJid: q?.chat || qKey.remoteJid,
          quotedMessage: qMsg,
        }
      : {};

  const content = {
    messageContextInfo: {
      deviceListMetadata: {},
      deviceListMetadataVersion: 2,
      botMetadata: { pluginMetadata: {}, richResponseSourcesMetadata: { sources } },
    },
    botForwardedMessage: {
      message: {
        richResponseMessage: {
          messageType: 1,
          submessages,
          unifiedResponse: { data: JSON.stringify({ response_id: randomUUID(), sections }) },
          contextInfo: {
            forwardingScore: 1,
            isForwarded: true,
            forwardedAiBotMessageInfo: { botJid: "867051314767696@bot" },
            forwardOrigin: 4,
            mentionedJid: data.mentionedJid || [],
            ...qCtx,
          },
        },
      },
    },
  };

  return sock.relayMessage(jid, content, {
    messageId: options.messageId || `ELYSIA_${Date.now()}${randomBytes(2).toString("hex")}`,
  });
}

export function richToText(data = {}) {
  const parts = [];
  if (data.text) parts.push(data.text);

  for (const t of normalizeTables(data)) {
    const all = [t.headers, ...t.rows];
    const widths = t.headers.map((_, i) =>
      Math.max(...all.map((r) => String(r[i] ?? "").length)),
    );
    const line = (r) => r.map((c, i) => String(c ?? "").padEnd(widths[i])).join(" | ");
    parts.push(
      [
        `*${t.title}*`,
        "```",
        line(t.headers),
        widths.map((w) => "-".repeat(w)).join("-+-"),
        ...t.rows.map(line),
        "```",
      ].join("\n"),
    );
  }

  if (data.code?.code) {
    parts.push("```" + (data.code.language || "") + "\n" + data.code.code + "\n```");
  }
  if (data.footer) parts.push(`_${data.footer}_`);
  return parts.join("\n\n");
}

export async function sendAIRich(sock, jid, data = {}, options = {}) {
  const quoted = options.quoted;
  let result = null;
  const hasRich = !!(
    data.text ||
    data.table ||
    data.tables?.length ||
    data.code?.code ||
    data.reels?.length
  );

  if (hasRich) {
    try {
      result = await sendRichResponse(sock, jid, data, options);
    } catch (e) {
      console.log(`[ RICH ] gagal kirim rich response (${e.message}), pakai teks biasa`);
      result = await sock.sendMessage(
        jid,
        { text: richToText(data) || " ", mentions: data.mentionedJid },
        { quoted },
      );
    }
  }

  if (data.buttons?.length) {
    try {
      await sendRichButtons(
        sock,
        jid,
        {
          text: data.buttonsText || (hasRich ? "Pilih aksi:" : data.text || " "),
          title: data.title,
          footer: data.footer,
          image: data.image,
          video: data.video,
          buttons: data.buttons,
        },
        { quoted },
      );
    } catch (e) {
      console.log(`[ RICH ] gagal kirim tombol (${e.message}), pakai daftar teks`);
      const fallback = buttonsToText(data.buttons);
      if (fallback) await sock.sendMessage(jid, { text: fallback }, { quoted });
    }
  }

  return result;
}

const ENTITIES = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&nbsp;": " ",
};
const decode = (s) =>
  s
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (m) => ENTITIES[m])
    .replace(/&#(\d+);/g, (_, n) => {
      try {
        return String.fromCodePoint(Number(n));
      } catch {
        return "";
      }
    });
const stripTags = (s) => decode(s.replace(/<[^>]+>/g, ""));
const attr = (attrs = "", name) => {
  const m = new RegExp(`${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i").exec(attrs);
  return m ? decode(m[1] ?? m[2]) : undefined;
};

export function htmlToRich(html = "") {
  let src = String(html);
  const out = { text: "", tables: [], code: null, buttons: [] };

  src = src.replace(/<table[^>]*>([\s\S]*?)<\/table>/gi, (_, inner) => {
    const cap = /<caption[^>]*>([\s\S]*?)<\/caption>/i.exec(inner);
    const rows = [...inner.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)]
      .map((r) =>
        [...r[1].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi)].map((c) => stripTags(c[1]).trim()),
      )
      .filter((r) => r.length);
    if (rows.length) {
      const [headers, ...body] = rows;
      out.tables.push({
        title: cap ? stripTags(cap[1]).trim() : undefined,
        headers,
        rows: body,
      });
    }
    return "\n";
  });

  src = src.replace(/<pre[^>]*>([\s\S]*?)<\/pre>/gi, (_, inner) => {
    if (!out.code) {
      out.code = {
        language: /language-(\w+)/i.exec(inner)?.[1] || "javascript",
        code: stripTags(inner).replace(/^\n+|\n+$/g, ""),
      };
    }
    return "\n";
  });

  const addButton = (attrs, label) => {
    label = stripTags(label).trim() || "Buka";
    if (attr(attrs, "data-url"))
      out.buttons.push({ type: "url", text: label, url: attr(attrs, "data-url") });
    else if (attr(attrs, "data-copy"))
      out.buttons.push({ type: "copy", text: label, code: attr(attrs, "data-copy") });
    else if (attr(attrs, "data-call"))
      out.buttons.push({ type: "call", text: label, phone: attr(attrs, "data-call") });
    else if (attr(attrs, "href"))
      out.buttons.push({ type: "url", text: label, url: attr(attrs, "href") });
    else out.buttons.push({ type: "reply", text: label, id: attr(attrs, "data-id") || label });
  };

  src = src.replace(/<button([^>]*)>([\s\S]*?)<\/button>/gi, (_, a, label) => {
    addButton(a, label);
    return "";
  });
  src = src.replace(/<a([^>]*\sdata-btn[^>]*)>([\s\S]*?)<\/a>/gi, (_, a, label) => {
    addButton(a, label);
    return "";
  });

  src = src
    .replace(/<a[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (_, url, label) => {
      const l = stripTags(label).trim();
      return l && l !== url ? `${l} (${url})` : url;
    })
    .replace(/<(b|strong)[^>]*>([\s\S]*?)<\/\1>/gi, "*$2*")
    .replace(/<(i|em)[^>]*>([\s\S]*?)<\/\1>/gi, "_$2_")
    .replace(/<(s|del|strike)[^>]*>([\s\S]*?)<\/\1>/gi, "~$2~")
    .replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, "`$1`")
    .replace(/<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/gi, "\n\n*$1*\n")
    .replace(/<li[^>]*>/gi, "\n• ")
    .replace(/<\/(ul|ol)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div)>/gi, "\n\n");

  out.text = stripTags(src)
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return out;
}

const rupiah = (n) => `Rp${Number(n).toLocaleString("id-ID")}`;

export function formatRemaining(ms) {
  if (ms <= 0) return "sudah berakhir";
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (d) return `${d} hari ${h} jam ${m} menit`;
  if (h) return `${h} jam ${m} menit`;
  return `${m} menit ${sec} detik`;
}

export function buildFomo(o = {}) {
  const lines = [`🔥 *${o.title || "PENAWARAN TERBATAS"}*`];

  const endsAt = o.endsAt || (o.minutes ? Date.now() + o.minutes * 60_000 : null);
  if (endsAt) lines.push(`⏳ Berakhir dalam *${formatRemaining(endsAt - Date.now())}*`);

  if (o.total && o.stock != null) {
    const sold = Math.max(0, Math.min(1, (o.total - o.stock) / o.total));
    const filled = Math.round(sold * 10);
    lines.push(
      `📦 Sisa *${o.stock}* dari ${o.total}  ${"▰".repeat(filled)}${"▱".repeat(10 - filled)} ${Math.round(sold * 100)}% terjual`,
    );
  } else if (o.stock != null) {
    lines.push(`📦 Sisa stok: *${o.stock}*`);
  }

  if (o.price != null) {
    const price = rupiah(o.price);
    if (o.oldPrice && o.oldPrice > o.price) {
      const off = Math.round((1 - o.price / o.oldPrice) * 100);
      lines.push(`💸 ~${rupiah(o.oldPrice)}~ ➜ *${price}* (hemat ${off}%)`);
    } else {
      lines.push(`💸 *${price}*`);
    }
  }

  const rich = o.html ? htmlToRich(o.html) : { text: "", tables: [], code: null, buttons: [] };
  const text = [lines.join("\n"), o.text, rich.text].filter(Boolean).join("\n\n");

  return {
    text,
    tables: [...(o.tables || []), ...(o.table ? [o.table] : []), ...rich.tables],
    code: o.code || rich.code || undefined,
    buttons: [...(o.buttons || []), ...rich.buttons],
    buttonsText: o.buttonsText || "Amankan sebelum kehabisan 👇",
    footer: o.footer,
    title: undefined,
    image: o.image,
    mentionedJid: o.mentionedJid,
  };
}

export const sendFomo = (sock, jid, o = {}, options = {}) =>
  sendAIRich(sock, jid, buildFomo(o), options);

/**
 * Kirim tabel rich — mendukung 2 format pemanggilan:
 * 1. sendTable(jid, { title, headers, rows }, options)
 * 2. sendTable(jid, title, headers, rows, quoted, opts)  (kompatibel dengan plugins/main/ping2.js)
 */
export function sendTable(sock, jid, tableOrTitle, headersOrOpts, rows, quoted, opts = {}) {
  if (typeof tableOrTitle === "string" && Array.isArray(headersOrOpts)) {
    const options = { ...(opts || {}), ...(quoted ? { quoted } : {}) };
    return sendAIRich(
      sock,
      jid,
      {
        text: options.headerText || options.text,
        table: {
          title: tableOrTitle,
          headers: headersOrOpts,
          rows: Array.isArray(rows) ? rows : [],
        },
        buttons: options.buttons,
        footer: options.footer,
      },
      options,
    );
  }
  const options = headersOrOpts || {};
  return sendAIRich(
    sock,
    jid,
    {
      text: options.headerText || options.text,
      table: tableOrTitle,
      buttons: options.buttons,
      footer: options.footer,
    },
    options,
  );
}

/**
 * Kirim tabel rich dari array string baris (kompatibel dengan plugins/main/stats.js):
 * Format array: ["Judul Tabel", "Col1 | Col2", "A | 1;;B | 2", ...]
 */
export function sendTableV2(sock, jid, lines = [], quoted, opts = {}) {
  const arr = Array.isArray(lines) ? lines : [];
  const title = String(arr[0] || "Tabel").trim();
  const headers = String(arr[1] || "Key | Value")
    .split("|")
    .map((s) => s.trim());
  const rows = [];
  for (const rawLine of arr.slice(2)) {
    for (const part of String(rawLine || "").split(";;")) {
      const cells = part.split("|").map((s) => s.trim());
      if (cells.some(Boolean)) rows.push(cells);
    }
  }
  const options = { ...(opts || {}), ...(quoted ? { quoted } : {}) };
  return sendAIRich(
    sock,
    jid,
    {
      text: options.title || options.text,
      table: { title, headers, rows },
      buttons: options.buttons,
      footer: options.footer,
    },
    options,
  );
}

export function installRich(sock) {
  installRichFix(sock);
  sock.sendRichResponse = (jid, data, options) => sendRichResponse(sock, jid, data, options);
  sock.sendAIRich = (jid, data, options) => sendAIRich(sock, jid, data, options);
  sock.sendTable = (jid, a, b, c, d, e) => sendTable(sock, jid, a, b, c, d, e);
  sock.sendTableV2 = (jid, lines, quoted, opts) => sendTableV2(sock, jid, lines, quoted, opts);
  sock.sendRichButtons = (jid, o, options) => sendRichButtons(sock, jid, o, options);
  sock.sendButtonImage = (jid, image, buttons = [], text = "", footer = "", mentions = [], quoted) =>
    sendRichButtons(sock, jid, { image, buttons, text, footer, mentions }, { quoted });
  sock.sendFomo = (jid, o, options) => sendFomo(sock, jid, o, options);
  sock.sendReplyCard = (jid, text, options) => sendReplyCard(sock, jid, text, options);
  return sock;
}
