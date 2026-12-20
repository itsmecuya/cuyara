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
  name: "suikarich",
  alias: ["suika", "fruitmerge"],
  category: "rich",
  description: "Jatuhkan & gabungkan buah yang sama hingga jadi Semangka!",
  usage: ".suikarich",
  example: ".suikarich",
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
<title>Suika Fruit Merge — CUYARA Assistant</title>
<style>
${buildGameBaseCss("amber")}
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
    <div class="logo">🍈</div>
    <div class="meta">
      <div class="title">Suika Fruit Merge</div>
      <div class="sub">Tap posisi atas untuk menjatuhkan & menggabungkan buah</div>
    </div>
  </div>
  <div class="hud">
    <div class="stat"><b id="sc">0</b><span>Skor</span></div>
    <div class="stat"><b id="nx">🍒</b><span>Berikutnya</span></div>
    <div class="stat"><b id="hi">0</b><span>Rekor</span></div>
  </div>
  <canvas id="cv" width="320" height="390"></canvas>
  <div class="controls"><button class="btn" onclick="init()">↻ Reset Wadah</button></div>
</div></div>
<script>
function lsGet(k,d){try{return localStorage.getItem(k)??d}catch{return d}}
function lsSet(k,v){try{localStorage.setItem(k,v)}catch{}}
const cv=document.getElementById('cv'),ctx=cv.getContext('2d');
const TIERS=[
  {r:14,c:'#ef4444',e:'🍒',p:2},{r:19,c:'#fb7185',e:'🍓',p:4},{r:24,c:'#a855f7',e:'🍇',p:8},
  {r:29,c:'#f97316',e:'🍊',p:16},{r:35,c:'#dc2626',e:'🍎',p:32},{r:42,c:'#84cc16',e:'🍈',p:64},{r:50,c:'#16a34a',e:'🍉',p:128}
];
let balls,sc,hi=+lsGet('el_suika_hi',0),nextT,aimX,cool,over;
document.getElementById('hi').textContent=hi;
function init(){balls=[];sc=0;aimX=160;cool=0;over=false;nextT=Math.floor(Math.random()*3);hud();}
function hud(){
  document.getElementById('sc').textContent=sc;
  document.getElementById('nx').textContent=TIERS[nextT].e;
  if(sc>hi){hi=sc;lsSet('el_suika_hi',hi);document.getElementById('hi').textContent=hi;}
}
function dropAt(x){
  if(over){init();return;}
  if(cool>0)return;
  const t=TIERS[nextT];
  balls.push({x:Math.max(t.r+6,Math.min(314-t.r,x)),y:44,vx:0,vy:0,t:nextT,r:t.r});
  nextT=Math.floor(Math.random()*3);cool=16;hud();
}
cv.addEventListener('pointerdown',e=>{
  const r=cv.getBoundingClientRect();
  aimX=((e.clientX-r.left)/r.width)*320;dropAt(aimX);
});
function step(){
  if(cool>0)cool--;
  for(const b of balls){
    b.vy+=0.34;b.x+=b.vx;b.y+=b.vy;b.vx*=0.985;
    if(b.x<b.r+4){b.x=b.r+4;b.vx*=-0.4;}
    if(b.x>316-b.r){b.x=316-b.r;b.vx*=-0.4;}
    if(b.y>386-b.r){b.y=386-b.r;b.vy*=-0.25;}
  }
  for(let i=0;i<balls.length;i++){
    for(let j=i+1;j<balls.length;j++){
      const a=balls[i],b=balls[j],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy),md=a.r+b.r;
      if(d<md&&d>0.01){
        if(a.t===b.t&&a.t<TIERS.length-1){
          const nt=a.t+1;
          balls[i]={x:(a.x+b.x)/2,y:(a.y+b.y)/2,vx:0,vy:-1.5,t:nt,r:TIERS[nt].r};
          balls.splice(j,1);sc+=TIERS[nt].p;hud();break;
        }
        const ov=(md-d)/2,nx=dx/d,ny=dy/d;
        a.x-=nx*ov;a.y-=ny*ov;b.x+=nx*ov;b.y+=ny*ov;
      }
    }
  }
  if(balls.some(b=>b.y-b.r<62&&Math.abs(b.vy)<0.4&&cool===0))over=true;
}
function loop(){
  ctx.fillStyle='#1b140d';ctx.fillRect(0,0,320,390);
  ctx.strokeStyle='rgba(245,158,11,.45)';ctx.setLineDash([6,6]);ctx.beginPath();ctx.moveTo(0,62);ctx.lineTo(320,62);ctx.stroke();ctx.setLineDash([]);
  if(!over)step();
  ctx.textAlign='center';ctx.textBaseline='middle';
  for(const b of balls){
    const tr=TIERS[b.t];
    ctx.fillStyle=tr.c;ctx.beginPath();ctx.arc(b.x,b.y,b.r,0,Math.PI*2);ctx.fill();
    ctx.font=\`\${Math.round(b.r*1.15)}px sans-serif\`;ctx.fillText(tr.e,b.x,b.y+1);
  }
  if(over){
    ctx.fillStyle='rgba(0,0,0,.72)';ctx.fillRect(0,150,320,95);
    ctx.fillStyle='#fff';ctx.font='bold 22px sans-serif';ctx.fillText('WADAH PENUH!',160,190);
    ctx.fillStyle='#fde68a';ctx.font='13px sans-serif';ctx.fillText('Tap untuk ulang',160,218);
  }
  requestAnimationFrame(loop);
}
init();loop();
</script>
</body>
</html>`;
}

async function handler(m, { sock }) {
  await sendHtmlCard(sock, m, buildHtml(), "Suika Fruit Merge", "🍈", { quoted: m });
}

export { pluginConfig as config, handler };
