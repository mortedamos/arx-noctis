// THE ALCHEMIST'S QUARTERS AND THE CHAMBER OF SEVEN FURNACES (off Smouldering Lane).  Seven athanors stand in the chamber, one for each of the seven metals.  Only a bolt of Sulphur wakes one, and it burns
// for a minute; when all seven burn at once the chest under the great tally opens.  Also here: the painted things of the Quarters above (the bench, the shelves of jars, the flask on the sign by the door)
// and the chamber's backdrop.  Everything is painted pixel by pixel, outlined and lit from the upper left, like the sprites about it.
import { Audio_ as A } from './audio.js';
import { masonryTile } from './masonry.js';
import { pixelSkull } from './world.js';

export const FURNACE_BURN = 60 * 60;          // frames a furnace stays alight: long enough for the route, too short for patience to buy what a full measure of mana must
export const METALS = [
  { name: 'Lead', metal: ['#9590ac', '#605c78', '#38354e'], fire: ['#5a2f8c', '#a066da', '#e9d6ff'], rgb: [0.66, 0.42, 0.95], flame: 'purple' },
  { name: 'Tin', metal: ['#d3dbd2', '#8e998f', '#525c57'], fire: ['#35639c', '#8accf2', '#effaff'], rgb: [0.55, 0.8, 1], flame: 'ice' },
  { name: 'Iron', metal: ['#a9664b', '#74392a', '#421d18'], fire: ['#8e160d', '#ee4c1b', '#ffce88'], rgb: [1, 0.36, 0.18], flame: 'red' },
  { name: 'Copper', metal: ['#d99358', '#9c5a30', '#2f6b55'], fire: ['#0d6134', '#38cc74', '#dbffe4'], rgb: [0.3, 1, 0.55], flame: 'green' },
  { name: 'Quicksilver', metal: ['#c8ecf6', '#6fa2bc', '#33546a'], fire: ['#11656f', '#48dbe0', '#e8ffff'], rgb: [0.3, 0.9, 0.95], flame: 'blue' },
  { name: 'Silver', metal: ['#eeeef4', '#a4a4b8', '#5b5a74'], fire: ['#5f6596', '#c8d0ff', '#ffffff'], rgb: [0.85, 0.88, 1], flame: 'white' },
  { name: 'Gold', metal: ['#ffd85a', '#bd8c1c', '#6a480a'], fire: ['#ab6206', '#ffc22e', '#fff4c2'], rgb: [1, 0.78, 0.25], flame: 'gold' },
];

const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const pen = g => (x, y, col, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
const OUT = '#0e0b12';

// ------------------------------------------------------------------------------------------------ THE FURNACE
const FW = 36, FH = 48, ART = [];
// its outline, row by row: half its width at height y (0 = the lip of the flue)
function halfAt(y) {
  if (y < 2) return 6;
  if (y < 9) return 4;          // the flue
  if (y < 19) return Math.round(14 * Math.sqrt(Math.max(0, 1 - ((19 - y - 0.5) / 11) ** 2)));          // the dome
  if (y < 22) return 15;          // a band of the metal
  if (y < 41) return 14;          // the brick body
  if (y < 44) return 15;          // another band
  return 17;                      // the plinth
}
const inShape = (x, y) => y >= 0 && y < FH && Math.abs(x + 0.5 - FW / 2) < halfAt(y);
const inMouth = (x, y, grow = 0) => { const dx = x + 0.5 - FW / 2; if (y > 38 + grow) return false; return y >= 31 ? Math.abs(dx) < 7 + grow : Math.hypot(dx, y - 31) < 7 + grow; };
function furnaceArt(i) {
  if (ART[i]) return ART[i];
  const c = sheet(FW, FH), g = c.getContext('2d'), put = pen(g), [hi, mid, lo] = METALS[i].metal;
  for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) {
    if (!inShape(x, y)) continue;
    const half = halfAt(y), side = (x + 0.5 - FW / 2) / half, n = hash(x * 3.7 + y * 11.3 + i * 29);
    const metal = y < 22 || (y >= 41 && y < 44);
    let col;
    if (metal) {
      col = side < -0.45 ? hi : side > 0.4 ? lo : mid;
      if (n > 0.9) col = side < 0 ? hi : mid; else if (n < 0.07) col = lo;
      if (y === 19 || y === 41) col = side > 0.4 ? mid : hi;          // (the lit edge of a band)
      if (y === 21 || y === 43) col = lo;
      if ((y === 20 || y === 42) && (x % 6) === 2) col = side > 0.4 ? hi : '#14101a';          // (rivets)
      if (y >= 9 && y < 19 && (x === 10 || x === 25)) col = lo;          // (the seams of the dome)
    } else if (y >= 44) {
      col = side < -0.45 ? '#6c6578' : side > 0.45 ? '#35303f' : '#4c4658'; if (y === 44) col = side > 0.45 ? '#4c4658' : '#837c92'; if (n < 0.1) col = '#2c2835';
    } else {
      const course = Math.floor((y - 22) / 5), joint = (y - 22) % 5 === 4 || (x + course * 4) % 8 === 0;
      col = side < -0.45 ? '#715a52' : side > 0.45 ? '#342830' : '#50403f';
      if (n > 0.88) col = side < 0 ? '#846a5e' : '#5c4a47'; else if (n < 0.1) col = '#3a2e33';
      if (joint) col = side > 0.45 ? '#1d171d' : '#271f25';
      if (y < 27 && hash(x * 5.3 + y * 2.9 + i) > 0.55 && Math.abs(side) < 0.5) col = '#2b2228';          // (soot over the mouth)
    }
    const edge = !inShape(x - 1, y) || !inShape(x + 1, y) || !inShape(x, y - 1) || y === FH - 1;
    put(x, y, edge ? OUT : col);
  }
  put(12, 2, '#14101a', 12, 1);          // (the dark of the flue)
  // the mouth: an iron arch with rivets, black within, and old ash on its sill
  for (let y = 20; y < 41; y++) for (let x = 6; x < 30; x++) {
    if (inMouth(x, y)) { let col = '#0b080d'; if (y >= 37) col = hash(x * 7.7 + y + i) > 0.6 ? '#625d6b' : '#3c3844'; else if (y === 36 && hash(x * 3.1 + i) > 0.6) col = '#2c2933'; put(x, y, col); }
    else if (inMouth(x, y, 2)) put(x, y, !inMouth(x, y, 1) ? OUT : x < FW / 2 && y < 34 ? '#7d788a' : '#46414f');
  }
  put(9, 39, OUT, 18, 1); put(10, 40, '#6c6578', 16, 1);          // (the sill)
  for (const [x, y] of [[10, 34], [12, 25], [23, 25], [25, 34]]) put(x, y, '#aaa4b8');
  ART[i] = c; return c;
}
// the fire in the mouth, column by column, and the two iron bars before it
function mouthFire(ctx, x0, y0, i, t, heat) {
  const [outer, mid, core] = METALS[i].fire;
  ctx.fillStyle = 'rgba(0,0,0,0)';
  for (let x = 12; x < 24; x++) {
    const dx = (x + 0.5 - FW / 2) / 7, wob = 0.5 + 0.28 * Math.sin(x * 1.9 + t * 0.23 + i) + 0.22 * Math.sin(x * 0.8 - t * 0.37);
    const h = Math.max(1, Math.round((3 + 10 * heat) * (0.45 + 0.75 * wob) * (1 - dx * dx * 0.55)));
    for (let k = 0; k < h; k++) { const y = 38 - k; if (!inMouth(x, y)) continue; ctx.fillStyle = k < h * 0.38 ? core : k < h * 0.72 ? mid : outer; ctx.fillRect(x0 + x, y0 + y, 1, 1); }
  }
  ctx.fillStyle = '#18131c'; for (const x of [14, 21]) ctx.fillRect(x0 + x, y0 + 26, 1, 13);
}

export class Furnace {
  constructor(x, y, o, flags) { this.x = x; this.y = y; this.i = o.i; this.flag = o.flag; this.solved = !!flags[o.flag]; this.burn = 0; this.t = o.i * 23; this.dead = false; }
  get lit() { return this.solved || this.burn > 0; }
  get heat() { return this.solved ? 0.75 : this.burn > 0 ? Math.min(1, 0.2 + this.burn / (FURNACE_BURN * 0.65)) : 0; }
  get box() { return { x: this.x - 12, y: this.y - 32, w: 24, h: 28 }; }
  update(g) {
    this.t++;
    if (!this.solved && this.burn > 0 && --this.burn === 0) { A.sfx('back'); g.fx.burst(this.x, this.y - 16, 8, [[0.6, 0.58, 0.66], [0.3, 0.28, 0.34]], { speed: 1.2, s0: 10, up: 0.6, gy: -0.01 }); g.popup(this.x, this.y - 58, METALS[this.i].name.toUpperCase() + ' GOES COLD', '#a8a2b8'); }
    const M = METALS[this.i], h = this.heat;
    if (!this.lit) { g.fx.light(this.x, this.y - 20, 34, 0.3, [0.55, 0.55, 0.72]); return; }          // (cold: just enough light to find it by)
    const dying = !this.solved && this.burn < 600, fl = dying ? (Math.sin(this.t * 0.7) > 0 ? 1 : 0.55) : 0.92 + 0.08 * Math.sin(this.t * 0.19 + this.i);
    g.fx.light(this.x, this.y - 18, 46 + 34 * h, (0.45 + 0.35 * h) * fl, M.rgb);
    g.fx.flame(this.x, this.y - FH - 1, { scale: 0.25 + 0.4 * h * fl, seed: this.i * 7, color: M.flame, sparks: false, glow: 0.6 });          // (a tongue of it out of the flue, to be seen from far off)
    if (this.t % 11 === 0) g.fx.emit({ layer: 'alpha', x: this.x + (Math.random() - 0.5) * 4, y: this.y - FH - 6, vx: (Math.random() - 0.5) * 0.12, vy: -0.3, life: 90, s0: 5, s1: 17, c0: [0.32, 0.3, 0.36], c1: [0.16, 0.15, 0.19], a0: 0.3, a1: 0, kind: 5 });
  }
  // only a bolt of Sulphur wakes it: not steel, not the Flame Blade's sparks, not a torch.  (false: a furnace gives no mana back and no bounce)
  hit(g, dmg, dir, pr) {
    if (!pr || !pr.fireTiles || this.solved) return false;
    const was = this.burn > 0; this.burn = FURNACE_BURN;
    A.sfx('fireball'); g.fx.sparks(this.x, this.y - 18, 14, [[1, 1, 1], METALS[this.i].rgb], 2.6, { gy: 0.04 }); g.shake(1, 6);
    const all = g.props.filter(p => p instanceof Furnace), n = all.filter(p => p.burn > 0).length;
    if (n === all.length) {
      g.save.flags[this.flag] = true; A.sfx('seal'); g.shake(3, 40); g.fx.flash([1, 0.85, 0.5], 0.25);
      for (const f of all) { f.solved = true; g.fx.sparks(f.x, f.y - 30, 18, [[1, 1, 1], METALS[f.i].rgb], 3.2, { gy: 0.05 }); }
      g.banner('THE SEVEN FIRES BURN', 'SOMETHING BENEATH THE GREAT TALLY UNLOCKS');
    } else if (!was) g.popup(this.x, this.y - 58, METALS[this.i].name.toUpperCase() + ' WAKES - ' + n + ' OF ' + all.length, '#ffe9a0');
    return false;
  }
  draw(ctx, cx, cy) {
    const x = Math.round(this.x - cx) - FW / 2, y = Math.round(this.y - cy) - FH; if (x > ctx.canvas.width + 20 || x < -FW - 20 || y > ctx.canvas.height + 20 || y < -FH - 20) return;
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(x - 2, y + FH - 2, FW + 4, 2);
    ctx.drawImage(furnaceArt(this.i), x, y);
    if (this.lit) mouthFire(ctx, x, y, this.i, this.t, this.heat);
  }
}

// ------------------------------------------------------------------------------------------------ THE TALLY: an arch of seven lamps over the chest, one for each furnace, alight while its furnace is
const SEAT = i => { const a = Math.PI * (1.04 - 1.08 * (i / 6)); return [Math.round(Math.cos(a) * 36), Math.round(-28 - Math.sin(a) * 30)]; };
let ARCH = null;
function archArt() {
  if (ARCH) return ARCH;
  const c = sheet(92, 76), g = c.getContext('2d'), put = pen(g), cx = 46, cy = 48;
  const inBand = (x, y) => { const r = Math.hypot(x + 0.5 - cx, (y + 0.5 - cy) * 1.18); return r > 30 && r < 44 && y < cy + 8; };
  for (let y = 0; y < 76; y++) for (let x = 0; x < 92; x++) {
    if (!inBand(x, y)) continue;
    const n = hash(x * 3.3 + y * 7.1), side = (x - cx) / 44, joint = Math.floor((Math.atan2(y - cy, x - cx) + Math.PI) * 5.2) !== Math.floor((Math.atan2(y - cy, x + 1 - cx) + Math.PI) * 5.2);
    let col = side < -0.35 ? '#645c70' : side > 0.35 ? '#383242' : '#4a4356'; if (n > 0.88) col = '#726a80'; else if (n < 0.1) col = '#2f2a38'; if (joint) col = '#241f2b';
    put(x, y, !inBand(x - 1, y) || !inBand(x + 1, y) || !inBand(x, y - 1) || !inBand(x, y + 1) ? OUT : col);
  }
  ARCH = c; return c;
}
export class FurnaceTally {
  constructor(x, y) { this.x = x; this.y = y; this.t = 0; this.on = []; this.dead = false; }
  update(g) {
    this.t++; this.on = g.props.filter(p => p instanceof Furnace).sort((a, b) => a.i - b.i).map(f => f.lit);
    this.on.forEach((lit, i) => { if (!lit) return; const [dx, dy] = SEAT(i); g.fx.light(this.x + dx, this.y + dy, 20, 0.5, METALS[i].rgb); });
  }
  draw(ctx, cx, cy) {
    const x = Math.round(this.x - cx), y = Math.round(this.y - cy);
    ctx.drawImage(archArt(), x - 46, y - 76);
    for (let i = 0; i < METALS.length; i++) {
      const [dx, dy] = SEAT(i), px = x + dx, py = y + dy, lit = this.on[i], f = METALS[i].fire;
      const disc = (r, col) => { ctx.fillStyle = col; for (let j = -r; j <= r; j++) { const w = Math.floor(Math.sqrt(r * r + r - j * j)); ctx.fillRect(px - w, py + j, w * 2 + 1, 1); } };
      disc(5, OUT); disc(4, METALS[i].metal[1]); disc(3, lit ? f[1] : '#15111b');
      if (lit) { ctx.fillStyle = f[2]; ctx.fillRect(px - 1, py - 1, 2, 2); ctx.fillStyle = f[1]; ctx.fillRect(px, py - 7 - (Math.floor(this.t / 7 + i) % 2), 1, 3); }
      else { ctx.fillStyle = METALS[i].metal[2]; ctx.fillRect(px - 2, py - 2, 2, 1); }
    }
  }
}
// ------------------------------------------------------------------------------------------------ THE QUARTERS: the bench, the shelves, the flask on the sign
const made = {};
const once = (key, w, h, paint) => made[key] || (made[key] = (() => { const c = sheet(w, h); paint(c.getContext('2d'), pen(c.getContext('2d'))); return c; })());
// GLASSWARE, shaped row by row: each number is half the width of that row, from the lip down, so that every vessel is properly round.  Lit from the upper left: a dark outline, three tones of glass or of what is
// in it, a bright line where the liquor stands, a long glint on the shoulder, and a cork or a wax seal.
const SHAPES = {
  balloon: [2, 1, 1, 1, 2, 3, 4, 5, 6, 6, 6, 6, 5, 4, 3], matrass: [2, 1, 1, 1, 1, 1, 1, 1, 2, 3, 4, 4, 4, 3, 2], gourd: [2, 1, 1, 2, 3, 3, 2, 2, 3, 4, 5, 5, 4, 3], squat: [3, 2, 2, 4, 5, 6, 6, 6, 5, 4],
  round: [2, 1, 1, 2, 3, 4, 4, 4, 3, 2], phial: [2, 1, 1, 1, 2, 2, 2, 3, 3, 2], tall: [2, 1, 1, 1, 2, 3, 4, 4, 4, 4, 4, 4, 4, 3], bulb: [2, 1, 1, 2, 3, 3, 3, 2], carboy: [3, 2, 2, 3, 5, 7, 8, 9, 9, 9, 9, 9, 9, 8, 7, 6],
};
const GLASS = ['#7d969d', '#43575f', '#2a3840'];
const GREEN = ['#6dbb6e', '#2e7d42', '#164a28'], RED = ['#c95a52', '#8a262a', '#4a1015'], AMBER = ['#e3b04a', '#a96e18', '#5e3c0b'], BLUE = ['#6d96d8', '#2f4f9c', '#172753'], VIOLET = ['#a07cc8', '#5f3b92', '#301d54'], CLEAR = ['#b4c9cc', '#758e96', '#42555d'];
function vessel(put, cx, base, shape, liq, fill = 0.55, top = 'cork') {
  const P = SHAPES[shape], n = P.length, y0 = base - n, line = Math.max(3, Math.min(n - 3, Math.round(n - (n - 3) * fill))), wide = P.indexOf(Math.max(...P));
  for (let j = 0; j < n; j++) {
    const h = P[j], up = j ? P[j - 1] : -1, down = j < n - 1 ? P[j + 1] : -1;
    for (let i = -h; i <= h; i++) {
      const a = Math.abs(i);
      if (a === h || a > up || a > down) { put(cx + i, y0 + j, OUT); continue; }
      const u = i / h, c = j >= line ? liq : GLASS;
      let col = u < -0.3 ? c[0] : u > 0.4 ? c[2] : c[1];
      if (j === line) col = c[0];
      if (j >= n - 2) col = c[2];
      if (i === h - 1 && j > wide && j < n - 2) col = c[1];          // (the light that comes back through the far side)
      put(cx + i, y0 + j, col);
    }
  }
  const g = P[wide] - 2; if (g >= 1) { put(cx - g, y0 + wide - 2, '#e8f8ff', 1, 3); put(cx - g + 1, y0 + wide - 3, '#cfe8f0'); put(cx - g, y0 + wide + 2, '#cfe8f0'); }
  if (top === 'none') return;
  const [lit, dk] = top === 'wax' ? ['#a5332c', '#6a1a18'] : ['#b08056', '#6e4a2c'];
  put(cx - 2, y0 - 2, OUT, 5, 2); put(cx - 1, y0 - 3, OUT, 3, 1); put(cx - 1, y0 - 2, lit, 3, 2); put(cx + 1, y0 - 2, dk, 1, 2);
  if (top === 'wax') put(cx - 1, y0, dk, 1, 2);          // (a run of it down the neck)
}
const tag = (put, x, y) => { put(x - 1, y - 1, OUT, 7, 5); put(x, y, '#cdbf9e', 5, 3); put(x + 1, y + 1, '#4a3626', 3, 1); };
function benchArt() {
  return once('bench', 64, 46, (g, put) => {
    const wood = (x, y, w, h) => { put(x - 1, y - 1, OUT, w + 2, h + 2); put(x, y, '#5c3d27', w, h); put(x, y, '#7d5635', w, 1); if (h > 2) put(x, y + h - 1, '#3b2619', w, 1); for (let k = 3; k < w - 3; k += 7) put(x + k + (k % 3), y + 1 + (k % 2), '#4a3020', 3, 1); };
    wood(2, 28, 60, 4); wood(6, 33, 4, 12); wood(54, 33, 4, 12); wood(10, 39, 44, 2);
    put(13, 34, OUT, 12, 6); put(14, 35, '#5a2b2e', 10, 4); put(14, 35, '#7c4040', 10, 1); put(27, 35, OUT, 10, 5); put(28, 36, '#33465e', 8, 3); put(28, 36, '#4a6280', 8, 1);          // (books on the lower shelf)
    // the alembic: a copper pot, its domed head, and the long beak that runs down into a receiver
    for (let y = 0; y < 11; y++) { const w = [6, 8, 9, 10, 10, 10, 10, 9, 9, 8, 7][y]; put(13 - w / 2 - 1 | 0, 17 + y, OUT, w + 3, 1); put(13 - (w >> 1), 17 + y, '#9c5a30', w, 1); put(13 - (w >> 1), 17 + y, '#d99358', 3, 1); put(13 + (w >> 1) - 2, 17 + y, '#6a3a20', 2, 1); }
    put(8, 16, OUT, 11, 2); put(9, 16, '#e0a86a', 9, 1);
    for (let y = 0; y < 7; y++) { const w = [3, 5, 7, 8, 9, 9, 9][y]; put(13 - (w >> 1) - 1, 9 + y, OUT, w + 2, 1); put(13 - (w >> 1), 9 + y, '#b4703c', w, 1); put(13 - (w >> 1), 9 + y, '#e8b070', 2, 1); }
    put(12, 7, OUT, 3, 2); put(13, 8, '#e8b070');
    for (let k = 0; k < 15; k++) { const x = 16 + k, y = 11 + Math.round(k * 0.7); put(x, y - 1, OUT); put(x, y, '#c07c44', 1, 2); put(x, y + 2, OUT); }
    vessel(put, 33, 28, 'round', AMBER, 0.5, 'none');
    // a flask over a little flame, on an iron tripod
    put(40, 22, OUT, 13, 2); put(41, 22, '#6c6578', 11, 1); put(41, 24, OUT, 2, 4); put(50, 24, OUT, 2, 4);
    vessel(put, 46, 22, 'balloon', GREEN, 0.55);
    put(45, 25, '#ff9a20', 3, 3); put(46, 24, '#ffd860', 1, 3); put(46, 27, '#fff2b0');
    vessel(put, 57, 28, 'phial', VIOLET, 0.6, 'wax');
  });
}
function shelfArt(v) {
  return once('shelf' + v, 58, 50, (g, put) => {
    const plank = y => { put(0, y, OUT, 58, 4); put(1, y + 1, '#7d5635', 56, 1); put(1, y + 2, '#4a3020', 56, 1); for (let x = 6; x < 52; x += 11) put(x, y + 2, '#5c3d27', 3, 1); for (const x of [5, 50]) { put(x, y + 4, OUT, 3, 4); put(x + 1, y + 4, '#6c6578', 1, 3); put(x + 3, y + 4, OUT, 2, 2); } };
    const set = [
      [[['phial', 6, RED, 0.85, 'wax'], ['balloon', 17, GREEN, 0.72], ['gourd', 31, AMBER, 0.8], ['round', 43, BLUE, 0.7], ['bulb', 52, VIOLET, 0.85, 'wax']],
        [['tall', 8, AMBER, 0.82, 'wax'], ['squat', 32, CLEAR, 0.6], ['matrass', 44, RED, 0.6], ['phial', 53, GREEN, 0.8]]],
      [[['squat', 9, VIOLET, 0.75], ['matrass', 22, BLUE, 0.55], ['bulb', 31, RED, 0.8, 'wax'], ['tall', 40, GREEN, 0.85], ['phial', 51, AMBER, 0.75]],
        [['round', 8, RED, 0.8], ['balloon', 21, AMBER, 0.66, 'wax'], ['gourd', 37, CLEAR, 0.75], ['bulb', 46, BLUE, 0.8], ['phial', 53, VIOLET, 0.9]]],
      [[['gourd', 8, BLUE, 0.8, 'wax'], ['tall', 19, RED, 0.6], ['round', 31, AMBER, 0.75], ['phial', 40, CLEAR, 0.7], ['squat', 50, GREEN, 0.6]],
        [['squat', 9, AMBER, 0.55], ['bulb', 21, GREEN, 0.85, 'wax'], ['balloon', 34, VIOLET, 0.7], ['matrass', 48, CLEAR, 0.6, 'wax']]],
    ][v];
    for (const [row, base] of [[set[0], 20], [set[1], 42]]) for (const [shape, x, liq, fill, top] of row) { put(x - 3, base - 1, 'rgba(0,0,0,0.45)', 8, 1); vessel(put, x, base, shape, liq, fill, top); }
    if (v === 0) { pixelSkull(g, 20, 37, 0, 1); tag(put, 29, 36); }          // (a small skull)
    else if (v === 1) tag(put, 19, 35);
    else tag(put, 32, 35);
    plank(20); plank(42);
  });
}
function carboyArt() {          // two great round vessels in their wicker, and a little one between them
  return once('carboys', 50, 24, (g, put) => {
    const wicker = (cx, base, half) => { for (let j = 0; j < 7; j++) { const w = half - Math.max(0, j - 4); put(cx - w - 1, base - 7 + j, OUT, 2 * w + 3, 1); for (let i = -w; i <= w; i++) put(cx + i, base - 7 + j, ((i + j * 2) % 4 < 2) !== (j % 3 === 2) ? (i < -w / 3 ? '#a98752' : '#8a6a3c') : (i > w / 3 ? '#4a361e' : '#63492a')); }
      put(cx - half - 1, base - 8, OUT, 2 * half + 3, 1); put(cx - half, base - 8, '#b49360', 2 * half + 1, 1); };
    for (const x of [12, 37]) put(x - 11, 23, 'rgba(0,0,0,0.4)', 22, 1);
    vessel(put, 12, 23, 'carboy', GREEN, 0.92); wicker(12, 23, 9);
    vessel(put, 37, 23, 'carboy', AMBER, 0.86, 'wax'); wicker(37, 23, 9);
    vessel(put, 25, 23, 'round', RED, 0.82, 'wax');
  });
}
function emblemArt() {          // a flask in gold paint for the board of the sign
  return once('emblem', 13, 16, (g, put) => {
    const G = '#f2c24e', S = '#8c6418';
    put(4, 0, S, 5, 2); put(5, 2, G, 3, 5); put(5, 2, S, 1, 5);
    const rows = [[4, 5], [3, 7], [2, 9], [1, 11], [1, 11], [1, 11], [2, 9], [3, 7]];
    rows.forEach(([x, w], k) => { put(x, 7 + k, S, w, 1); put(x + 1, 7 + k, k < 3 ? '#3a2416' : G, w - 2, 1); });
    put(3, 11, '#fff0b8', 2, 2);
  });
}
export function drawBench(g, x, y) { g.drawImage(benchArt(), x - 32, y - 45); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x - 29, y - 1, 58, 1); }
export function drawShelf(g, x, y, v) { g.drawImage(shelfArt(v || 0), x - 29, y - 44); }
export function drawCarboys(g, x, y) { g.drawImage(carboyArt(), x - 25, y - 23); }
export function drawEmblem(g, x, y) { g.drawImage(emblemArt(), x - 8, y - 21); }

// ------------------------------------------------------------------------------------------------ THE CHAMBER'S BACKDROP: soot-black brick, tall blind arches, and the flues that climb them.  It only slides with the view.
let WALL = null, BAY = null;
const mod = (a, n) => ((a % n) + n) % n;
const BW = 176, BH = 224;
function bayArt() {
  if (BAY) return BAY;
  const c = sheet(BW, BH), g = c.getContext('2d'), put = pen(g);
  const arch = (cx, top, half, col) => { g.fillStyle = col; g.fillRect(cx - half, top + half, half * 2, BH - 30 - top - half); g.beginPath(); g.arc(cx, top + half, half, Math.PI, 0); g.fill(); };
  arch(88, 26, 46, '#3a2b2c'); arch(88, 30, 42, '#1c1417'); arch(88, 36, 36, 'rgba(8,5,9,0.72)');          // (the arch: its stones, its reveal, its dark)
  for (let a = 0; a <= 10; a++) { const t = Math.PI + (Math.PI * a) / 10; g.strokeStyle = '#1c1417'; g.lineWidth = 1; g.beginPath(); g.moveTo(88 + Math.cos(t) * 42, 72 + Math.sin(t) * 42); g.lineTo(88 + Math.cos(t) * 46, 72 + Math.sin(t) * 46); g.stroke(); }
  const pipe = (x, w, y0, y1) => { put(x - 1, y0, '#0c080b', w + 2, y1 - y0); put(x, y0, '#5e382a', w, y1 - y0); put(x + 1, y0, '#86543a', 2, y1 - y0); put(x + w - 2, y0, '#3a221c', 2, y1 - y0); for (let y = y0 + 18; y < y1 - 6; y += 46) { put(x - 2, y, '#0c080b', w + 4, 7); put(x - 1, y + 1, '#7a4e38', w + 2, 5); put(x - 1, y + 1, '#a06a48', w + 2, 1); put(x + 1, y + 3, '#c99a70'); put(x + w - 2, y + 3, '#c99a70'); if (hash(x + y) > 0.5) put(x + 2, y + 7, 'rgba(70,140,110,0.5)', 2, 9); } };
  pipe(68, 7, 58, BH - 30); pipe(102, 5, 92, BH - 30);
  // the pier between one arch and the next, and the string course the arches stand on
  for (const [x, w] of [[0, 13], [BW - 13, 13]]) { put(x, 0, '#2c2022', w, BH); put(x + (x ? 0 : w - 2), 0, x ? '#4a3536' : '#140d10', 2, BH); for (let y = 6; y < BH; y += 16) put(x, y, '#160f12', w, 1); }
  put(0, BH - 30, '#0e0a0d', BW, 12); put(0, BH - 29, '#4c3839', BW, 2); put(0, BH - 27, '#2e2123', BW, 6); for (let x = 8; x < BW; x += 22) { put(x, BH - 21, '#2a1e20', 8, 7); put(x, BH - 21, '#43302f', 8, 1); put(x + 2, BH - 14, '#1c1416', 4, 4); }
  BAY = c; return c;
}
export function drawFurnaceHall(g, room, camX, camY, t) {
  const W = g.canvas.width, H = g.canvas.height;
  if (!WALL) WALL = masonryTile(256, 256, { tones: [['#261a1c', 6], ['#2e2022', 3], ['#1d1416', 3]], mortar: '#120c0e', seed: 77, course: 8, block: 16, vary: 0.08, hi: 'rgba(255,220,200,0.045)', lo: 'rgba(0,0,0,0.32)' });
  const ox = -mod(Math.floor(camX * 0.4), 256), oy = -mod(Math.floor(camY * 0.4), 256);
  for (let y = oy; y < H; y += 256) for (let x = ox; x < W; x += 256) g.drawImage(WALL, x, y);
  const bay = bayArt(), bx = -mod(Math.floor(camX * 0.62) + 40, BW), by = -mod(Math.floor(camY * 0.62) + 30, BH);
  for (let y = by; y < H; y += BH) for (let x = bx; x < W; x += BW) g.drawImage(bay, x, y);
  const vg = g.createLinearGradient(0, 0, 0, H); vg.addColorStop(0, 'rgba(0,0,0,0.42)'); vg.addColorStop(1, 'rgba(0,0,0,0.16)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
}
