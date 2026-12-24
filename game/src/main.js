// Embervale — The Lantern Road: game state, input, quests and the main loop.
// Explore a 3400x2500 open world on foot or by horse cart, light seven shrine
// lanterns, deliver a parcel to the lighthouse and gather ember shards.
//
// Staging (for screenshots / sharing): ?seed=N picks the vale;
// ?shot=cover|world|lake|win drops into a fully populated scene.

import { WORLD, PLACES, TAU, clamp, dist, distToRoads, makeRng } from './config.js';
import { generateWorld, isBlocked } from './world.js';
import { paintStatic, drawShrineFlame, drawShard, drawPlayer, drawNpc,
         drawCart, drawLiveScenery, drawLandmarkLabels, rr } from './render.js';
import { paintMinimap, drawHud, drawTitle, drawWin, touchButtons } from './hud.js';
import { Sound } from './audio.js';

const params = new URLSearchParams(location.search);
const seed = parseInt(params.get('seed') || '7', 10) || 7;
const shot = params.get('shot');

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let W = 1280, H = 800;
function resize(){
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W*dpr); canvas.height = Math.round(H*dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);
}
window.addEventListener('resize', resize);
resize();

const sound = new Sound();
const rng = makeRng(seed*131 + 7);

function freshState(){
  const world = generateWorld(seed);
  return {
    seed, world,
    staticCanvas: paintStatic(world),
    minimap: paintMinimap(),
    mode: 'title',               // title | play | win
    time: 0, elapsed: 0,
    dayPhase: 0.32,              // 0 dawn … 0.5 noon … 1 dusk
    dayLabel: 'Morning',
    player: { x:PLACES.village.x, y:PLACES.village.y+40, vx:1, vy:0, dir:1,
              phase:0, moving:false, health:100, stamina:100, oil:100, parcel:false },
    cart: { x:PLACES.village.x+150, y:PLACES.village.y+96, angle:-0.35,
            moving:false, wheel:0 },
    mounted: false, cartRides: 0,
    parcelState: 'waiting',      // waiting | carried | delivered
    shards: 0, target: null, prompt: null,
    toast: '', toastT: 0,
    cam: { x:0, y:0, w:W, h:H },
    keys: new Set(), touchHeld: new Set(), clickTarget: null,
    hover: null, startBtn: null, againBtn: null,
    birds: [], clouds: [], fireflies: [], particles: [],
    stepAcc: 0,
  };
}
let state = freshState();

// Ambient life: birds, clouds and fireflies drift across the whole vale.
function seedAmbient(){
  state.birds = Array.from({length:9}, () => ({
    x: rng()*WORLD.w, y: rng()*WORLD.h, vx: 26+rng()*30, phase: rng()*10 }));
  state.clouds = Array.from({length:14}, () => ({
    x: rng()*WORLD.w, y: rng()*WORLD.h, r: 55+rng()*75, vx: 7+rng()*9 }));
  state.fireflies = Array.from({length:70}, () => ({
    x: rng()*WORLD.w, y: rng()*WORLD.h, phase: rng()*10 }));
}
seedAmbient();

function toast(msg){ state.toast = msg; state.toastT = 3.2; }
function burst(x,y,color,n=26){
  for (let i = 0; i < n; i++){
    const a = rng()*TAU, sp = 40+rng()*150;
    state.particles.push({ x, y, vx:Math.cos(a)*sp, vy:Math.sin(a)*sp-70,
                           life:0.9+rng()*0.7, r:2.4+rng()*3.6, color });
  }
}

// ------------------------------------------------------------ quest logic --
function computeTarget(){
  const p = state.player;
  if (state.parcelState === 'carried')
    return { x:PLACES.lighthouse.x, y:PLACES.lighthouse.y+40,
             label:'Deliver parcel to Lighthouse' };
  const dark = state.world.shrines.filter(s => !s.lit);
  if (dark.length){
    dark.sort((a,b) => dist(p.x,p.y,a.x,a.y) - dist(p.x,p.y,b.x,b.y));
    const s = dark[0];
    return { x:s.x, y:s.y, label:`Light ${s.name}` };
  }
  if (state.parcelState === 'waiting')
    return { x:PLACES.market.x, y:PLACES.market.y, label:'Collect the parcel at Market Green' };
  return null;
}
function nearestInteract(){
  const p = state.player;
  if (state.mounted) return { kind:'dismount', label:'E — Hop off the cart' };
  const shrine = state.world.shrines.find(s => !s.lit && dist(p.x,p.y,s.x,s.y) < 92);
  if (shrine) return { kind:'shrine', shrine, label:`E — Light the ${shrine.name}` };
  if (state.parcelState === 'waiting' && dist(p.x,p.y,PLACES.market.x,PLACES.market.y) < 130)
    return { kind:'parcel', label:'E — Pick up the parcel for the Lighthouse' };
  if (state.parcelState === 'carried' && dist(p.x,p.y,PLACES.lighthouse.x,PLACES.lighthouse.y) < 150)
    return { kind:'deliver', label:'E — Deliver the parcel' };
  if (dist(p.x,p.y,state.cart.x,state.cart.y) < 130)
    return { kind:'mount', label:'E — Ride the horse cart' };
  return null;
}
function interact(){
  const act = nearestInteract();
  if (!act) return;
  const p = state.player;
  if (act.kind === 'mount'){
    state.mounted = true; state.cartRides++; state.clickTarget = null;
    p.x = state.cart.x; p.y = state.cart.y;
    sound.mount(); toast('🐴 All aboard! Roads are fastest.');
  } else if (act.kind === 'dismount'){
    state.mounted = false;
    p.x = state.cart.x + Math.cos(state.cart.angle+Math.PI/2)*56;
    p.y = state.cart.y + Math.sin(state.cart.angle+Math.PI/2)*56 + 18;
    if (isBlocked(state.world,p.x,p.y)){ p.x = state.cart.x; p.y = state.cart.y+40; }
    sound.mount();
  } else if (act.kind === 'shrine'){
    act.shrine.lit = true;
    p.oil = 100; p.health = Math.min(100, p.health+25);
    burst(act.shrine.x, act.shrine.y-112, '#ffb63e', 42);
    burst(act.shrine.x, act.shrine.y-112, '#fff3c4', 22);
    sound.chime();
    const lit = state.world.shrines.filter(s => s.lit).length;
    toast(`🏮 ${act.shrine.name} lit!  ${lit}/7`);
    if (lit === 7) setTimeout(winGame, 1400);
  } else if (act.kind === 'parcel'){
    state.parcelState = 'carried'; p.parcel = true;
    sound.pickup(); toast('📦 Parcel collected — to the Lighthouse!');
  } else if (act.kind === 'deliver'){
    state.parcelState = 'delivered'; p.parcel = false;
    state.shards += 3;
    burst(PLACES.lighthouse.x, PLACES.lighthouse.y-120, '#7ac7ff', 34);
    sound.deliver(); toast('📦 Parcel delivered! +3 ember shards');
  }
}
function winGame(){
  if (state.mode !== 'play') return;
  state.mode = 'win';
  sound.win();
  for (const s of state.world.shrines) burst(s.x, s.y-112, '#ffd94d', 18);
}
function startGame(){
  const keep = { staticCanvas: state.staticCanvas, minimap: state.minimap };
  state = freshState();
  state.staticCanvas = keep.staticCanvas; state.minimap = keep.minimap;
  seedAmbient();
  state.mode = 'play';
  toast('🏮 Light the seven shrine lanterns!');
}

// ----------------------------------------------------------------- update --
function update(dt){
  state.time += dt;
  if (state.toastT > 0) state.toastT -= dt;
  // Ambient life always drifts, even behind the title.
  for (const b of state.birds){
    b.x += b.vx*dt; b.y += Math.sin(state.time*1.4+b.phase)*22*dt;
    if (b.x > WORLD.w+60){ b.x = -60; b.y = rng()*WORLD.h; }
  }
  for (const cl of state.clouds){
    cl.x += cl.vx*dt;
    if (cl.x-cl.r > WORLD.w+80) cl.x = -cl.r-80;
  }
  for (const f of state.fireflies){
    f.x += Math.sin(state.time*0.9+f.phase)*16*dt;
    f.y += Math.cos(state.time*1.2+f.phase*2)*13*dt;
  }
  state.particles = state.particles.filter(p => {
    p.life -= dt; p.x += p.vx*dt; p.y += p.vy*dt; p.vy += 190*dt;
    return p.life > 0;
  });
  // Villagers wander around their homes.
  for (const n of state.world.npcs){
    if (n.wait > 0){ n.wait -= dt; n.moving = false; continue; }
    const d = dist(n.x,n.y,n.tx,n.ty);
    if (d < 8){
      n.wait = 1.5 + rng()*4;
      n.tx = n.hx + (rng()-0.5)*330; n.ty = n.hy + (rng()-0.5)*250;
      continue;
    }
    const sp = 52;
    n.x += (n.tx-n.x)/d*sp*dt; n.y += (n.ty-n.y)/d*sp*dt;
    n.dir = n.tx >= n.x ? 1 : -1; n.moving = true; n.phase += dt*9;
  }
  if (state.mode !== 'play') return;

  state.elapsed += dt;
  state.dayPhase = (state.dayPhase + dt/420) % 1;   // a vale day ≈ 7 minutes
  state.dayLabel = state.dayPhase < 0.22 ? 'Morning' : state.dayPhase < 0.45 ? 'Midday'
    : state.dayPhase < 0.68 ? 'Afternoon' : state.dayPhase < 0.88 ? 'Golden Hour' : 'Dusk';
  sound.update(dt);

  // --- Movement: keys / touch pad / click-to-move, on foot or by cart. ---
  let mx = 0, my = 0;
  const k = state.keys, th = state.touchHeld;
  if (k.has('left') || th.has('left')) mx -= 1;
  if (k.has('right') || th.has('right')) mx += 1;
  if (k.has('up') || th.has('up')) my -= 1;
  if (k.has('down') || th.has('down')) my += 1;
  const p = state.player;
  if ((mx || my) && state.clickTarget) state.clickTarget = null;
  if (!mx && !my && state.clickTarget){
    const d = dist(p.x,p.y,state.clickTarget.x,state.clickTarget.y);
    if (d < 14) state.clickTarget = null;
    else { mx = (state.clickTarget.x-p.x)/d; my = (state.clickTarget.y-p.y)/d; }
  }
  const moving = !!(mx || my);
  const onRoad = distToRoads(p.x,p.y) < 34;
  const sprint = (k.has('shift')) && p.stamina > 2 && !state.mounted;
  let speed = state.mounted ? (onRoad ? 385 : 255) : sprint ? 285 : 192;
  if (!state.mounted && !onRoad) speed *= 0.92;
  if (moving){
    const len = Math.hypot(mx,my); mx/=len; my/=len;
    const nx = p.x + mx*speed*dt, ny = p.y + my*speed*dt;
    // Slide along obstacles axis-by-axis.
    if (!isBlocked(state.world,nx,p.y)) p.x = nx;
    if (!isBlocked(state.world,p.x,ny)) p.y = ny;
    p.vx = mx; p.vy = my;
    if (Math.abs(mx) > 0.15) p.dir = mx > 0 ? 1 : -1;
    p.phase += dt * (state.mounted ? 4 : sprint ? 13 : 10);
    state.stepAcc += speed*dt;
    if (!state.mounted && state.stepAcc > 74){ state.stepAcc = 0; sound.step(onRoad); }
    if (state.mounted){
      const targetAngle = Math.atan2(my,mx);
      let da = targetAngle - state.cart.angle;
      while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
      state.cart.angle += clamp(da, -3.4*dt, 3.4*dt);
      state.cart.x = p.x; state.cart.y = p.y;
      state.cart.wheel += speed*dt/21;
    }
  }
  p.moving = moving && !state.mounted;
  state.cart.moving = moving && state.mounted;
  p.stamina = clamp(p.stamina + (sprint && moving ? -26*dt : 17*dt), 0, 100);
  p.oil = clamp(p.oil - dt*0.55, 8, 100);
  if (dist(p.x,p.y,PLACES.village.x,PLACES.village.y) < 260)
    p.oil = clamp(p.oil + dt*9, 0, 100);

  // Ember shard pickup.
  for (const sh of state.world.shards){
    if (!sh.taken && dist(p.x,p.y,sh.x,sh.y) < 46){
      sh.taken = true; state.shards++;
      burst(sh.x, sh.y-18, '#ffb63e', 16);
      sound.pickup();
      toast(`◆ Ember shard!  (${state.shards} gathered)`);
    }
  }
  state.target = computeTarget();
  const act = nearestInteract();
  state.prompt = act ? act.label : null;
}

// ------------------------------------------------------------------- draw --
function dayTint(){
  const ph = state.dayPhase;
  if (ph < 0.2) return `rgba(255,190,130,${0.16*(1-ph/0.2)})`;        // dawn
  if (ph > 0.66 && ph < 0.9) return `rgba(255,140,60,${0.2*Math.sin((ph-0.66)/0.24*Math.PI)})`;
  if (ph >= 0.9) return `rgba(40,50,110,${0.24*(ph-0.9)/0.1})`;       // dusk
  return 'rgba(255,240,200,0.03)';
}
function draw(){
  const cam = state.cam;
  cam.w = W; cam.h = H;
  const focus = state.camFocus ? state.camFocus
    : state.mode === 'title' ? { x: 880, y: 1420 }
    : state.mode === 'win' ? { x: 1980, y: 1010 } : state.player;
  cam.x = clamp(focus.x - W/2, 0, Math.max(0, WORLD.w - W));
  cam.y = clamp(focus.y - H/2, 0, Math.max(0, WORLD.h - H));

  ctx.fillStyle = '#4c7a3e'; ctx.fillRect(0,0,W,H);
  ctx.drawImage(state.staticCanvas, cam.x, cam.y, W, H, 0, 0, W, H);

  ctx.save(); ctx.translate(-cam.x, -cam.y);
  // Objective beacon in the world
  if (state.mode === 'play' && state.target){
    const t = state.target, bob = Math.sin(state.time*3.2)*7;
    const g = ctx.createRadialGradient(t.x,t.y-40,4,t.x,t.y-40,90);
    g.addColorStop(0,'rgba(255,170,60,.5)'); g.addColorStop(1,'rgba(255,140,40,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(t.x,t.y-40,90,90,0,0,TAU); ctx.fill();
    ctx.fillStyle = '#ff9a2e';
    ctx.beginPath(); ctx.moveTo(t.x-15,t.y-128+bob); ctx.lineTo(t.x+15,t.y-128+bob);
    ctx.lineTo(t.x,t.y-98+bob); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 2.4; ctx.stroke();
  }
  if (state.clickTarget && state.mode === 'play'){
    ctx.strokeStyle = 'rgba(255,243,214,.9)'; ctx.lineWidth = 3;
    const r = 13 + Math.sin(state.time*6)*3;
    ctx.beginPath(); ctx.ellipse(state.clickTarget.x,state.clickTarget.y,r,r*0.55,0,0,TAU);
    ctx.stroke();
  }
  for (const sh of state.world.shards) drawShard(ctx,sh,state.time);
  for (const s of state.world.shrines) drawShrineFlame(ctx,s,state.time);
  // Depth-sorted living layer
  const actors = [
    ...state.world.npcs.map(n => ({ y:n.y, draw:() => drawNpc(ctx,n) })),
    { y: state.cart.y+14, draw:() => drawCart(ctx,state.cart,state.time,state.mounted) },
  ];
  if (!state.mounted)
    actors.push({ y: state.player.y, draw:() => drawPlayer(ctx,state.player,state.time) });
  else
    actors.push({ y: state.cart.y+15, draw:() => {
      const p = state.player;
      drawPlayer(ctx,{ ...p, x:state.cart.x-Math.cos(state.cart.angle)*26,
                       y:state.cart.y-Math.sin(state.cart.angle)*26-34 },state.time);
    }});
  actors.sort((a,b) => a.y-b.y).forEach(a => a.draw());
  drawLiveScenery(ctx,state,cam,state.time);
  drawLandmarkLabels(ctx,cam);
  ctx.restore();

  ctx.fillStyle = dayTint(); ctx.fillRect(0,0,W,H);
  const vig = ctx.createRadialGradient(W/2,H/2,H*0.52,W/2,H/2,H*0.95);
  vig.addColorStop(0,'rgba(20,30,16,0)'); vig.addColorStop(1,'rgba(20,30,16,.3)');
  ctx.fillStyle = vig; ctx.fillRect(0,0,W,H);

  if (state.mode === 'title') drawTitle(ctx,state,W,H);
  else if (state.mode === 'win') drawWin(ctx,state,W,H);
  else drawHud(ctx,state,W,H);
}

// ------------------------------------------------------------------ input --
const KEYMAP = { KeyW:'up', ArrowUp:'up', KeyS:'down', ArrowDown:'down',
                 KeyA:'left', ArrowLeft:'left', KeyD:'right', ArrowRight:'right',
                 ShiftLeft:'shift', ShiftRight:'shift' };
window.addEventListener('keydown', e => {
  if (KEYMAP[e.code]){ state.keys.add(KEYMAP[e.code]); e.preventDefault(); }
  if (e.code === 'KeyM'){ sound.ensure(); toast(sound.toggleMute() ? '🔇 Sound off' : '🔊 Sound on'); }
  if (e.code === 'KeyE' && state.mode === 'play'){ sound.ensure(); interact(); }
  if ((e.code === 'Enter' || e.code === 'Space') && state.mode !== 'play'){
    sound.ensure(); sound.click(); startGame(); e.preventDefault();
  }
});
window.addEventListener('keyup', e => { if (KEYMAP[e.code]) state.keys.delete(KEYMAP[e.code]); });

function pointerPos(e){
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX-r.left) * W/r.width, y: (e.clientY-r.top) * H/r.height };
}
const inBtn = (b,pos) => b && pos.x >= b.x && pos.x <= b.x+b.w && pos.y >= b.y && pos.y <= b.y+b.h;
canvas.addEventListener('pointermove', e => {
  const pos = pointerPos(e);
  state.hover = inBtn(state.startBtn,pos) ? 'start' : inBtn(state.againBtn,pos) ? 'again' : null;
  canvas.style.cursor = state.hover ? 'pointer' : 'crosshair';
});
canvas.addEventListener('pointerdown', e => {
  sound.ensure();
  const pos = pointerPos(e);
  if (state.mode === 'title'){
    if (inBtn(state.startBtn,pos)){ sound.click(); startGame(); }
    return;
  }
  if (state.mode === 'win'){
    if (inBtn(state.againBtn,pos)){ sound.click(); startGame(); }
    return;
  }
  for (const b of touchButtons(W,H)){
    if (dist(pos.x,pos.y,b.x,b.y) <= b.r+6){
      if (b.id === 'act') interact();
      else state.touchHeld.add(b.id);
      canvas.setPointerCapture(e.pointerId);
      return;
    }
  }
  state.clickTarget = { x: pos.x + state.cam.x, y: pos.y + state.cam.y };
});
const releaseTouch = () => state.touchHeld.clear();
canvas.addEventListener('pointerup', releaseTouch);
canvas.addEventListener('pointercancel', releaseTouch);

// ------------------------------------------------------- screenshot staging --
function stage(name){
  const p = state.player;
  const light = ids => state.world.shrines.forEach(s => { s.lit = ids.includes(s.id); });
  const takeShards = n => state.world.shards.slice(0,n).forEach(s => { s.taken = true; });
  if (name === 'cover'){
    state.mode = 'title'; state.dayPhase = 0.3; state.dayLabel = 'Morning';
    p.x = 902; p.y = 1502; p.dir = 1;
    state.cart.x = 1015; state.cart.y = 1555; state.cart.angle = -0.5;
    light(['village']);
  } else if (name === 'world'){
    state.mode = 'play'; state.dayPhase = 0.4; state.dayLabel = 'Midday';
    state.elapsed = 372; state.shards = 9; takeShards(9);
    light(['village','windmill','stones']);
    state.parcelState = 'carried'; p.parcel = true;
    p.x = 1048; p.y = 1382; p.vx = 0.8; p.vy = -0.6; p.dir = 1; p.moving = true; p.phase = 2.2;
    p.oil = 78; p.stamina = 86;
    state.cart.x = 898; state.cart.y = 1518; state.cart.angle = -0.62;
    state.toast = '🏮 Windmill Hill Shrine lit!  3/7'; state.toastT = 3;
  } else if (name === 'lake'){
    state.mode = 'play'; state.dayPhase = 0.8; state.dayLabel = 'Golden Hour';
    state.elapsed = 664; state.shards = 14; takeShards(14);
    light(['village','windmill','stones','lighthouse','dunes']);
    state.parcelState = 'delivered';
    p.x = 2055; p.y = 1178; p.vx = 0.9; p.vy = -0.35; p.dir = 1; p.moving = true; p.phase = 4.1;
    p.oil = 64; p.stamina = 92; p.health = 94;
    state.cart.x = 1938; state.cart.y = 1252; state.cart.angle = -0.15;
    state.camFocus = { x: 2090, y: 1025 };
  } else if (name === 'win'){
    state.mode = 'win'; state.dayPhase = 0.84; state.dayLabel = 'Golden Hour';
    state.elapsed = 754; state.shards = 18; takeShards(18);
    light(state.world.shrines.map(s => s.id));
    state.parcelState = 'delivered'; state.cartRides = 4;
    p.x = 2062; p.y = 1152;
    state.cart.x = 1968; state.cart.y = 1218; state.cart.angle = -0.18;
  }
  state.target = computeTarget();
  // A few fireflies near the camera so every staged frame sparkles.
  state.fireflies.forEach((f,i) => {
    f.x = p.x + Math.cos(i*2.4)*(170+(i%9)*58);
    f.y = p.y + Math.sin(i*2.4)*(130+(i%7)*52);
  });
  state.birds.forEach((b,i) => { b.x = p.x-420+i*105; b.y = p.y-360+(i%3)*46; });
  state.clouds.forEach((c,i) => { c.x = p.x-700+i*230; c.y = p.y-480+(i%3)*150; });
}
if (shot) stage(shot);
else state.target = computeTarget();

// Exposed for headless verification (position / mode / quest state).
window.__embervale = { get state(){ return state; }, startGame, interact };

let last = performance.now();
function frame(now){
  const dt = Math.min(0.05, (now-last)/1000);
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
