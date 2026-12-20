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
  name: "ludorich",
  alias: ["ludo"],
  category: "rich",
  description: "Ludo Retro Neobrutalism lawan bot: dadu, makan bidak, petak aman, jalur rumah",
  usage: ".ludorich",
  example: ".ludorich",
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
<title>Ludo Retro — CUYARA Assistant</title>
<style>
${buildGameBaseCss("arcade")}
.hud{display:grid;grid-template-columns:repeat(4,1fr);gap:5px;margin-bottom:8px;}
.pcard{background:var(--card);border:2.5px solid #0b0b0f;border-radius:8px;padding:5px 4px;text-align:center;box-shadow:3px 3px 0 #0b0b0f;opacity:.62;transition:transform .12s,opacity .12s;}
.pcard.on{opacity:1;transform:translate(-1px,-1px);box-shadow:4px 4px 0 #0b0b0f;}
.pcard .dot{display:inline-block;width:9px;height:9px;border-radius:50%;border:2px solid #0b0b0f;margin-right:3px;vertical-align:middle;}
.pcard .nm{font-size:10px;font-weight:900;text-transform:uppercase;letter-spacing:.3px;}
.pcard .sc{font-size:12px;font-weight:900;font-family:ui-monospace,monospace;margin-top:2px;color:#fff;}
.board-wrap{position:relative;width:100%;max-width:450px;margin:0 auto;}
canvas{display:block;width:100%;aspect-ratio:1/1;border-radius:10px;background:#fefce8;border:3px solid #0b0b0f;box-shadow:5px 5px 0 #0b0b0f;touch-action:none;user-select:none;-webkit-user-select:none;cursor:pointer;}
.status{margin-top:8px;background:var(--card);border:2.5px solid #0b0b0f;border-radius:8px;padding:7px 10px;box-shadow:3px 3px 0 #0b0b0f;display:flex;align-items:center;justify-content:space-between;gap:8px;}
.stxt{font-size:12px;font-weight:800;color:#fff;flex:1;line-height:1.3;}
.dice-box{width:46px;height:46px;flex:none;border-radius:10px;background:#facc15;color:#0b0b0f;border:3px solid #0b0b0f;box-shadow:3px 3px 0 #0b0b0f;display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:900;font-family:ui-monospace,monospace;cursor:pointer;user-select:none;}
.dice-box.roll{animation:shake .25s linear infinite;}
@keyframes shake{0%{transform:rotate(-8deg) scale(1.04)}50%{transform:rotate(8deg) scale(.96)}100%{transform:rotate(-8deg) scale(1.04)}}
.tok-row{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:8px;}
.tbtn{border:2.5px solid #0b0b0f;border-radius:8px;padding:8px 4px;font-size:11.5px;font-weight:900;background:#1e293b;color:#94a3b8;box-shadow:3px 3px 0 #0b0b0f;cursor:not-allowed;opacity:.55;text-transform:uppercase;}
.tbtn.pick{background:#ef4444;color:#fff;opacity:1;cursor:pointer;box-shadow:3px 3px 0 #0b0b0f;animation:pulse .7s ease-in-out infinite alternate;}
.tbtn.done{background:#16a34a;color:#fff;opacity:.75;}
@keyframes pulse{from{transform:translateY(0)}to{transform:translateY(-2px)}}
.act-row{display:grid;grid-template-columns:2fr 1fr 1fr;gap:6px;margin-top:8px;}
.act-row .btn{padding:10px 6px;font-size:12px;}
</style>
</head>
<body>
<div class="stage"><div class="app">
  <div class="top">
    <div class="logo">🎲</div>
    <div class="meta">
      <div class="title">LUDO RETRO ARENA</div>
      <div class="sub">Kocok dadu • Tap bidak menyala / tombol #1-#4 • Masuk 4 bidak ke rumah</div>
    </div>
  </div>

  <div class="hud" id="hud"></div>

  <div class="board-wrap">
    <canvas id="cv" width="450" height="450"></canvas>
  </div>

  <div class="status">
    <div class="stxt" id="stxt">Giliran kamu (MERAH)! Tekan KOCOK DADU.</div>
    <div class="dice-box" id="diceBox" title="Kocok Dadu">🎲</div>
  </div>

  <div class="tok-row" id="tokRow">
    <button class="tbtn" id="tb0" type="button">Bidak #1</button>
    <button class="tbtn" id="tb1" type="button">Bidak #2</button>
    <button class="tbtn" id="tb2" type="button">Bidak #3</button>
    <button class="tbtn" id="tb3" type="button">Bidak #4</button>
  </div>

  <div class="act-row">
    <button class="btn" id="rollBtn" type="button">🎲 KOCOK DADU</button>
    <button class="btn alt" id="modeBtn" type="button">1v3 BOT</button>
    <button class="btn red" id="rstBtn" type="button">ULANG</button>
  </div>
</div></div>

<script>
(function(){
  const cv = document.getElementById('cv');
  const ctx = cv.getContext('2d');
  const hudEl = document.getElementById('hud');
  const stxt = document.getElementById('stxt');
  const diceBox = document.getElementById('diceBox');
  const rollBtn = document.getElementById('rollBtn');
  const modeBtn = document.getElementById('modeBtn');
  const rstBtn = document.getElementById('rstBtn');
  const tBtns = [0,1,2,3].map(i => document.getElementById('tb'+i));

  const S = 30; // 15 * 30 = 450
  const PLAYERS = [
    { id:0, name:'KAMU',  color:'#ef4444', light:'#fecaca', dark:'#991b1b', start:0,  bot:false },
    { id:1, name:'BOT 1', color:'#22c55e', light:'#bbf7d0', dark:'#166534', start:13, bot:true  },
    { id:2, name:'BOT 2', color:'#facc15', light:'#fef08a', dark:'#a16207', start:26, bot:true  },
    { id:3, name:'BOT 3', color:'#3b82f6', light:'#bfdbfe', dark:'#1e40af', start:39, bot:true  },
  ];

  // 52 petak jalur luar searah jarum jam
  const TRACK = [
    [6,13],[6,12],[6,11],[6,10],[6,9],
    [5,8],[4,8],[3,8],[2,8],[1,8],[0,8],
    [0,7],
    [0,6],[1,6],[2,6],[3,6],[4,6],[5,6],
    [6,5],[6,4],[6,3],[6,2],[6,1],[6,0],
    [7,0],
    [8,0],[8,1],[8,2],[8,3],[8,4],[8,5],
    [9,6],[10,6],[11,6],[12,6],[13,6],[14,6],
    [14,7],
    [14,8],[13,8],[12,8],[11,8],[10,8],[9,8],
    [8,9],[8,10],[8,11],[8,12],[8,13],[8,14],
    [7,14],[6,14]
  ];

  // Jalur rumah (steps 51..55), step 56 = finish
  const HOME_COL = [
    [[7,13],[7,12],[7,11],[7,10],[7,9]],
    [[1,7],[2,7],[3,7],[4,7],[5,7]],
    [[7,1],[7,2],[7,3],[7,4],[7,5]],
    [[13,7],[12,7],[11,7],[10,7],[9,7]]
  ];
  const FINISH_POS = [[7,8],[6,7],[7,6],[8,7]];

  // Posisi 4 bidak di markas (yard)
  const YARD = [
    [[1.6,10.6],[3.4,10.6],[1.6,12.4],[3.4,12.4]],
    [[1.6,1.6],[3.4,1.6],[1.6,3.4],[3.4,3.4]],
    [[10.6,1.6],[12.4,1.6],[10.6,3.4],[12.4,3.4]],
    [[10.6,10.6],[12.4,10.6],[10.6,12.4],[12.4,12.4]]
  ];

  const SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
  const DICE_FACE = ['🎲','⚀','⚁','⚂','⚃','⚄','⚅'];

  let mode4 = true; // true = 1v3, false = 1v1 (Merah vs Kuning)
  let activeOrder = [0,1,2,3];
  let tokens = []; // tokens[p][t] = -1 (yard), 0..50 (track), 51..55 (home col), 56 (finished)
  let turnIdx = 0;
  let dice = 0;
  let phase = 'roll'; // 'roll' | 'pick' | 'anim' | 'over'
  let validToks = [];
  let winner = -1;
  let pulseT = 0;
  let botTimer = null;

  function clearTimers(){
    if(botTimer){ clearTimeout(botTimer); botTimer = null; }
  }

  function init(){
    clearTimers();
    activeOrder = mode4 ? [0,1,2,3] : [0,2];
    tokens = PLAYERS.map(() => [-1,-1,-1,-1]);
    turnIdx = 0;
    dice = 0;
    phase = 'roll';
    validToks = [];
    winner = -1;
    diceBox.textContent = '🎲';
    diceBox.classList.remove('roll');
    modeBtn.textContent = mode4 ? '1v3 BOT' : '1v1 BOT';
    setStatus('Giliran kamu (MERAH)! Tekan KOCOK DADU.');
    updateUI();
    draw();
  }

  function curPlayer(){ return activeOrder[turnIdx]; }

  function tokenCell(p, t){
    const s = tokens[p][t];
    if(s < 0) return { x: YARD[p][t][0] + 0.5, y: YARD[p][t][1] + 0.5, trackIdx: -1 };
    if(s <= 50){
      const idx = (PLAYERS[p].start + s) % 52;
      return { x: TRACK[idx][0] + 0.5, y: TRACK[idx][1] + 0.5, trackIdx: idx };
    }
    if(s <= 55){
      const c = HOME_COL[p][s - 51];
      return { x: c[0] + 0.5, y: c[1] + 0.5, trackIdx: -1 };
    }
    const f = FINISH_POS[p];
    return { x: f[0] + 0.5, y: f[1] + 0.5, trackIdx: -1 };
  }

  function getValidMoves(p, d){
    const out = [];
    for(let t=0; t<4; t++){
      const s = tokens[p][t];
      if(s === 56) continue;
      if(s === -1){
        if(d === 6) out.push(t);
      } else if(s + d <= 56){
        out.push(t);
      }
    }
    return out;
  }

  function setStatus(txt){ stxt.textContent = txt; }

  function updateUI(){
    const cp = curPlayer();
    hudEl.innerHTML = activeOrder.map(p => {
      const done = tokens[p].filter(v => v === 56).length;
      const on = p === cp && phase !== 'over' ? ' on' : '';
      return '<div class="pcard'+on+'" style="border-color:'+(on?PLAYERS[p].color:'#0b0b0f')+'">' +
        '<div><span class="dot" style="background:'+PLAYERS[p].color+'"></span><span class="nm">'+PLAYERS[p].name+'</span></div>' +
        '<div class="sc">🏠 '+done+'/4</div></div>';
    }).join('');
    hudEl.style.gridTemplateColumns = 'repeat('+activeOrder.length+',1fr)';

    const isHumanRoll = (cp === 0 && phase === 'roll');
    rollBtn.disabled = !isHumanRoll;
    rollBtn.style.opacity = isHumanRoll ? '1' : '.55';

    for(let i=0; i<4; i++){
      const b = tBtns[i];
      const s = tokens[0][i];
      const canPick = (cp === 0 && phase === 'pick' && validToks.includes(i));
      b.className = 'tbtn' + (s === 56 ? ' done' : canPick ? ' pick' : '');
      b.disabled = !canPick;
      const label = s === -1 ? 'BASE' : s === 56 ? 'HOME' : s >= 51 ? 'JALUR' : 'L'+s;
      b.textContent = '#'+(i+1)+' '+label;
    }
  }

  function nextTurn(){
    if(phase === 'over') return;
    turnIdx = (turnIdx + 1) % activeOrder.length;
    dice = 0;
    validToks = [];
    phase = 'roll';
    const cp = curPlayer();
    updateUI();
    draw();
    if(PLAYERS[cp].bot){
      setStatus('Giliran '+PLAYERS[cp].name+' mengocok dadu...');
      botTimer = setTimeout(() => doRoll(), 520);
    } else {
      setStatus('Giliran kamu (MERAH)! Tekan KOCOK DADU.');
    }
  }

  function doRoll(){
    if(phase !== 'roll') return;
    const cp = curPlayer();
    phase = 'anim';
    diceBox.classList.add('roll');
    updateUI();

    let ticks = 0;
    const spin = setInterval(() => {
      ticks++;
      const r = 1 + Math.floor(Math.random()*6);
      diceBox.textContent = DICE_FACE[r];
      if(ticks >= 6){
        clearInterval(spin);
        diceBox.classList.remove('roll');
        dice = 1 + Math.floor(Math.random()*6);
        diceBox.textContent = DICE_FACE[dice];
        afterRoll(cp);
      }
    }, 55);
  }

  function afterRoll(cp){
    validToks = getValidMoves(cp, dice);
    if(validToks.length === 0){
      setStatus(PLAYERS[cp].name+' dapat '+dice+' — tidak ada bidak yang bisa jalan.');
      updateUI();
      draw();
      botTimer = setTimeout(nextTurn, 750);
      return;
    }

    if(PLAYERS[cp].bot){
      phase = 'pick';
      updateUI();
      draw();
      const chosen = pickBotToken(cp, validToks, dice);
      setStatus(PLAYERS[cp].name+' dapat '+dice+' • menggerakkan bidak #'+(chosen+1));
      botTimer = setTimeout(() => moveToken(cp, chosen), 480);
    } else {
      if(validToks.length === 1){
        // Jika hanya 1 bidak yang bisa jalan, gerakkan otomatis setelah jeda singkat
        phase = 'pick';
        updateUI();
        draw();
        setStatus('Kamu dapat '+dice+'! Menggerakkan bidak #'+(validToks[0]+1)+'...');
        botTimer = setTimeout(() => moveToken(0, validToks[0]), 380);
      } else {
        phase = 'pick';
        setStatus('Kamu dapat '+dice+'! Pilih bidak menyala atau tekan tombol #1-#4.');
        updateUI();
        draw();
      }
    }
  }

  function pickBotToken(p, moves, d){
    let best = moves[0], bestScore = -999;
    for(const t of moves){
      const cur = tokens[p][t];
      const nxt = cur === -1 ? 0 : cur + d;
      let score = 0;
      if(nxt === 56) score += 120; // masuk finish
      if(cur === -1 && d === 6) score += 70; // keluar dari markas
      if(nxt <= 50){
        const idx = (PLAYERS[p].start + nxt) % 52;
        if(SAFE.has(idx)) score += 30;
        // cek bisa makan lawan
        if(!SAFE.has(idx)){
          for(const op of activeOrder){
            if(op === p) continue;
            for(let ot=0; ot<4; ot++){
              const os = tokens[op][ot];
              if(os >= 0 && os <= 50 && ((PLAYERS[op].start + os) % 52) === idx){
                score += 95;
              }
            }
          }
        }
      } else if(nxt > 50){
        score += 45 + nxt;
      }
      score += cur * 0.6 + Math.random()*5;
      if(score > bestScore){ bestScore = score; best = t; }
    }
    return best;
  }

  function moveToken(p, t){
    if(phase === 'over') return;
    clearTimers();
    phase = 'anim';
    validToks = [];
    updateUI();

    const startStep = tokens[p][t];
    const targetStep = startStep === -1 ? 0 : startStep + dice;
    const stepsLeft = startStep === -1 ? 1 : dice;
    let moved = 0;

    function hop(){
      moved++;
      tokens[p][t] = startStep === -1 ? 0 : startStep + moved;
      draw();
      if(moved < stepsLeft){
        botTimer = setTimeout(hop, 110);
      } else {
        finishMove(p, t, targetStep);
      }
    }
    hop();
  }

  function finishMove(p, t, finalStep){
    let captured = false;
    let reachedHome = (finalStep === 56);

    if(finalStep >= 0 && finalStep <= 50){
      const idx = (PLAYERS[p].start + finalStep) % 52;
      if(!SAFE.has(idx)){
        for(const op of activeOrder){
          if(op === p) continue;
          for(let ot=0; ot<4; ot++){
            const os = tokens[op][ot];
            if(os >= 0 && os <= 50 && ((PLAYERS[op].start + os) % 52) === idx){
              tokens[op][ot] = -1;
              captured = true;
            }
          }
        }
      }
    }

    draw();

    // Cek menang
    if(tokens[p].every(v => v === 56)){
      phase = 'over';
      winner = p;
      setStatus(p === 0 ? '🏆 KAMU MENANG! Semua bidak masuk rumah!' : '🤖 '+PLAYERS[p].name+' MENANG! Tekan ULANG untuk main lagi.');
      updateUI();
      draw();
      return;
    }

    // Bonus giliran jika dapat 6, makan bidak, atau masuk rumah
    if(dice === 6 || captured || reachedHome){
      const reason = captured ? 'Makan bidak! Bonus giliran!' : reachedHome ? 'Masuk rumah! Bonus giliran!' : 'Dapat 6! Bonus giliran!';
      phase = 'roll';
      dice = 0;
      updateUI();
      draw();
      if(PLAYERS[p].bot){
        setStatus(PLAYERS[p].name+': '+reason);
        botTimer = setTimeout(() => doRoll(), 620);
      } else {
        setStatus(reason+' Tekan KOCOK DADU lagi.');
      }
    } else {
      nextTurn();
    }
  }

  function drawStar(cx, cy, r){
    ctx.save();
    ctx.beginPath();
    for(let i=0;i<10;i++){
      const a = -Math.PI/2 + i*Math.PI/5;
      const rad = i%2===0 ? r : r*0.45;
      const x = cx + Math.cos(a)*rad;
      const y = cy + Math.sin(a)*rad;
      if(i===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
    }
    ctx.closePath();
    ctx.fillStyle = '#0b0b0f';
    ctx.fill();
    ctx.restore();
  }

  function drawBoard(){
    ctx.fillStyle = '#fefce8';
    ctx.fillRect(0, 0, 450, 450);

    // 4 markas sudut (6x6)
    const yards = [
      { x:0, y:9, c:PLAYERS[0].color, l:PLAYERS[0].light },
      { x:0, y:0, c:PLAYERS[1].color, l:PLAYERS[1].light },
      { x:9, y:0, c:PLAYERS[2].color, l:PLAYERS[2].light },
      { x:9, y:9, c:PLAYERS[3].color, l:PLAYERS[3].light },
    ];
    for(const y of yards){
      ctx.fillStyle = y.c;
      ctx.fillRect(y.x*S, y.y*S, 6*S, 6*S);
      ctx.strokeStyle = '#0b0b0f';
      ctx.lineWidth = 3;
      ctx.strokeRect(y.x*S, y.y*S, 6*S, 6*S);
      // Kotak putih dalam markas
      ctx.fillStyle = '#fffbeb';
      ctx.fillRect((y.x+0.8)*S, (y.y+0.8)*S, 4.4*S, 4.4*S);
      ctx.lineWidth = 2.5;
      ctx.strokeRect((y.x+0.8)*S, (y.y+0.8)*S, 4.4*S, 4.4*S);
    }

    // Slot lingkaran markas
    for(let p=0; p<4; p++){
      for(let t=0; t<4; t++){
        const [gx, gy] = YARD[p][t];
        ctx.beginPath();
        ctx.arc((gx+0.5)*S, (gy+0.5)*S, S*0.42, 0, Math.PI*2);
        ctx.fillStyle = PLAYERS[p].light;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#0b0b0f';
        ctx.stroke();
      }
    }

    // Jalur 52 petak luar
    for(let i=0; i<52; i++){
      const [gx, gy] = TRACK[i];
      let fill = '#fffbeb';
      if(i === 0) fill = PLAYERS[0].color;
      else if(i === 13) fill = PLAYERS[1].color;
      else if(i === 26) fill = PLAYERS[2].color;
      else if(i === 39) fill = PLAYERS[3].color;
      else if(SAFE.has(i)) fill = '#fde68a';
      ctx.fillStyle = fill;
      ctx.fillRect(gx*S, gy*S, S, S);
      ctx.strokeStyle = '#0b0b0f';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(gx*S, gy*S, S, S);
      if(SAFE.has(i)) drawStar((gx+0.5)*S, (gy+0.5)*S, S*0.26);
    }

    // Jalur rumah (5 petak per warna)
    for(let p=0; p<4; p++){
      for(const [gx, gy] of HOME_COL[p]){
        ctx.fillStyle = PLAYERS[p].color;
        ctx.fillRect(gx*S, gy*S, S, S);
        ctx.strokeStyle = '#0b0b0f';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(gx*S, gy*S, S, S);
      }
    }

    // Segitiga rumah tengah (3x3: cols 6..8, rows 6..8)
    const cx = 7.5*S, cy = 7.5*S;
    const tris = [
      { pts:[[6*S,9*S],[9*S,9*S],[cx,cy]], c:PLAYERS[0].color },
      { pts:[[6*S,6*S],[6*S,9*S],[cx,cy]], c:PLAYERS[1].color },
      { pts:[[6*S,6*S],[9*S,6*S],[cx,cy]], c:PLAYERS[2].color },
      { pts:[[9*S,6*S],[9*S,9*S],[cx,cy]], c:PLAYERS[3].color },
    ];
    for(const tr of tris){
      ctx.beginPath();
      ctx.moveTo(tr.pts[0][0], tr.pts[0][1]);
      ctx.lineTo(tr.pts[1][0], tr.pts[1][1]);
      ctx.lineTo(tr.pts[2][0], tr.pts[2][1]);
      ctx.closePath();
      ctx.fillStyle = tr.c;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#0b0b0f';
      ctx.stroke();
    }
    ctx.strokeStyle = '#0b0b0f';
    ctx.lineWidth = 3;
    ctx.strokeRect(6*S, 6*S, 3*S, 3*S);
  }

  function drawTokens(){
    // Kelompokkan bidak pada petak yang sama agar tidak saling menumpuk
    const groups = new Map();
    for(const p of activeOrder){
      for(let t=0; t<4; t++){
        const pos = tokenCell(p, t);
        const key = pos.x.toFixed(1)+','+pos.y.toFixed(1);
        if(!groups.has(key)) groups.set(key, []);
        groups.get(key).push({ p, t, pos });
      }
    }

    const cp = curPlayer();
    for(const list of groups.values()){
      const n = list.length;
      list.forEach((item, idx) => {
        const { p, t, pos } = item;
        let ox = 0, oy = 0;
        if(n > 1){
          const ang = (Math.PI*2*idx)/n;
          ox = Math.cos(ang)*5.5;
          oy = Math.sin(ang)*5.5;
        }
        const px = pos.x*S + ox;
        const py = pos.y*S + oy;
        const isPick = (cp === 0 && p === 0 && phase === 'pick' && validToks.includes(t));
        const r = n > 1 ? S*0.30 : S*0.36;

        if(isPick){
          const glowR = r + 4 + Math.sin(pulseT)*2.5;
          ctx.beginPath();
          ctx.arc(px, py, glowR, 0, Math.PI*2);
          ctx.fillStyle = 'rgba(250,204,21,0.55)';
          ctx.fill();
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = '#0b0b0f';
          ctx.stroke();
        }

        // Bayangan Neobrutalism
        ctx.beginPath();
        ctx.arc(px+2, py+2, r, 0, Math.PI*2);
        ctx.fillStyle = '#0b0b0f';
        ctx.fill();

        // Badan bidak
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI*2);
        ctx.fillStyle = PLAYERS[p].color;
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#0b0b0f';
        ctx.stroke();

        // Ring putih dalam + nomor bidak
        ctx.beginPath();
        ctx.arc(px, py, r*0.58, 0, Math.PI*2);
        ctx.fillStyle = '#fff';
        ctx.fill();

        ctx.fillStyle = '#0b0b0f';
        ctx.font = '900 '+(n>1?9:10)+'px ui-monospace,monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(t+1), px, py+0.5);
      });
    }
  }

  function draw(){
    drawBoard();
    drawTokens();
  }

  // Animasi denyut halus untuk bidak yang bisa dipilih
  setInterval(() => {
    if(phase === 'pick' && curPlayer() === 0){
      pulseT += 0.35;
      draw();
    }
  }, 90);

  // Tap/klik langsung pada bidak di canvas
  function handleBoardTap(clientX, clientY){
    if(phase === 'roll' && curPlayer() === 0){
      doRoll();
      return;
    }
    if(phase !== 'pick' || curPlayer() !== 0) return;
    const rect = cv.getBoundingClientRect();
    const x = (clientX - rect.left) * (450 / rect.width);
    const y = (clientY - rect.top) * (450 / rect.height);
    let best = -1, bestD = 38;
    for(const t of validToks){
      const pos = tokenCell(0, t);
      const d = Math.hypot(x - pos.x*S, y - pos.y*S);
      if(d < bestD){ bestD = d; best = t; }
    }
    if(best !== -1) moveToken(0, best);
  }

  cv.addEventListener('touchstart', (e) => {
    e.preventDefault();
    const touch = e.touches[0];
    if(touch) handleBoardTap(touch.clientX, touch.clientY);
  }, { passive: false });

  cv.addEventListener('click', (e) => {
    handleBoardTap(e.clientX, e.clientY);
  });

  rollBtn.addEventListener('click', () => {
    if(curPlayer() === 0 && phase === 'roll') doRoll();
  });
  diceBox.addEventListener('click', () => {
    if(curPlayer() === 0 && phase === 'roll') doRoll();
  });

  tBtns.forEach((btn, idx) => {
    btn.addEventListener('click', () => {
      if(curPlayer() === 0 && phase === 'pick' && validToks.includes(idx)){
        moveToken(0, idx);
      }
    });
  });

  modeBtn.addEventListener('click', () => {
    mode4 = !mode4;
    init();
  });
  rstBtn.addEventListener('click', init);

  init();
})();
</script>
</body>
</html>`;
}

async function handler(m, { sock }) {
  await sendHtmlCard(sock, m, buildHtml(), "Ludo Retro Arena", "🎲");
}

export { pluginConfig as config, handler };
export default { config: pluginConfig, handler };
