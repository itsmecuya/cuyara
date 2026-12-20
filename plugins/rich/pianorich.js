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
  name: "pianorich",
  alias: ["pianotiles", "tilesrich"],
  category: "rich",
  description: "Tap ubin piano yang jatuh seirama dengan nada synth!",
  usage: ".pianorich",
  example: ".pianorich",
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
<title>Piano Tiles Rush — CUYARA Assistant</title>
<style>
${buildGameBaseCss("puzzle")}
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
    <div class="logo">🎹</div>
    <div class="meta">
      <div class="title">Piano Tiles Rush</div>
      <div class="sub">Ketuk ubin biru sebelum melewati garis bawah</div>
    </div>
  </div>
  <div class="hud">
    <div class="stat"><b id="sc">0</b><span>Skor</span></div>
    <div class="stat"><b id="sp">1.0x</b><span>Kecepatan</span></div>
    <div class="stat"><b id="hi">0</b><span>Rekor</span></div>
  </div>
  <canvas id="cv" width="320" height="400"></canvas>
  <div class="controls"><button class="btn" onclick="init()">↻ Ulang</button></div>
</div></div>
<script>
function lsGet(k,d){try{return localStorage.getItem(k)??d}catch{return d}}
function lsSet(k,v){try{localStorage.setItem(k,v)}catch{}}
const cv=document.getElementById('cv'),ctx=cv.getContext('2d');
const NOTES=[261.6,293.7,329.6,349.2,392,440,493.9,523.3];
let tiles,sc,hi=+lsGet('el_piano_hi',0),speed,over,ac;
document.getElementById('hi').textContent=hi;
function beep(n){try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();const o=ac.createOscillator(),g=ac.createGain();o.type='triangle';o.frequency.value=NOTES[n%NOTES.length];g.gain.setValueAtTime(.18,ac.currentTime);g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+.22);o.connect(g);g.connect(ac.destination);o.start();o.stop(ac.currentTime+.22);}catch{}}
function init(){
  tiles=[];sc=0;speed=3.0;over=false;
  for(let i=0;i<5;i++)tiles.push({col:Math.floor(Math.random()*4),y:-i*100-95,hit:false});
  hud();
}
function hud(){
  document.getElementById('sc').textContent=sc;
  document.getElementById('sp').textContent=(speed/3).toFixed(1)+'x';
  if(sc>hi){hi=sc;lsSet('el_piano_hi',hi);document.getElementById('hi').textContent=hi;}
}
cv.addEventListener('pointerdown',e=>{
  if(over){init();return;}
  const r=cv.getBoundingClientRect();
  const x=((e.clientX-r.left)/r.width)*320,y=((e.clientY-r.top)/r.height)*400;
  const col=Math.floor(x/80);
  const target=tiles.find(t=>!t.hit&&t.col===col&&y>=t.y-10&&y<=t.y+105);
  if(target){target.hit=true;sc++;speed=Math.min(8.5,3+sc*0.06);beep(sc);hud();}
  else{over=true;}
});
function loop(){
  ctx.fillStyle='#0c1324';ctx.fillRect(0,0,320,400);
  ctx.strokeStyle='#1e293b';ctx.lineWidth=1;
  for(let i=1;i<4;i++){ctx.beginPath();ctx.moveTo(i*80,0);ctx.lineTo(i*80,400);ctx.stroke();}
  if(!over){
    tiles.forEach(t=>t.y+=speed);
    const topY=Math.min(...tiles.map(t=>t.y));
    if(topY>-5)tiles.push({col:Math.floor(Math.random()*4),y:topY-100,hit:false});
    for(const t of tiles){if(!t.hit&&t.y>395){over=true;break;}}
    tiles=tiles.filter(t=>t.y<460);
  }
  tiles.forEach(t=>{
    ctx.fillStyle=t.hit?'rgba(59,130,246,.22)':'#3b82f6';
    ctx.fillRect(t.col*80+4,t.y,72,94);
  });
  if(over){
    ctx.fillStyle='rgba(0,0,0,.72)';ctx.fillRect(0,150,320,95);
    ctx.fillStyle='#fff';ctx.font='bold 22px sans-serif';ctx.textAlign='center';ctx.fillText('GAME OVER',160,190);
    ctx.fillStyle='#93c5fd';ctx.font='13px sans-serif';ctx.fillText('Tap layar untuk main lagi',160,218);
  }
  requestAnimationFrame(loop);
}
init();loop();
</script>
</body>
</html>`;
}

async function handler(m, { sock }) {
  await sendHtmlCard(sock, m, buildHtml(), "Piano Tiles Rush", "🎹", { quoted: m });
}

export { pluginConfig as config, handler };
