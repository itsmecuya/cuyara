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
  name: "stackrich",
  alias: ["towerstack", "stackgame"],
  category: "rich",
  description: "Susun balok neon setinggi mungkin dengan timing presisi",
  usage: ".stackrich",
  example: ".stackrich",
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
<title>Tower Stack — CUYARA Assistant</title>
<style>
${buildGameBaseCss("arcade")}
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
    <div class="logo">🏗️</div>
    <div class="meta">
      <div class="title">Tower Stack</div>
      <div class="sub">Tap layar untuk menjatuhkan balok tepat di atas menara</div>
    </div>
  </div>
  <div class="hud">
    <div class="stat"><b id="sc">0</b><span>Tinggi</span></div>
    <div class="stat"><b id="cb">0x</b><span>Combo</span></div>
    <div class="stat"><b id="hi">0</b><span>Rekor</span></div>
  </div>
  <canvas id="cv" width="320" height="400"></canvas>
  <div class="controls"><button class="btn" onclick="drop()">⬇️ Jatuhkan</button><button class="btn alt" onclick="init()">↻ Ulang</button></div>
</div></div>
<script>
function lsGet(k,d){try{return localStorage.getItem(k)??d}catch{return d}}
function lsSet(k,v){try{localStorage.setItem(k,v)}catch{}}
const cv=document.getElementById('cv'),ctx=cv.getContext('2d');
let stack,cur,sc,cb,hi=+lsGet('el_stack_hi',0),over,camY;
document.getElementById('hi').textContent=hi;
const H=22,COL=i=>\`hsl(\${(i*22+200)%360},85%,60%)\`;
function init(){
  stack=[{x:85,w:150,y:360,c:COL(0)}];
  sc=0;cb=0;over=false;camY=0;
  spawn();updateHud();
}
function spawn(){
  const top=stack[stack.length-1];
  const dir=stack.length%2?1:-1;
  cur={x:dir>0?0:320-top.w,w:top.w,y:top.y-H,vx:dir*(2.4+Math.min(sc*0.14,4.5)),c:COL(stack.length)};
}
function updateHud(){
  document.getElementById('sc').textContent=sc;
  document.getElementById('cb').textContent=cb+'x';
  if(sc>hi){hi=sc;lsSet('el_stack_hi',hi);document.getElementById('hi').textContent=hi;}
}
function drop(){
  if(over){init();return;}
  const top=stack[stack.length-1];
  const diff=cur.x-top.x;
  if(Math.abs(diff)>=cur.w){over=true;return;}
  if(Math.abs(diff)<6){
    cb++;cur.x=top.x;cur.w=Math.min(180,cur.w+(cb>=3?6:0));
  }else{
    cb=0;
    if(diff>0){cur.w-=diff;}
    else{cur.w+=diff;cur.x=top.x;}
  }
  stack.push({...cur});sc++;
  if(stack.length>10)camY=(stack.length-10)*H;
  updateHud();spawn();
}
cv.addEventListener('pointerdown',e=>{e.preventDefault();drop();});
function loop(){
  ctx.clearRect(0,0,320,400);
  if(!over&&cur){
    cur.x+=cur.vx;
    if(cur.x<=0){cur.x=0;cur.vx=Math.abs(cur.vx);}
    if(cur.x+cur.w>=320){cur.x=320-cur.w;cur.vx=-Math.abs(cur.vx);}
  }
  ctx.save();ctx.translate(0,camY);
  for(const b of stack){ctx.fillStyle=b.c;ctx.fillRect(b.x,b.y,b.w,H-2);}
  if(!over&&cur){ctx.fillStyle=cur.c;ctx.fillRect(cur.x,cur.y,cur.w,H-2);}
  ctx.restore();
  if(over){
    ctx.fillStyle='rgba(0,0,0,.65)';ctx.fillRect(0,150,320,100);
    ctx.fillStyle='#fff';ctx.font='bold 22px sans-serif';ctx.textAlign='center';
    ctx.fillText('GAME OVER',160,192);
    ctx.font='13px sans-serif';ctx.fillStyle='#94a3b8';
    ctx.fillText('Tap untuk main lagi',160,220);
  }
  requestAnimationFrame(loop);
}
init();loop();
</script>
</body>
</html>`;
}

async function handler(m, { sock }) {
  await sendHtmlCard(sock, m, buildHtml(), "Tower Stack", "🏗️", { quoted: m });
}

export { pluginConfig as config, handler };
