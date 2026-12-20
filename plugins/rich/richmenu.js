/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import axios from "axios";
import sharp from "sharp";
import config from "../../config.js";
import { getDatabase } from "../../src/lib/data/database.js";
import {
  getCategories,
  getCommandsByCategory,
  getPlugin,
} from "../../src/lib/core/plugins.js";
import { canRunAccessLevel } from "../../src/lib/core/access-control.js";
import {
  sendHtmlCard,
  safeJson,
  escapeHtml,
} from "../../src/lib/features/rich-engine.js";

const pluginConfig = {
  name: "richmenu",
  alias: ["livemenu", "arcademenu", "richgames"],
  category: "rich",
  description:
    "Menu kategori seluruh fitur CUYARA Assistant dalam tampilan HTML interaktif",
  usage: ".richmenu",
  example: ".richmenu",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 0,
  isEnabled: true,
};

const CATEGORY_EMOJIS = {
  owner: "👑",
  main: "🏠",
  tools: "🛠️",
  ai: "🤖",
  rpg: "⚔️",
  rich: "🕹️",
  stalker: "🔎",
  roleplay: "🎭",
  tebak: "🧩",
  game: "🎯",
  vercel: "▲",
  fun: "🎮",
  download: "📥",
  search: "🔍",
  sticker: "🖼️",
  group: "👥",
  audio: "🎧",
  audiofx: "🎛️",
  maker: "🎨",
  canvas: "🖌️",
  channel: "📢",
  clan: "🏰",
  cek: "🔮",
  menfess: "💌",
  user: "📊",
  anime: "🍥",
  convert: "🔄",
  premium: "💎",
  jpm: "📨",
  pushkontak: "📲",
  store: "🛒",
  crypto: "🪙",
  saham: "📈",
  kalkulator: "🧮",
  devtools: "💻",
  edukasi: "📚",
  islami: "🕌",
  primbon: "🌙",
  quotes: "💬",
};

let _cachedMenuThumb = { url: "", dataUri: "" };

async function getInlineThumbDataUri(url) {
  if (!url) return "";
  if (_cachedMenuThumb.url === url && _cachedMenuThumb.dataUri) {
    return _cachedMenuThumb.dataUri;
  }
  try {
    const res = await axios.get(url, {
      responseType: "arraybuffer",
      timeout: 10000,
    });
    const raw = Buffer.from(res.data);
    // Ukuran ringkas agar payload richResponseMessage tetap di bawah batas WhatsApp
    const compressed = await sharp(raw)
      .rotate()
      .resize({ width: 380, withoutEnlargement: true })
      .jpeg({ quality: 52, mozjpeg: true })
      .toBuffer();
    if (compressed.length > 14000) {
      const smaller = await sharp(raw)
        .rotate()
        .resize({ width: 300, withoutEnlargement: true })
        .jpeg({ quality: 45, mozjpeg: true })
        .toBuffer();
      const dataUri = `data:image/jpeg;base64,${smaller.toString("base64")}`;
      _cachedMenuThumb = { url, dataUri };
      return dataUri;
    }
    const dataUri = `data:image/jpeg;base64,${compressed.toString("base64")}`;
    _cachedMenuThumb = { url, dataUri };
    return dataUri;
  } catch {
    return "";
  }
}

function buildCategoryPayload(m) {
  const categories = getCategories();
  const commandsByCategory = getCommandsByCategory();
  const mode = getDatabase().setting("botMode") || config.mode || "public";

  const order = [
    "main",
    "tools",
    "ai",
    "download",
    "search",
    "sticker",
    "convert",
    "group",
    "rpg",
    "rich",
    "game",
    "tebak",
    "roleplay",
    "stalker",
    "vercel",
    "fun",
    "cek",
    "anime",
    "audio",
    "audiofx",
    "maker",
    "canvas",
    "channel",
    "clan",
    "menfess",
    "user",
    "store",
    "crypto",
    "saham",
    "kalkulator",
    "devtools",
    "edukasi",
    "islami",
    "primbon",
    "quotes",
    "premium",
    "jpm",
    "pushkontak",
    "owner",
  ];

  const sorted = [...categories].sort((a, b) => {
    const ia = order.indexOf(a);
    const ib = order.indexOf(b);
    return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
  });

  // Format tuple ringkas: [id, label, icon, [cmdName, ...]]
  const compactCats = [];
  let totalCmds = 0;

  for (const cat of sorted) {
    if (cat === "owner" && !m.isOwner) continue;
    const cmds = (commandsByCategory[cat] || []).filter((entry) => {
      const cmdName = typeof entry === "string" ? entry : entry?.name || entry?.cmd || "";
      const plugin = getPlugin(cmdName);
      return Boolean(plugin && canRunAccessLevel(m, plugin.config.accessLevel, mode));
    });
    if (!cmds.length) continue;

    const icon = CATEGORY_EMOJIS[cat] || "📁";
    const label = cat.charAt(0).toUpperCase() + cat.slice(1);
    const seen = new Set();
    const names = [];

    for (const c of cmds) {
      const cmdName = typeof c === "string" ? c : c?.name || c?.cmd || "";
      if (!cmdName || seen.has(cmdName)) continue;
      seen.add(cmdName);
      names.push(cmdName);
    }

    if (!names.length) continue;
    totalCmds += names.length;
    compactCats.push([cat, label, icon, names]);
  }

  return { compactCats, totalCmds };
}

function buildElysiaRichMenuHtml(
  prefix,
  botName,
  ownerName,
  thumbDataUri,
  compactCats,
  totalCmds
) {
  const heroBg = thumbDataUri
    ? `<img src="${thumbDataUri}" alt="${escapeHtml(botName)}"/>`
    : "";

  return `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1"/>
<title>${escapeHtml(botName)} — Rich Menu</title>
<style>
:root{--bg:#140917;--panel:#231128;--panel2:#32183a;--pink:#ff5fa2;--rose:#fbcfe8;--crimson:#e11d48;--ink:#fff5fa;--muted:#d9b8cf;--sys:'Courier New',ui-monospace,SFMono-Regular,Menlo,Consolas,-apple-system,sans-serif;}
*{margin:0;padding:0;box-sizing:border-box;-webkit-tap-highlight-color:transparent;}
html,body{background:transparent;color:var(--ink);font-family:var(--sys);width:100%;}
.wrap{padding:6px;width:100%;}
.card{width:100%;max-width:620px;margin:0 auto;border-radius:10px;overflow:hidden;background-color:var(--bg);background-image:radial-gradient(rgba(255,95,162,.14) 1.2px,transparent 1.2px);background-size:14px 14px;border:3px solid #09040b;box-shadow:5px 5px 0 #09040b;}
.hero{position:relative;width:100%;overflow:hidden;background:var(--panel);border-bottom:3px solid #09040b;}
.hero img{width:100%;height:auto;display:block;}
.hero-bar{padding:8px 11px;display:flex;align-items:center;justify-content:space-between;gap:8px;background:var(--panel);border-bottom:3px solid #09040b;}
.hero-title{font-size:13px;font-weight:900;text-transform:uppercase;letter-spacing:.6px;color:var(--rose);}
.pill{display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border-radius:6px;font-size:9.5px;font-weight:900;text-transform:uppercase;background:var(--pink);border:2px solid #09040b;color:#09040b;box-shadow:2px 2px 0 #09040b;}
.body{padding:9px 10px 11px;}
.top-bar{display:flex;gap:6px;align-items:center;margin-bottom:8px;}
.back-btn{flex:none;border:2.5px solid #09040b;background:var(--pink);color:#09040b;border-radius:7px;padding:6px 10px;font-size:11px;font-weight:900;text-transform:uppercase;cursor:pointer;box-shadow:3px 3px 0 #09040b;}
.back-btn:active{transform:translate(2px,2px);box-shadow:1px 1px 0 #09040b;}
.search-box{position:relative;flex:1;}
.search-box input{width:100%;padding:7px 10px 7px 28px;border-radius:7px;background:var(--panel);border:2.5px solid #09040b;color:#fff;font-size:11.5px;font-weight:700;outline:none;box-shadow:3px 3px 0 #09040b;font-family:var(--sys);}
.search-box input:focus{border-color:var(--pink);}
.search-ico{position:absolute;left:9px;top:50%;transform:translateY(-50%);font-size:11.5px;}
.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;}
.cat-card{display:flex;align-items:center;gap:8px;padding:8px 9px;border-radius:8px;cursor:pointer;background:var(--panel);border:2.5px solid #09040b;box-shadow:3px 3px 0 #09040b;min-width:0;transition:transform .08s;}
.cat-card:active{transform:translate(2px,2px);box-shadow:1px 1px 0 #09040b;background:var(--panel2);}
.cat-ico{width:30px;height:30px;border-radius:6px;flex:none;display:flex;align-items:center;justify-content:center;font-size:15px;background:linear-gradient(135deg,#ff5fa2,#e11d48);color:#fff;border:2px solid #09040b;box-shadow:2px 2px 0 #09040b;}
.cat-name{font-size:11.5px;font-weight:900;text-transform:uppercase;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.cat-cnt{font-size:9.5px;font-weight:800;color:var(--pink);margin-top:1px;}
.item{display:flex;align-items:center;gap:7px;padding:7px 8px;border-radius:8px;background:var(--panel);border:2.5px solid #09040b;box-shadow:3px 3px 0 #09040b;cursor:pointer;min-width:0;transition:transform .08s;}
.item:active{transform:translate(2px,2px);box-shadow:1px 1px 0 #09040b;}
.item.sel{background:var(--pink);color:#09040b;}
.item.sel .gname,.item.sel .gdesc{color:#09040b;}
.ico{width:26px;height:26px;border-radius:6px;flex:none;display:flex;align-items:center;justify-content:center;font-size:13px;background:var(--crimson);color:#fff;border:2px solid #09040b;}
.info{min-width:0;flex:1;}
.gname{font-size:11px;font-weight:900;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.gdesc{font-size:9px;font-weight:700;color:var(--muted);margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.pager{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:9px;padding-top:7px;border-top:2px dashed rgba(255,95,162,.28);}
.pbtn{border:2.5px solid #09040b;background:var(--pink);color:#09040b;border-radius:7px;padding:5px 10px;font-size:10px;font-weight:900;text-transform:uppercase;cursor:pointer;box-shadow:2px 2px 0 #09040b;}
.pbtn:active{transform:translate(2px,2px);box-shadow:0 0 0 #09040b;}
.pbtn:disabled{opacity:.38;cursor:default;}
.pinfo{font-size:10px;color:var(--rose);font-weight:900;}
.confirm-bar{margin-top:9px;padding:7px 9px;border-radius:8px;background:var(--panel);border:2.5px solid #09040b;box-shadow:3px 3px 0 #09040b;display:flex;align-items:center;justify-content:space-between;gap:8px;}
.sel-input{flex:1;min-width:0;background:#0e0611;border:2px solid #09040b;border-radius:6px;padding:5px 8px;color:var(--rose);font-size:11.5px;font-weight:900;font-family:ui-monospace,monospace;outline:none;}
.confirm-btn{flex:none;border:2.5px solid #09040b;border-radius:7px;padding:7px 11px;background:var(--pink);color:#09040b;font-size:10.5px;font-weight:900;text-transform:uppercase;cursor:pointer;box-shadow:2px 2px 0 #09040b;}
.confirm-btn:active{transform:translate(2px,2px);box-shadow:0 0 0 #09040b;}
.empty{grid-column:1 / -1;text-align:center;padding:16px 8px;color:var(--muted);font-size:11px;font-weight:800;}
.foot{margin-top:8px;display:flex;align-items:center;justify-content:space-between;font-size:9.5px;font-weight:800;color:var(--muted);text-transform:uppercase;}
.toast{position:fixed;left:50%;bottom:10px;transform:translateX(-50%) translateY(16px);opacity:0;pointer-events:none;transition:.18s;z-index:99;background:var(--pink);color:#09040b;border:2.5px solid #09040b;box-shadow:3px 3px 0 #09040b;padding:6px 12px;border-radius:8px;font-size:11px;font-weight:900;}
.toast.show{opacity:1;transform:translateX(-50%) translateY(0);}
</style>
</head>
<body>
<div class="wrap">
  <div class="card">
    <div class="hero">${heroBg}</div>
    <div class="hero-bar">
      <div class="hero-title" id="heroTitle">✦ Kategori Fitur Bot</div>
      <span class="pill" id="cnt">${compactCats.length} Kategori • ${totalCmds} Fitur</span>
    </div>
    <div class="body">
      <div class="top-bar">
        <button class="back-btn" id="backBtn" style="display:none;">◀ Kategori</button>
        <div class="search-box">
          <span class="search-ico">🔍</span>
          <input id="q" type="text" placeholder="Cari kategori atau fitur... (sticker, ai, tools)"/>
        </div>
      </div>
      <div class="grid" id="content"></div>
      <div class="pager" id="pager">
        <button class="pbtn" id="prev">◀ Sebelumnya</button>
        <span class="pinfo" id="pinfo">Hal 1 / 1</span>
        <button class="pbtn" id="next">Berikutnya ▶</button>
      </div>
      <div class="confirm-bar" id="confirmBar" style="display:none;">
        <input class="sel-input" id="selInput" type="text" readonly value=""/>
        <button class="confirm-btn" id="confirmBtn">📋 Copy Command</button>
      </div>
      <div class="foot">
        <span>✦ ${escapeHtml(botName)}</span>
        <span>by ${escapeHtml(ownerName)}</span>
      </div>
    </div>
  </div>
</div>
<div class="toast" id="toast">Command disalin!</div>
<script>
const PREFIX=${safeJson(prefix)};
const RAW=${safeJson(compactCats)};
const CATEGORIES=RAW.map(c=>({id:c[0],name:c[1],icon:c[2],count:c[3].length}));
const COMMANDS=[];
for(const c of RAW){for(const cmd of c[3]){COMMANDS.push({cmd,cat:c[0],catName:c[1],icon:c[2]});}}
const PER_PAGE=8;
let activeCat=null,page=1,selectedCmd=null,toastTimer;
const contentEl=document.getElementById("content"),cntEl=document.getElementById("cnt"),heroTitleEl=document.getElementById("heroTitle"),backBtn=document.getElementById("backBtn"),qEl=document.getElementById("q"),pagerEl=document.getElementById("pager"),prevBtn=document.getElementById("prev"),nextBtn=document.getElementById("next"),pinfoEl=document.getElementById("pinfo"),confirmBar=document.getElementById("confirmBar"),selInput=document.getElementById("selInput"),confirmBtn=document.getElementById("confirmBtn"),toastEl=document.getElementById("toast");
function showToast(msg){toastEl.textContent=msg;toastEl.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>toastEl.classList.remove("show"),2000);}
function copyTextSafe(text){let ok=false;try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(text).catch(()=>{});ok=true;}}catch{}try{selInput.value=text;selInput.focus();selInput.select();selInput.setSelectionRange(0,text.length);if(document.execCommand&&document.execCommand("copy"))ok=true;}catch{}return ok;}
function render(){
  const kw=qEl.value.trim().toLowerCase();
  if(!activeCat&&!kw){
    backBtn.style.display="none";
    heroTitleEl.textContent="✦ Kategori Fitur Bot";
    cntEl.textContent=CATEGORIES.length+" Kategori • "+COMMANDS.length+" Fitur";
    const tp=Math.max(1,Math.ceil(CATEGORIES.length/PER_PAGE));
    if(page>tp)page=tp;if(page<1)page=1;
    pagerEl.style.display=tp>1?"flex":"none";
    pinfoEl.textContent="Hal "+page+" / "+tp;
    prevBtn.disabled=page<=1;nextBtn.disabled=page>=tp;
    const slice=CATEGORIES.slice((page-1)*PER_PAGE,page*PER_PAGE);
    contentEl.innerHTML=slice.map(c=>'<div class="cat-card" data-cat="'+c.id+'"><div class="cat-ico">'+c.icon+'</div><div style="min-width:0;flex:1;"><div class="cat-name">'+c.name+'</div><div class="cat-cnt">'+c.count+' fitur ▸</div></div></div>').join("");
    return;
  }
  backBtn.style.display=activeCat?"inline-block":"none";
  const catObj=CATEGORIES.find(c=>c.id===activeCat);
  heroTitleEl.textContent=kw?"🔍 Hasil Pencarian":(catObj?catObj.icon+" Kategori "+catObj.name:"Daftar Fitur");
  const filtered=COMMANDS.filter(c=>(!activeCat||c.cat===activeCat)&&(!kw||c.cmd.toLowerCase().includes(kw)||c.cat.toLowerCase().includes(kw)));
  cntEl.textContent=filtered.length+" Fitur";
  const tp=Math.max(1,Math.ceil(filtered.length/PER_PAGE));
  if(page>tp)page=tp;if(page<1)page=1;
  pagerEl.style.display=tp>1?"flex":"none";
  pinfoEl.textContent="Hal "+page+" / "+tp;
  prevBtn.disabled=page<=1;nextBtn.disabled=page>=tp;
  if(!filtered.length){contentEl.innerHTML='<div class="empty">Fitur tidak ditemukan ✨</div>';return;}
  const slice=filtered.slice((page-1)*PER_PAGE,page*PER_PAGE);
  contentEl.innerHTML=slice.map(c=>'<div class="item'+(selectedCmd===c.cmd?' sel':'')+'" data-cmd="'+c.cmd+'"><div class="ico">'+c.icon+'</div><div class="info"><div class="gname">'+PREFIX+c.cmd+'</div><div class="gdesc">Kategori '+c.catName+'</div></div></div>').join("");
}
contentEl.addEventListener("click",ev=>{
  const catCard=ev.target.closest(".cat-card");
  if(catCard){activeCat=catCard.getAttribute("data-cat");page=1;render();return;}
  const cmdCard=ev.target.closest(".item");
  if(cmdCard){selectedCmd=cmdCard.getAttribute("data-cmd");const fullCmd=PREFIX+selectedCmd;confirmBar.style.display="flex";selInput.value=fullCmd;confirmBtn.textContent="📋 Copy Command";render();}
});
backBtn.addEventListener("click",()=>{activeCat=null;qEl.value="";page=1;render();});
confirmBtn.addEventListener("click",()=>{if(!selectedCmd)return;const fullCmd=PREFIX+selectedCmd;copyTextSafe(fullCmd);showToast("✅ "+fullCmd+" disalin! Tempel & kirim di chat");});
prevBtn.addEventListener("click",()=>{if(page>1){page--;render();}});
nextBtn.addEventListener("click",()=>{page++;render();});
qEl.addEventListener("input",()=>{page=1;render();});
render();
</script>
</body>
</html>`;
}

async function handler(m, { sock }) {
  const p = m.prefix || config.command?.prefix || ".";
  const botName = config.bot?.name || "CUYARA Assistant";
  const ownerName = config.owner?.name || "@ITSME.CUYA";
  const thumbUrl = config.thumbUrl?.menu || "https://c.termai.cc/i126/Orm.jpg";

  const [thumbDataUri, { compactCats, totalCmds }] = await Promise.all([
    getInlineThumbDataUri(thumbUrl),
    Promise.resolve(buildCategoryPayload(m)),
  ]);

  let html = buildElysiaRichMenuHtml(
    p,
    botName,
    ownerName,
    thumbDataUri,
    compactCats,
    totalCmds
  );

  // Jaga ukuran HTML agar tidak melampaui batas WhatsApp richResponseMessage
  if (Buffer.byteLength(html, "utf8") > 48000 && thumbDataUri) {
    html = buildElysiaRichMenuHtml(
      p,
      botName,
      ownerName,
      "",
      compactCats,
      totalCmds
    );
  }

  const ok = await sendHtmlCard(sock, m, html, `${botName} — Rich Menu`, "🕹️", {
    quoted: m,
  });

  if (!ok) {
    const fallback =
      `╭─── ❖ 『 🕹️ *ELYSIA RICH MENU* 』 ❖\n` +
      compactCats
        .map((c) => `│ ${c[2]} *${c[1]}* (${c[3].length} fitur)`)
        .join("\n") +
      `\n╰──────────────────────────❖`;
    await m.reply(fallback);
  }
}

export { pluginConfig as config, handler };
