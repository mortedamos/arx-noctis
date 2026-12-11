// WOODWORK THAT IS NOT TOO NEAT (what masonry.js is to stone), for the floors, shelves and walls of wood painted in code.  Boards of one length and one colour, with every joint in step, read as ruled
// stripes.  Here the boards differ in length, width and shade; their grain runs unevenly; there are knots, splits, nicked edges, gaps, odd nails, and now and then a board that has settled lower than its
// neighbours.  Everything comes from a hash of its place, so a room looks the same every time (and nothing touches the castle's own random numbers).
const rngOf = seed => { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const seedOf = (...a) => a.reduce((h, v) => Math.imul(h ^ (Math.round(v) | 0), 0x01000193) >>> 0, 0x811c9dc5);
const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const box = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
const pick = (list, k) => list[Math.floor(k * list.length) % list.length];
// boards laid end to end along a strip W long, of about `span` each; the last is cut to fit, so the strip repeats without a seam
function run(W, seed, span, each) {
  const rnd = rngOf(seedOf(seed, W, span));
  for (let x = 0; x < W;) { let w = Math.round(span * (0.4 + rnd() * 1.2)); if (W - x - w < span * 0.4) w = W - x; each(x, w, rnd); x += w; }
}

// one board lying flat, seen from the front.  o: tones, hi (light along the top), lo (shade along the foot), dark (grain, splits), gap (the joint), nail
function board(c, x, y, w, h, rnd, o) {
  if (w < 2 || h < 2) return;
  box(c, x, y, w, h, pick(o.tones, rnd()));
  const k = (rnd() - 0.5) * 0.16; box(c, x, y, w, h, k > 0 ? 'rgba(255,214,160,' + (k * 0.7).toFixed(3) + ')' : 'rgba(0,0,0,' + (-k * 1.6).toFixed(3) + ')');
  for (let i = x + 1; i < x + w; i++) { if (rnd() < 0.78) box(c, i, y, 1, 1, o.hi); if (rnd() < 0.72) box(c, i, y + h - 1, 1, 1, o.lo); }          // (the light on its edge is broken: it is worn)
  for (let n = Math.floor(w * h / 17 + rnd() * 2); n > 0; n--) {          // the grain: short strokes along the board
    const len = 2 + Math.floor(rnd() * 8), gx = x + 1 + Math.floor(rnd() * Math.max(1, w - len - 1)), gy = y + 1 + Math.floor(rnd() * Math.max(1, h - 2)), col = rnd() < 0.7 ? o.dark : o.pale;
    box(c, gx, gy, Math.min(len, x + w - gx), 1, col); if (rnd() < 0.3 && gy + 1 < y + h - 1) box(c, gx + len - 2, gy + 1, 2 + Math.floor(rnd() * 3), 1, col);
  }
  if (rnd() < 0.2 && w > 12 && h > 3) { const kx = x + 3 + Math.floor(rnd() * (w - 8)), ky = y + 1 + Math.floor(rnd() * Math.max(1, h - 3)); box(c, kx - 1, ky, 4, 2, o.dark); box(c, kx, ky, 2, 2, o.gap); box(c, kx, ky - 1, 2, 1, o.pale); }          // a knot
  if (rnd() < 0.28 && w > 10) {          // a split running in from one end
    const left = rnd() < 0.5, len = 3 + Math.floor(rnd() * Math.min(9, w - 6)); let sy = y + 1 + Math.floor(rnd() * Math.max(1, h - 2));
    for (let i = 0; i < len; i++) { box(c, left ? x + 1 + i : x + w - 1 - i, sy, 1, 1, o.gap); if (i > 1 && rnd() < 0.25) sy = Math.max(y + 1, Math.min(y + h - 2, sy + (rnd() < 0.5 ? -1 : 1))); }
  }
  for (const edge of [y, y + h - 1]) if (rnd() < 0.3 && w > 8) { const n = 1 + Math.floor(rnd() * 3); box(c, x + 2 + Math.floor(rnd() * (w - n - 3)), edge, n, 1, o.gap); }          // a piece gone from an edge
  box(c, x, y, 1, h, o.gap); if (rnd() < 0.25) box(c, x + 1, y + (rnd() < 0.5 ? 0 : 1), 1, h - 1, o.gap); else if (w > 3) box(c, x + 1, y + 1, 1, Math.max(1, h - 3), o.pale);          // the joint: some have opened
  if (o.nail) for (const at of [x + 3, x + w - 3]) if (rnd() < 0.5 && w > 9) { const ny = y + 1 + Math.floor(rnd() * Math.max(1, h - 3)); box(c, at, ny, 1, 1, rnd() < 0.12 ? '#c9a24c' : o.nail); box(c, at, ny + 1, 1, 1, o.gap); }
}

// ---------------------------------------------------------------------------------------------- the Library's floor, the timbers under it, and its thin shelves
const FLOOR = { tones: ['#74492a', '#6a4125', '#7d5030', '#603a22', '#714a2e'], hi: '#a8743f', lo: '#3d2412', dark: 'rgba(38,20,8,0.42)', pale: 'rgba(214,160,100,0.18)', gap: '#241207', nail: '#1c1009' };
const BEAM = { tones: ['#38220f', '#321e0e', '#3d2714'], hi: 'rgba(190,130,70,0.2)', lo: 'rgba(0,0,0,0.45)', dark: 'rgba(10,5,2,0.45)', pale: 'rgba(180,125,75,0.1)', gap: '#140a04', nail: '#120904' };
const DEEP = [
  { tones: ['#2e2016', '#2b1c12', '#33231a', '#281a10'], hi: 'rgba(210,150,80,0.1)', lo: 'rgba(0,0,0,0.42)', dark: 'rgba(0,0,0,0.32)', pale: 'rgba(210,150,80,0.07)', gap: '#120b07', nail: '#100906' },
  { tones: ['#251910', '#22160e', '#291c13', '#1f140c'], hi: 'rgba(210,150,80,0.07)', lo: 'rgba(0,0,0,0.4)', dark: 'rgba(0,0,0,0.3)', pale: 'rgba(210,150,80,0.05)', gap: '#0f0906', nail: null },
];
const PLANK = { tones: ['#6e4626', '#643e21', '#774e2c', '#5d3a20'], hi: '#b07a42', lo: '#3a220f', dark: 'rgba(40,20,8,0.4)', pale: 'rgba(224,168,104,0.18)', gap: '#26140a', nail: '#1f1109' };
// Each kind is painted ONCE into long strips, and every tile of a room is cut from them (painting each tile's boards afresh made a big room slow to enter).  A row of tiles takes its own strip and its own
// place along it, so that rows lying one under another never show the same boards together.
const LONG = 512, STRIPS = new Map();
function strip(key, h, paint) {
  let s = STRIPS.get(key); if (s) return s;
  s = canvasOf(LONG, h); paint(s.getContext('2d')); STRIPS.set(key, s); return s;
}
const cut = (c, s, tx, ty, T) => { const along = (((tx * T + (((ty * 197) % LONG) & ~15)) % LONG) + LONG) % LONG; c.drawImage(s, along, 0, T, s.height, tx * T, ty * T, T, s.height); };
const kind = (ty, n) => ((ty % n) + n) % n;

// the tile that is walked on: floorboards six pixels thick over a heavy joist
export function woodFloor(c, tx, ty, T) {
  const v = kind(ty, 3);
  cut(c, strip('floor' + v, T, g => {
    box(g, 0, 6, LONG, T - 6, '#2a190c');
    run(LONG, 50 + v, 58, (a, w, rnd) => board(g, a, 6, w, T - 6, rnd, BEAM));
    box(g, 0, 6, LONG, 1, 'rgba(0,0,0,0.45)'); box(g, 0, 7, LONG, 1, 'rgba(0,0,0,0.22)');          // the shadow the boards throw on it
    run(LONG, 30 + v, 30, (a, w, rnd) => { const low = rnd() < 0.24 ? 1 : 0; board(g, a, low, w, 6 - low, rnd, FLOOR); if (rnd() < 0.2) box(g, a + 2, low, Math.max(1, Math.floor(w * 0.4)), 1, '#c8955a'); });          // (some have settled; some are worn bright)
  }), tx, ty, T);
}
// below the walked-on tile: rough timbers laid one on another
export function woodPanel(c, tx, ty, T, depth) {
  const d = depth === 1 ? 0 : 1, v = kind(ty, 4), o = DEEP[d];
  cut(c, strip('deep' + d + v, T, g => {
    box(g, 0, 0, LONG, T, o.gap);
    for (let i = 0; i < 2; i++) run(LONG, 110 + v * 2 + i + d * 40, 42, (a, w, rnd) => { const drop = rnd() < 0.3 ? 1 : 0; board(g, a, i * 8 + drop, w, 8 - drop - (rnd() < 0.35 ? 1 : 0), rnd, o); });
  }), tx, ty, T);
}
// a thin platform: one plank thick, ragged underneath
export function woodShelf(c, tx, ty, T) {
  const v = kind(ty, 3);
  cut(c, strip('shelf' + v, 7, g => {
    run(LONG, 230 + v, 28, (a, w, rnd) => { board(g, a, 0, w, 5, rnd, PLANK); if (rnd() < 0.45 && w > 9) { const n = 2 + Math.floor(rnd() * 4); g.clearRect(a + 2 + Math.floor(rnd() * (w - n - 3)), 4, n, 1); } box(g, a + 1, 5, Math.max(1, w - 2), 1, 'rgba(0,0,0,0.3)'); });
  }), tx, ty, T);
}

// ---------------------------------------------------------------------------------------------- the boards of a bookcase (painted into the Library's backdrop)
const CASE = { tones: ['#4a3018', '#432a14', '#51361d', '#3e2712'], hi: '#6a4626', lo: '#26170a', dark: 'rgba(20,10,3,0.45)', pale: 'rgba(190,130,75,0.16)', gap: '#1b0f06', nail: null };
export function woodLedge(c, x, y, w, h, seed) {
  const rnd = rngOf(seedOf(seed, x, y));
  for (let at = x; at < x + w;) { let len = 34 + Math.floor(rnd() * 80); if (x + w - at - len < 20) len = x + w - at; board(c, at, y, len, h, rnd, CASE); at += len; }
}
export function woodUpright(c, x, y, w, h, seed) {
  const rnd = rngOf(seedOf(seed, x, w));
  for (let n = Math.floor(h * w / 22); n > 0; n--) box(c, x + Math.floor(rnd() * w), y + Math.floor(rnd() * h), 1, 3 + Math.floor(rnd() * 12), rnd() < 0.68 ? 'rgba(14,7,2,0.5)' : 'rgba(190,130,75,0.14)');
  for (let n = Math.floor(h / 70); n > 0; n--) { const ky = y + Math.floor(rnd() * (h - 4)), kx = x + Math.floor(rnd() * Math.max(1, w - 2)); box(c, kx, ky, 2, 3, 'rgba(10,5,1,0.7)'); }
}

// ---------------------------------------------------------------------------------------------- the wall of a house: upright planks, in a tile that repeats without a seam
export function plankWall(W, H, seed = 1) {
  const cv = canvasOf(W, H), c = cv.getContext('2d'), rnd = rngOf(seedOf(seed, W, H)), tones = ['#4a2f1c', '#43291a', '#503522', '#3d2518', '#472c1b', '#553a26'];
  const wrapped = (x, y, w, h, col) => { const top = ((y % H) + H) % H; box(c, x, top, w, Math.min(h, H - top), col); if (top + h > H) box(c, x, 0, w, top + h - H, col); };
  for (let x = 0; x < W;) {
    let w = 9 + Math.floor(rnd() * 13); if (W - x - w < 9) w = W - x;
    box(c, x, 0, w, H, pick(tones, rnd()));
    for (let n = 2 + Math.floor(rnd() * w / 3); n > 0; n--) {          // the grain: broken strokes that wander as they go down
      let gx = x + 2 + Math.floor(rnd() * Math.max(1, w - 3)), gy = Math.floor(rnd() * H); const col = rnd() < 0.72 ? 'rgba(18,8,3,0.36)' : 'rgba(255,205,150,0.07)';
      for (let left = 14 + Math.floor(rnd() * 46); left > 0;) { const len = Math.min(left, 3 + Math.floor(rnd() * 9)); wrapped(gx, gy, 1, len, col); gy += len + (rnd() < 0.25 ? 2 : 0); left -= len; if (rnd() < 0.34) gx = Math.max(x + 1, Math.min(x + w - 2, gx + (rnd() < 0.5 ? -1 : 1))); }
    }
    for (let n = rnd() < 0.45 ? 1 + (rnd() < 0.2 ? 1 : 0) : 0; n > 0 && w > 10; n--) {          // knots, with the grain parting round them
      const kx = x + 3 + Math.floor(rnd() * (w - 8)), ky = Math.floor(rnd() * H);
      wrapped(kx, ky, 3, 5, 'rgba(14,6,2,0.7)'); wrapped(kx + 1, ky + 1, 1, 2, '#120804'); wrapped(kx - 1, ky - 1, 1, 7, 'rgba(18,8,3,0.42)'); wrapped(kx + 3, ky, 1, 6, 'rgba(18,8,3,0.34)'); wrapped(kx, ky - 3, 2, 2, 'rgba(255,205,150,0.09)');
    }
    if (rnd() < 0.35) { const sw = 3 + Math.floor(rnd() * (w - 4)), sx = x + 1 + Math.floor(rnd() * (w - sw)), sy = Math.floor(rnd() * H), sh = 18 + Math.floor(rnd() * 40); for (let j = 0; j < sh; j++) { const slim = Math.round(Math.sin(Math.PI * j / sh) * sw); if (slim > 0) wrapped(sx + ((sw - slim) >> 1), sy + j, slim, 1, 'rgba(8,3,1,0.2)'); } }          // a damp stain
    const gap = rnd() < 0.2 ? 2 : 1; box(c, x, 0, gap, H, '#1c0f07'); for (let y = 0; y < H;) { const len = 4 + Math.floor(rnd() * 14); if (rnd() < 0.7) box(c, x + gap, y, 1, Math.min(len, H - y), 'rgba(255,205,150,0.09)'); y += len; }          // the join with the plank before, caught here and there by the light
    if (rnd() < 0.7) {          // where two lengths of plank meet end to end
      const jy = Math.floor(rnd() * H), tilt = rnd() < 0.4 ? 1 : 0, mid = w >> 1;
      wrapped(x + gap, jy, mid - gap, 1, '#1a0e07'); wrapped(x + mid, jy + tilt, w - mid, 1, '#1a0e07'); wrapped(x + gap, jy + 2, w - gap, 1, 'rgba(255,205,150,0.07)');
      for (const dy of [-4, 4]) if (rnd() < 0.75) { const nx = x + 3 + Math.floor(rnd() * Math.max(1, w - 6)); wrapped(nx, jy + dy, 1, 1, '#140a04'); wrapped(nx, jy + dy + 1, 1, 2, 'rgba(60,26,10,0.45)'); }          // nails, rusting
    }
    if (rnd() < 0.3) { let sx = x + 3 + Math.floor(rnd() * Math.max(1, w - 6)), sy = Math.floor(rnd() * H); for (let left = 8 + Math.floor(rnd() * 22); left > 0; left--) { wrapped(sx, sy++, 1, 1, '#180c05'); if (rnd() < 0.2) sx = Math.max(x + 1, Math.min(x + w - 2, sx + (rnd() < 0.5 ? -1 : 1))); } }          // a split
    x += w;
  }
  return cv;
}
// a long rail of the same house (chair rail, skirting board): a strip W x H that repeats end to end
const RAIL = { tones: ['#2c1b0e', '#26170b', '#321f11'], hi: '#5a3c24', lo: '#150b05', dark: 'rgba(0,0,0,0.38)', pale: 'rgba(190,130,80,0.12)', gap: '#100804', nail: '#0d0603' };
export function plankRail(W, H, seed = 1) {
  const cv = canvasOf(W, H), c = cv.getContext('2d'), rnd = rngOf(seedOf(seed, W, H, 7));
  for (let x = 0; x < W;) {
    let w = 38 + Math.floor(rnd() * 70); if (W - x - w < 24) w = W - x;
    const low = rnd() < 0.3 ? 1 : 0; box(c, x, 1, w, H - 1, RAIL.gap); board(c, x, low, w, H - low, rnd, RAIL);
    x += w;
  }
  return cv;
}
