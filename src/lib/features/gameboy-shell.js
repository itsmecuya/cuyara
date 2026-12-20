/**
———–·「 Information 」·–———
✧ bot name: @ITSME.CUYA
✧ getsc & website: @ITSME.CUYAspace.my.id
✧ creator/dev: @ITSME.CUYA
✧ channel: Insstagram.com/Itsme.Cuya
————–· 「 YT : @ITSME.CUYA 」·–————
 */
import { safeJson } from "./rich-engine.js";

export function buildGameBoyShellHtml({ title = "Gamepad", playerName = "PLAYER", gameScript = "" }) {
  return `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"/>
<title>${title} — Elysia Assistant</title>
<style>
*{margin:0;padding:0;box-sizing:border-box;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none;}
html,body{background:#0b0e14;color:#fff;font-family:'Courier New',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;min-height:100vh;overflow-x:hidden;}
.wrap{display:flex;justify-content:center;align-items:flex-start;padding:8px 6px;}
.shell{
  width:100%;max-width:400px;
  background:linear-gradient(160deg,#dfd9c8 0%,#cfc8b4 60%,#bfb7a2 100%);
  border-radius:18px 18px 54px 18px;
  padding:14px 16px 22px;
  box-shadow:inset 0 2px 3px rgba(255,255,255,.75),inset 0 -5px 10px rgba(0,0,0,.28),0 14px 34px rgba(0,0,0,.75);
  border:3px solid #2b2927;
  position:relative;
}
.top-brand{
  display:flex;justify-content:space-between;align-items:center;
  font-size:11px;font-weight:900;letter-spacing:1.1px;
  color:#8c2155;margin-bottom:8px;padding:0 2px;
  font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;
}
.top-brand span:last-child{color:#4b5563;font-size:10px;}
.bezel{
  background:linear-gradient(180deg,#5b586b 0%,#484556 100%);
  border-radius:12px 12px 34px 12px;
  padding:10px 12px 14px;
  box-shadow:inset 0 3px 6px rgba(0,0,0,.55),0 2px 0 rgba(255,255,255,.45);
  border:2.5px solid #2d2a38;
}
.bezel-hdr{
  display:flex;justify-content:space-between;align-items:center;
  margin-bottom:6px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;
}
.bat{display:flex;align-items:center;gap:5px;font-size:8.5px;font-weight:800;letter-spacing:1px;color:#d1d5db;}
.led{width:8px;height:8px;border-radius:50%;background:#ff3b30;box-shadow:0 0 6px #ff3b30,0 0 12px #ff3b30;}
.led.low{background:#f59e0b;box-shadow:0 0 6px #f59e0b;}
.dotm{font-size:8px;font-weight:800;letter-spacing:.7px;color:#d1d5db;text-align:right;}
.lcd-wrap{
  position:relative;width:100%;aspect-ratio:10/9;
  background:#e6f6cf;border-radius:4px;overflow:hidden;
  border:3px solid #232822;
  box-shadow:inset 0 3px 8px rgba(0,0,0,.28);
}
canvas{display:block;width:100%;height:100%;image-rendering:pixelated;touch-action:none;}
.scanlines{
  position:absolute;inset:0;pointer-events:none;
  background:repeating-linear-gradient(0deg,rgba(0,0,0,.05) 0px,rgba(0,0,0,.05) 1px,transparent 1px,transparent 3px);
}
.controls{
  display:flex;justify-content:space-between;align-items:center;
  margin-top:22px;padding:0 6px;
}
.dpad{position:relative;width:114px;height:114px;flex:none;}
.dpad-arm-h,.dpad-arm-v{
  position:absolute;background:#262936;border-radius:6px;
  box-shadow:0 4px 0 #14161f,inset 0 1px 1px rgba(255,255,255,.15);
  border:1.5px solid #14161f;
}
.dpad-arm-h{left:0;top:38px;width:114px;height:38px;}
.dpad-arm-v{left:38px;top:0;width:38px;height:114px;}
.dpad-center{
  position:absolute;left:43px;top:43px;width:28px;height:28px;
  border-radius:50%;background:radial-gradient(circle,#1e202b 30%,#2a2d3a 100%);
  pointer-events:none;z-index:2;
}
.dbtn{
  position:absolute;width:38px;height:38px;background:transparent;border:0;
  color:#8e95ab;font-size:13px;font-weight:900;display:flex;align-items:center;justify-content:center;
  cursor:pointer;z-index:3;touch-action:none;
}
.dbtn:active,.dbtn.act{color:#fff;transform:translateY(1px);}
.du{left:38px;top:0;}.dd{left:38px;bottom:0;}.dl{left:0;top:38px;}.dr{right:0;top:38px;}
.ab-cluster{
  display:flex;gap:16px;transform:rotate(-24deg);
  padding:8px 10px;border-radius:30px;background:rgba(0,0,0,.04);
}
.ab-wrap{display:flex;flex-direction:column;align-items:center;gap:4px;}
.ab-btn{
  width:46px;height:46px;border-radius:50%;border:2px solid #6e113d;
  background:radial-gradient(circle at 32% 28%,#ff5fa2 0%,#d61f69 65%,#9e134b 100%);
  box-shadow:0 4px 0 #590c30,0 6px 10px rgba(0,0,0,.35),inset 0 2px 3px rgba(255,255,255,.45);
  cursor:pointer;touch-action:none;
}
.ab-btn:active,.ab-btn.act{transform:translateY(3px);box-shadow:0 1px 0 #590c30,0 2px 4px rgba(0,0,0,.3);}
.ab-lbl{font-size:12px;font-weight:900;color:#1e3a8a;letter-spacing:1px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;}
.mid-btns{display:flex;justify-content:center;gap:26px;margin-top:24px;}
.pill-wrap{display:flex;flex-direction:column;align-items:center;transform:rotate(-24deg);}
.pill-btn{
  width:46px;height:14px;border-radius:10px;
  background:linear-gradient(180deg,#6c6a7c 0%,#4e4c5c 100%);
  border:1.5px solid #2b2a35;
  box-shadow:0 2px 0 #23222b,inset 0 1px 1px rgba(255,255,255,.3);
  cursor:pointer;touch-action:none;
}
.pill-btn:active{transform:translateY(1.5px);box-shadow:0 0 0 #23222b;}
.pill-lbl{margin-top:4px;font-size:9px;font-weight:900;letter-spacing:1.1px;color:#1e3a8a;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;}
.bot-row{display:flex;justify-content:space-between;align-items:flex-end;margin-top:18px;padding:0 4px;}
.bot-brand{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;font-weight:900;font-size:15px;color:#1e3a8a;letter-spacing:.6px;}
.bot-brand small{font-size:10px;color:#8c2155;margin-left:4px;letter-spacing:1.2px;}
.grille{display:flex;gap:6px;transform:rotate(-22deg);padding-right:6px;}
.slot{width:5px;height:28px;border-radius:3px;background:#8c8574;box-shadow:inset 0 2px 3px rgba(0,0,0,.55),1px 0 0 rgba(255,255,255,.4);}
</style>
</head>
<body>
<div class="wrap">
  <div class="shell">
    <div class="top-brand">
      <span>ELYSIA GAMEPAD</span>
      <span id="pName">BY ARTHAZY</span>
    </div>
    <div class="bezel">
      <div class="bezel-hdr">
        <div class="bat"><span class="led" id="led"></span><span>BATTERY</span></div>
        <div class="dotm">DOT MATRIX WITH STEREO SOUND</div>
      </div>
      <div class="lcd-wrap">
        <canvas id="lcd" width="240" height="216"></canvas>
        <div class="scanlines"></div>
      </div>
    </div>
    <div class="controls">
      <div class="dpad">
        <div class="dpad-arm-h"></div>
        <div class="dpad-arm-v"></div>
        <div class="dpad-center"></div>
        <button class="dbtn du" id="btnU" aria-label="Up">▲</button>
        <button class="dbtn dd" id="btnD" aria-label="Down">▼</button>
        <button class="dbtn dl" id="btnL" aria-label="Left">◀</button>
        <button class="dbtn dr" id="btnR" aria-label="Right">▶</button>
      </div>
      <div class="ab-cluster">
        <div class="ab-wrap">
          <button class="ab-btn" id="btnB" aria-label="B"></button>
          <span class="ab-lbl">B</span>
        </div>
        <div class="ab-wrap">
          <button class="ab-btn" id="btnA" aria-label="A"></button>
          <span class="ab-lbl">A</span>
        </div>
      </div>
    </div>
    <div class="mid-btns">
      <div class="pill-wrap">
        <button class="pill-btn" id="btnSel" aria-label="Select"></button>
        <span class="pill-lbl">SELECT</span>
      </div>
      <div class="pill-wrap">
        <button class="pill-btn" id="btnSta" aria-label="Start"></button>
        <span class="pill-lbl">START</span>
      </div>
    </div>
    <div class="bot-row">
      <div class="bot-brand">ELYSIA<small>GAMEPAD</small></div>
      <div class="grille">
        <div class="slot"></div><div class="slot"></div><div class="slot"></div>
        <div class="slot"></div><div class="slot"></div><div class="slot"></div>
      </div>
    </div>
  </div>
</div>
<script>
const PLAYER = ${safeJson(playerName)};
${gameScript}
</script>
</body>
</html>`;
}
