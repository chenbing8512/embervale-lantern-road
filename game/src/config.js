// Embervale — shared constants, geography and small math helpers.
// The world is one continuous 3400x2500 vale; every landmark below is a real
// place the player can walk (or ride) to, and the shrines sit at seven of them.

export const WORLD = { w: 3400, h: 2500 };
export const VIEW = { w: 1280, h: 800 };

export const PLACES = {
  village:    { x: 720,  y: 1680, name: 'Emberwick Village' },
  market:     { x: 790,  y: 1590, name: 'Market Green' },
  windmill:   { x: 1120, y: 1240, name: 'Windmill Hill' },
  stones:     { x: 1500, y: 760,  name: 'Shrine Stones' },
  bridge:     { x: 1600, y: 1040, name: 'Old Stone Bridge' },
  lighthouse: { x: 2140, y: 960,  name: 'Lantern Lighthouse' },
  castle:     { x: 2980, y: 370,  name: 'Castle Emberfall' },
  snowpeak:   { x: 620,  y: 430,  name: 'Snowpeak' },
  dunes:      { x: 2720, y: 2020, name: 'Golden Dunes' },
  waterfall:  { x: 1030, y: 430,  name: 'Mistfall' },
  pinewood:   { x: 1700, y: 470,  name: 'Pinewood' },
  flowerfield:{ x: 1450, y: 1580, name: 'Flower Fields' },
};

export const LAKE = { x: 2700, y: 960, rx: 570, ry: 380 };

// The Lantern Road: one winding main route plus two branches.
export const ROADS = [
  [[40,1990],[340,1850],[720,1680],[950,1470],[1120,1290],[1370,1130],
   [1600,1040],[1890,990],[2140,965],[2400,770],[2690,565],[2980,395]],
  [[720,1680],[1120,1810],[1580,1900],[2060,1980],[2430,2010],[2720,2025]],
  [[720,1680],[640,1320],[600,940],[615,560],[625,455]],
  [[1120,1290],[1300,1030],[1500,790]],
];

// River runs from Mistfall, under the bridge, into the lake's west shore.
export const RIVER = [[1010,190],[1030,430],[1120,650],[1330,860],[1600,1040],
                      [1900,985],[2180,950],[2400,945]];

export const SHRINE_DEFS = [
  { id:'village',    name:'Village Green Shrine',  x: 700,  y: 1535 },
  { id:'windmill',   name:'Windmill Hill Shrine',  x: 1205, y: 1180 },
  { id:'stones',     name:'Shrine Stones Lantern', x: 1500, y: 700  },
  { id:'lighthouse', name:'Lighthouse Point Shrine',x: 2075,y: 1085 },
  { id:'castle',     name:'Castle Emberfall Shrine',x: 2895,y: 470  },
  { id:'snowpeak',   name:'Snowpeak Shrine',       x: 705,  y: 505  },
  { id:'dunes',      name:'Golden Dunes Shrine',   x: 2720, y: 1925 },
];

export const PALETTE = {
  ink:'#2b1d12', parchment:'#fff3d6', parchmentDim:'#f3dfae',
  gold:'#ffb63e', ember:'#ff7a2f', teal:'#147d74', deepTeal:'#0d4f4a',
  red:'#c8433c', sky:'#bfe7ff',
};

// Deterministic RNG so ?seed=N always grows the same vale.
export function makeRng(seed){
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
export const clamp = (v,a,b) => v < a ? a : v > b ? b : v;
export const lerp  = (a,b,t) => a + (b - a) * t;
export const dist  = (ax,ay,bx,by) => Math.hypot(bx-ax, by-ay);
export const TAU = Math.PI * 2;

// Distance from a point to a polyline (roads / river), sampled per segment.
export function distToPath(x, y, path){
  let best = Infinity;
  for (let i = 0; i < path.length - 1; i++){
    const [ax,ay] = path[i], [bx,by] = path[i+1];
    const dx = bx-ax, dy = by-ay, len2 = dx*dx + dy*dy || 1;
    const t = clamp(((x-ax)*dx + (y-ay)*dy) / len2, 0, 1);
    const d = dist(x, y, ax + dx*t, ay + dy*t);
    if (d < best) best = d;
  }
  return best;
}
export const distToRoads = (x,y) => Math.min(...ROADS.map(r => distToPath(x,y,r)));
export const inLake = (x,y,pad=0) => {
  const dx = (x-LAKE.x)/(LAKE.rx+pad), dy = (y-LAKE.y)/(LAKE.ry+pad);
  return dx*dx + dy*dy < 1;
};
export function fmtTime(sec){
  const m = Math.floor(sec/60), s = Math.floor(sec%60);
  return `${m}:${String(s).padStart(2,'0')}`;
}
