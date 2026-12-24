// Embervale — rendering.
// Static scenery (terrain, biomes, road, river, buildings, forest) is painted
// once onto a world-sized offscreen canvas; each frame blits the camera window
// and draws the living layer on top: water shimmer, shrine flames, villagers,
// the horse cart, the lantern-keeper, birds, clouds and day tint.

import { WORLD, PLACES, LAKE, ROADS, RIVER, TAU, clamp, dist } from './config.js';

export function rr(ctx, x, y, w, h, r){
  r = Math.min(r, w/2, h/2);
  ctx.beginPath();
  ctx.moveTo(x+r, y);
  ctx.arcTo(x+w, y, x+w, y+h, r); ctx.arcTo(x+w, y+h, x, y+h, r);
  ctx.arcTo(x, y+h, x, y, r);     ctx.arcTo(x, y, x+w, y, r);
  ctx.closePath();
}
const ellipse = (ctx,x,y,rx,ry) => { ctx.beginPath(); ctx.ellipse(x,y,rx,ry,0,0,TAU); };
function blob(ctx, x, y, rx, ry, color){
  const g = ctx.createRadialGradient(x,y,10,x,y,Math.max(rx,ry));
  const faded = color.length === 9 ? color.slice(0,7) + '00' : color + '00';
  g.addColorStop(0, color); g.addColorStop(1, faded);
  ctx.fillStyle = g; ellipse(ctx,x,y,rx,ry); ctx.fill();
}
function shadow(ctx,x,y,rx,ry,a=0.22){
  ctx.fillStyle = `rgba(24,42,20,${a})`; ellipse(ctx,x,y,rx,ry); ctx.fill();
}
function strokePath(ctx, path, width, style, dash){
  ctx.strokeStyle = style; ctx.lineWidth = width;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.setLineDash(dash || []);
  ctx.beginPath();
  ctx.moveTo(path[0][0], path[0][1]);
  for (let i = 1; i < path.length-1; i++){
    const mx = (path[i][0]+path[i+1][0])/2, my = (path[i][1]+path[i+1][1])/2;
    ctx.quadraticCurveTo(path[i][0], path[i][1], mx, my);
  }
  const last = path[path.length-1]; ctx.lineTo(last[0], last[1]);
  ctx.stroke(); ctx.setLineDash([]);
}

// ---------------------------------------------------------------- static ---
export function paintStatic(world){
  const c = document.createElement('canvas');
  c.width = WORLD.w; c.height = WORLD.h;
  const ctx = c.getContext('2d');

  // Base meadow with large soft tonal variation.
  const base = ctx.createLinearGradient(0,0,WORLD.w,WORLD.h);
  base.addColorStop(0,'#79b85c'); base.addColorStop(0.45,'#69ac52');
  base.addColorStop(1,'#7cb45a');
  ctx.fillStyle = base; ctx.fillRect(0,0,WORLD.w,WORLD.h);
  blob(ctx, 900, 800, 950, 700, '#8cc46a88');
  blob(ctx, 2100, 1750, 1050, 750, '#5da24e77');
  blob(ctx, 1450, 1580, 780, 480, '#a8c96a66');           // flower fields glow
  blob(ctx, PLACES.pinewood.x, PLACES.pinewood.y, 900, 560, '#3e7a4466');
  blob(ctx, 300, 300, 700, 520, '#6aa85e55');

  // Golden dunes (south-east) with wind-ridge curves.
  blob(ctx, PLACES.dunes.x, PLACES.dunes.y, 900, 620, '#e8c47e');
  blob(ctx, 3050, 2280, 700, 460, '#dfae5eaa');
  ctx.strokeStyle = 'rgba(178,128,58,.5)'; ctx.lineWidth = 5; ctx.lineCap='round';
  for (let i = 0; i < 26; i++){
    const x = 2250 + (i*173) % 1050, y = 1720 + (i*211) % 640;
    ctx.beginPath(); ctx.arc(x, y, 60 + (i%5)*26, Math.PI*1.05, Math.PI*1.75); ctx.stroke();
  }

  // Snowpeak massif (north-west): rock shoulders under a white cap.
  blob(ctx, PLACES.snowpeak.x, PLACES.snowpeak.y, 760, 560, '#9db8a8aa');
  const peak = (x,y,w,h,snow) => {
    ctx.fillStyle = '#7d8b96';
    ctx.beginPath(); ctx.moveTo(x-w/2,y); ctx.lineTo(x,y-h); ctx.lineTo(x+w/2,y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(60,74,88,.45)';
    ctx.beginPath(); ctx.moveTo(x,y-h); ctx.lineTo(x+w/2,y); ctx.lineTo(x+6,y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f4f9ff';
    ctx.beginPath(); ctx.moveTo(x-w*snow/2, y-h*(1-snow)); ctx.lineTo(x,y-h);
    ctx.lineTo(x+w*snow/2, y-h*(1-snow));
    ctx.lineTo(x+w*snow*0.18, y-h*(1-snow)-16); ctx.lineTo(x, y-h*(1-snow)+8);
    ctx.lineTo(x-w*snow*0.2, y-h*(1-snow)-14); ctx.closePath(); ctx.fill();
  };
  peak(430, 620, 560, 430, 0.42); peak(820, 640, 520, 390, 0.4);
  peak(620, 600, 640, 540, 0.48);
  blob(ctx, PLACES.snowpeak.x, 330, 520, 300, '#ffffff99');

  // Castle hill (north-east).
  blob(ctx, PLACES.castle.x, PLACES.castle.y+60, 520, 380, '#8fbf6a88');
  blob(ctx, PLACES.castle.x, PLACES.castle.y+40, 340, 250, '#a4cc7c88');

  // Crop fields with furrow rows.
  for (const f of world.fields){
    ctx.save(); ctx.translate(f.x,f.y); ctx.rotate(f.rot);
    ctx.fillStyle = f.crop; rr(ctx,-f.w/2,-f.h/2,f.w,f.h,14); ctx.fill();
    ctx.strokeStyle = 'rgba(90,60,20,.35)'; ctx.lineWidth = 4;
    for (let y = -f.h/2+14; y < f.h/2-6; y += 22){
      ctx.beginPath(); ctx.moveTo(-f.w/2+10,y); ctx.lineTo(f.w/2-10,y); ctx.stroke();
    }
    ctx.strokeStyle = '#7a5a30'; ctx.lineWidth = 6; rr(ctx,-f.w/2,-f.h/2,f.w,f.h,14); ctx.stroke();
    ctx.restore();
  }

  // River: sandy banks, blue body, pale centre current.
  strokePath(ctx, RIVER, 96, '#cdbb8a');
  strokePath(ctx, RIVER, 78, '#3f8fc4');
  strokePath(ctx, RIVER, 52, '#55a9d8');
  strokePath(ctx, RIVER, 20, 'rgba(190,230,255,.55)', [46,60]);

  // Lake: beach ring then layered water.
  ctx.fillStyle = '#e6cf9a'; ellipse(ctx,LAKE.x,LAKE.y,LAKE.rx+44,LAKE.ry+36); ctx.fill();
  const water = ctx.createRadialGradient(LAKE.x-140,LAKE.y-110,60,LAKE.x,LAKE.y,LAKE.rx);
  water.addColorStop(0,'#7cc6e8'); water.addColorStop(0.55,'#4398cc'); water.addColorStop(1,'#2b74ad');
  ctx.fillStyle = water; ellipse(ctx,LAKE.x,LAKE.y,LAKE.rx,LAKE.ry); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 4;
  ellipse(ctx,LAKE.x,LAKE.y,LAKE.rx-16,LAKE.ry-13); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.16)';
  ellipse(ctx,LAKE.x-190,LAKE.y-130,240,90); ctx.fill();
  // Little island with a lone pine.
  ctx.fillStyle = '#e6cf9a'; ellipse(ctx,2860,1050,86,52); ctx.fill();
  ctx.fillStyle = '#69ac52'; ellipse(ctx,2860,1044,72,42); ctx.fill();

  // Mistfall cliffs + plunge pool (falling water is animated live).
  ctx.fillStyle = '#8a94a0';
  ctx.beginPath();
  ctx.moveTo(920,520); ctx.lineTo(950,300); ctx.lineTo(1110,285); ctx.lineTo(1150,520);
  ctx.lineTo(1080,545); ctx.lineTo(985,545); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(70,82,96,.5)';
  for (let i = 0; i < 7; i++) ctx.fillRect(955+i*26, 320+(i%3)*40, 12, 180-(i%3)*34);
  ctx.fillStyle = '#55a9d8'; ellipse(ctx,1032,560,105,44); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.65)'; ellipse(ctx,1032,552,74,28); ctx.fill();

  // The Lantern Road: worn edges, packed dirt, centre stones.
  for (const road of ROADS){
    strokePath(ctx, road, 58, '#a87c4c');
    strokePath(ctx, road, 48, '#cfa66e');
    strokePath(ctx, road, 34, '#deb87f');
    strokePath(ctx, road, 5, 'rgba(255,240,205,.5)', [4,54]);
  }
  // Village plaza cobbles.
  ctx.fillStyle = '#d8bd8d'; ellipse(ctx,PLACES.village.x,PLACES.village.y-30,235,150); ctx.fill();
  ctx.strokeStyle = 'rgba(140,105,60,.4)'; ctx.lineWidth = 3;
  for (let r = 40; r < 230; r += 38){ ellipse(ctx,PLACES.village.x,PLACES.village.y-30,r,r*0.64); ctx.stroke(); }

  // Old Stone Bridge over the river.
  ctx.save(); ctx.translate(PLACES.bridge.x, PLACES.bridge.y); ctx.rotate(-0.1);
  shadow(ctx,0,16,120,40,0.25);
  ctx.fillStyle = '#9a8d7a'; rr(ctx,-118,-42,236,84,16); ctx.fill();
  ctx.fillStyle = '#b3a48c'; rr(ctx,-118,-42,236,66,16); ctx.fill();
  ctx.strokeStyle = 'rgba(90,78,60,.55)'; ctx.lineWidth = 3;
  for (let x = -100; x <= 100; x += 28){ ctx.beginPath(); ctx.moveTo(x,-40); ctx.lineTo(x,22); ctx.stroke(); }
  ctx.fillStyle = '#8a7a63';
  ctx.fillRect(-118,-52,236,14); ctx.fillRect(-118,26,236,14);
  for (let x = -112; x <= 112; x += 32){
    ctx.fillStyle = '#77664f'; ctx.fillRect(x,-58,10,18); ctx.fillRect(x,24,10,18);
  }
  ctx.restore();

  // Ground scatter under everything else.
  for (const g of world.grass) drawGrass(ctx,g);
  for (const f of world.flowers) drawFlower(ctx,f);
  for (const r of world.reeds) drawReed(ctx,r);
  for (const b of world.bushes) drawBush(ctx,b);
  for (const m of world.mushrooms) drawMushroom(ctx,m);
  for (const r of world.rocks) drawRock(ctx,r);
  for (const cp of world.cacti) drawCactus(ctx,cp);

  // Buildings & landmarks, then trees sorted by depth over their bases.
  for (const s of world.stalls) drawStall(ctx,s);
  drawWell(ctx, 720, 1645);
  for (const h of world.houses) drawHouse(ctx,h);
  drawWindmillBase(ctx, PLACES.windmill.x, PLACES.windmill.y);
  drawLighthouse(ctx, PLACES.lighthouse.x, PLACES.lighthouse.y);
  drawCastle(ctx, PLACES.castle.x, PLACES.castle.y);
  drawShrineStones(ctx, PLACES.stones.x, PLACES.stones.y);
  for (const s of world.signs) drawSign(ctx,s);
  for (const s of world.shrines) drawShrineBase(ctx,s);
  const trees = [...world.trees].sort((a,b) => a.y-b.y);
  for (const t of trees) drawTree(ctx,t);
  drawTree(ctx, { x:2860, y:1035, kind:'pine', s:1.15, hue:0.4 });

  // Soft world edge: darker wilds beyond the vale.
  const edge = ctx.createRadialGradient(WORLD.w/2,WORLD.h/2,WORLD.h*0.42,WORLD.w/2,WORLD.h/2,WORLD.w*0.62);
  edge.addColorStop(0,'rgba(20,50,26,0)'); edge.addColorStop(1,'rgba(20,50,26,.38)');
  ctx.fillStyle = edge; ctx.fillRect(0,0,WORLD.w,WORLD.h);
  return c;
}

// ------------------------------------------------------------ static bits ---
function drawGrass(ctx,g){
  ctx.strokeStyle = g.hue > 0.5 ? 'rgba(46,110,44,.75)' : 'rgba(120,180,80,.8)';
  ctx.lineWidth = 2.4; ctx.lineCap='round';
  const s = g.s*9;
  for (let i = -1; i <= 1; i++){
    ctx.beginPath(); ctx.moveTo(g.x+i*4,g.y);
    ctx.quadraticCurveTo(g.x+i*6, g.y-s*0.6, g.x+i*8, g.y-s); ctx.stroke();
  }
}
function drawFlower(ctx,f){
  const colors = ['#ff8fb2','#ffd94d','#ffffff','#c39bff','#ff7a5c','#7ac7ff'];
  ctx.fillStyle = colors[Math.floor(f.hue*colors.length) % colors.length];
  for (let i = 0; i < 5; i++){
    const a = i/5*TAU;
    ellipse(ctx, f.x+Math.cos(a)*4.4*f.s, f.y+Math.sin(a)*4.4*f.s, 3.6*f.s, 3.6*f.s); ctx.fill();
  }
  ctx.fillStyle = '#ffb63e'; ellipse(ctx,f.x,f.y,2.8*f.s,2.8*f.s); ctx.fill();
}
function drawReed(ctx,r){
  ctx.strokeStyle = '#4e8a4a'; ctx.lineWidth = 3; ctx.lineCap='round';
  for (let i = -1; i <= 1; i++){
    ctx.beginPath(); ctx.moveTo(r.x+i*5,r.y);
    ctx.quadraticCurveTo(r.x+i*7, r.y-20*r.s, r.x+i*10, r.y-34*r.s); ctx.stroke();
  }
  ctx.fillStyle = '#8a5a2e'; ellipse(ctx,r.x,r.y-36*r.s,4,9*r.s); ctx.fill();
}
function drawBush(ctx,b){
  shadow(ctx,b.x+4,b.y+6,20*b.s,9*b.s,0.18);
  const greens = ['#3f7d3a','#4c9040','#5da24e'];
  for (let i = 0; i < 4; i++){
    ctx.fillStyle = greens[(i+Math.floor(b.hue*3))%3];
    ellipse(ctx, b.x+(i-1.5)*11*b.s, b.y-Math.abs(i-1.5)*-4*b.s-6*b.s, 15*b.s, 12*b.s); ctx.fill();
  }
  if (b.hue > 0.55){ ctx.fillStyle = '#ff8fb2';
    for (let i = 0; i < 5; i++){ ellipse(ctx,b.x+(i-2)*9*b.s,b.y-12*b.s+(i%2)*7,3,3); ctx.fill(); } }
}
function drawMushroom(ctx,m){
  ctx.fillStyle = '#f3e6cf'; ctx.fillRect(m.x-3*m.s, m.y-8*m.s, 6*m.s, 9*m.s);
  ctx.fillStyle = '#c8433c';
  ctx.beginPath(); ctx.arc(m.x, m.y-8*m.s, 10*m.s, Math.PI, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff';
  ellipse(ctx,m.x-4*m.s,m.y-13*m.s,2.2*m.s,2.2*m.s); ctx.fill();
  ellipse(ctx,m.x+4*m.s,m.y-11*m.s,1.8*m.s,1.8*m.s); ctx.fill();
}
function drawRock(ctx,r){
  shadow(ctx,r.x+5,r.y+7,20*r.s,9*r.s,0.2);
  ctx.fillStyle = '#98a0a8';
  ctx.beginPath();
  ctx.moveTo(r.x-18*r.s,r.y+6*r.s); ctx.lineTo(r.x-8*r.s,r.y-13*r.s);
  ctx.lineTo(r.x+7*r.s,r.y-17*r.s); ctx.lineTo(r.x+18*r.s,r.y+4*r.s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#b8c0c8';
  ctx.beginPath(); ctx.moveTo(r.x-8*r.s,r.y-13*r.s); ctx.lineTo(r.x+7*r.s,r.y-17*r.s);
  ctx.lineTo(r.x+4*r.s,r.y-2*r.s); ctx.lineTo(r.x-6*r.s,r.y-1*r.s); ctx.closePath(); ctx.fill();
}
function drawCactus(ctx,cp){
  shadow(ctx,cp.x+6,cp.y+8,16*cp.s,8*cp.s,0.18);
  ctx.fillStyle = '#3e8a5a'; ctx.strokeStyle = '#3e8a5a'; ctx.lineCap='round';
  rr(ctx,cp.x-7*cp.s,cp.y-46*cp.s,14*cp.s,50*cp.s,7*cp.s); ctx.fill();
  ctx.lineWidth = 10*cp.s;
  ctx.beginPath(); ctx.moveTo(cp.x-6*cp.s,cp.y-26*cp.s);
  ctx.lineTo(cp.x-20*cp.s,cp.y-26*cp.s); ctx.lineTo(cp.x-20*cp.s,cp.y-40*cp.s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cp.x+6*cp.s,cp.y-20*cp.s);
  ctx.lineTo(cp.x+20*cp.s,cp.y-20*cp.s); ctx.lineTo(cp.x+20*cp.s,cp.y-34*cp.s); ctx.stroke();
  ctx.fillStyle = '#ff8fb2'; ellipse(ctx,cp.x,cp.y-50*cp.s,5*cp.s,5*cp.s); ctx.fill();
}
export function drawTree(ctx,t){
  const s = t.s;
  shadow(ctx,t.x+10*s,t.y+8*s,30*s,12*s,0.2);
  if (t.kind === 'pine' || t.kind === 'snowpine'){
    ctx.fillStyle = '#6b4a2e'; ctx.fillRect(t.x-4*s,t.y-16*s,8*s,18*s);
    const greens = t.kind === 'snowpine' ? ['#2e6b52','#357a5c','#2a5f4a'] : ['#2e6b3e','#357a46','#2a5f38'];
    for (let i = 0; i < 3; i++){
      const w = (44-i*10)*s, y = t.y-(14+i*24)*s;
      ctx.fillStyle = greens[i%3];
      ctx.beginPath(); ctx.moveTo(t.x-w/2,y); ctx.lineTo(t.x,y-42*s); ctx.lineTo(t.x+w/2,y);
      ctx.closePath(); ctx.fill();
      if (t.kind === 'snowpine'){
        ctx.fillStyle = 'rgba(244,249,255,.85)';
        ctx.beginPath(); ctx.moveTo(t.x-w*0.22,y-24*s); ctx.lineTo(t.x,y-42*s);
        ctx.lineTo(t.x+w*0.22,y-24*s); ctx.closePath(); ctx.fill();
      }
    }
  } else if (t.kind === 'palm'){
    ctx.strokeStyle = '#8a6a42'; ctx.lineWidth = 8*s; ctx.lineCap='round';
    ctx.beginPath(); ctx.moveTo(t.x,t.y);
    ctx.quadraticCurveTo(t.x+8*s,t.y-42*s,t.x+20*s,t.y-74*s); ctx.stroke();
    ctx.strokeStyle = '#3e9a5a'; ctx.lineWidth = 6*s;
    for (let i = 0; i < 7; i++){
      const a = -Math.PI*0.15 - i*(Math.PI*0.78/6);
      ctx.beginPath(); ctx.moveTo(t.x+20*s,t.y-74*s);
      ctx.quadraticCurveTo(t.x+20*s+Math.cos(a)*34*s, t.y-74*s+Math.sin(a)*26*s-12*s,
                           t.x+20*s+Math.cos(a)*52*s, t.y-74*s+Math.sin(a)*40*s+12*s);
      ctx.stroke();
    }
    ctx.fillStyle = '#a87c4c';
    ellipse(ctx,t.x+14*s,t.y-68*s,6*s,6*s); ctx.fill();
    ellipse(ctx,t.x+26*s,t.y-67*s,6*s,6*s); ctx.fill();
  } else { // roundleaf / willow
    ctx.fillStyle = '#6b4a2e';
    ctx.beginPath(); ctx.moveTo(t.x-6*s,t.y); ctx.lineTo(t.x-3*s,t.y-34*s);
    ctx.lineTo(t.x+4*s,t.y-34*s); ctx.lineTo(t.x+7*s,t.y); ctx.closePath(); ctx.fill();
    const greens = t.kind === 'willow'
      ? ['#6fae5a','#7fbc66','#5f9e4e'] : ['#4c9040','#5da24e','#3f7d3a','#6fae4c'];
    const cy = t.y-52*s;
    for (let i = 0; i < 6; i++){
      const a = i/6*TAU + t.hue*2;
      ctx.fillStyle = greens[i%greens.length];
      ellipse(ctx, t.x+Math.cos(a)*22*s, cy+Math.sin(a)*14*s, 26*s, 21*s); ctx.fill();
    }
    ctx.fillStyle = greens[1]; ellipse(ctx,t.x,cy-8*s,30*s,24*s); ctx.fill();
    if (t.kind === 'willow'){
      ctx.strokeStyle = 'rgba(95,158,78,.8)'; ctx.lineWidth = 3.4*s; ctx.lineCap='round';
      for (let i = -3; i <= 3; i++){
        ctx.beginPath(); ctx.moveTo(t.x+i*11*s, cy+2*s);
        ctx.quadraticCurveTo(t.x+i*13*s, cy+30*s, t.x+i*11*s, cy+52*s); ctx.stroke();
      }
    } else if (t.hue > 0.72){ // fruit tree
      ctx.fillStyle = '#e0524a';
      for (let i = 0; i < 8; i++){
        const a = i*2.4 + t.hue*9;
        ellipse(ctx, t.x+Math.cos(a)*26*s, cy+Math.sin(a)*18*s, 4.2*s, 4.2*s); ctx.fill();
      }
    }
  }
}
function drawHouse(ctx,h){
  const { x, y, w, h:hh } = h;
  shadow(ctx,x+10,y+12,w*0.55,20,0.22);
  ctx.fillStyle = h.wall; rr(ctx,x-w/2,y-hh,w,hh,5); ctx.fill();
  ctx.fillStyle = 'rgba(120,85,45,.25)'; ctx.fillRect(x-w/2,y-10,w,10);
  // Roof with ridge shading and chimney.
  ctx.fillStyle = h.roof;
  ctx.beginPath(); ctx.moveTo(x-w/2-14,y-hh+6); ctx.lineTo(x,y-hh-46);
  ctx.lineTo(x+w/2+14,y-hh+6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,.16)';
  ctx.beginPath(); ctx.moveTo(x,y-hh-46); ctx.lineTo(x+w/2+14,y-hh+6);
  ctx.lineTo(x,y-hh+6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#9a8d7a'; ctx.fillRect(x+w*0.24,y-hh-42,16,30);
  ctx.fillStyle = 'rgba(255,255,255,.75)';
  ellipse(ctx,x+w*0.24+8,y-hh-52,8,6); ctx.fill();
  ellipse(ctx,x+w*0.24+14,y-hh-64,11,8); ctx.fill();
  // Door, glowing windows, flower boxes.
  const dx = h.flip ? x+w*0.18 : x-w*0.3;
  ctx.fillStyle = '#6b4a2e'; rr(ctx,dx,y-42,26,42,10); ctx.fill();
  ctx.fillStyle = '#ffb63e'; ellipse(ctx,dx+19,y-21,3,3); ctx.fill();
  for (const wx of [x-w*0.36, x+w*0.16]){
    if (Math.abs(wx-dx) < 34) continue;
    ctx.fillStyle = '#ffe9a8'; rr(ctx,wx,y-hh+22,24,26,3); ctx.fill();
    ctx.strokeStyle = '#6b4a2e'; ctx.lineWidth = 3; rr(ctx,wx,y-hh+22,24,26,3); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(wx+12,y-hh+22); ctx.lineTo(wx+12,y-hh+48); ctx.stroke();
    ctx.fillStyle = '#c8433c'; ctx.fillRect(wx-2,y-hh+48,28,8);
    ctx.fillStyle = '#ff8fb2';
    for (let i = 0; i < 4; i++){ ellipse(ctx,wx+3+i*7,y-hh+48,3.4,3.4); ctx.fill(); }
  }
}
function drawStall(ctx,s){
  shadow(ctx,s.x+6,s.y+10,52,16,0.2);
  ctx.fillStyle = '#8a6a42'; ctx.fillRect(s.x-44,s.y-6,88,34);
  ctx.fillStyle = '#a87c4c'; ctx.fillRect(s.x-44,s.y-6,88,9);
  const goods = [['#e0524a','#ffb63e','#7fbc4c'],['#c39bff','#ff8fb2','#ffd94d'],['#e08a2e','#c8433c','#8fbf5a']][s.goods];
  for (let i = 0; i < 9; i++){
    ctx.fillStyle = goods[i%3];
    ellipse(ctx,s.x-34+(i%5)*17,s.y-14-Math.floor(i/5)*11,8,8); ctx.fill();
  }
  ctx.strokeStyle = '#6b4a2e'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(s.x-46,s.y+26); ctx.lineTo(s.x-46,s.y-52);
  ctx.moveTo(s.x+46,s.y+26); ctx.lineTo(s.x+46,s.y-52); ctx.stroke();
  for (let i = 0; i < 6; i++){ // striped awning
    ctx.fillStyle = i%2 ? '#fff6e0' : s.color;
    ctx.beginPath();
    ctx.moveTo(s.x-54+i*18,s.y-44); ctx.lineTo(s.x-45+i*18,s.y-72);
    ctx.lineTo(s.x-27+i*18,s.y-72); ctx.lineTo(s.x-36+i*18,s.y-44);
    ctx.closePath(); ctx.fill();
  }
}
function drawWell(ctx,x,y){
  shadow(ctx,x+6,y+12,44,15,0.2);
  ctx.fillStyle = '#9a8d7a'; ellipse(ctx,x,y,42,26); ctx.fill();
  ctx.fillStyle = '#3f8fc4'; ellipse(ctx,x,y-4,32,18); ctx.fill();
  ctx.strokeStyle = '#6b4a2e'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(x-38,y+6); ctx.lineTo(x-38,y-62);
  ctx.moveTo(x+38,y+6); ctx.lineTo(x+38,y-62); ctx.stroke();
  ctx.fillStyle = '#b5502f';
  ctx.beginPath(); ctx.moveTo(x-52,y-58); ctx.lineTo(x,y-92); ctx.lineTo(x+52,y-58);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#5a4632'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x,y-58); ctx.lineTo(x,y-22); ctx.stroke();
  ctx.fillStyle = '#8a6a42'; rr(ctx,x-10,y-24,20,16,3); ctx.fill();
}
function drawWindmillBase(ctx,x,y){
  shadow(ctx,x+14,y+14,66,22,0.22);
  ctx.fillStyle = '#e8dcc0';
  ctx.beginPath(); ctx.moveTo(x-46,y+8); ctx.lineTo(x-30,y-150);
  ctx.lineTo(x+30,y-150); ctx.lineTo(x+46,y+8); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(140,110,70,.3)';
  ctx.beginPath(); ctx.moveTo(x+8,y-150); ctx.lineTo(x+30,y-150);
  ctx.lineTo(x+46,y+8); ctx.lineTo(x+14,y+8); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8a4a6b';
  ctx.beginPath(); ctx.moveTo(x-40,y-146); ctx.lineTo(x,y-196); ctx.lineTo(x+40,y-146);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6b4a2e'; rr(ctx,x-14,y-44,28,52,12); ctx.fill();
  ctx.fillStyle = '#ffe9a8'; rr(ctx,x-11,y-118,22,26,4); ctx.fill();
  ctx.strokeStyle = '#6b4a2e'; ctx.lineWidth = 3; rr(ctx,x-11,y-118,22,26,4); ctx.stroke();
  // Sacks and barrels at the door.
  ctx.fillStyle = '#c9a86a'; ellipse(ctx,x+52,y+2,17,13); ctx.fill();
  ellipse(ctx,x+70,y+6,15,11); ctx.fill();
  ctx.fillStyle = '#8a6a42'; rr(ctx,x-72,y-22,26,32,6); ctx.fill();
  ctx.strokeStyle = '#5a4632'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x-72,y-12); ctx.lineTo(x-46,y-12);
  ctx.moveTo(x-72,y+2); ctx.lineTo(x-46,y+2); ctx.stroke();
}
export function drawWindmillBlades(ctx,x,y,angle){
  ctx.save(); ctx.translate(x,y-158); ctx.rotate(angle);
  for (let i = 0; i < 4; i++){
    ctx.save(); ctx.rotate(i*Math.PI/2);
    ctx.fillStyle = '#f3e6cf';
    ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(16,-24); ctx.lineTo(20,-118);
    ctx.lineTo(2,-118); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#8a6a42'; ctx.lineWidth = 3; ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#6b4a2e'; ellipse(ctx,0,0,11,11); ctx.fill();
  ctx.fillStyle = '#ffb63e'; ellipse(ctx,0,0,5,5); ctx.fill();
  ctx.restore();
}
function drawLighthouse(ctx,x,y){
  shadow(ctx,x+16,y+16,64,22,0.24);
  ctx.fillStyle = '#8a94a0'; ellipse(ctx,x,y+8,66,26); ctx.fill();
  for (let i = 0; i < 5; i++){ // red/white bands, tapering
    const y0 = y - i*37, w0 = 40 - i*3.4, w1 = 40 - (i+1)*3.4;
    ctx.fillStyle = i%2 ? '#f6f1e4' : '#c8433c';
    ctx.beginPath(); ctx.moveTo(x-w0,y0); ctx.lineTo(x-w1,y0-37);
    ctx.lineTo(x+w1,y0-37); ctx.lineTo(x+w0,y0); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#3a3f4a'; rr(ctx,x-34,y-199,68,14,5); ctx.fill(); // gallery
  ctx.fillStyle = '#ffe9a8'; rr(ctx,x-22,y-231,44,34,5); ctx.fill();
  ctx.strokeStyle = '#3a3f4a'; ctx.lineWidth = 4; rr(ctx,x-22,y-231,44,34,5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x,y-231); ctx.lineTo(x,y-197); ctx.stroke();
  ctx.fillStyle = '#c8433c';
  ctx.beginPath(); ctx.moveTo(x-30,y-229); ctx.lineTo(x,y-262); ctx.lineTo(x+30,y-229);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffb63e'; ellipse(ctx,x,y-266,6,6); ctx.fill();
  ctx.fillStyle = '#4a3220'; rr(ctx,x-13,y-46,26,46,11); ctx.fill();
  ctx.fillStyle = '#2e4a5e'; rr(ctx,x-9,y-126,18,24,4); ctx.fill();
  rr(ctx,x-8,y-82,16,22,4); ctx.fill();
  // Keeper's cottage and a beached rowboat.
  drawHouse(ctx,{ x:x-108, y:y+52, w:92, h:70, roof:'#3f6d8e', wall:'#f7e3bc', flip:true });
  ctx.save(); ctx.translate(x+96,y+58); ctx.rotate(0.35);
  ctx.fillStyle = '#8a5a34';
  ctx.beginPath(); ctx.moveTo(-52,0); ctx.quadraticCurveTo(0,30,56,-4);
  ctx.lineTo(40,-14); ctx.lineTo(-38,-12); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c9a86a'; ctx.fillRect(-34,-13,72,7);
  ctx.restore();
}
function drawCastle(ctx,x,y){
  shadow(ctx,x+20,y+26,190,44,0.22);
  const tower = (tx,ty,w,h,roof) => {
    ctx.fillStyle = '#c9c2b4'; rr(ctx,tx-w/2,ty-h,w,h,6); ctx.fill();
    ctx.fillStyle = 'rgba(90,85,75,.35)'; ctx.fillRect(tx+w*0.12,ty-h,w*0.38,h);
    ctx.fillStyle = '#a89f8e';
    for (let bx = tx-w/2; bx < tx+w/2-8; bx += 18) ctx.fillRect(bx,ty-h-14,11,16);
    ctx.fillStyle = roof;
    ctx.beginPath(); ctx.moveTo(tx-w/2-10,ty-h-10); ctx.lineTo(tx,ty-h-74);
    ctx.lineTo(tx+w/2+10,ty-h-10); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#5a4632'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(tx,ty-h-74); ctx.lineTo(tx,ty-h-104); ctx.stroke();
    ctx.fillStyle = '#c8433c';
    ctx.beginPath(); ctx.moveTo(tx,ty-h-104); ctx.lineTo(tx+30,ty-h-95);
    ctx.lineTo(tx,ty-h-86); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe9a8'; rr(ctx,tx-8,ty-h+34,16,26,7); ctx.fill();
  };
  ctx.fillStyle = '#bfb7a6'; rr(ctx,x-150,y-150,300,160,8); ctx.fill(); // curtain wall
  ctx.fillStyle = '#a89f8e';
  for (let bx = x-150; bx < x+140; bx += 26) ctx.fillRect(bx,y-166,16,18);
  ctx.strokeStyle = 'rgba(90,85,75,.4)'; ctx.lineWidth = 3;
  for (let ry = y-118; ry < y; ry += 32){
    ctx.beginPath(); ctx.moveTo(x-150,ry); ctx.lineTo(x+150,ry); ctx.stroke();
  }
  tower(x-150,y+6,86,225,'#3f6d8e'); tower(x+150,y+6,86,225,'#3f6d8e');
  tower(x,y-40,118,310,'#7a4fa3');
  ctx.fillStyle = '#4a3220';
  ctx.beginPath(); ctx.moveTo(x-34,y+10); ctx.lineTo(x-34,y-64);
  ctx.quadraticCurveTo(x,y-96,x+34,y-64); ctx.lineTo(x+34,y+10); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#2e1f12'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x,y-80); ctx.lineTo(x,y+10); ctx.stroke();
  ctx.fillStyle = '#c8433c'; // banners
  for (const bx of [x-92,x+92]){
    ctx.fillRect(bx-13,y-150,26,74);
    ctx.beginPath(); ctx.moveTo(bx-13,y-76); ctx.lineTo(bx,y-60); ctx.lineTo(bx+13,y-76);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffb63e'; ellipse(ctx,bx,y-118,8,8); ctx.fill();
    ctx.fillStyle = '#c8433c';
  }
}
function drawShrineStones(ctx,x,y){
  shadow(ctx,x+10,y+16,120,30,0.2);
  ctx.fillStyle = '#a8c96a'; ellipse(ctx,x,y+8,128,52); ctx.fill();
  for (let i = 0; i < 7; i++){
    const a = i/7*TAU, sx = x+Math.cos(a)*92, sy = y+Math.sin(a)*38;
    const h = 74 + (i%3)*22;
    ctx.fillStyle = i%2 ? '#98a0a8' : '#8a94a0';
    ctx.beginPath(); ctx.moveTo(sx-17,sy+8); ctx.lineTo(sx-12,sy-h);
    ctx.lineTo(sx+10,sy-h-8); ctx.lineTo(sx+17,sy+8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.28)';
    ctx.beginPath(); ctx.moveTo(sx-12,sy-h); ctx.lineTo(sx+10,sy-h-8);
    ctx.lineTo(sx+4,sy); ctx.lineTo(sx-6,sy); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#7d8b96'; rr(ctx,x-70,y-118,140,24,8); ctx.fill(); // lintel
}
function drawSign(ctx,s){
  shadow(ctx,s.x+4,s.y+6,20,8,0.2);
  ctx.fillStyle = '#6b4a2e'; ctx.fillRect(s.x-4,s.y-52,8,54);
  ctx.fillStyle = '#a87c4c'; rr(ctx,s.x-52,s.y-84,104,34,7); ctx.fill();
  ctx.strokeStyle = '#6b4a2e'; ctx.lineWidth = 3; rr(ctx,s.x-52,s.y-84,104,34,7); ctx.stroke();
  ctx.fillStyle = '#3a2812'; ctx.font = 'bold 17px Georgia,serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(s.text, s.x, s.y-66);
}
function drawShrineBase(ctx,s){
  shadow(ctx,s.x+6,s.y+10,44,15,0.22);
  ctx.fillStyle = '#9a8d7a'; ellipse(ctx,s.x,s.y+6,46,20); ctx.fill();
  ctx.fillStyle = '#b3a48c'; ellipse(ctx,s.x,s.y,40,17); ctx.fill();
  ctx.fillStyle = '#8a7a63'; rr(ctx,s.x-13,s.y-64,26,66,5); ctx.fill();
  ctx.fillStyle = '#6b5a44'; rr(ctx,s.x-20,s.y-78,40,18,5); ctx.fill();
  ctx.strokeStyle = '#4a3a28'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(s.x,s.y-78); ctx.lineTo(s.x,s.y-96); ctx.stroke();
  // Hanging lantern cage (flame drawn live when lit).
  ctx.fillStyle = 'rgba(58,40,20,.9)'; rr(ctx,s.x-15,s.y-132,30,38,7); ctx.fill();
  ctx.fillStyle = '#5a4632'; rr(ctx,s.x-19,s.y-140,38,11,5); ctx.fill();
  ctx.fillStyle = 'rgba(255,233,168,.28)'; rr(ctx,s.x-10,s.y-126,20,26,5); ctx.fill();
}

// ------------------------------------------------------------- live layer ---
export function drawShrineFlame(ctx,s,time){
  const flick = Math.sin(time*7 + s.flame)*2.4;
  if (s.lit){
    const g = ctx.createRadialGradient(s.x,s.y-113,4,s.x,s.y-113,86);
    g.addColorStop(0,'rgba(255,190,80,.75)'); g.addColorStop(1,'rgba(255,140,40,0)');
    ctx.fillStyle = g; ellipse(ctx,s.x,s.y-113,86,86); ctx.fill();
    ctx.fillStyle = '#ffb63e';
    ctx.beginPath(); ctx.moveTo(s.x-8,s.y-100);
    ctx.quadraticCurveTo(s.x-9,s.y-118,s.x+flick,s.y-130);
    ctx.quadraticCurveTo(s.x+9,s.y-118,s.x+8,s.y-100); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff3c4'; ellipse(ctx,s.x,s.y-108,4.4,7); ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    ctx.font = 'bold 21px Georgia,serif'; ctx.textAlign='center';
    const bob = Math.sin(time*2.4 + s.flame)*4;
    ctx.fillText('✦', s.x, s.y-158+bob);
  }
}
export function drawShard(ctx,sh,time){
  if (sh.taken) return;
  const bob = Math.sin(time*3 + sh.phase)*5;
  const g = ctx.createRadialGradient(sh.x,sh.y-18+bob,2,sh.x,sh.y-18+bob,34);
  g.addColorStop(0,'rgba(255,170,60,.8)'); g.addColorStop(1,'rgba(255,120,40,0)');
  ctx.fillStyle = g; ellipse(ctx,sh.x,sh.y-18+bob,34,34); ctx.fill();
  ctx.save(); ctx.translate(sh.x,sh.y-18+bob); ctx.rotate(Math.sin(time*2+sh.phase)*0.35);
  ctx.fillStyle = '#ff9a2e';
  ctx.beginPath(); ctx.moveTo(0,-17); ctx.lineTo(10,0); ctx.lineTo(0,17); ctx.lineTo(-10,0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath(); ctx.moveTo(0,-17); ctx.lineTo(10,0); ctx.lineTo(0,4); ctx.lineTo(-10,0);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  shadow(ctx,sh.x,sh.y+8,12,5,0.18);
}
function drawPerson(ctx,x,y,{ cloak, skin='#f2c79b', hat=null, scarf=null, dir=1, phase=0, moving=false, lantern=false, scale=1 }){
  const step = moving ? Math.sin(phase)*7 : 0;
  const bob = moving ? Math.abs(Math.sin(phase))*3 : Math.sin(phase*0.4)*1.2;
  shadow(ctx,x+3,y+4,17*scale,7*scale,0.24);
  ctx.save(); ctx.translate(x,y-bob); ctx.scale(dir*scale,scale);
  ctx.strokeStyle = '#4a3626'; ctx.lineWidth = 7; ctx.lineCap='round'; // legs
  ctx.beginPath(); ctx.moveTo(-3,-16); ctx.lineTo(-3+step,0);
  ctx.moveTo(4,-16); ctx.lineTo(4-step,0); ctx.stroke();
  ctx.fillStyle = cloak; // cloak / dress
  ctx.beginPath(); ctx.moveTo(-13,0); ctx.quadraticCurveTo(-15,-34,-7,-44);
  ctx.lineTo(8,-44); ctx.quadraticCurveTo(15,-32,13,0);
  ctx.quadraticCurveTo(0,5,-13,0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,.16)';
  ctx.beginPath(); ctx.moveTo(2,-44); ctx.lineTo(8,-44);
  ctx.quadraticCurveTo(15,-32,13,0); ctx.quadraticCurveTo(6,3,2,1); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffb63e'; ctx.fillRect(-9,-30,18,5); // belt
  ctx.strokeStyle = cloak; ctx.lineWidth = 8; // arms
  ctx.beginPath(); ctx.moveTo(6,-40); ctx.lineTo(15,-26+(moving?-step*0.6:0)); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-6,-40); ctx.lineTo(-14,-27+(moving?step*0.6:0)); ctx.stroke();
  ctx.fillStyle = skin; ellipse(ctx,1,-54,11,12); ctx.fill(); // head
  ctx.fillStyle = '#5a3a22'; // hair fringe
  ctx.beginPath(); ctx.arc(1,-57,11,Math.PI*1.02,Math.PI*1.98); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2b1d12'; ellipse(ctx,6,-53,1.9,2.4); ctx.fill(); // eye
  ctx.strokeStyle = 'rgba(160,80,60,.8)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(6,-48,3.4,0.15*Math.PI,0.75*Math.PI); ctx.stroke();
  if (scarf){ ctx.fillStyle = scarf; rr(ctx,-9,-46,20,8,4); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-8,-40); ctx.lineTo(-17,-24+Math.sin(phase)*2);
    ctx.lineTo(-9,-21); ctx.closePath(); ctx.fill(); }
  if (hat){ ctx.fillStyle = hat;
    ellipse(ctx,1,-63,17,5.4); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-10,-63); ctx.quadraticCurveTo(1,-84,12,-63);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffb63e'; ctx.fillRect(-10,-66,22,4); }
  if (lantern){ // the keeper's glowing lantern on a short pole
    const lx = 24, ly = -30 + Math.sin(phase*1.3)*2;
    ctx.strokeStyle = '#4a3626'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(13,-28); ctx.lineTo(lx,ly-14); ctx.stroke();
    const g = ctx.createRadialGradient(lx,ly,2,lx,ly,44);
    g.addColorStop(0,'rgba(255,196,86,.85)'); g.addColorStop(1,'rgba(255,150,50,0)');
    ctx.fillStyle = g; ellipse(ctx,lx,ly,44,44); ctx.fill();
    ctx.fillStyle = '#3a2812'; rr(ctx,lx-8,ly-11,16,22,4); ctx.fill();
    ctx.fillStyle = '#ffd94d'; rr(ctx,lx-5,ly-7,10,14,3); ctx.fill();
    ctx.fillStyle = '#fff6d8'; ellipse(ctx,lx,ly,2.6,4.4); ctx.fill();
  }
  ctx.restore();
}
export function drawPlayer(ctx,p,time){
  drawPerson(ctx,p.x,p.y,{ cloak:'#147d74', hat:'#0d4f4a', scarf:'#e0524a',
    dir:p.dir, phase:p.phase, moving:p.moving, lantern:true, scale:1.12 });
  if (p.parcel){ // parcel on the keeper's back
    ctx.save(); ctx.translate(p.x-p.dir*15,p.y-52); ctx.rotate(-p.dir*0.12);
    ctx.fillStyle = '#c9a86a'; rr(ctx,-13,-13,26,26,4); ctx.fill();
    ctx.strokeStyle = '#8a6a42'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-13,0); ctx.lineTo(13,0);
    ctx.moveTo(0,-13); ctx.lineTo(0,13); ctx.stroke();
    ctx.fillStyle = '#c8433c'; ellipse(ctx,0,0,4,4); ctx.fill();
    ctx.restore();
  }
}
export function drawNpc(ctx,n){
  drawPerson(ctx,n.x,n.y,{ cloak:n.color, dir:n.dir, phase:n.phase, moving:n.moving, scale:1.02 });
  ctx.font = 'bold 14px Georgia,serif'; ctx.textAlign='center'; ctx.textBaseline='middle';
  const w = ctx.measureText(n.name).width + 16;
  ctx.fillStyle = 'rgba(43,29,18,.62)'; rr(ctx,n.x-w/2,n.y-102,w,21,10); ctx.fill();
  ctx.fillStyle = '#fff3d6'; ctx.fillText(n.name, n.x, n.y-91);
}
export function drawCart(ctx,cart,time,mounted){
  const { x, y, angle } = cart;
  ctx.save(); ctx.translate(x,y); ctx.rotate(angle);
  shadow(ctx,6,16,105,26,0.22);
  const trot = cart.moving ? Math.sin(time*11)*8 : 0;
  // Horse
  ctx.strokeStyle = '#7a4a2e'; ctx.lineWidth = 8; ctx.lineCap='round';
  ctx.beginPath();
  ctx.moveTo(58,-6); ctx.lineTo(56+trot,16); ctx.moveTo(74,-6); ctx.lineTo(76-trot,16);
  ctx.moveTo(96,-6); ctx.lineTo(94-trot,16); ctx.moveTo(110,-6); ctx.lineTo(112+trot,16);
  ctx.stroke();
  ctx.fillStyle = '#96603a'; ellipse(ctx,84,-20,40,19); ctx.fill(); // body
  ctx.fillStyle = '#a86e42'; ellipse(ctx,80,-25,34,14); ctx.fill();
  ctx.save(); ctx.translate(118,-34); ctx.rotate(0.5); // neck + head
  ctx.fillStyle = '#96603a'; rr(ctx,-11,-8,24,44,10); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#a86e42';
  ctx.beginPath(); ctx.moveTo(128,-58); ctx.lineTo(158,-44); ctx.lineTo(154,-30);
  ctx.lineTo(124,-36); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5a3620'; // mane + tail
  ctx.beginPath(); ctx.moveTo(112,-62); ctx.quadraticCurveTo(96,-40,104,-16);
  ctx.lineTo(118,-20); ctx.quadraticCurveTo(112,-42,122,-58); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(46,-34); ctx.quadraticCurveTo(28,-12,36,10);
  ctx.lineTo(48,6); ctx.quadraticCurveTo(44,-14,54,-28); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2b1d12'; ellipse(ctx,140,-45,3,3.4); ctx.fill();
  ctx.fillStyle = '#c8433c'; rr(ctx,64,-42,40,15,6); ctx.fill(); // saddle blanket
  ctx.strokeStyle = '#5a4632'; ctx.lineWidth = 5; // shafts
  ctx.beginPath(); ctx.moveTo(52,-14); ctx.lineTo(8,-20);
  ctx.moveTo(52,-2); ctx.lineTo(8,6); ctx.stroke();
  // Cart bed, crates, barrels, canopy
  ctx.fillStyle = '#8a6a42'; rr(ctx,-86,-40,100,52,7); ctx.fill();
  ctx.fillStyle = '#a87c4c'; rr(ctx,-86,-40,100,15,7); ctx.fill();
  ctx.strokeStyle = 'rgba(70,48,26,.55)'; ctx.lineWidth = 3;
  for (let px = -70; px < 10; px += 20){ ctx.beginPath(); ctx.moveTo(px,-38); ctx.lineTo(px,10); ctx.stroke(); }
  ctx.fillStyle = '#c9a86a'; rr(ctx,-78,-66,34,28,4); ctx.fill();
  ctx.strokeStyle = '#8a6a42'; rr(ctx,-78,-66,34,28,4); ctx.stroke();
  ctx.fillStyle = '#b5502f'; rr(ctx,-40,-62,28,24,4); ctx.fill();
  ctx.fillStyle = '#7a4fa3'; ellipse(ctx,-58,-72,15,10); ctx.fill();
  ctx.strokeStyle = '#6b4a2e'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-82,-38); ctx.lineTo(-82,-84);
  ctx.moveTo(8,-38); ctx.lineTo(8,-84); ctx.stroke();
  ctx.fillStyle = '#e08a2e'; // canopy
  ctx.beginPath(); ctx.moveTo(-94,-80); ctx.quadraticCurveTo(-37,-112,20,-80);
  ctx.lineTo(12,-70); ctx.quadraticCurveTo(-37,-96,-86,-70); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,246,224,.85)';
  for (let i = 0; i < 4; i++) ctx.fillRect(-80+i*26,-92+Math.abs(i-1.5)*5,13,16);
  // Wheels with spokes
  for (const wx of [-62,-6]){
    ctx.save(); ctx.translate(wx,16); ctx.rotate(cart.wheel);
    ctx.strokeStyle = '#5a4632'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(0,0,21,0,TAU); ctx.stroke();
    ctx.lineWidth = 4;
    for (let i = 0; i < 4; i++){
      const a = i*Math.PI/4;
      ctx.beginPath(); ctx.moveTo(Math.cos(a)*-19,Math.sin(a)*-19);
      ctx.lineTo(Math.cos(a)*19,Math.sin(a)*19); ctx.stroke();
    }
    ctx.fillStyle = '#ffb63e'; ellipse(ctx,0,0,6,6); ctx.fill();
    ctx.restore();
  }
  // Hanging lantern at the cart's rear corner
  const g = ctx.createRadialGradient(-92,-64,2,-92,-64,40);
  g.addColorStop(0,'rgba(255,196,86,.8)'); g.addColorStop(1,'rgba(255,150,50,0)');
  ctx.fillStyle = g; ellipse(ctx,-92,-64,40,40); ctx.fill();
  ctx.fillStyle = '#3a2812'; rr(ctx,-99,-75,14,20,4); ctx.fill();
  ctx.fillStyle = '#ffd94d'; rr(ctx,-96,-71,8,12,3); ctx.fill();
  ctx.restore();
  if (!mounted){
    ctx.font = 'bold 15px Georgia,serif'; ctx.textAlign='center';
    ctx.fillStyle = 'rgba(43,29,18,.6)'; rr(ctx,x-58,y-138,116,24,12); ctx.fill();
    ctx.fillStyle = '#ffe9b8'; ctx.fillText('🐴 Horse Cart', x, y-121);
  }
}

// Water shimmer, waterfall, lighthouse beam, birds, clouds, fireflies.
export function drawLiveScenery(ctx,state,cam,time){
  const vx = cam.x-80, vy = cam.y-80, vw = cam.w+160, vh = cam.h+160;
  // Lake + river sparkles
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 3; ctx.lineCap='round';
  for (let i = 0; i < 46; i++){
    const a = i*2.399, r = 0.25 + ((i*37)%70)/100;
    const x = LAKE.x + Math.cos(a)*LAKE.rx*r, y = LAKE.y + Math.sin(a)*LAKE.ry*r;
    if (x < vx || x > vx+vw || y < vy || y > vy+vh) continue;
    const w = 16 + Math.sin(time*2.2+i*1.7)*8;
    ctx.globalAlpha = 0.35 + 0.3*Math.sin(time*3+i);
    ctx.beginPath(); ctx.moveTo(x-w,y); ctx.lineTo(x+w,y); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // Mistfall waterfall sheet + mist
  const fx = PLACES.waterfall.x, fy = PLACES.waterfall.y;
  if (fx > vx-160 && fx < vx+vw+160 && fy > vy-220 && fy < vy+vh+220){
    const grad = ctx.createLinearGradient(0,fy-140,0,fy+130);
    grad.addColorStop(0,'rgba(210,240,255,.95)'); grad.addColorStop(1,'rgba(120,195,235,.9)');
    ctx.fillStyle = grad; rr(ctx,fx-34,fy-138,68,262,16); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 4;
    for (let i = 0; i < 6; i++){
      const lx = fx-26+i*11, off = (time*260 + i*47) % 250;
      ctx.beginPath(); ctx.moveTo(lx,fy-130+off); ctx.lineTo(lx,fy-96+off); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,.5)';
    for (let i = 0; i < 5; i++)
      { ellipse(ctx,fx-44+i*22,fy+128+Math.sin(time*2+i)*4,26,13); ctx.fill(); }
  }
  // Lighthouse beam sweeping the lake
  const lx = PLACES.lighthouse.x, ly = PLACES.lighthouse.y-214;
  const beamA = Math.sin(time*0.35)*0.75 + 0.25;
  ctx.save(); ctx.translate(lx,ly); ctx.rotate(beamA);
  const bg = ctx.createLinearGradient(0,0,560,0);
  bg.addColorStop(0,'rgba(255,226,150,.5)'); bg.addColorStop(1,'rgba(255,226,150,0)');
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(560,-74); ctx.lineTo(560,74);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  const lg = ctx.createRadialGradient(lx,ly,2,lx,ly,64);
  lg.addColorStop(0,'rgba(255,220,140,.9)'); lg.addColorStop(1,'rgba(255,190,80,0)');
  ctx.fillStyle = lg; ellipse(ctx,lx,ly,64,64); ctx.fill();
  drawWindmillBlades(ctx, PLACES.windmill.x, PLACES.windmill.y, time*0.55);

  // Birds wheeling overhead
  ctx.strokeStyle = 'rgba(43,52,64,.85)'; ctx.lineWidth = 3; ctx.lineCap='round';
  for (const b of state.birds){
    const flap = Math.sin(time*9 + b.phase)*6;
    ctx.beginPath();
    ctx.moveTo(b.x-13,b.y-flap); ctx.quadraticCurveTo(b.x-4,b.y+3,b.x,b.y);
    ctx.quadraticCurveTo(b.x+4,b.y+3,b.x+13,b.y-flap); ctx.stroke();
  }
  // Drifting clouds: soft shadow on the ground, puff above it
  for (const cl of state.clouds){
    ctx.fillStyle = 'rgba(30,55,35,.1)';
    ellipse(ctx,cl.x+40,cl.y+52,cl.r*1.2,cl.r*0.4); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.4)';
    ellipse(ctx,cl.x,cl.y,cl.r,cl.r*0.42); ctx.fill();
    ellipse(ctx,cl.x-cl.r*0.55,cl.y+8,cl.r*0.62,cl.r*0.34); ctx.fill();
    ellipse(ctx,cl.x+cl.r*0.55,cl.y+7,cl.r*0.66,cl.r*0.36); ctx.fill();
    ellipse(ctx,cl.x,cl.y-cl.r*0.24,cl.r*0.58,cl.r*0.36); ctx.fill();
  }
  // Fireflies / drifting ember motes
  for (const f of state.fireflies){
    const tw = 0.35 + 0.5*Math.abs(Math.sin(time*2.4+f.phase));
    ctx.fillStyle = `rgba(255,205,90,${tw})`;
    ellipse(ctx,f.x,f.y,2.5,2.5); ctx.fill();
    ctx.fillStyle = `rgba(255,180,70,${tw*0.2})`;
    ellipse(ctx,f.x,f.y,7,7); ctx.fill();
  }
  // Burst particles (shrine lighting, pickups)
  for (const p of state.particles){
    ctx.globalAlpha = clamp(p.life,0,1);
    ctx.fillStyle = p.color; ellipse(ctx,p.x,p.y,p.r,p.r); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// Landmark name plates so the vale reads at a glance.
export function drawLandmarkLabels(ctx,cam){
  const labels = [
    [PLACES.village,'🏡 Emberwick Village',-255],[PLACES.windmill,'Windmill Hill',-235],
    [PLACES.lighthouse,'Lantern Lighthouse',-298],[PLACES.castle,'🏰 Castle Emberfall',-470],
    [PLACES.stones,'Shrine Stones',-175],[PLACES.snowpeak,'❄ Snowpeak',-330],
    [PLACES.dunes,'Golden Dunes',-60],[PLACES.bridge,'Old Stone Bridge',-92],
    [PLACES.waterfall,'Mistfall',-190],[PLACES.flowerfield,'🌸 Flower Fields',40],
  ];
  ctx.font = 'bold 17px Georgia,serif'; ctx.textAlign='center'; ctx.textBaseline='middle';
  for (const [p,text,dy] of labels){
    const x = p.x, y = p.y+dy;
    if (x < cam.x-140 || x > cam.x+cam.w+140 || y < cam.y-60 || y > cam.y+cam.h+60) continue;
    const w = ctx.measureText(text).width + 26;
    ctx.fillStyle = 'rgba(43,29,18,.55)'; rr(ctx,x-w/2,y-15,w,30,15); ctx.fill();
    ctx.strokeStyle = 'rgba(255,217,140,.65)'; ctx.lineWidth = 1.6; rr(ctx,x-w/2,y-15,w,30,15); ctx.stroke();
    ctx.fillStyle = '#fff3d6'; ctx.fillText(text,x,y+1);
  }
}
export { dist };
