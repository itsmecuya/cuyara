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
  name: "racerrich",
  alias: ["balaprich", "carracer"],
  category: "rich",
  description: "Balap mobil 3 jalur hindari lalu lintas dan kumpulkan koin turbo",
  usage: ".racerrich",
  example: ".racerrich",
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
<title>Neon Highway Racer — CUYARA Assistant</title>
<style>
${buildGameBaseCss("noir")}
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
    <div class="logo">🏎️</div>
    <div class="meta">
      <div class="title">Neon Highway Racer</div>
      <div class="sub">Tap kiri/kanan untuk pindah jalur & hindari tabrakan</div>
    </div>
  </div>
  <div class="hud">
    <div class="stat"><b id="sc">0</b><span>Skor</span></div>
    <div class="stat"><b id="km">120</b><span>KM/H</span></div>
    <div class="stat"><b id="hi">0</b><span>Rekor</span></div>
  </div>
  <canvas id="cv" width="320" height="390"></canvas>
  <div class="controls"><button class="btn alt" onclick="mv(-1)">◀ Kiri</button><button class="btn" onclick="init()">↻</button><button class="btn alt" onclick="mv(1)">Kanan ▶</button></div>
</div></div>
<script>
function lsGet(k,d){try{return localStorage.getItem(k)??d}catch{return d}}
function lsSet(k,v){try{localStorage.setItem(k,v)}catch{}}
const cv=document.getElementById('cv'),ctx=cv.getContext('2d');
const LANES=[70,160,250];
let lane,cars,coins,sc,hi=+lsGet('el_racer_hi',0),spd,tick,over;
document.getElementById('hi').textContent=hi;
function init(){lane=1;cars=[];coins=[];sc=0;spd=4.2;tick=0;over=false;hud();}
function mv(d){if(over){init();return;}lane=Math.max(0,Math.min(2,lane+d));}
function hud(){
  document.getElementById('sc').textContent=sc;
  document.getElementById('km').textContent=Math.round(spd*28);
  if(sc>hi){hi=sc;lsSet('el_racer_hi',hi);document.getElementById('hi').textContent=hi;}
}
cv.addEventListener('pointerdown',e=>{
  const r=cv.getBoundingClientRect();
  mv((e.clientX-r.left)<r.width/2?-1:1);
});
function loop(){
  ctx.fillStyle='#14161f';ctx.fillRect(0,0,320,390);
  ctx.fillStyle='#1f2333';ctx.fillRect(30,0,260,390);
  ctx.strokeStyle='#fbbf24';ctx.setLineDash([18,18]);ctx.lineDashOffset=-tick*spd;ctx.lineWidth=3;
  for(const x of [115,205]){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,390);ctx.stroke();}
  ctx.setLineDash([]);
  if(!over){
    tick++;if(tick%8===0){sc++;spd=Math.min(10,4.2+sc*0.008);hud();}
    if(tick%36===0){
      const l=Math.floor(Math.random()*3);
      cars.push({l,y:-60,c:['#38bdf8','#f59e0b','#a855f7'][l]});
    }
    if(tick%55===0)coins.push({l:Math.floor(Math.random()*3),y:-20});
    cars.forEach(c=>c.y+=spd);coins.forEach(c=>c.y+=spd);
    cars=cars.filter(c=>c.y<440);coins=coins.filter(c=>c.y<420);
    for(const c of cars){if(c.l===lane&&Math.abs(c.y-315)<48){over=true;}}
    for(let i=coins.length-1;i>=0;i--){if(coins[i].l===lane&&Math.abs(coins[i].y-315)<34){sc+=25;hud();coins.splice(i,1);}}
  }
  coins.forEach(c=>{ctx.fillStyle='#fbbf24';ctx.beginPath();ctx.arc(LANES[c.l],c.y,11,0,Math.PI*2);ctx.fill();});
  cars.forEach(c=>{ctx.fillStyle=c.c;ctx.fillRect(LANES[c.l]-18,c.y-26,36,52);});
  ctx.fillStyle='#ef4444';ctx.fillRect(LANES[lane]-18,289,36,52);
  ctx.fillStyle='#fef08a';ctx.fillRect(LANES[lane]-13,292,8,6);ctx.fillRect(LANES[lane]+5,292,8,6);
  if(over){
    ctx.fillStyle='rgba(0,0,0,.72)';ctx.fillRect(0,150,320,95);
    ctx.fillStyle='#fff';ctx.font='bold 22px sans-serif';ctx.textAlign='center';ctx.fillText('TABRAKAN!',160,190);
    ctx.fillStyle='#fca5a5';ctx.font='13px sans-serif';ctx.fillText('Tap untuk balap lagi',160,218);
  }
  requestAnimationFrame(loop);
}
init();loop();
</script>
</body>
</html>`;
}

async function handler(m, { sock }) {
  await sendHtmlCard(sock, m, buildHtml(), "Neon Highway Racer", "🏎️", { quoted: m });
}

export { pluginConfig as config, handler };
