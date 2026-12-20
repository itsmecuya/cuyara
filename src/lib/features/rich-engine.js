/**
———–·「 Information 」·–———
✧ bot name: github.com/itsme-cuya
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import config from "../../../config.js";

const DEFAULT_BOT_JID = "867051314767696@bot";
const CAPABILITIES = [34, 58, 29, 1, 67, 60, 55, 8];

const hex = (n) =>
  Array.from({ length: n }, () => Math.floor(Math.random() * 16).toString(16)).join("");
const randomResponseId = () =>
  `${hex(8)}-${hex(4)}-4${hex(3)}-a${hex(3)}-${hex(12)}`;

const safeJson = (obj) =>
  JSON.stringify(obj)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028|\u2029/g, "");

const escapeHtml = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[c]
  );

// Tema CUYARA Assistant: Retro + Neobrutalism (thick ink borders, hard offset shadows, dot-grid retro)
const ELYSIA_BASE_CSS = String.raw`
:root{
  --bg:#181226;
  --card:#261b3d;
  --card2:#332452;
  --ink:#fffbeb;
  --soft:#e2d4f8;
  --line:#0b0b0f;
  --acc:#ff5ca8;
  --acc2:#facc15;
  --warn:#fbbf24;
  --red:#ff4d6d;
  --blue:#38bdf8;
  --sys:'Courier New',ui-monospace,SFMono-Regular,Menlo,Consolas,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;
}
*{margin:0;padding:0;box-sizing:border-box;-webkit-tap-highlight-color:transparent;}
html,body{background:transparent;color:var(--ink);font-family:var(--sys);min-height:100vh;overflow-x:hidden;-webkit-font-smoothing:antialiased;}
.stage{min-height:100vh;display:flex;align-items:flex-start;justify-content:center;padding:8px 6px;}
.app{
  width:100%;max-width:100%;border-radius:10px;overflow:hidden;position:relative;
  background-color:var(--bg);
  background-image:radial-gradient(rgba(255,255,255,.11) 1px,transparent 1px);
  background-size:14px 14px;
  border:3px solid #0b0b0f;
  box-shadow:5px 5px 0 #0b0b0f;
  padding:12px 11px 14px;
}
.top{display:flex;align-items:center;gap:10px;margin-bottom:10px;padding:8px 10px;background:var(--card);border:2.5px solid #0b0b0f;border-radius:8px;box-shadow:3px 3px 0 #0b0b0f;}
.logo{
  width:34px;height:34px;border-radius:7px;
  background:var(--acc);color:#0b0b0f;flex:none;
  display:flex;align-items:center;justify-content:center;font-size:17px;font-weight:900;
  border:2.5px solid #0b0b0f;box-shadow:2px 2px 0 #0b0b0f;
}
.meta{min-width:0;flex:1;}
.title{font-size:14px;font-weight:900;letter-spacing:.6px;text-transform:uppercase;color:#fff;}
.sub{font-size:10.5px;color:var(--soft);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px;font-weight:700;}
.chips{display:flex;gap:6px;overflow-x:auto;padding:2px 2px 8px;margin-bottom:6px;scrollbar-width:none;}
.chips::-webkit-scrollbar{display:none;}
.chip{flex:none;border:2px solid #0b0b0f;background:var(--card);color:var(--ink);border-radius:7px;padding:6px 11px;font-size:11.5px;font-weight:900;text-transform:uppercase;cursor:pointer;box-shadow:2px 2px 0 #0b0b0f;transition:transform .08s;}
.chip:active{transform:translate(2px,2px);box-shadow:0 0 0 #0b0b0f;}
.chip.on{background:var(--acc2);color:#0b0b0f;border-color:#0b0b0f;}
.btn{border:2.5px solid #0b0b0f;border-radius:8px;padding:9px 12px;font-size:12.5px;font-weight:900;text-transform:uppercase;letter-spacing:.4px;cursor:pointer;background:var(--acc);color:#0b0b0f;box-shadow:3px 3px 0 #0b0b0f;transition:transform .08s,box-shadow .08s;}
.btn:active{transform:translate(2px,2px);box-shadow:1px 1px 0 #0b0b0f;}
.btn.alt{background:var(--card2);color:var(--ink);border:2.5px solid #0b0b0f;box-shadow:3px 3px 0 #0b0b0f;}
.btn.red{background:#ff4d6d;color:#fff;border:2.5px solid #0b0b0f;box-shadow:3px 3px 0 #0b0b0f;}
.inp{width:100%;background:var(--card);border:2.5px solid #0b0b0f;border-radius:8px;padding:9px 11px;color:var(--ink);font-size:13.5px;font-weight:700;outline:none;font-family:var(--sys);box-shadow:3px 3px 0 #0b0b0f;}
.inp:focus{border-color:var(--acc2);}
.box,.stat{background:var(--card);border:2.5px solid #0b0b0f;border-radius:8px;padding:8px 10px;box-shadow:3px 3px 0 #0b0b0f;}
canvas{border:3px solid #0b0b0f!important;border-radius:8px!important;box-shadow:4px 4px 0 #0b0b0f!important;}
.hide{display:none!important;}
`;

const THEME_PALETTES = {
  casino:  { bg:"#0e2a1e", card:"#163e2d", card2:"#1f523c", ink:"#fefce8", soft:"#a7f3d0", line:"#0b0b0f", acc:"#fbbf24", acc2:"#22c55e", btnText:"#0b0b0f", dot:"rgba(251,191,36,.13)" },
  board:   { bg:"#231912", card:"#35251a", card2:"#483324", ink:"#fffbeb", soft:"#fde68a", line:"#0b0b0f", acc:"#f59e0b", acc2:"#fb923c", btnText:"#0b0b0f", dot:"rgba(253,230,138,.12)" },
  arcade:  { bg:"#12192e", card:"#1d284a", card2:"#283866", ink:"#f8fafc", soft:"#bae6fd", line:"#0b0b0f", acc:"#38bdf8", acc2:"#facc15", btnText:"#0b0b0f", dot:"rgba(56,189,248,.14)" },
  snake:   { bg:"#0d2415", card:"#163b23", card2:"#1f5231", ink:"#f0fdf4", soft:"#bbf7d0", line:"#0b0b0f", acc:"#4ade80", acc2:"#facc15", btnText:"#0b0b0f", dot:"rgba(74,222,128,.14)" },
  amber:   { bg:"#261b0f", card:"#3a2815", card2:"#4d361d", ink:"#fffbeb", soft:"#fde68a", line:"#0b0b0f", acc:"#fbbf24", acc2:"#fb7185", btnText:"#0b0b0f", dot:"rgba(251,191,36,.14)" },
  puzzle:  { bg:"#141c33", card:"#1e2b4d", card2:"#293b69", ink:"#f8fafc", soft:"#bfdbfe", line:"#0b0b0f", acc:"#60a5fa", acc2:"#f472b6", btnText:"#0b0b0f", dot:"rgba(96,165,250,.14)" },
  rpg:     { bg:"#1c1433", card:"#2b1f4d", card2:"#3b2b69", ink:"#faf5ff", soft:"#ddd6fe", line:"#0b0b0f", acc:"#facc15", acc2:"#c084fc", btnText:"#0b0b0f", dot:"rgba(250,204,21,.13)" },
  noir:    { bg:"#241117", card:"#381a24", card2:"#4d2431", ink:"#fff1f2", soft:"#fecdd3", line:"#0b0b0f", acc:"#fb7185", acc2:"#facc15", btnText:"#0b0b0f", dot:"rgba(251,113,133,.14)" },
  teal:    { bg:"#0c2429", card:"#133940", card2:"#1b4f59", ink:"#f0fdfa", soft:"#99f6e4", line:"#0b0b0f", acc:"#2dd4bf", acc2:"#fbbf24", btnText:"#0b0b0f", dot:"rgba(45,212,191,.14)" },
  sky:     { bg:"#0e1a33", card:"#162952", card2:"#1f3970", ink:"#f0f9ff", soft:"#bae6fd", line:"#0b0b0f", acc:"#38bdf8", acc2:"#fbbf24", btnText:"#0b0b0f", dot:"rgba(56,189,248,.14)" },
  studio:  { bg:"#1b1c24", card:"#282a36", card2:"#36394a", ink:"#f8fafc", soft:"#d4d4d8", line:"#0b0b0f", acc:"#fbbf24", acc2:"#a78bfa", btnText:"#0b0b0f", dot:"rgba(251,191,36,.12)" },
};

function buildGameBaseCss(themeKey = "arcade") {
  const t = THEME_PALETTES[themeKey] || THEME_PALETTES.arcade;
  return `
:root{
  --bg:${t.bg};--card:${t.card};--card2:${t.card2};--ink:${t.ink};--soft:${t.soft};
  --line:${t.line};--acc:${t.acc};--acc2:${t.acc2};--warn:#fbbf24;--red:#ff4d6d;--blue:#38bdf8;
  --sys:'Courier New',ui-monospace,SFMono-Regular,Menlo,Consolas,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;
}
*{margin:0;padding:0;box-sizing:border-box;-webkit-tap-highlight-color:transparent;}
html,body{background:transparent;color:var(--ink);font-family:var(--sys);min-height:100vh;overflow-x:hidden;-webkit-font-smoothing:antialiased;}
.stage{min-height:100vh;display:flex;align-items:flex-start;justify-content:center;padding:4px;width:100%;}
.app{
  width:100%;max-width:100%;border-radius:10px;overflow:hidden;position:relative;
  background-color:${t.bg};
  background-image:radial-gradient(${t.dot} 1.2px,transparent 1.2px);
  background-size:14px 14px;
  border:3px solid #0b0b0f;
  box-shadow:5px 5px 0 #0b0b0f;
  padding:10px;
}
.top{display:flex;align-items:center;gap:9px;margin-bottom:10px;padding:7px 9px;background:${t.card};border:2.5px solid #0b0b0f;border-radius:8px;box-shadow:3px 3px 0 #0b0b0f;}
.logo{
  width:34px;height:34px;border-radius:7px;
  background:${t.acc};color:${t.btnText};flex:none;
  display:flex;align-items:center;justify-content:center;font-size:17px;font-weight:900;
  border:2.5px solid #0b0b0f;box-shadow:2px 2px 0 #0b0b0f;
}
.meta{min-width:0;flex:1;}
.title{font-size:14px;font-weight:900;letter-spacing:.6px;text-transform:uppercase;color:var(--ink);}
.sub{font-size:10px;color:var(--soft);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px;font-weight:700;}
.chips{display:flex;gap:6px;overflow-x:auto;padding:2px 2px 8px;margin-bottom:6px;scrollbar-width:none;}
.chips::-webkit-scrollbar{display:none;}
.chip{flex:none;border:2px solid #0b0b0f;background:var(--card);color:var(--ink);border-radius:7px;padding:6px 11px;font-size:11px;font-weight:900;text-transform:uppercase;cursor:pointer;box-shadow:2px 2px 0 #0b0b0f;}
.chip:active{transform:translate(2px,2px);box-shadow:0 0 0 #0b0b0f;}
.chip.on{background:${t.acc};border-color:#0b0b0f;color:${t.btnText};}
.btn{border:2.5px solid #0b0b0f;border-radius:8px;padding:9px 11px;font-size:12.5px;font-weight:900;text-transform:uppercase;letter-spacing:.4px;cursor:pointer;background:${t.acc};color:${t.btnText};box-shadow:3px 3px 0 #0b0b0f;transition:transform .08s,box-shadow .08s;}
.btn:active{transform:translate(2px,2px);box-shadow:1px 1px 0 #0b0b0f;}
.btn.alt{background:var(--card2);color:var(--ink);border:2.5px solid #0b0b0f;box-shadow:3px 3px 0 #0b0b0f;}
.btn.red{background:#ff4d6d;color:#fff;border:2.5px solid #0b0b0f;box-shadow:3px 3px 0 #0b0b0f;}
.inp{width:100%;background:var(--card);border:2.5px solid #0b0b0f;border-radius:8px;padding:9px 11px;color:var(--ink);font-size:13.5px;font-weight:700;outline:none;font-family:var(--sys);box-shadow:3px 3px 0 #0b0b0f;}
.inp:focus{border-color:${t.acc};}
.box,.stat{background:var(--card);border:2.5px solid #0b0b0f!important;border-radius:8px!important;padding:7px 9px;box-shadow:3px 3px 0 #0b0b0f;}
canvas{border:3px solid #0b0b0f!important;border-radius:8px!important;box-shadow:4px 4px 0 #0b0b0f!important;}
.row{display:flex;gap:8px;align-items:center;}
.muted{color:var(--soft);font-size:11px;font-weight:700;}
.hide{display:none!important;}
`;
}

function pickThemeForGame(keys = []) {
  const joined = keys.join(" ").toLowerCase();
  if (/bj|poker|ceme|gaple|uno/.test(joined)) return "casino";
  if (/catur|chess|dam|othello|monopoli|ludo|ulartangga|ttc/.test(joined)) return "board";
  if (/isekai/.test(joined)) return "rpg";
  if (/mafia|undercover/.test(joined)) return "noir";
  if (/wordle|mines|memory|typing|sudoku/.test(joined)) return "puzzle";
  return "arcade";
}

function rebrandHtml(html) {
  if (typeof html !== "string") return html;
  return html
    .replace(/Kaguya\s*MD|Kaguya\s*Multi\s*Device|Kaguya/gi, "CUYARA Assistant")
    .replace(/YannRzy\s*Tech|YannRzy/gi, "@ITSME.CUYA")
    .replace(/HutaoMD/gi, "Elysia");
}

function buildRichHtmlPayload(html, title = "Elysia Arcade", opts = {}) {
  const q = opts.quoted;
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

  const finalHtml = rebrandHtml(html);

  return {
    messageContextInfo: {
      deviceListMetadata: {},
      deviceListMetadataVersion: 2,
      botMetadata: {
        capabilityMetadata: { capabilities: CAPABILITIES },
      },
    },
    botForwardedMessage: {
      message: {
        richResponseMessage: {
          messageType: 1,
          submessages: [{ messageType: 2, messageText: title }],
          unifiedResponse: {
            data: Buffer.from(
              JSON.stringify({
                response_id: randomResponseId(),
                sections: [
                  {
                    view_model: {
                      primitive: {
                        __typename: "GenAIaeacdsnwHtmlPrimitive",
                        payload: finalHtml,
                        trusted_sources: Array.isArray(opts.trustedSources) ? opts.trustedSources : [],
                      },
                      __typename: "GenAISingleLayoutViewModel",
                    },
                  },
                ],
              })
            ).toString("base64"),
          },
          contextInfo: {
            forwardingScore: 1,
            isForwarded: true,
            forwardedAiBotMessageInfo: { botJid: DEFAULT_BOT_JID },
            forwardOrigin: 4,
            ...qCtx,
          },
        },
      },
    },
  };
}

async function sendHtmlCard(sock, m, html, title, emoji = "✨", opts = {}) {
  try {
    await sock.relayMessage(m.chat, buildRichHtmlPayload(html, title, opts), {});
    try {
      await sock.sendMessage(m.chat, { react: { text: emoji, key: m.key } });
    } catch {}
    return true;
  } catch (err) {
    console.error(`[ELYSIA-RICH:${title}] gagal kirim:`, err.message);
    await sock.sendMessage(
      m.chat,
      {
        text: "❌ Kartu interaktif gagal dikirim. Fitur ini membutuhkan WhatsApp versi terbaru.",
      },
      { quoted: m }
    );
    return false;
  }
}

const elysiaHtmlCardModule = {
  buildRichHtmlPayload,
  sendHtmlCard,
  safeJson,
  escapeHtml,
  BASE_CSS: ELYSIA_BASE_CSS,
};

const dquoteModule = {
  quoteOf: (q) => {
    try {
      return q && (q.key || q.raw?.key) && (q.message || q.raw?.message)
        ? q
        : null;
    } catch {
      return null;
    }
  },
  apply: (o) => o,
  enabled: () => false,
};

const styleModule = {
  B: {
    box: (title, lines = []) =>
      `╭─── ❖ 『 ✨ *${title}* 』 ❖\n` +
      lines.map((l) => `│ ${l}`).join("\n") +
      `\n╰──────────────────────────❖`,
    err: (msg) => `❌ ${msg}`,
    ok: (msg) => `✅ ${msg}`,
  },
};

/**
 * Eksekutor modul game HTML live dengan resolver internal & tema CUYARA Assistant.
 */
function createRichRunner(libs = {}, featureFn) {
  let cachedMod = null;

  function loadModule() {
    if (cachedMod) return cachedMod;
    const resolvedCache = {};

    const localRequire = (spec) => {
      const clean = String(spec || "")
        .replace(/^(\.\.\/)+/, "")
        .replace(/^\.\//, "")
        .replace(/^lib\//, "");
      const base = clean.split("/").pop().replace(/\.js$/, "");

      if (base === "htmlcard") {
        const themeKey = pickThemeForGame(Object.keys(libs));
        return { ...elysiaHtmlCardModule, BASE_CSS: buildGameBaseCss(themeKey) };
      }
      if (base === "dquote") return dquoteModule;
      if (base === "style") return styleModule;

      if (resolvedCache[base]) return resolvedCache[base];
      const factory =
        libs[clean] ||
        libs[base] ||
        Object.entries(libs).find(([k]) =>
          k.replace(/\.js$/, "").endsWith(`/${base}`)
        )?.[1];
      if (typeof factory === "function") {
        const mod = { exports: {} };
        factory(mod, mod.exports, localRequire);
        resolvedCache[base] = mod.exports;
        return mod.exports;
      }
      throw new Error(`Rich internal module not found: ${spec}`);
    };

    const mod = { exports: {} };
    featureFn(mod, mod.exports, localRequire);
    cachedMod = mod.exports;
    return cachedMod;
  }

  return async function handler(m, ctx = {}) {
    const mod = loadModule();
    const sock = ctx.sock || ctx.conn;
    const prefix = ctx.prefix || m.prefix || config.command?.prefix || ".";
    const command = ctx.command || m.command || mod.name || "";
    const text = ctx.text ?? m.text ?? "";
    const args = ctx.args || m.args || [];
    const reply = (txt, opts) => m.reply(txt, opts);

    if (typeof mod.run === "function") {
      return await mod.run({
        sock,
        conn: sock,
        m,
        text,
        args,
        prefix,
        usedPrefix: prefix,
        command,
        reply,
        config,
      });
    }
  };
}

export {
  buildRichHtmlPayload,
  sendHtmlCard,
  safeJson,
  escapeHtml,
  ELYSIA_BASE_CSS,
  buildGameBaseCss,
  createRichRunner,
};
