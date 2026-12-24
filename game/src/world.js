// Embervale — procedural world generation.
// One seeded pass scatters the vale: biome decoration, village houses and
// market stalls, wandering villagers, ember shards and the seven shrines.
// Placement respects the road, river and lake so routes stay walkable.

import { WORLD, PLACES, LAKE, SHRINE_DEFS, makeRng, clamp, dist,
         distToRoads, distToPath, inLake } from './config.js';
import { RIVER } from './config.js';

const NPC_NAMES = ['Mabel','Tobias','Wren','Old Fen','Priya','Caspar','Lina','Bram','Odette','Silas'];
const NPC_COLORS = ['#c8433c','#3c6ec8','#e08a2e','#7a4fa3','#2e8b6e','#c85a8a','#5a7d2a','#b5651d'];
const HOUSE_ROOFS = ['#b5502f','#8a4a6b','#3f6d8e','#a63d40','#6b7f3a','#c07a2e'];
const HOUSE_WALLS = ['#f7e3bc','#f3d9b0','#eef0d8','#f6d7c3','#e8e4f2','#fbeecb'];

export function generateWorld(seed){
  const rng = makeRng(seed * 7919 + 13);
  const rand = (a,b) => a + rng() * (b - a);
  const pick = arr => arr[Math.floor(rng() * arr.length)];

  const clearOfRoutes = (x,y,pad) =>
    distToRoads(x,y) > pad && distToPath(x,y,RIVER) > pad + 18 && !inLake(x,y,26);
  const clearOfVillage = (x,y) => dist(x,y,PLACES.village.x,PLACES.village.y) > 300;

  // --- Trees: pinewood is dense conifers, meadows get roundleaf trees,
  //     the shore gets willows, dunes get palms, snowpeak sparse pines. ---
  const trees = [];
  const addTrees = (n, cx, cy, spread, kinds, minPad=44) => {
    for (let i = 0, guard = 0; i < n && guard < n*30; guard++){
      const a = rng()*Math.PI*2, r = Math.sqrt(rng())*spread;
      const x = clamp(cx + Math.cos(a)*r*1.25, 40, WORLD.w-40);
      const y = clamp(cy + Math.sin(a)*r*0.8, 40, WORLD.h-40);
      if (!clearOfRoutes(x,y,minPad) || !clearOfVillage(x,y)) continue;
      if (dist(x,y,PLACES.castle.x,PLACES.castle.y) < 190) continue;
      trees.push({ x, y, kind: pick(kinds), s: rand(0.75,1.35), hue: rng() });
      i++;
    }
  };
  addTrees(240, PLACES.pinewood.x, PLACES.pinewood.y, 620, ['pine','pine','pine','round']);
  addTrees(150, 900, 900, 760, ['round','round','pine']);
  addTrees(130, 1500, 1750, 820, ['round','round','round','pine']);
  addTrees(70,  2600, 1500, 620, ['round','willow']);
  addTrees(46,  PLACES.snowpeak.x, PLACES.snowpeak.y, 430, ['snowpine']);
  addTrees(34,  PLACES.dunes.x, PLACES.dunes.y, 520, ['palm'], 60);
  addTrees(60,  300, 2200, 520, ['round','pine']);
  // Willows hugging the lake shore.
  for (let i = 0; i < 42; i++){
    const a = rng()*Math.PI*2;
    const x = LAKE.x + Math.cos(a)*(LAKE.rx+rand(24,70));
    const y = LAKE.y + Math.sin(a)*(LAKE.ry+rand(20,56));
    if (distToRoads(x,y) < 52) continue;
    trees.push({ x, y, kind:'willow', s: rand(0.85,1.25), hue: rng() });
  }

  // --- Rocks, bushes, flowers, grass tufts, reeds, cacti, mushrooms. ---
  const scatter = (n, test) => {
    const out = [];
    for (let i = 0, guard = 0; i < n && guard < n*40; guard++){
      const x = rand(30, WORLD.w-30), y = rand(30, WORLD.h-30);
      if (!test(x,y)) continue;
      out.push({ x, y, s: rand(0.6,1.5), hue: rng(), rot: rng()*Math.PI*2 });
      i++;
    }
    return out;
  };
  const rocks  = scatter(170, (x,y) => clearOfRoutes(x,y,34));
  const bushes = scatter(260, (x,y) => clearOfRoutes(x,y,30) && clearOfVillage(x,y));
  const grass  = scatter(1500, (x,y) => !inLake(x,y,4) && distToPath(x,y,RIVER) > 30);
  const flowers = [];
  const addFlowers = (n, cx, cy, spread) => {
    for (let i = 0, guard = 0; i < n && guard < n*30; guard++){
      const a = rng()*Math.PI*2, r = Math.sqrt(rng())*spread;
      const x = cx + Math.cos(a)*r*1.3, y = cy + Math.sin(a)*r*0.72;
      if (distToRoads(x,y) < 30 || inLake(x,y,10)) continue;
      flowers.push({ x, y, s: rand(0.7,1.3), hue: rng() });
      i++;
    }
  };
  addFlowers(520, PLACES.flowerfield.x, PLACES.flowerfield.y, 560);
  addFlowers(220, 900, 1950, 620);
  addFlowers(160, 2050, 1450, 520);
  addFlowers(120, PLACES.village.x, PLACES.village.y, 380);
  const reeds = [];
  for (let i = 0; i < 130; i++){
    const a = rng()*Math.PI*2;
    reeds.push({ x: LAKE.x + Math.cos(a)*(LAKE.rx+rand(-14,16)),
                 y: LAKE.y + Math.sin(a)*(LAKE.ry+rand(-10,14)), s: rand(0.7,1.4), hue: rng() });
  }
  const cacti = scatter(46, (x,y) => dist(x,y,PLACES.dunes.x,PLACES.dunes.y) < 640 && clearOfRoutes(x,y,40));
  const mushrooms = scatter(70, (x,y) => dist(x,y,PLACES.pinewood.x,PLACES.pinewood.y) < 640 && clearOfRoutes(x,y,26));

  // --- Emberwick Village: houses around the green, market stalls, well. ---
  const houses = [];
  const houseSpots = [
    [520,1520],[600,1440],[850,1430],[940,1540],[960,1760],[880,1880],
    [640,1900],[500,1800],[450,1640],[760,1380],[1030,1660],[420,1480],
  ];
  for (const [x,y] of houseSpots)
    houses.push({ x:x+rand(-16,16), y:y+rand(-12,12), w:rand(92,128), h:rand(74,96),
                  roof: pick(HOUSE_ROOFS), wall: pick(HOUSE_WALLS), flip: rng() > 0.5 });
  // Outlying cottages: miller's, fisher's, hermit's.
  houses.push({ x:1040, y:1370, w:96, h:78, roof:'#8a4a6b', wall:'#f7e3bc', flip:false });
  houses.push({ x:2020, y:1210, w:92, h:74, roof:'#3f6d8e', wall:'#eef0d8', flip:true });
  houses.push({ x:2360, y:2050, w:90, h:72, roof:'#a63d40', wall:'#f6d7c3', flip:false });

  const stalls = [];
  const stallColors = ['#c8433c','#e08a2e','#147d74','#7a4fa3','#c85a8a','#3c6ec8'];
  [[660,1570],[730,1545],[800,1545],[870,1575],[695,1660],[840,1665]].forEach(([x,y],i) =>
    stalls.push({ x, y, color: stallColors[i % stallColors.length], goods: i % 3 }));

  // Crop fields south-west of the village.
  const fields = [
    { x:330, y:2050, w:340, h:190, rot:-0.12, crop:'#d9a83e' },
    { x:760, y:2150, w:380, h:200, rot:0.06,  crop:'#7fae4c' },
    { x:1180,y:2080, w:300, h:170, rot:-0.05, crop:'#c97b4a' },
    { x:1250,y:1520, w:280, h:160, rot:0.14,  crop:'#8fbf5a' },
  ];

  // Signposts where the road forks.
  const signs = [
    { x:790, y:1740, text:'Lighthouse →' }, { x:1010, y:1400, text:'Windmill ↑' },
    { x:1660,y:1100, text:'Castle →' },     { x:660, y:1240, text:'Snowpeak ↑' },
    { x:2100,y:1910, text:'Dunes →' },      { x:1450,y:880,  text:'Stones ↑' },
  ];

  // --- Villagers wander between home points around village & landmarks. ---
  const npcHomes = [
    [720,1620],[800,1700],[640,1750],[760,1560],[900,1620],
    [1120,1330],[2050,1150],[1500,830],[560,1580],[840,1800],
  ];
  const npcs = NPC_NAMES.map((name,i) => ({
    name, color: NPC_COLORS[i % NPC_COLORS.length],
    x: npcHomes[i][0], y: npcHomes[i][1],
    hx: npcHomes[i][0], hy: npcHomes[i][1],
    tx: npcHomes[i][0], ty: npcHomes[i][1],
    wait: rng()*3, phase: rng()*10, dir: 1, moving:false,
  }));

  // --- Ember shards: glowing collectibles strung along the road & wilds. ---
  const shards = [];
  const shardAnchors = [...SHRINE_DEFS.map(s => [s.x,s.y]),
    [PLACES.bridge.x,PLACES.bridge.y],[PLACES.waterfall.x,PLACES.waterfall.y+120],
    [PLACES.flowerfield.x,PLACES.flowerfield.y],[2400,760],[1600,1900],[600,940]];
  for (const [ax,ay] of shardAnchors)
    for (let i = 0; i < 2; i++){
      const x = ax + rand(-190,190), y = ay + rand(-150,150);
      if (inLake(x,y,0) || distToPath(x,y,RIVER) < 36) continue;
      shards.push({ x, y, taken:false, phase: rng()*10 });
    }

  const shrines = SHRINE_DEFS.map(d => ({ ...d, lit:false, flame: rng()*10 }));

  return { seed, trees, rocks, bushes, grass, flowers, reeds, cacti, mushrooms,
           houses, stalls, fields, signs, npcs, shards, shrines };
}

// Is a point blocked for walking? Water and house walls stop you;
// the bridge deck and the road never do.
export function isBlocked(world, x, y){
  if (x < 26 || y < 26 || x > WORLD.w-26 || y > WORLD.h-26) return true;
  const onBridge = dist(x,y,PLACES.bridge.x,PLACES.bridge.y) < 105;
  if (!onBridge){
    if (inLake(x,y,-6)) return true;
    if (distToPath(x,y,RIVER) < 40) return true;
  }
  for (const h of world.houses)
    if (Math.abs(x-h.x) < h.w*0.44 && y > h.y-h.h*0.55 && y < h.y+16) return true;
  if (dist(x,y,PLACES.lighthouse.x,PLACES.lighthouse.y) < 52) return true;
  if (dist(x,y,PLACES.windmill.x,PLACES.windmill.y) < 46) return true;
  if (dist(x,y,PLACES.castle.x,PLACES.castle.y) < 120) return true;
  return false;
}
