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
  name: "billiardrich",
  alias: ["billiard", "poolrich"],
  category: "rich",
  description: "Main biliar 8-ball dengan bidikan sentuh, tongkat cue, dan tombol presisi",
  usage: ".billiardrich",
  example: ".billiardrich",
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
<title>Pocket 8-Ball — CUYARA Assistant</title>
<style>
${buildGameBaseCss("casino")}
.hud{display:flex;justify-content:space-between;gap:6px;margin-bottom:8px;}
.stat{flex:1;background:var(--card);border:2.5px solid #0b0b0f;border-radius:8px;padding:6px 8px;text-align:center;box-shadow:3px 3px 0 #0b0b0f;}
.stat b{display:block;font-size:15px;color:#fff;font-family:ui-monospace,monospace;}
.stat span{font-size:10px;color:var(--soft);font-weight:800;text-transform:uppercase;}
canvas{display:block;width:100%;border-radius:8px;background:#065f46;border:3px solid #0b0b0f;box-shadow:4px 4px 0 #0b0b0f;touch-action:none;user-select:none;-webkit-user-select:none;}
.pbar-wrap{margin-top:8px;background:var(--card);border:2.5px solid #0b0b0f;border-radius:8px;padding:6px 8px;box-shadow:3px 3px 0 #0b0b0f;display:flex;align-items:center;gap:8px;}
.pbar-track{flex:1;height:12px;background:#0b0b0f;border-radius:4px;overflow:hidden;border:1.5px solid #0b0b0f;}
.pbar-fill{height:100%;width:65%;background:linear-gradient(90deg,#22c55e,#fbbf24,#ef4444);transition:width .08s;}
.controls{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:8px;}
.controls .btn{padding:9px 6px;font-size:12px;}
</style>
</head>
<body>
<div class="stage"><div class="app">
  <div class="top">
    <div class="logo">🎱</div>
    <div class="meta">
      <div class="title">Pocket 8-Ball</div>
      <div class="sub">Tarik di meja untuk bidik & sodok, atau pakai tombol bawah</div>
    </div>
  </div>
  <div class="hud">
    <div class="stat"><b id="sc">0 / 7</b><span>Masuk</span></div>
    <div class="stat"><b id="sh">0</b><span>Sodokan</span></div>
    <div class="stat"><b id="st">SIAP</b><span>Status</span></div>
  </div>
  <canvas id="cv" width="320" height="390"></canvas>
  <div class="pbar-wrap">
    <span style="font-size:10px;font-weight:900;color:#fbbf24;">POWER</span>
    <div class="pbar-track"><div class="pbar-fill" id="pbar"></div></div>
    <span id="pval" style="font-size:11px;font-weight:900;font-family:monospace;min-width:34px;text-align:right;">65%</span>
  </div>
  <div class="controls">
    <button class="btn alt" onclick="nudge(-0.14)">◀ Bidik</button>
    <button class="btn alt" onclick="nudge(0.14)">Bidik ▶</button>
    <button class="btn alt" onclick="cyclePow()">⚡ Kuat</button>
    <button class="btn" onclick="shootBtn()">🎱 SODOK</button>
  </div>
  <div style="margin-top:6px;"><button class="btn alt" style="width:100%;" onclick="init()">↻ Susun Ulang Meja</button></div>
</div></div>
<script>
const cv=document.getElementById('cv'),ctx=cv.getContext('2d');
const pbar=document.getElementById('pbar'),pval=document.getElementById('pval');
const POCKETS=[[18,18],[302,18],[18,195],[302,195],[18,372],[302,372]];
const BALLS_CFG=[
  {c:'#facc15',n:'1'},{c:'#2563eb',n:'2'},{c:'#ef4444',n:'3'},
  {c:'#7c3aed',n:'4'},{c:'#f97316',n:'5'},{c:'#16a34a',n:'6'},{c:'#111827',n:'8'}
];
let balls,sc,sh,aimAng,aimPow,dragging=false,dragStart=null,dragCur=null;
function init(){
  sc=0;sh=0;aimAng=-Math.PI/2;aimPow=0.65;dragging=false;dragStart=null;dragCur=null;
  balls=[{x:160,y:305,vx:0,vy:0,c:'#ffffff',n:'',cue:true}];
  let k=0;
  for(let r=0;r<3;r++){
    for(let c=0;c<=r;c++){
      if(k>=BALLS_CFG.length)break;
      const cfg=BALLS_CFG[k++];
      balls.push({x:160+(c-r/2)*25,y:128-r*22,vx:0,vy:0,c:cfg.c,n:cfg.n});
    }
  }
  hud();
}
function isMoving(){return balls.some(b=>Math.hypot(b.vx,b.vy)>0.08);}
function hud(){
  document.getElementById('sc').textContent=sc+' / '+BALLS_CFG.length;
  document.getElementById('sh').textContent=sh;
  document.getElementById('st').textContent=balls.length===1?'MENANG!':(isMoving()?'GERAK':'SIAP');
  const pct=Math.round(aimPow*100);
  pbar.style.width=pct+'%';
  pval.textContent=pct+'%';
}
function nudge(da){aimAng+=da;hud();}
function cyclePow(){aimPow=aimPow>=0.95?0.35:Math.min(1,+(aimPow+0.2).toFixed(2));hud();}
function shootWith(ang,pow){
  if(isMoving()||balls.length===1)return;
  const cue=balls[0];
  const spd=4+pow*14;
  cue.vx=Math.cos(ang)*spd;
  cue.vy=Math.sin(ang)*spd;
  sh++;hud();
}
function shootBtn(){shootWith(aimAng,aimPow);}
function getPt(e){
  const r=cv.getBoundingClientRect();
  const src=e.touches&&e.touches[0]?e.touches[0]:(e.changedTouches&&e.changedTouches[0]?e.changedTouches[0]:e);
  return {x:((src.clientX-r.left)/r.width)*320,y:((src.clientY-r.top)/r.height)*390};
}
function onStart(e){
  if(e.cancelable)e.preventDefault();
  if(balls.length===1){init();return;}
  if(isMoving())return;
  const p=getPt(e);
  dragging=true;dragStart=p;dragCur=p;
  const cue=balls[0];
  aimAng=Math.atan2(p.y-cue.y,p.x-cue.x);
  hud();
}
function onMove(e){
  if(!dragging)return;
  if(e.cancelable)e.preventDefault();
  dragCur=getPt(e);
  const dx=dragStart.x-dragCur.x,dy=dragStart.y-dragCur.y;
  const dist=Math.hypot(dx,dy);
  if(dist>8){
    aimAng=Math.atan2(dy,dx);
    aimPow=Math.max(0.2,Math.min(1,dist/110));
    hud();
  }
}
function onEnd(e){
  if(!dragging)return;
  if(e&&e.cancelable)e.preventDefault();
  const dx=dragStart.x-dragCur.x,dy=dragStart.y-dragCur.y;
  const dist=Math.hypot(dx,dy);
  dragging=false;
  if(dist>14){
    shootWith(Math.atan2(dy,dx),Math.max(0.25,Math.min(1,dist/110)));
  }else{
    // Tap langsung ke arah bola target = bidik ke titik tap & sodok
    const cue=balls[0];
    aimAng=Math.atan2(dragStart.y-cue.y,dragStart.x-cue.x);
    shootWith(aimAng,aimPow);
  }
  dragStart=null;dragCur=null;
}
cv.addEventListener('touchstart',onStart,{passive:false});
cv.addEventListener('touchmove',onMove,{passive:false});
cv.addEventListener('touchend',onEnd,{passive:false});
cv.addEventListener('mousedown',onStart);
window.addEventListener('mousemove',onMove);
window.addEventListener('mouseup',onEnd);

function step(){
  let moving=false;
  for(const b of balls){
    b.x+=b.vx;b.y+=b.vy;b.vx*=0.982;b.vy*=0.982;
    if(Math.hypot(b.vx,b.vy)<0.07){b.vx=0;b.vy=0;}else moving=true;
    if(b.x<22){b.x=22;b.vx=Math.abs(b.vx)*0.86;}
    if(b.x>298){b.x=298;b.vx=-Math.abs(b.vx)*0.86;}
    if(b.y<22){b.y=22;b.vy=Math.abs(b.vy)*0.86;}
    if(b.y>368){b.y=368;b.vy=-Math.abs(b.vy)*0.86;}
  }
  for(let i=0;i<balls.length;i++)for(let j=i+1;j<balls.length;j++){
    const a=balls[i],b=balls[j],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
    if(d<22&&d>0.01){
      const nx=dx/d,ny=dy/d,ov=(22-d)/2;
      a.x-=nx*ov;a.y-=ny*ov;b.x+=nx*ov;b.y+=ny*ov;
      const dv=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny;
      if(dv>0){a.vx-=dv*nx*0.96;a.vy-=dv*ny*0.96;b.vx+=dv*nx*0.96;b.vy+=dv*ny*0.96;}
    }
  }
  for(let i=balls.length-1;i>=0;i--){
    const b=balls[i];
    if(POCKETS.some(([px,py])=>Math.hypot(b.x-px,b.y-py)<19)){
      if(b.cue){b.x=160;b.y=305;b.vx=0;b.vy=0;}
      else{balls.splice(i,1);sc++;hud();}
    }
  }
  if(!moving&&document.getElementById('st').textContent==='GERAK')hud();
}
function loop(){
  // Meja biliar retro
  ctx.fillStyle='#0d7a52';ctx.fillRect(0,0,320,390);
  ctx.strokeStyle='#0b0b0f';ctx.lineWidth=18;ctx.strokeRect(9,9,302,372);
  ctx.strokeStyle='#b45309';ctx.lineWidth=12;ctx.strokeRect(9,9,302,372);
  ctx.strokeStyle='rgba(255,255,255,.15)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(18,305);ctx.lineTo(302,305);ctx.stroke();
  POCKETS.forEach(([px,py])=>{
    ctx.fillStyle='#0b0b0f';ctx.beginPath();ctx.arc(px,py,15,0,Math.PI*2);ctx.fill();
  });
  step();
  const cue=balls[0];
  if(!isMoving()&&balls.length>1){
    // Garis bidik putus-putus
    ctx.save();
    ctx.strokeStyle='rgba(254,240,138,.85)';ctx.setLineDash([6,5]);ctx.lineWidth=2.5;
    ctx.beginPath();ctx.moveTo(cue.x,cue.y);ctx.lineTo(cue.x+Math.cos(aimAng)*145,cue.y+Math.sin(aimAng)*145);ctx.stroke();
    ctx.setLineDash([]);
    // Tongkat cue di belakang bola putih
    const pull=16+aimPow*28;
    const bx=cue.x-Math.cos(aimAng)*pull,by=cue.y-Math.sin(aimAng)*pull;
    const ex=cue.x-Math.cos(aimAng)*(pull+88),ey=cue.y-Math.sin(aimAng)*(pull+88);
    ctx.strokeStyle='#0b0b0f';ctx.lineWidth=9;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(bx,by);ctx.lineTo(ex,ey);ctx.stroke();
    ctx.strokeStyle='#f59e0b';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(bx,by);ctx.lineTo(ex,ey);ctx.stroke();
    ctx.restore();
  }
  balls.forEach(b=>{
    ctx.fillStyle=b.c;ctx.beginPath();ctx.arc(b.x,b.y,11,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#0b0b0f';ctx.lineWidth=2;ctx.stroke();
    if(b.n){
      ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(b.x,b.y,5,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#0b0b0f';ctx.font='bold 8px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(b.n,b.x,b.y+0.5);
    }
  });
  if(balls.length===1){
    ctx.fillStyle='#0b0b0f';ctx.fillRect(36,154,248,84);
    ctx.fillStyle='#fbbf24';ctx.fillRect(32,150,248,84);
    ctx.strokeStyle='#0b0b0f';ctx.lineWidth=3;ctx.strokeRect(32,150,248,84);
    ctx.fillStyle='#0b0b0f';ctx.font='900 20px sans-serif';ctx.textAlign='center';ctx.fillText('🏆 SAPU BERSIH!',156,186);
    ctx.font='bold 12px sans-serif';ctx.fillText('Tap meja untuk main lagi',156,214);
  }
  requestAnimationFrame(loop);
}
init();loop();
</script>
</body>
</html>`;
}

async function handler(m, { sock }) {
  await sendHtmlCard(sock, m, buildHtml(), "Pocket 8-Ball", "🎱", { quoted: m });
}

export { pluginConfig as config, handler };
