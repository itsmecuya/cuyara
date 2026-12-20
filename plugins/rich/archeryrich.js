/**
———–·「 Information 」·–———
✧ bot name: CUYARA Automation
✧ getsc & website: github.com/itsme-cuya
✧ creator/dev: SURYA ALFARIZKY @ITSME.CUYA
✧ channel: https://whatsapp.com/channel/0029Vb9lh6PC6Zvq7Mq3H40d
————–· 「 YT : @ITSME-CUYA 」·–————
 */
import { sendHtmlCard, buildGameBaseCss } from "../../src/lib/features/rich-engine.js";

const pluginConfig = {
  name: "archeryrich",
  alias: ["panahan", "archery"],
  category: "rich",
  description: "Bidik & lepaskan panah ke papan target bergerak (10 anak panah)",
  usage: ".archeryrich",
  example: ".archeryrich",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 1,
  isEnabled: true,
};

function buildHtml() {
  return `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"/>
<title>Archery Bullseye — CUYARA Assistant</title>
<style>
${buildGameBaseCss("teal")}
.hud{display:flex;justify-content:space-between;gap:6px;margin-bottom:8px;}
.stat{flex:1;background:var(--card);border:1px solid var(--line);border-radius:10px;padding:6px 8px;text-align:center;}
.stat b{display:block;font-size:15px;color:#fff;}
.stat span{font-size:10px;color:var(--soft);}
canvas{display:block;width:100%;border-radius:12px;background:#090d16;border:1px solid var(--line);touch-action:none;}
.controls{display:flex;gap:8px;margin-top:8px;}
.controls .btn{flex:1;}

</style>
</head>
<body>
<div class="stage"><div class="app">
  <div class="top">
    <div class="logo">🏹</div>
    <div class="meta">
      <div class="title">Archery Bullseye</div>
      <div class="sub">Tap untuk menembak panah tepat di tengah target bergerak</div>
    </div>
  </div>
  <div class="hud">
    <div class="stat"><b id="sc">0</b><span>Skor</span></div>
    <div class="stat"><b id="ar">10</b><span>Panah</span></div>
    <div class="stat"><b id="hi">0</b><span>Rekor</span></div>
  </div>
  <canvas id="cv" width="320" height="390"></canvas>
  <div class="controls"><button class="btn" onclick="shoot()">🏹 Tembak</button><button class="btn alt" onclick="init()">↻ Ulang</button></div>
</div></div>
<script>
function lsGet(k,d){try{return localStorage.getItem(k)??d}catch{return d}}
function lsSet(k,v){try{localStorage.setItem(k,v)}catch{}}
const cv=document.getElementById('cv'),ctx=cv.getContext('2d');
let tx,tv,arrow,arrows,sc,hi=+lsGet('el_arch_hi',0),msg,over;
document.getElementById('hi').textContent=hi;
function init(){tx=160;tv=2.6;arrow=null;arrows=10;sc=0;msg='';over=false;hud();}
function hud(){
  document.getElementById('sc').textContent=sc;
  document.getElementById('ar').textContent=arrows;
  if(sc>hi){hi=sc;lsSet('el_arch_hi',hi);document.getElementById('hi').textContent=hi;}
}
function shoot(){
  if(over){init();return;}
  if(!arrow&&arrows>0){arrow={x:160,y:345};arrows--;hud();}
}
cv.addEventListener('pointerdown',e=>{e.preventDefault();shoot();});
function loop(){
  ctx.fillStyle='#08161a';ctx.fillRect(0,0,320,390);
  if(!over){
    tx+=tv;
    if(tx<55||tx>265)tv*=-1;
    if(arrow){
      arrow.y-=16;
      if(arrow.y<=90){
        const d=Math.abs(arrow.x-tx);
        let pts=0;
        if(d<12){pts=10;msg='🎯 BULLSEYE +10!';}
        else if(d<25){pts=7;msg='✨ MANTAP +7';}
        else if(d<42){pts=4;msg='👍 KENA +4';}
        else msg='💨 MELESET!';
        sc+=pts;arrow=null;tv=(tv>0?1:-1)*(2.6+Math.random()*2.2);hud();
        if(arrows<=0)over=true;
      }
    }
  }
  // Target rings
  [[42,'#e2e8f0'],[32,'#0ea5e9'],[22,'#ef4444'],[11,'#fbbf24']].forEach(([r,c])=>{
    ctx.fillStyle=c;ctx.beginPath();ctx.arc(tx,90,r,0,Math.PI*2);ctx.fill();
  });
  // Bow
  ctx.strokeStyle='#14b8a6';ctx.lineWidth=4;ctx.beginPath();ctx.arc(160,360,34,Math.PI,0);ctx.stroke();
  if(arrow){ctx.fillStyle='#fef08a';ctx.fillRect(arrow.x-2,arrow.y-18,4,28);}
  if(msg){ctx.fillStyle='#99f6e4';ctx.font='bold 15px sans-serif';ctx.textAlign='center';ctx.fillText(msg,160,235);}
  if(over){
    ctx.fillStyle='rgba(0,0,0,.72)';ctx.fillRect(0,155,320,95);
    ctx.fillStyle='#fff';ctx.font='bold 20px sans-serif';ctx.textAlign='center';ctx.fillText('SKOR AKHIR: '+sc,160,194);
    ctx.fillStyle='#99f6e4';ctx.font='13px sans-serif';ctx.fillText('Tap untuk main lagi',160,222);
  }
  requestAnimationFrame(loop);
}
init();loop();
</script>
</body>
</html>`;
}

async function handler(m, { sock }) {
  await sendHtmlCard(sock, m, buildHtml(), "Archery Bullseye", "🏹", { quoted: m });
}

export { pluginConfig as config, handler };
