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
  name: "spaceshootrich",
  alias: ["galaxyshoot", "spaceshooter"],
  category: "rich",
  description: "Tembak gelombang pesawat alien dengan kontrol sentuh halus",
  usage: ".spaceshootrich",
  example: ".spaceshootrich",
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
<title>Galaxy Shooter — CUYARA Assistant</title>
<style>
${buildGameBaseCss("sky")}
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
    <div class="logo">🚀</div>
    <div class="meta">
      <div class="title">Galaxy Shooter</div>
      <div class="sub">Geser jari di layar untuk gerak & tembak otomatis</div>
    </div>
  </div>
  <div class="hud">
    <div class="stat"><b id="sc">0</b><span>Skor</span></div>
    <div class="stat"><b id="lv">3</b><span>Nyawa</span></div>
    <div class="stat"><b id="hi">0</b><span>Rekor</span></div>
  </div>
  <canvas id="cv" width="320" height="400"></canvas>
  <div class="controls"><button class="btn" onclick="init()">↻ Mulai Ulang</button></div>
</div></div>
<script>
function lsGet(k,d){try{return localStorage.getItem(k)??d}catch{return d}}
function lsSet(k,v){try{localStorage.setItem(k,v)}catch{}}
const cv=document.getElementById('cv'),ctx=cv.getContext('2d');
let px,bullets,enemies,parts,sc,lv,hi=+lsGet('el_space_hi',0),tick,over,power;
document.getElementById('hi').textContent=hi;
function init(){
  px=160;bullets=[];enemies=[];parts=[];sc=0;lv=3;tick=0;over=false;power=0;hud();
}
function hud(){
  document.getElementById('sc').textContent=sc;
  document.getElementById('lv').textContent='❤️'.repeat(Math.max(0,lv))||'💀';
  if(sc>hi){hi=sc;lsSet('el_space_hi',hi);document.getElementById('hi').textContent=hi;}
}
function move(e){
  const r=cv.getBoundingClientRect();
  const cx=(e.touches?e.touches[0].clientX:e.clientX)-r.left;
  px=Math.max(18,Math.min(302,(cx/r.width)*320));
}
cv.addEventListener('pointermove',e=>{if(e.buttons||e.pointerType==='touch')move(e);});
cv.addEventListener('pointerdown',e=>{if(over)init();else move(e);});
cv.addEventListener('touchmove',e=>{e.preventDefault();move(e);},{passive:false});
function boom(x,y,c){for(let i=0;i<8;i++)parts.push({x,y,vx:(Math.random()-.5)*4,vy:(Math.random()-.5)*4,l:18,c});}
function loop(){
  ctx.fillStyle='#050914';ctx.fillRect(0,0,320,400);
  if(!over){
    tick++;
    if(tick%11===0){
      bullets.push({x:px,y:348,vx:0});
      if(power>0){bullets.push({x:px-10,y:354,vx:-0.8},{x:px+10,y:354,vx:0.8});power--;}
    }
    const rate=Math.max(18,46-Math.floor(sc/120)*3);
    if(tick%rate===0){
      const hp=sc>200&&Math.random()<.25?2:1;
      enemies.push({x:20+Math.random()*280,y:-16,vy:1.6+Math.min(sc/400,2.5),hp,c:hp>1?'#f59e0b':'#fb7185'});
    }
    bullets.forEach(b=>{b.x+=b.vx;b.y-=7;});
    bullets=bullets.filter(b=>b.y>-10);
    enemies.forEach(en=>{en.y+=en.vy;});
    for(let i=enemies.length-1;i>=0;i--){
      const en=enemies[i];
      for(let j=bullets.length-1;j>=0;j--){
        const b=bullets[j];
        if(Math.hypot(en.x-b.x,en.y-b.y)<17){
          bullets.splice(j,1);en.hp--;
          if(en.hp<=0){
            boom(en.x,en.y,en.c);sc+=15;if(Math.random()<.12)power=45;
            enemies.splice(i,1);hud();
          }
          break;
        }
      }
    }
    for(let i=enemies.length-1;i>=0;i--){
      const en=enemies[i];
      if(en.y>390||Math.hypot(en.x-px,en.y-362)<20){
        boom(en.x,en.y,'#ef4444');enemies.splice(i,1);lv--;hud();
        if(lv<=0)over=true;
      }
    }
  }
  ctx.fillStyle='#38bdf8';
  bullets.forEach(b=>ctx.fillRect(b.x-2,b.y-7,4,12));
  enemies.forEach(en=>{
    ctx.fillStyle=en.c;ctx.beginPath();ctx.moveTo(en.x,en.y+13);ctx.lineTo(en.x-13,en.y-10);ctx.lineTo(en.x+13,en.y-10);ctx.closePath();ctx.fill();
  });
  parts.forEach(p=>{p.x+=p.vx;p.y+=p.vy;p.l--;ctx.fillStyle=p.c;ctx.fillRect(p.x,p.y,3,3);});
  parts=parts.filter(p=>p.l>0);
  // Player ship
  ctx.fillStyle='#38bdf8';ctx.beginPath();ctx.moveTo(px,346);ctx.lineTo(px-15,374);ctx.lineTo(px+15,374);ctx.closePath();ctx.fill();
  if(over){
    ctx.fillStyle='rgba(0,0,0,.7)';ctx.fillRect(0,150,320,95);
    ctx.fillStyle='#fff';ctx.font='bold 22px sans-serif';ctx.textAlign='center';ctx.fillText('GAME OVER',160,190);
    ctx.fillStyle='#bae6fd';ctx.font='13px sans-serif';ctx.fillText('Tap layar untuk main lagi',160,218);
  }
  requestAnimationFrame(loop);
}
init();loop();
</script>
</body>
</html>`;
}

async function handler(m, { sock }) {
  await sendHtmlCard(sock, m, buildHtml(), "Galaxy Shooter", "🚀", { quoted: m });
}

export { pluginConfig as config, handler };
