// Embervale — heads-up display and full-screen panels.
// Quest tracker with objective arrow + lantern pips, compass strip, minimap
// with biome colours and markers, keeper status bars, title and win screens.
// Everything is canvas-drawn so screenshots show exactly what players see.

import { WORLD, PLACES, LAKE, ROADS, RIVER, TAU, clamp, dist, fmtTime } from './config.js';
import { rr } from './render.js';

const INK = '#2b1d12', PAPER = '#fff3d6', GOLD = '#ffb63e';

function panel(ctx,x,y,w,h,alpha=0.82){
  ctx.fillStyle = `rgba(38,26,16,${alpha})`; rr(ctx,x,y,w,h,16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,120,.75)'; ctx.lineWidth = 2; rr(ctx,x,y,w,h,16); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,243,214,.22)'; ctx.lineWidth = 1; rr(ctx,x+5,y+5,w-10,h-10,12); ctx.stroke();
}
function text(ctx,str,x,y,{ size=17, color=PAPER, align='left', bold=false, alpha=1 } = {}){
  ctx.globalAlpha = alpha;
  ctx.font = `${bold?'bold ':''}${size}px Georgia,serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color; ctx.fillText(str,x,y);
  ctx.globalAlpha = 1;
}
export function lanternIcon(ctx,x,y,lit,s=1){
  if (lit){
    const g = ctx.createRadialGradient(x,y,1,x,y,17*s);
    g.addColorStop(0,'rgba(255,196,86,.9)'); g.addColorStop(1,'rgba(255,150,50,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x,y,17*s,17*s,0,0,TAU); ctx.fill();
  }
  ctx.fillStyle = lit ? '#3a2812' : 'rgba(90,70,50,.9)';
  rr(ctx,x-7*s,y-10*s,14*s,20*s,4*s); ctx.fill();
  ctx.fillStyle = lit ? '#ffd94d' : 'rgba(200,180,150,.5)';
  rr(ctx,x-4*s,y-6*s,8*s,12*s,3*s); ctx.fill();
  ctx.fillStyle = lit ? '#fff6d8' : 'rgba(160,140,115,.6)';
  ctx.beginPath(); ctx.ellipse(x,y,2*s,3.6*s,0,0,TAU); ctx.fill();
}

// --------------------------------------------------------------- minimap ---
export function paintMinimap(){
  const c = document.createElement('canvas');
  c.width = 340; c.height = 250;
  const ctx = c.getContext('2d');
  const sx = v => v / WORLD.w * 340, sy = v => v / WORLD.h * 250;
  ctx.fillStyle = '#69ac52'; ctx.fillRect(0,0,340,250);
  const blob = (x,y,rx,ry,col) => { ctx.fillStyle = col;
    ctx.beginPath(); ctx.ellipse(sx(x),sy(y),sx(rx),sy(ry),0,0,TAU); ctx.fill(); };
  blob(PLACES.pinewood.x,PLACES.pinewood.y,760,470,'#3e7a44');
  blob(PLACES.flowerfield.x,PLACES.flowerfield.y,650,400,'#a8c96a');
  blob(PLACES.dunes.x,PLACES.dunes.y,800,540,'#e8c47e');
  blob(PLACES.snowpeak.x,PLACES.snowpeak.y,560,420,'#eef4fb');
  blob(PLACES.castle.x,PLACES.castle.y,380,280,'#8fbf6a');
  ctx.strokeStyle = '#55a9d8'; ctx.lineWidth = 5; ctx.lineCap='round'; ctx.lineJoin='round';
  ctx.beginPath(); RIVER.forEach(([x,y],i) => i ? ctx.lineTo(sx(x),sy(y)) : ctx.moveTo(sx(x),sy(y)));
  ctx.stroke();
  ctx.fillStyle = '#4398cc';
  ctx.beginPath(); ctx.ellipse(sx(LAKE.x),sy(LAKE.y),sx(LAKE.rx),sy(LAKE.ry),0,0,TAU); ctx.fill();
  ctx.strokeStyle = '#deb87f'; ctx.lineWidth = 4;
  for (const road of ROADS){
    ctx.beginPath(); road.forEach(([x,y],i) => i ? ctx.lineTo(sx(x),sy(y)) : ctx.moveTo(sx(x),sy(y)));
    ctx.stroke();
  }
  // Landmark dots
  for (const p of [PLACES.village,PLACES.castle,PLACES.lighthouse,PLACES.windmill]){
    ctx.fillStyle = '#fff3d6'; ctx.beginPath(); ctx.ellipse(sx(p.x),sy(p.y),3.4,3.4,0,0,TAU); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.stroke();
  }
  return c;
}
function drawMinimap(ctx,state,x,y,w,h){
  panel(ctx,x-8,y-8,w+16,h+44,0.85);
  ctx.save(); rr(ctx,x,y,w,h,10); ctx.clip();
  ctx.drawImage(state.minimap,x,y,w,h);
  const sx = v => x + v / WORLD.w * w, sy = v => y + v / WORLD.h * h;
  // Camera footprint
  ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 1.6;
  ctx.strokeRect(sx(state.cam.x), sy(state.cam.y), state.cam.w/WORLD.w*w, state.cam.h/WORLD.h*h);
  // Shrine markers: gold flame when lit, hollow ring while dark
  for (const s of state.world.shrines){
    if (s.lit){ ctx.fillStyle = GOLD;
      ctx.beginPath(); ctx.ellipse(sx(s.x),sy(s.y),5,5,0,0,TAU); ctx.fill();
      ctx.strokeStyle = '#fff6d8'; ctx.lineWidth = 1.6; ctx.stroke();
    } else { ctx.strokeStyle = 'rgba(255,243,214,.95)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(sx(s.x),sy(s.y),5,5,0,0,TAU); ctx.stroke(); }
  }
  // Objective pulse
  const t = state.target;
  if (t){
    const pulse = 8 + Math.sin(state.time*4)*3;
    ctx.strokeStyle = '#ff7a2f'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.ellipse(sx(t.x),sy(t.y),pulse,pulse,0,0,TAU); ctx.stroke();
  }
  // Cart + player arrow
  ctx.fillStyle = '#8a5a34';
  ctx.beginPath(); ctx.ellipse(sx(state.cart.x),sy(state.cart.y),4,4,0,0,TAU); ctx.fill();
  ctx.save(); ctx.translate(sx(state.player.x),sy(state.player.y));
  ctx.rotate(Math.atan2(state.player.vy,state.player.vx) || -Math.PI/2);
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(8,0); ctx.lineTo(-5,-5); ctx.lineTo(-2,0); ctx.lineTo(-5,5);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore(); ctx.restore();
  // North arrow + clock line under the map
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.moveTo(x+w-14,y+8); ctx.lineTo(x+w-7,y+24); ctx.lineTo(x+w-21,y+24);
  ctx.closePath(); ctx.fill();
  text(ctx,'N',x+w-14,y+34,{ size:14, bold:true, align:'center', color:GOLD });
  const phase = state.dayLabel;
  text(ctx,`☀ ${phase}  ·  ${fmtTime(state.elapsed)}`, x+w/2, y+h+19,
       { size:15.5, align:'center', bold:true });
}

// ------------------------------------------------------------------ HUD ----
export function drawHud(ctx,state,W,H){
  const p = state.player;
  // Quest tracker (top-left)
  const lit = state.world.shrines.filter(s => s.lit).length;
  panel(ctx,16,16,348,150);
  lanternIcon(ctx,44,44,true,1.05);
  text(ctx,'THE LANTERN ROAD',66,40,{ size:19, bold:true, color:'#ffd98c' });
  text(ctx,`Light the 7 shrine lanterns  ·  ${lit}/7`,66,64,{ size:15.5, alpha:0.92 });
  for (let i = 0; i < 7; i++)
    lanternIcon(ctx, 46+i*34, 94, state.world.shrines[i].lit, 0.92);
  const t = state.target;
  if (t){
    const d = Math.round(dist(p.x,p.y,t.x,t.y)/10);
    const ang = Math.atan2(t.y-p.y, t.x-p.x);
    ctx.save(); ctx.translate(292,94); ctx.rotate(ang);
    ctx.fillStyle = '#ff9a2e';
    ctx.beginPath(); ctx.moveTo(15,0); ctx.lineTo(-8,-8); ctx.lineTo(-3,0); ctx.lineTo(-8,8);
    ctx.closePath(); ctx.fill(); ctx.restore();
    text(ctx,`${d}m`,292,122,{ size:15, align:'center', bold:true, color:'#ffb63e' });
    text(ctx,`➤ ${t.label}`,34,126,{ size:15.5, bold:true });
  }
  const parcelLine = state.parcelState === 'carried' ? '📦 Parcel: deliver to the Lighthouse'
    : state.parcelState === 'delivered' ? '📦 Parcel delivered ✓'
    : '📦 Parcel: collect at Market Green';
  text(ctx,parcelLine,34,148,{ size:15, alpha:0.92 });

  // Compass strip (top-centre): bearings slide as you turn your heading.
  const cw = 340, cx = W/2-cw/2;
  panel(ctx,cx,16,cw,42,0.78);
  const heading = Math.atan2(p.vy,p.vx);
  const dirs = [['N',-Math.PI/2],['NE',-Math.PI/4],['E',0],['SE',Math.PI/4],
                ['S',Math.PI/2],['SW',3*Math.PI/4],['W',Math.PI],['NW',-3*Math.PI/4]];
  ctx.save(); rr(ctx,cx+6,20,cw-12,34,10); ctx.clip();
  for (const [label,a] of dirs){
    let rel = a - heading;
    while (rel > Math.PI) rel -= TAU; while (rel < -Math.PI) rel += TAU;
    if (Math.abs(rel) > 1.25) continue;
    const x = W/2 + rel/1.25*(cw/2-26);
    const major = label.length === 1;
    text(ctx,label,x,38,{ size:major?19:15, bold:major, align:'center',
                          color: label==='N' ? '#ff9a2e' : PAPER });
  }
  ctx.restore();
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.moveTo(W/2-7,20); ctx.lineTo(W/2+7,20); ctx.lineTo(W/2,31);
  ctx.closePath(); ctx.fill();

  drawMinimap(ctx,state,W-272,24,248,182);

  // Keeper status (bottom-left): health, stamina, lantern oil, shards.
  panel(ctx,16,H-132,292,116,0.8);
  text(ctx,'🪔 Lantern-Keeper',34,H-108,{ size:16.5, bold:true, color:'#ffd98c' });
  const bar = (y,label,frac,c1,c2) => {
    text(ctx,label,34,y,{ size:13.5, alpha:0.95 });
    ctx.fillStyle = 'rgba(255,243,214,.18)'; rr(ctx,96,y-7,150,14,7); ctx.fill();
    const g = ctx.createLinearGradient(96,0,246,0);
    g.addColorStop(0,c1); g.addColorStop(1,c2);
    ctx.fillStyle = g; rr(ctx,96,y-7,150*clamp(frac,0,1),14,7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,205,120,.5)'; ctx.lineWidth = 1; rr(ctx,96,y-7,150,14,7); ctx.stroke();
  };
  bar(H-84,'Health', p.health/100, '#e0524a','#ff9a7a');
  bar(H-60,'Stamina',p.stamina/100,'#5da24e','#a8d96a');
  bar(H-36,'Oil',    p.oil/100,    '#e08a2e','#ffd94d');
  // Ember shard counter
  ctx.save(); ctx.translate(268,H-60); ctx.rotate(Math.sin(state.time*3)*0.3);
  ctx.fillStyle = '#ff9a2e';
  ctx.beginPath(); ctx.moveTo(0,-14); ctx.lineTo(8,0); ctx.lineTo(0,14); ctx.lineTo(-8,0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath(); ctx.moveTo(0,-14); ctx.lineTo(8,0); ctx.lineTo(0,3); ctx.lineTo(-8,0);
  ctx.closePath(); ctx.fill(); ctx.restore();
  text(ctx,String(state.shards),268,H-32,{ size:17, bold:true, align:'center', color:'#ffb63e' });

  // Controls hint bar (bottom-centre)
  const hint = state.mounted
    ? 'WASD / Arrows — drive cart    ·    E — hop off    ·    M — sound'
    : 'WASD / Arrows or Click — walk    ·    Shift — run    ·    E — interact / ride cart    ·    M — sound';
  ctx.font = '15px Georgia,serif';
  const hw = ctx.measureText(hint).width + 44;
  panel(ctx,W/2-hw/2,H-52,hw,38,0.72);
  text(ctx,hint,W/2,H-32,{ size:15, align:'center' });

  // Interaction prompt above the keeper
  if (state.prompt){
    ctx.font = 'bold 17px Georgia,serif';
    const w = ctx.measureText(state.prompt).width + 40;
    const x = clamp(p.x-state.cam.x, w/2+8, W-w/2-8), y = p.y-state.cam.y-118;
    panel(ctx,x-w/2,y-19,w,38,0.9);
    text(ctx,state.prompt,x,y,{ size:17, bold:true, align:'center', color:'#ffe9b8' });
  }
  // Toast messages (shrine lit, parcel, …)
  if (state.toast && state.toastT > 0){
    ctx.globalAlpha = clamp(state.toastT,0,1);
    ctx.font = 'bold 24px Georgia,serif';
    const w = ctx.measureText(state.toast).width + 56;
    panel(ctx,W/2-w/2,86,w,52,0.9);
    text(ctx,state.toast,W/2,113,{ size:24, bold:true, align:'center', color:'#ffe9b8' });
    ctx.globalAlpha = 1;
  }
  drawTouchPad(ctx,state,W,H);
}

// On-screen touch controls (also clickable with a mouse).
export function touchButtons(W,H){
  const bx = W-118, by = H-196, r = 27, gap = 62;
  return [
    { id:'up',    x:bx,      y:by-gap, r, label:'▲' },
    { id:'down',  x:bx,      y:by+gap, r, label:'▼' },
    { id:'left',  x:bx-gap,  y:by,     r, label:'◀' },
    { id:'right', x:bx+gap,  y:by,     r, label:'▶' },
    { id:'act',   x:W-64,    y:H-84,   r:31, label:'E' },
  ];
}
function drawTouchPad(ctx,state,W,H){
  for (const b of touchButtons(W,H)){
    const active = state.touchHeld.has(b.id);
    ctx.fillStyle = active ? 'rgba(255,182,62,.85)' : 'rgba(38,26,16,.55)';
    ctx.beginPath(); ctx.ellipse(b.x,b.y,b.r,b.r,0,0,TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,205,120,.8)'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx,b.label,b.x,b.y+1,{ size:b.id==='act'?20:17, bold:true, align:'center',
                                 color: active ? INK : PAPER });
  }
}

// ------------------------------------------------------- title & win UI ----
function bigTitle(ctx,W,y,line1,line2){
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 92px Georgia,serif';
  ctx.fillStyle = 'rgba(43,29,18,.55)'; ctx.fillText(line1,W/2+4,y+5);
  const g = ctx.createLinearGradient(0,y-50,0,y+50);
  g.addColorStop(0,'#fff6d8'); g.addColorStop(0.55,'#ffd98c'); g.addColorStop(1,'#ff9a2e');
  ctx.fillStyle = g; ctx.fillText(line1,W/2,y);
  ctx.font = 'italic bold 34px Georgia,serif';
  ctx.fillStyle = 'rgba(43,29,18,.6)'; ctx.fillText(line2,W/2+2,y+68);
  ctx.fillStyle = '#fff3d6'; ctx.fillText(line2,W/2,y+66);
}
export function button(ctx,x,y,w,h,label,hover){
  const g = ctx.createLinearGradient(0,y,0,y+h);
  if (hover){ g.addColorStop(0,'#ffc95e'); g.addColorStop(1,'#f08a1e'); }
  else { g.addColorStop(0,'#ffb63e'); g.addColorStop(1,'#e07a1e'); }
  ctx.fillStyle = 'rgba(43,29,18,.4)'; rr(ctx,x+3,y+6,w,h,h/2); ctx.fill();
  ctx.fillStyle = g; rr(ctx,x,y,w,h,h/2); ctx.fill();
  ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 2.4; rr(ctx,x,y,w,h,h/2); ctx.stroke();
  text(ctx,label,x+w/2,y+h/2+1,{ size:25, bold:true, align:'center', color:'#3a2208' });
  return { x,y,w,h };
}
export function drawTitle(ctx,state,W,H){
  const grad = ctx.createLinearGradient(0,0,0,H);
  grad.addColorStop(0,'rgba(20,40,60,.34)'); grad.addColorStop(0.4,'rgba(20,40,60,0)');
  grad.addColorStop(1,'rgba(24,36,18,.42)');
  ctx.fillStyle = grad; ctx.fillRect(0,0,W,H);
  bigTitle(ctx,W,104,'EMBERVALE','— The Lantern Road —');
  text(ctx,'An open-world lantern-keeping adventure',W/2,212,
       { size:20, align:'center', color:'#ffe9b8' });

  // How to play (left) and the quest (right)
  panel(ctx,36,H-330,392,264,0.86);
  text(ctx,'🧭  HOW TO PLAY',62,H-296,{ size:20, bold:true, color:'#ffd98c' });
  const how = [
    '🚶  WASD / Arrows or click — walk the vale',
    '🐴  E near the cart — ride it, roads are fast',
    '🪔  E at a dark shrine — light its lantern',
    '📦  Carry the parcel: village → lighthouse',
    '◆   Gather ember shards along the way',
    '🗺️  Follow the orange arrow & minimap',
  ];
  how.forEach((line,i) => text(ctx,line,62,H-256+i*32,{ size:17.5 }));

  panel(ctx,W-428,H-330,392,264,0.86);
  text(ctx,'🏮  TONIGHT’S QUEST',W-402,H-296,{ size:20, bold:true, color:'#ffd98c' });
  const quest = [
    'Seven shrine lanterns have gone dark —',
    'from Snowpeak to the Golden Dunes.',
    '',
    'Village Green · Windmill Hill · Shrine',
    'Stones · Lighthouse Point · Castle',
    'Emberfall · Snowpeak · Golden Dunes',
  ];
  quest.forEach((line,i) => text(ctx,line,W-402,H-256+i*28,{ size:17.5 }));
  for (let i = 0; i < 7; i++)
    lanternIcon(ctx, W-368+i*46, H-92, i < 2, 1.05);

  state.startBtn = button(ctx,W/2-150,H-176,300,66,'▶  START WALKING',state.hover==='start');
  text(ctx,'Seed ' + state.seed + '  ·  meadow · pinewood · lake · dunes · snowpeak',
       W/2,H-36,{ size:16, align:'center', color:'#ffe9b8' });
}
export function drawWin(ctx,state,W,H){
  ctx.fillStyle = 'rgba(24,20,38,.42)'; ctx.fillRect(0,0,W,H);
  bigTitle(ctx,W,118,'ALL LANTERNS LIT!','The Lantern Road glows again');
  const pw = 560, px = W/2-pw/2, py = 252;
  panel(ctx,px,py,pw,300,0.9);
  for (let i = 0; i < 7; i++)
    lanternIcon(ctx, px+86+i*64, py+58, true, 1.5);
  const rows = [
    ['🪔  Shrine lanterns lit', '7 / 7'],
    ['◆   Ember shards gathered', String(state.shards)],
    ['📦  Parcel delivered', state.parcelState === 'delivered' ? 'Yes ✓' : 'Not yet'],
    ['⏱️  Time on the road', fmtTime(state.elapsed)],
    ['🐴  Cart rides', String(state.cartRides)],
  ];
  rows.forEach(([label,value],i) => {
    text(ctx,label,px+56,py+118+i*36,{ size:19 });
    text(ctx,value,px+pw-56,py+118+i*36,{ size:19, bold:true, align:'right', color:'#ffd98c' });
  });
  state.againBtn = button(ctx,W/2-150,py+322,300,62,'↻  WALK AGAIN',state.hover==='again');
  text(ctx,'Emberwick thanks you, Keeper. The vale is yours to wander.',
       W/2,py+424,{ size:17, align:'center', color:'#ffe9b8' });
}
