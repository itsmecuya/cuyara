/**
———–·「 Information 」·–———
✧ bot name: @ITSME.CUYA
✧ getsc & website: @ITSME.CUYAspace.my.id
✧ creator/dev: @ITSME.CUYA
✧ channel: Insstagram.com/Itsme.Cuya
————–· 「 YT : @ITSME.CUYA 」·–————
 */
import { sendHtmlCard, buildGameBaseCss, safeJson } from "../features/rich-engine.js";
import { getDatabase } from "../data/database.js";

export const CHESS_GLYPH = {
  wK: "♔", wQ: "♕", wR: "♖", wB: "♗", wN: "♘", wP: "♙",
  bK: "♚", bQ: "♛", bR: "♜", bB: "♝", bN: "♞", bP: "♟",
};

export function createInitialChessState(whiteJid, blackJid, whiteName, blackName) {
  return {
    type: "chess",
    startedAt: Date.now(),
    white: whiteJid,
    black: blackJid,
    whiteName: whiteName || String(whiteJid).split("@")[0],
    blackName: blackName || String(blackJid).split("@")[0],
    turn: "w",
    board: [
      ["bR", "bN", "bB", "bQ", "bK", "bB", "bN", "bR"],
      ["bP", "bP", "bP", "bP", "bP", "bP", "bP", "bP"],
      [null, null, null, null, null, null, null, null],
      [null, null, null, null, null, null, null, null],
      [null, null, null, null, null, null, null, null],
      [null, null, null, null, null, null, null, null],
      ["wP", "wP", "wP", "wP", "wP", "wP", "wP", "wP"],
      ["wR", "wN", "wB", "wQ", "wK", "wB", "wN", "wR"],
    ],
    castle: { wK: true, wQ: true, bK: true, bQ: true },
    ep: null,
    lastMove: null,
    history: [],
    capW: [],
    capB: [],
  };
}

function inBounds(r, c) {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}
function colorOf(p) {
  return p ? p[0] : null;
}

export function findKing(bd, col) {
  const target = col + "K";
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (bd[r][c] === target) return { r, c };
    }
  }
  return null;
}

export function isSquareAttacked(bd, r, c, byCol) {
  const pDir = byCol === "w" ? 1 : -1;
  for (const dc of [-1, 1]) {
    const pr = r + pDir, pc = c + dc;
    if (inBounds(pr, pc) && bd[pr][pc] === byCol + "P") return true;
  }
  const kJumps = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
  for (const [dr, dc] of kJumps) {
    const nr = r + dr, nc = c + dc;
    if (inBounds(nr, nc) && bd[nr][nc] === byCol + "N") return true;
  }
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const nr = r + dr, nc = c + dc;
      if (inBounds(nr, nc) && bd[nr][nc] === byCol + "K") return true;
    }
  }
  for (const [dr, dc] of [[-1,0],[1,0],[0,-1],[0,1]]) {
    let nr = r + dr, nc = c + dc;
    while (inBounds(nr, nc)) {
      const p = bd[nr][nc];
      if (p) {
        if (p === byCol + "R" || p === byCol + "Q") return true;
        break;
      }
      nr += dr; nc += dc;
    }
  }
  for (const [dr, dc] of [[-1,-1],[-1,1],[1,-1],[1,1]]) {
    let nr = r + dr, nc = c + dc;
    while (inBounds(nr, nc)) {
      const p = bd[nr][nc];
      if (p) {
        if (p === byCol + "B" || p === byCol + "Q") return true;
        break;
      }
      nr += dr; nc += dc;
    }
  }
  return false;
}

export function inCheck(bd, col) {
  const k = findKing(bd, col);
  if (!k) return true;
  return isSquareAttacked(bd, k.r, k.c, col === "w" ? "b" : "w");
}

function pseudoMovesFor(bd, r, c, cst, epSq) {
  const p = bd[r][c];
  if (!p) return [];
  const col = p[0], opp = col === "w" ? "b" : "w", tp = p[1], mv = [];
  if (tp === "P") {
    const dir = col === "w" ? -1 : 1, startR = col === "w" ? 6 : 1, promoR = col === "w" ? 0 : 7;
    if (inBounds(r + dir, c) && !bd[r + dir][c]) {
      mv.push({ sr: r, sc: c, er: r + dir, ec: c, promo: r + dir === promoR });
      if (r === startR && !bd[r + 2 * dir][c]) {
        mv.push({ sr: r, sc: c, er: r + 2 * dir, ec: c, doublePawn: true });
      }
    }
    for (const dc of [-1, 1]) {
      const nr = r + dir, nc = c + dc;
      if (!inBounds(nr, nc)) continue;
      if (bd[nr][nc] && colorOf(bd[nr][nc]) === opp) {
        mv.push({ sr: r, sc: c, er: nr, ec: nc, promo: nr === promoR });
      } else if (epSq && epSq.r === nr && epSq.c === nc) {
        mv.push({ sr: r, sc: c, er: nr, ec: nc, isEp: true });
      }
    }
  } else if (tp === "N") {
    for (const [dr, dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) {
      const nr = r + dr, nc = c + dc;
      if (inBounds(nr, nc) && colorOf(bd[nr][nc]) !== col) mv.push({ sr: r, sc: c, er: nr, ec: nc });
    }
  } else if (tp === "B" || tp === "R" || tp === "Q") {
    const dirs = [];
    if (tp !== "B") dirs.push([-1,0],[1,0],[0,-1],[0,1]);
    if (tp !== "R") dirs.push([-1,-1],[-1,1],[1,-1],[1,1]);
    for (const [dr, dc] of dirs) {
      let nr = r + dr, nc = c + dc;
      while (inBounds(nr, nc)) {
        if (!bd[nr][nc]) mv.push({ sr: r, sc: c, er: nr, ec: nc });
        else {
          if (colorOf(bd[nr][nc]) === opp) mv.push({ sr: r, sc: c, er: nr, ec: nc });
          break;
        }
        nr += dr; nc += dc;
      }
    }
  } else if (tp === "K") {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const nr = r + dr, nc = c + dc;
        if (inBounds(nr, nc) && colorOf(bd[nr][nc]) !== col) mv.push({ sr: r, sc: c, er: nr, ec: nc });
      }
    }
    const row = col === "w" ? 7 : 0;
    if (r === row && c === 4 && !isSquareAttacked(bd, row, 4, opp)) {
      if (
        cst[col + "K"] && !bd[row][5] && !bd[row][6] && bd[row][7] === col + "R" &&
        !isSquareAttacked(bd, row, 5, opp) && !isSquareAttacked(bd, row, 6, opp)
      ) {
        mv.push({ sr: row, sc: 4, er: row, ec: 6, castle: "K" });
      }
      if (
        cst[col + "Q"] && !bd[row][3] && !bd[row][2] && !bd[row][1] && bd[row][0] === col + "R" &&
        !isSquareAttacked(bd, row, 3, opp) && !isSquareAttacked(bd, row, 2, opp)
      ) {
        mv.push({ sr: row, sc: 4, er: row, ec: 2, castle: "Q" });
      }
    }
  }
  return mv;
}

function applyMoveOnBoard(bd, m, promoPiece = "Q") {
  const nb = bd.map((r) => r.slice());
  const p = nb[m.sr][m.sc];
  const col = p[0];
  let cap = nb[m.er][m.ec];
  if (m.isEp) {
    const capR = col === "w" ? m.er + 1 : m.er - 1;
    cap = nb[capR][m.ec];
    nb[capR][m.ec] = null;
  }
  nb[m.er][m.ec] = m.promo ? col + promoPiece : p;
  nb[m.sr][m.sc] = null;
  if (m.castle === "K") {
    nb[m.sr][5] = nb[m.sr][7];
    nb[m.sr][7] = null;
  }
  if (m.castle === "Q") {
    nb[m.sr][3] = nb[m.sr][0];
    nb[m.sr][0] = null;
  }
  return { nb, cap };
}

export function legalMovesFor(bd, r, c, cst, epSq) {
  const p = bd[r][c];
  if (!p) return [];
  const col = p[0];
  return pseudoMovesFor(bd, r, c, cst, epSq).filter((m) => {
    const { nb } = applyMoveOnBoard(bd, m, "Q");
    return !inCheck(nb, col);
  });
}

export function allLegalMoves(bd, col, cst, epSq) {
  const list = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (colorOf(bd[r][c]) === col) {
        const ms = legalMovesFor(bd, r, c, cst, epSq);
        for (const m of ms) list.push(m);
      }
    }
  }
  return list;
}

function sqName(r, c) {
  return "abcdefgh"[c] + (8 - r);
}

export function buildChessMpRichHtml(s, extraStatus = "") {
  const allLegalMap = {};
  const legalList = allLegalMoves(s.board, s.turn, s.castle, s.ep);
  for (const m of legalList) {
    const key = `${m.sr},${m.sc}`;
    if (!allLegalMap[key]) allLegalMap[key] = [];
    allLegalMap[key].push({ er: m.er, ec: m.ec, cap: Boolean(s.board[m.er][m.ec] || m.isEp), promo: Boolean(m.promo) });
  }

  const wChk = inCheck(s.board, "w");
  const bChk = inCheck(s.board, "b");
  const wK = findKing(s.board, "w");
  const bK = findKing(s.board, "b");

  const payload = {
    board: s.board,
    turn: s.turn,
    whiteName: s.whiteName,
    blackName: s.blackName,
    lastMove: s.lastMove,
    history: s.history,
    capW: s.capW,
    capB: s.capB,
    legalMap: allLegalMap,
    wChkSquare: wChk && wK ? wK : null,
    bChkSquare: bChk && bK ? bK : null,
    extraStatus,
    flippedDefault: s.turn === "b",
  };

  return `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"/>
<title>Catur Multiplayer — Elysia Assistant</title>
<style>
${buildGameBaseCss("board")}
.lock-banner{background:#160f0a;border:2px solid #facc15;border-radius:8px;padding:6px 9px;margin-bottom:7px;display:flex;align-items:center;justify-content:space-between;gap:6px;}
.lock-txt{font-size:11px;font-weight:900;color:#fde68a;line-height:1.3;}
.cmd-pill{background:#facc15;color:#0b0b0f;font-family:ui-monospace,monospace;font-size:12px;font-weight:900;padding:4px 8px;border-radius:6px;border:2px solid #0b0b0f;white-space:nowrap;}
.p-strip{display:flex;align-items:center;justify-content:space-between;gap:6px;background:var(--card);border:2.5px solid #0b0b0f;border-radius:8px;padding:6px 9px;box-shadow:3px 3px 0 #0b0b0f;margin-bottom:6px;}
.p-strip.turn{border-color:#facc15;background:var(--card2);box-shadow:3px 3px 0 #facc15;}
.p-info{display:flex;align-items:center;gap:7px;min-width:0;flex:1;}
.p-badge{width:26px;height:26px;border-radius:6px;border:2px solid #0b0b0f;display:flex;align-items:center;justify-content:center;font-size:16px;font-weight:900;flex:none;}
.p-badge.w{background:#fef3c7;color:#0b0b0f;}
.p-badge.b{background:#1e293b;color:#f8fafc;}
.p-name{font-size:11.5px;font-weight:900;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.p-cap{font-size:11px;color:#fbbf24;min-height:14px;letter-spacing:-1px;}
.turn-tag{font-size:10px;font-weight:900;padding:3px 7px;border-radius:5px;background:#0b0b0f;color:#a3aab8;border:1.5px solid #483324;}
.turn-tag.on{background:#facc15;color:#0b0b0f;border-color:#0b0b0f;}
.board-outer{position:relative;width:100%;max-width:420px;margin:0 auto;padding:6px;background:#271a12;border:3px solid #0b0b0f;border-radius:10px;box-shadow:5px 5px 0 #0b0b0f;}
.board{display:grid;grid-template-columns:repeat(8,1fr);width:100%;aspect-ratio:1/1;border:2.5px solid #0b0b0f;border-radius:4px;overflow:hidden;user-select:none;-webkit-user-select:none;}
.sq{position:relative;aspect-ratio:1/1;display:flex;align-items:center;justify-content:center;cursor:pointer;}
.sq.light{background:#f3dfb6;}
.sq.dark{background:#a66d43;}
.sq.sel{background:#facc15!important;}
.sq.last{box-shadow:inset 0 0 0 3px rgba(56,189,248,.9);}
.sq.chk{background:#ef4444!important;}
.sq .coord-f{position:absolute;right:2px;bottom:1px;font-size:8px;font-weight:900;opacity:.7;pointer-events:none;line-height:1;}
.sq .coord-r{position:absolute;left:2px;top:2px;font-size:8px;font-weight:900;opacity:.7;pointer-events:none;line-height:1;}
.sq.light .coord-f,.sq.light .coord-r{color:#78350f;}
.sq.dark .coord-f,.sq.dark .coord-r{color:#fef3c7;}
.pc{font-size:clamp(22px,6.8vw,34px);line-height:1;pointer-events:none;}
.pc.w{color:#ffffff;text-shadow:0 2px 0 #0b0b0f,-1.5px -1.5px 0 #0b0b0f,1.5px -1.5px 0 #0b0b0f,-1.5px 1.5px 0 #0b0b0f,1.5px 1.5px 0 #0b0b0f;}
.pc.b{color:#18181b;text-shadow:0 1.5px 0 #f8fafc,-1px -1px 0 #f8fafc,1px -1px 0 #f8fafc,-1px 1px 0 #f8fafc,1px 1px 0 #f8fafc;}
.dot{width:30%;height:30%;border-radius:50%;background:rgba(15,23,42,.45);pointer-events:none;}
.ring{position:absolute;inset:3px;border-radius:50%;border:3.5px solid rgba(239,68,68,.88);pointer-events:none;}
.hist{margin-top:6px;background:#160f0a;border:2px solid #0b0b0f;border-radius:7px;padding:5px 8px;font-family:ui-monospace,monospace;font-size:10.5px;color:#fde68a;white-space:nowrap;overflow-x:auto;}
.ctrl-row{display:flex;gap:6px;margin-top:7px;}
.ctrl-row .btn{flex:1;padding:8px 6px;font-size:11px;}
</style>
</head>
<body>
<div class="stage"><div class="app">
  <div class="top">
    <div class="logo">♟️</div>
    <div class="meta">
      <div class="title">CATUR MULTIPLAYER (ANTI-CURANG)</div>
      <div class="sub">Papan terkunci server • Tap bidak untuk cek koordinat, lalu ketik di chat!</div>
    </div>
  </div>

  <div class="lock-banner">
    <div class="lock-txt" id="helperTxt">${extraStatus ? extraStatus : "Tap bidak & petak tujuan untuk lihat kode ketikan"}</div>
    <div class="cmd-pill" id="cmdPill">Ketik: e2e4</div>
  </div>

  <div class="p-strip" id="topStrip">
    <div class="p-info">
      <div class="p-badge b" id="topBadge">♚</div>
      <div style="min-width:0;flex:1;">
        <div class="p-name" id="topName"></div>
        <div class="p-cap" id="topCap"></div>
      </div>
    </div>
    <div class="turn-tag" id="topTag">MENUNGGU</div>
  </div>

  <div class="board-outer">
    <div class="board" id="board"></div>
  </div>

  <div class="p-strip" id="botStrip" style="margin-top:6px;margin-bottom:0;">
    <div class="p-info">
      <div class="p-badge w" id="botBadge">♔</div>
      <div style="min-width:0;flex:1;">
        <div class="p-name" id="botName"></div>
        <div class="p-cap" id="botCap"></div>
      </div>
    </div>
    <div class="turn-tag" id="botTag">GILIRAN</div>
  </div>

  <div class="hist" id="hist">Riwayat: -</div>

  <div class="ctrl-row">
    <button class="btn alt" id="btnFlip" type="button">🔄 BALIK SUDUT PANDANG</button>
    <button class="btn" id="btnCopy" type="button">📋 SALIN KODE LANGKAH</button>
  </div>
</div></div>
<script>
(function(){
  const S = ${safeJson(payload)};
  const GLYPH = {
    wK:'♔', wQ:'♕', wR:'♖', wB:'♗', wN:'♘', wP:'♙',
    bK:'♚', bQ:'♛', bR:'♜', bB:'♝', bN:'♞', bP:'♟'
  };
  let flipped = Boolean(S.flippedDefault);
  let sel = null;
  let previewMove = null;
  let suggestedCmd = S.turn === 'w' ? 'e2e4' : 'e7e5';

  function copyMoveImmediate(code) {
    let copied = false;
    try {
      const ta = document.createElement('textarea');
      ta.value = code;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      ta.setSelectionRange(0, code.length);
      copied = document.execCommand('copy');
      document.body.removeChild(ta);
    } catch (err) {}
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code).catch(() => {});
        copied = true;
      }
    } catch (err) {}

    const pill = document.getElementById('cmdPill');
    const helper = document.getElementById('helperTxt');
    pill.textContent = '📋 ' + code + ' (TERSALIN!)';
    pill.style.background = '#22c55e';
    pill.style.color = '#04130a';
    helper.textContent = '✅ Otomatis tersalin! Tinggal Paste & Kirim di chat: ' + code;
    setTimeout(() => {
      pill.style.background = '#facc15';
      pill.style.color = '#0b0b0f';
      pill.textContent = '📋 ' + code;
    }, 1400);
  }

  function sqCode(r, c) { return 'abcdefgh'[c] + (8 - r); }

  function render() {
    const wTitle = S.whiteName + ' (PUTIH)';
    const bTitle = S.blackName + ' (HITAM)';
    const topIsBlack = !flipped;

    document.getElementById('topBadge').className = 'p-badge ' + (topIsBlack ? 'b' : 'w');
    document.getElementById('topBadge').textContent = topIsBlack ? '♚' : '♔';
    document.getElementById('topName').textContent = topIsBlack ? bTitle : wTitle;
    document.getElementById('topCap').textContent = (topIsBlack ? S.capB : S.capW).map(x => GLYPH[x]).join('');
    const topTurn = S.turn === (topIsBlack ? 'b' : 'w');
    document.getElementById('topStrip').classList.toggle('turn', topTurn);
    document.getElementById('topTag').className = 'turn-tag' + (topTurn ? ' on' : '');
    document.getElementById('topTag').textContent = topTurn ? '🎯 GILIRAN' : 'MENUNGGU';

    document.getElementById('botBadge').className = 'p-badge ' + (topIsBlack ? 'w' : 'b');
    document.getElementById('botBadge').textContent = topIsBlack ? '♔' : '♚';
    document.getElementById('botName').textContent = topIsBlack ? wTitle : bTitle;
    document.getElementById('botCap').textContent = (topIsBlack ? S.capW : S.capB).map(x => GLYPH[x]).join('');
    const botTurn = S.turn === (topIsBlack ? 'w' : 'b');
    document.getElementById('botStrip').classList.toggle('turn', botTurn);
    document.getElementById('botTag').className = 'turn-tag' + (botTurn ? ' on' : '');
    document.getElementById('botTag').textContent = botTurn ? '🎯 GILIRAN' : 'MENUNGGU';

    const bd = document.getElementById('board');
    bd.innerHTML = '';
    const legalMoves = sel ? (S.legalMap[sel.r + ',' + sel.c] || []) : [];

    for (let vr = 0; vr < 8; vr++) {
      for (let vc = 0; vc < 8; vc++) {
        const r = flipped ? 7 - vr : vr;
        const c = flipped ? 7 - vc : vc;
        const sq = document.createElement('div');
        let cls = 'sq ' + ((r + c) % 2 === 0 ? 'light' : 'dark');
        if (sel && sel.r === r && sel.c === c) cls += ' sel';
        if (previewMove && ((previewMove.sr === r && previewMove.sc === c) || (previewMove.er === r && previewMove.ec === c))) cls += ' sel';
        if (S.lastMove && ((S.lastMove.sr === r && S.lastMove.sc === c) || (S.lastMove.er === r && S.lastMove.ec === c))) cls += ' last';
        if ((S.wChkSquare && S.wChkSquare.r === r && S.wChkSquare.c === c) || (S.bChkSquare && S.bChkSquare.r === r && S.bChkSquare.c === c)) cls += ' chk';
        sq.className = cls;

        if (vc === 0) {
          const rl = document.createElement('span');
          rl.className = 'coord-r';
          rl.textContent = 8 - r;
          sq.appendChild(rl);
        }
        if (vr === 7) {
          const fl = document.createElement('span');
          fl.className = 'coord-f';
          fl.textContent = 'abcdefgh'[c];
          sq.appendChild(fl);
        }

        const p = S.board[r][c];
        if (p) {
          const sp = document.createElement('span');
          sp.className = 'pc ' + p[0];
          sp.textContent = GLYPH[p];
          sq.appendChild(sp);
        }

        const lm = legalMoves.find(m => m.er === r && m.ec === c);
        if (lm) {
          const ind = document.createElement('div');
          ind.className = lm.cap ? 'ring' : 'dot';
          sq.appendChild(ind);
        }

        sq.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          const hit = legalMoves.find(m => m.er === r && m.ec === c);
          if (sel && hit) {
            const fromSq = sqCode(sel.r, sel.c);
            const toSq = sqCode(r, c);
            if (fromSq === 'e1' && toSq === 'g1' && S.board[sel.r][sel.c] === 'wK') {
              suggestedCmd = 'o-o';
            } else if (fromSq === 'e1' && toSq === 'c1' && S.board[sel.r][sel.c] === 'wK') {
              suggestedCmd = 'o-o-o';
            } else if (fromSq === 'e8' && toSq === 'g8' && S.board[sel.r][sel.c] === 'bK') {
              suggestedCmd = 'o-o';
            } else if (fromSq === 'e8' && toSq === 'c8' && S.board[sel.r][sel.c] === 'bK') {
              suggestedCmd = 'o-o-o';
            } else {
              suggestedCmd = fromSq + toSq + (hit.promo ? 'q' : '');
            }
            previewMove = { sr: sel.r, sc: sel.c, er: r, ec: c };
            sel = null;
            copyMoveImmediate(suggestedCmd);
            render();
            return;
          }
          if (p && p[0] === S.turn) {
            sel = { r, c };
            previewMove = null;
            document.getElementById('helperTxt').textContent = '📍 Bidak ' + sqCode(r, c).toUpperCase() + ' dipilih — tap petak tujuan untuk auto-copy!';
            document.getElementById('cmdPill').textContent = sqCode(r, c) + ' → ?';
            render();
          } else {
            sel = null;
            render();
          }
        });
        bd.appendChild(sq);
      }
    }

    const hEl = document.getElementById('hist');
    if (!S.history.length) {
      hEl.textContent = 'Riwayat: Belum ada langkah';
    } else {
      const pairs = [];
      for (let i = 0; i < S.history.length; i += 2) {
        pairs.push((i/2 + 1) + '. ' + S.history[i] + (S.history[i+1] ? ' ' + S.history[i+1] : ''));
      }
      hEl.textContent = 'Riwayat: ' + pairs.slice(-7).join('  ');
    }
  }

  document.getElementById('btnFlip').onclick = () => { flipped = !flipped; render(); };
  document.getElementById('btnCopy').onclick = () => copyMoveImmediate(suggestedCmd);
  document.getElementById('cmdPill').onclick = () => copyMoveImmediate(suggestedCmd);

  render();
})();
</script>
</body>
</html>`;
}

export async function processTypedChessMove(m, sock, s, rawMove, clearActiveGameFn) {
  const turnJid = s.turn === "w" ? s.white : s.black;
  if (m.sender !== turnJid) {
    if (m.sender === s.white || m.sender === s.black) {
      await m.reply(
        `🔒 *BUKAN GILIRANMU!*\n> Sekarang giliran *@${turnJid.split("@")[0]}* (${s.turn === "w" ? "♔ Putih" : "♚ Hitam"}). Lawan tidak bisa menggerakkan bidakmu!`,
        { mentions: [turnJid] }
      );
      return true;
    }
    return false;
  }

  const token = rawMove.toLowerCase().replace(/[^a-z0-9]/g, "");
  let chosenMove = null;
  let promoChoice = "Q";
  const allLegal = allLegalMoves(s.board, s.turn, s.castle, s.ep);

  if (token === "oo" || token === "00") {
    chosenMove = allLegal.find((mv) => mv.castle === "K");
  } else if (token === "ooo" || token === "000") {
    chosenMove = allLegal.find((mv) => mv.castle === "Q");
  } else if (/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(token)) {
    const sc = token.charCodeAt(0) - 97;
    const sr = 8 - Number(token[1]);
    const ec = token.charCodeAt(2) - 97;
    const er = 8 - Number(token[3]);
    if (token[4]) promoChoice = token[4].toUpperCase();
    chosenMove = allLegal.find((mv) => mv.sr === sr && mv.sc === sc && mv.er === er && mv.ec === ec);
  }

  if (!chosenMove) {
    const inChk = inCheck(s.board, s.turn);
    await m.reply(
      `❌ Langkah *${rawMove.toUpperCase()}* tidak sah!${inChk ? " ⚠️ Rajamu sedang terkena *SKAK*, lindungi Raja terlebih dahulu." : ""}\n` +
        `> Gunakan format koordinat \`asal tujuan\`, contoh: \`e2e4\`, \`g1f3\`, atau \`o-o\` (rokade).`
    );
    return true;
  }

  const piece = s.board[chosenMove.sr][chosenMove.sc];
  const col = piece[0], tp = piece[1];
  const { nb, cap } = applyMoveOnBoard(s.board, chosenMove, promoChoice);
  s.board = nb;

  if (cap) {
    if (col === "w") s.capW.push(cap);
    else s.capB.push(cap);
  }

  if (piece === "wK") { s.castle.wK = false; s.castle.wQ = false; }
  if (piece === "bK") { s.castle.bK = false; s.castle.bQ = false; }
  if ((chosenMove.sr === 7 && chosenMove.sc === 0) || (chosenMove.er === 7 && chosenMove.ec === 0)) s.castle.wQ = false;
  if ((chosenMove.sr === 7 && chosenMove.sc === 7) || (chosenMove.er === 7 && chosenMove.ec === 7)) s.castle.wK = false;
  if ((chosenMove.sr === 0 && chosenMove.sc === 0) || (chosenMove.er === 0 && chosenMove.ec === 0)) s.castle.bQ = false;
  if ((chosenMove.sr === 0 && chosenMove.sc === 7) || (chosenMove.er === 0 && chosenMove.ec === 7)) s.castle.bK = false;

  s.ep = chosenMove.doublePawn ? { r: (chosenMove.sr + chosenMove.er) / 2, c: chosenMove.sc } : null;
  s.lastMove = { sr: chosenMove.sr, sc: chosenMove.sc, er: chosenMove.er, ec: chosenMove.ec };

  let notation =
    chosenMove.castle === "K"
      ? "O-O"
      : chosenMove.castle === "Q"
        ? "O-O-O"
        : `${sqName(chosenMove.sr, chosenMove.sc)}→${sqName(chosenMove.er, chosenMove.ec)}${chosenMove.promo ? "=" + promoChoice : ""}`;

  s.turn = col === "w" ? "b" : "w";
  const nextMoves = allLegalMoves(s.board, s.turn, s.castle, s.ep);
  const nextInCheck = inCheck(s.board, s.turn);
  if (nextInCheck) notation += nextMoves.length === 0 ? "#" : "+";
  s.history.push(notation);

  const db = getDatabase();

  if (nextMoves.length === 0) {
    clearActiveGameFn(m.chat);
    if (nextInCheck) {
      db.updateKoin(m.sender, 3500);
      db.updateExp(m.sender, 500);
      const html = buildChessMpRichHtml(s, `🏆 SKAKMAT! ${col === "w" ? s.whiteName : s.blackName} MENANG!`);
      await sendHtmlCard(sock, m, html, `Catur MP: ${notation} (SKAKMAT)`, "🏆", { quoted: m });
      await sock.sendMessage(
        m.chat,
        {
          text:
            `🏆 *SKAKMAT! CATUR MULTIPLAYER SELESAI*

` +
            `> 👑 Pemenang : *@${m.sender.split("@")[0]}* (${col === "w" ? "♔ Putih" : "♚ Hitam"})
` +
            `> 👣 Langkah Terakhir : *${notation}*
` +
            `> 💰 Hadiah : *+3.500 Koin* & *+500 EXP*`,
          mentions: [s.white, s.black],
        },
        { quoted: m }
      );
    } else {
      db.updateKoin(s.white, 750);
      db.updateKoin(s.black, 750);
      const html = buildChessMpRichHtml(s, "🤝 STALEMATE (SERI)!");
      await sendHtmlCard(sock, m, html, `Catur MP: ${notation} (SERI)`, "🤝", { quoted: m });
      await sock.sendMessage(
        m.chat,
        {
          text: `🤝 *STALEMATE (SERI)!* Masing-masing pemain mendapatkan *+750 Koin*.`,
          mentions: [s.white, s.black],
        },
        { quoted: m }
      );
    }
    return true;
  }

  const nextJid = s.turn === "w" ? s.white : s.black;
  const nextName = s.turn === "w" ? s.whiteName : s.blackName;
  const statusBanner = `${nextInCheck ? "⚠️ SKAK! " : ""}Giliran ${nextName} (${s.turn === "w" ? "PUTIH" : "HITAM"})`;
  const html = buildChessMpRichHtml(s, statusBanner);
  await sendHtmlCard(sock, m, html, `Catur MP • ${notation}`, "♟️", { quoted: m });
  await sock.sendMessage(
    m.chat,
    {
      text:
        `♟️ *Langkah:* \`${notation}\`${cap ? ` (makan ${CHESS_GLYPH[cap]})` : ""}${nextInCheck ? " — ⚠️ *SKAK!*" : ""}
` +
        `🎯 *Giliran:* @${nextJid.split("@")[0]} (${s.turn === "w" ? "♔ Putih" : "♚ Hitam"})
` +
        `> _Ketik langkahmu di chat (contoh: \`e7e5\` atau \`g8f6\`), lawan tidak bisa menggerakkan bidakmu!_`,
      mentions: [nextJid],
    }
  );
  return true;
}
