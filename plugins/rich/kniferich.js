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
  name: "kniferich",
  alias: ["knifehit", "lemparpisau"],
  category: "rich",
  description: "Lempar pisau ke papan kayu berputar tanpa menabrak pisau lain",
  usage: ".kniferich",
  example: ".kniferich",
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
<title>Knife Hit — CUYARA Assistant</title>
<style>
${buildGameBaseCss("board")}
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
    <div class="logo">🔪</div>
    <div class="meta">
      <div class="title">Knife Hit</div>
      <div class="sub">Tap layar untuk melempar pisau ke target berputar</div>
    </div>
  </div>
  <div class="hud">
    <div class="stat"><b id="st">1</b><span>Stage</span></div>
    <div class="stat"><b id="lf">6</b><span>Pisau</span></div>
    <div class="stat"><b id="sc">0</b><span>Skor</span></div>
    <div class="stat"><b id="hi">0</b><span>Rekor</span></div>
  </div>
  <canvas id="cv" width="320" height="390"></canvas>
  <div class="controls"><button class="btn" onclick="throwK()">🔪 Lempar</button><button class="btn alt" onclick="init()">↻ Ulang</button></div>
</div></div>
<script>
function lsGet(k,d){try{return localStorage.getItem(k)??d}catch{return d}}
function lsSet(k,v){try{localStorage.setItem(k,v)}catch{}}
const cv=document.getElementById('cv'),ctx=cv.getContext('2d');
let angle,spd,stuck,flying,left,stage,sc,hi=+lsGet('el_knife_hi',0),over;
document.getElementById('hi').textContent=hi;
function init(){stage=1;sc=0;over=false;loadStage();}
function loadStage(){
  angle=0;spd=(0.032+stage*0.006)*(stage%2?1:-1);
  stuck=[];const pre=Math.min(3,stage-1);
  for(let i=0;i<pre;i++)stuck.push((Math.PI*2/pre)*i);
  left=5+Math.min(stage,5);flying=null;hud();
}
function hud(){
  document.getElementById('st').textContent=stage;
  document.getElementById('lf').textContent=left;
  document.getElementById('sc').textContent=sc;
  if(sc>hi){hi=sc;lsSet('el_knife_hi',hi);document.getElementById('hi').textContent=hi;}
}
function throwK(){
  if(over){init();return;}
  if(!flying&&left>0)flying={y:345};
}
cv.addEventListener('pointerdown',e=>{e.preventDefault();throwK();});
function loop(){
  ctx.fillStyle='#14100d';ctx.fillRect(0,0,320,390);
  if(!over){
    angle+=spd;
    if(flying){
      flying.y-=22;
      if(flying.y<=195){
        const hitAng=((Math.PI/2-angle)%(Math.PI*2)+Math.PI*2)%(Math.PI*2);
        const crash=stuck.some(a=>{const d=Math.abs(a-hitAng);return Math.min(d,Math.PI*2-d)<0.22;});
        flying=null;
        if(crash){over=true;}
        else{
          stuck.push(hitAng);left--;sc+=10;hud();
          if(left<=0){stage++;loadStage();}
        }
      }
    }
  }
  const cx=160,cy=135,R=58;
  stuck.forEach(a=>{
    const ang=a+angle;
    ctx.save();ctx.translate(cx+Math.cos(ang)*R,cy+Math.sin(ang)*R);ctx.rotate(ang-Math.PI/2);
    ctx.fillStyle='#cbd5e1';ctx.fillRect(-3,0,6,34);ctx.fillStyle='#92400e';ctx.fillRect(-5,30,10,16);
    ctx.restore();
  });
  ctx.fillStyle='#b45309';ctx.beginPath();ctx.arc(cx,cy,R,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#fde68a';ctx.lineWidth=5;ctx.stroke();
  if(flying){ctx.fillStyle='#e2e8f0';ctx.fillRect(cx-3,flying.y,6,38);}
  else if(!over&&left>0){ctx.fillStyle='#e2e8f0';ctx.fillRect(cx-3,330,6,38);}
  if(over){
    ctx.fillStyle='rgba(0,0,0,.72)';ctx.fillRect(0,150,320,95);
    ctx.fillStyle='#fff';ctx.font='bold 22px sans-serif';ctx.textAlign='center';ctx.fillText('TERTABRAK!',160,190);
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
  await sendHtmlCard(sock, m, buildHtml(), "Knife Hit", "🔪", { quoted: m });
}

export { pluginConfig as config, handler };
