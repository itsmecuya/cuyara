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
  name: "fruitrich",
  alias: ["fruitslice", "ninjafruit"],
  category: "rich",
  description: "Tebas buah terbang dengan swipe jari, hindari bom!",
  usage: ".fruitrich",
  example: ".fruitrich",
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
<title>Fruit Slice Ninja — CUYARA Assistant</title>
<style>
${buildGameBaseCss("snake")}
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
    <div class="logo">🍉</div>
    <div class="meta">
      <div class="title">Fruit Slice Ninja</div>
      <div class="sub">Geser jari untuk membelah buah, jangan sentuh bom 💣</div>
    </div>
  </div>
  <div class="hud">
    <div class="stat"><b id="sc">0</b><span>Skor</span></div>
    <div class="stat"><b id="lv">3</b><span>Nyawa</span></div>
    <div class="stat"><b id="hi">0</b><span>Rekor</span></div>
  </div>
  <canvas id="cv" width="320" height="390"></canvas>
  <div class="controls"><button class="btn" onclick="init()">↻ Main Lagi</button></div>
</div></div>
<script>
function lsGet(k,d){try{return localStorage.getItem(k)??d}catch{return d}}
function lsSet(k,v){try{localStorage.setItem(k,v)}catch{}}
const cv=document.getElementById('cv'),ctx=cv.getContext('2d');
const FRUITS=['🍉','🍊','🍋','🍓','🍇','🥝','🍑'];
let items,trail,sc,lv,hi=+lsGet('el_fruit_hi',0),tick,over,down=false;
document.getElementById('hi').textContent=hi;
function init(){items=[];trail=[];sc=0;lv=3;tick=0;over=false;hud();}
function hud(){
  document.getElementById('sc').textContent=sc;
  document.getElementById('lv').textContent='❤️'.repeat(Math.max(0,lv))||'💥';
  if(sc>hi){hi=sc;lsSet('el_fruit_hi',hi);document.getElementById('hi').textContent=hi;}
}
function pt(e){
  const r=cv.getBoundingClientRect();
  const t=e.touches?e.touches[0]:e;
  return {x:((t.clientX-r.left)/r.width)*320,y:((t.clientY-r.top)/r.height)*390};
}
function sliceAt(p){
  trail.push({...p,l:8});
  for(let i=items.length-1;i>=0;i--){
    const it=items[i];
    if(!it.cut&&Math.hypot(it.x-p.x,it.y-p.y)<26){
      it.cut=true;
      if(it.bomb){lv=0;over=true;hud();}
      else{sc+=10;hud();}
      items.splice(i,1);
    }
  }
}
cv.addEventListener('pointerdown',e=>{down=true;if(over)init();else sliceAt(pt(e));});
cv.addEventListener('pointermove',e=>{if(down&&!over)sliceAt(pt(e));});
window.addEventListener('pointerup',()=>down=false);
function loop(){
  ctx.fillStyle='#08140d';ctx.fillRect(0,0,320,390);
  if(!over){
    tick++;
    if(tick%38===0){
      const bomb=Math.random()<0.18;
      items.push({x:40+Math.random()*240,y:405,vx:(Math.random()-.5)*3.4,vy:-(9.5+Math.random()*2.8),bomb,em:bomb?'💣':FRUITS[Math.floor(Math.random()*FRUITS.length)]});
    }
    for(let i=items.length-1;i>=0;i--){
      const it=items[i];
      it.x+=it.vx;it.y+=it.vy;it.vy+=0.21;
      if(it.y>430){
        if(!it.bomb){lv--;hud();if(lv<=0)over=true;}
        items.splice(i,1);
      }
    }
  }
  ctx.font='32px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  items.forEach(it=>ctx.fillText(it.em,it.x,it.y));
  if(trail.length>1){
    ctx.strokeStyle='#86efac';ctx.lineWidth=4;ctx.beginPath();
    trail.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));
    ctx.stroke();
  }
  trail.forEach(p=>p.l--);trail=trail.filter(p=>p.l>0);
  if(over){
    ctx.fillStyle='rgba(0,0,0,.72)';ctx.fillRect(0,145,320,95);
    ctx.fillStyle='#fff';ctx.font='bold 22px sans-serif';ctx.fillText('GAME OVER',160,184);
    ctx.fillStyle='#86efac';ctx.font='13px sans-serif';ctx.fillText('Tap untuk main lagi',160,214);
  }
  requestAnimationFrame(loop);
}
init();loop();
</script>
</body>
</html>`;
}

async function handler(m, { sock }) {
  await sendHtmlCard(sock, m, buildHtml(), "Fruit Slice Ninja", "🍉", { quoted: m });
}

export { pluginConfig as config, handler };
