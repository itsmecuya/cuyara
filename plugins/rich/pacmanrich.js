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
  name: "pacmanrich",
  alias: ["pacman", "pacmaze"],
  category: "rich",
  description: "Makan semua pelet di labirin sambil menghindari hantu neon!",
  usage: ".pacmanrich",
  example: ".pacmanrich",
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
<title>Pac-Maze Arcade — CUYARA Assistant</title>
<style>
${buildGameBaseCss("rpg")}
.hud{display:flex;justify-content:space-between;gap:6px;margin-bottom:8px;}
.stat{flex:1;background:var(--card);border:1px solid var(--line);border-radius:10px;padding:6px 8px;text-align:center;}
.stat b{display:block;font-size:15px;color:#fff;}
.stat span{font-size:10px;color:var(--soft);}
canvas{display:block;width:100%;border-radius:12px;background:#090d16;border:1px solid var(--line);touch-action:none;}
.controls{display:flex;gap:8px;margin-top:8px;}
.controls .btn{flex:1;}
.dpad{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;max-width:210px;margin:8px auto 0;}
</style>
</head>
<body>
<div class="stage"><div class="app">
  <div class="top">
    <div class="logo">👾</div>
    <div class="meta">
      <div class="title">Pac-Maze Arcade</div>
      <div class="sub">Gunakan tombol arah atau swipe untuk makan semua titik</div>
    </div>
  </div>
  <div class="hud">
    <div class="stat"><b id="sc">0</b><span>Skor</span></div>
    <div class="stat"><b id="lv">3</b><span>Nyawa</span></div>
    <div class="stat"><b id="hi">0</b><span>Rekor</span></div>
  </div>
  <canvas id="cv" width="308" height="308"></canvas>
  <div class="dpad">
    <div></div><button class="btn alt" onclick="setDir(0,-1)">▲</button><div></div>
    <button class="btn alt" onclick="setDir(-1,0)">◀</button><button class="btn" onclick="init()">↻</button><button class="btn alt" onclick="setDir(1,0)">▶</button>
    <div></div><button class="btn alt" onclick="setDir(0,1)">▼</button><div></div>
  </div>
</div></div>
<script>
function lsGet(k,d){try{return localStorage.getItem(k)??d}catch{return d}}
function lsSet(k,v){try{localStorage.setItem(k,v)}catch{}}
const cv=document.getElementById('cv'),ctx=cv.getContext('2d');
const MAP=[
  '###########',
  '#o.......o#',
  '#.##.#.##.#',
  '#.........#',
  '#.##.#.##.#',
  '#.... ....#',
  '#.##.#.##.#',
  '#.........#',
  '#.##.#.##.#',
  '#o.......o#',
  '###########'
];
const S=28;
let grid,pac,dir,ghosts,sc,lv,hi=+lsGet('el_pac_hi',0),pow,over,win,tick;
document.getElementById('hi').textContent=hi;
function init(){
  grid=MAP.map(r=>r.split(''));
  pac={x:5,y:5};dir={x:0,y:0};
  ghosts=[{x:1,y:1,c:'#ef4444'},{x:9,y:1,c:'#f472b6'},{x:9,y:9,c:'#38bdf8'}];
  sc=0;lv=3;pow=0;over=false;win=false;tick=0;hud();
}
function setDir(x,y){dir={x,y};}
function hud(){
  document.getElementById('sc').textContent=sc;
  document.getElementById('lv').textContent='❤️'.repeat(Math.max(0,lv))||'💀';
  if(sc>hi){hi=sc;lsSet('el_pac_hi',hi);document.getElementById('hi').textContent=hi;}
}
let sx=0,sy=0;
cv.addEventListener('touchstart',e=>{sx=e.touches[0].clientX;sy=e.touches[0].clientY;});
cv.addEventListener('touchend',e=>{
  const dx=e.changedTouches[0].clientX-sx,dy=e.changedTouches[0].clientY-sy;
  if(Math.hypot(dx,dy)<16)return;
  if(Math.abs(dx)>Math.abs(dy))setDir(dx>0?1:-1,0);else setDir(0,dy>0?1:-1);
});
function can(x,y){return grid[y]&&grid[y][x]&&grid[y][x]!=='#';}
function step(){
  if(over||win)return;
  tick++;if(pow>0)pow--;
  if(tick%9===0&&can(pac.x+dir.x,pac.y+dir.y)){
    pac.x+=dir.x;pac.y+=dir.y;
    const cell=grid[pac.y][pac.x];
    if(cell==='.'){grid[pac.y][pac.x]=' ';sc+=10;hud();}
    else if(cell==='o'){grid[pac.y][pac.x]=' ';sc+=50;pow=90;hud();}
    if(!grid.some(r=>r.includes('.')||r.includes('o')))win=true;
  }
  if(tick%16===0){
    ghosts.forEach(g=>{
      const dirs=[[1,0],[-1,0],[0,1],[0,-1]].filter(([dx,dy])=>can(g.x+dx,g.y+dy));
      if(dirs.length){
        const pick=dirs[Math.floor(Math.random()*dirs.length)];
        g.x+=pick[0];g.y+=pick[1];
      }
    });
  }
  ghosts.forEach(g=>{
    if(g.x===pac.x&&g.y===pac.y){
      if(pow>0){sc+=100;g.x=1;g.y=1;hud();}
      else{lv--;pac={x:5,y:5};dir={x:0,y:0};hud();if(lv<=0)over=true;}
    }
  });
}
function loop(){
  ctx.fillStyle='#0c0a18';ctx.fillRect(0,0,308,308);
  step();
  for(let y=0;y<11;y++)for(let x=0;x<11;x++){
    const c=grid[y][x];
    if(c==='#'){ctx.fillStyle='#3b336e';ctx.fillRect(x*S+2,y*S+2,S-4,S-4);}
    else if(c==='.'){ctx.fillStyle='#fde68a';ctx.beginPath();ctx.arc(x*S+14,y*S+14,3,0,Math.PI*2);ctx.fill();}
    else if(c==='o'){ctx.fillStyle='#f59e0b';ctx.beginPath();ctx.arc(x*S+14,y*S+14,6,0,Math.PI*2);ctx.fill();}
  }
  ctx.fillStyle='#fbbf24';ctx.beginPath();ctx.arc(pac.x*S+14,pac.y*S+14,10,0.2,Math.PI*1.85);ctx.lineTo(pac.x*S+14,pac.y*S+14);ctx.fill();
  ghosts.forEach(g=>{ctx.fillStyle=pow>0?'#60a5fa':g.c;ctx.beginPath();ctx.arc(g.x*S+14,g.y*S+14,10,0,Math.PI*2);ctx.fill();});
  if(over||win){
    ctx.fillStyle='rgba(0,0,0,.72)';ctx.fillRect(0,115,308,78);
    ctx.fillStyle='#fff';ctx.font='bold 20px sans-serif';ctx.textAlign='center';
    ctx.fillText(win?'🏆 MENANG!':'GAME OVER',154,158);
  }
  requestAnimationFrame(loop);
}
init();loop();
</script>
</body>
</html>`;
}

async function handler(m, { sock }) {
  await sendHtmlCard(sock, m, buildHtml(), "Pac-Maze Arcade", "👾", { quoted: m });
}

export { pluginConfig as config, handler };
