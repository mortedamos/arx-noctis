// THE BELFRY (over the Bell Tower and its descent): four bells, each of its own size, hung on oak headstocks across four tall pointed arches, with the burning city beyond.  Strike one and the household rings a peal,
// a note longer each round; answer it bell for bell (Carillon, CarillonBell).  When all of it has been answered the four ring a little air of their own, and then the chest opens.  BelfryWall is the stonework and
// the view.  Every bell is one recording of a great church bell, struck faster the smaller the bell (audio.js peal).
import { Audio_ as A } from './audio.js';
import { masonry } from './masonry.js';
import { sizedBell } from './bellart.js';
import { T, W } from './util.js';

export const BELL_K = [1.3, 1.02, 0.79, 0.6];          // from the biggest to the smallest
const RATE = [1, 1.1892, 1.4983, 2];          // D, F, A and the D above: the bigger the bell, the deeper
const AIR = [[3, 0], [2, 18], [1, 36], [2, 54], [3, 80], [1, 98], [2, 116], [0, 140], [1, 176], [2, 194], [3, 212], [0, 248], [2, 250], [3, 254]];          // [bell, frame]: what they ring when the riddle is answered
const PIVOT = 80, SPRING = 96, SILL = 168, HALF = 36;          // room heights: the headstock's pivot, where the arches spring, the sill; and half an arch's width
const hash = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
// the top of a pointed arch of half-width h, x from its middle: two arcs, each struck from the other one's springing
const archTop = (x, h) => SPRING - Math.sqrt(Math.max(0, 4 * h * h - (Math.abs(x) + h) ** 2));

// ---------------------------------------------------------------------------------------------- the view
let CITY = null, CITY_W = 0;
function cityArt(w) {
  if (CITY && CITY_W === w) return CITY;
  const c = canvas(w, 192), g = c.getContext('2d'), r = (x, y, ww, hh, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.round(ww), Math.round(hh)); };
  const sky = g.createLinearGradient(0, 30, 0, 168); sky.addColorStop(0, '#0b0a1c'); sky.addColorStop(0.45, '#1c1634'); sky.addColorStop(0.72, '#46233a'); sky.addColorStop(0.9, '#8a3a2c'); sky.addColorStop(1, '#b85a2c');
  g.fillStyle = sky; g.fillRect(0, 0, w, 192);
  for (let i = 0; i < w / 5; i++) { const y = 34 + hash(i, 2) * 66; r(hash(i, 1) * w, y, 1, 1, 'rgba(232,226,255,' + (0.75 - (y - 34) / 130).toFixed(2) + ')'); }
  const moon = g.createRadialGradient(w * 0.62, 66, 3, w * 0.62, 66, 34); moon.addColorStop(0, 'rgba(240,232,214,0.55)'); moon.addColorStop(1, 'rgba(240,232,214,0)'); g.fillStyle = moon; g.fillRect(w * 0.62 - 34, 32, 68, 68);
  g.fillStyle = '#e6ddc6'; g.beginPath(); g.arc(Math.round(w * 0.62), 66, 8, 0, 7); g.fill(); for (const [dx, dy, s] of [[-3, -2, 3], [2, 3, 2], [3, -4, 2]]) r(w * 0.62 + dx, 66 + dy, s, s, '#cbc2ae');
  // long low smoke over the roofs, lit from under
  for (let i = 0; i < 34; i++) { const x = hash(i, 5) * w, y = 104 + hash(i, 6) * 34, rx = 26 + hash(i, 7) * 46, s = g.createRadialGradient(0, 0, 1, 0, 0, rx); s.addColorStop(0, 'rgba(40,24,36,0.34)'); s.addColorStop(1, 'rgba(40,24,36,0)'); g.save(); g.translate(x, y); g.scale(1, 0.22); g.fillStyle = s; g.fillRect(-rx, -rx, rx * 2, rx * 2); g.restore(); }
  // the far hill with the castle on it
  g.fillStyle = '#231a30'; g.beginPath(); g.moveTo(0, 192); for (let x = 0; x <= w; x += 4) g.lineTo(x, 138 - 14 * Math.exp(-(((x - w * 0.34) / 90) ** 2)) + Math.sin(x * 0.031) * 2); g.lineTo(w, 192); g.fill();
  const hx = Math.round(w * 0.34);
  for (const [dx, ww, top] of [[-46, 30, 118], [-16, 22, 112], [6, 40, 116], [46, 18, 120]]) { r(hx + dx, top, ww, 26, '#231a30'); for (let x = 2; x < ww - 2; x += 6) if (hash(dx + x, 3) > 0.62) r(hx + dx + x, top + 5 + (x % 12 ? 0 : 6), 1, 2, '#e8a048'); }
  for (const [dx, top] of [[-40, 100], [-6, 88], [8, 92], [54, 104]]) { r(hx + dx, top + 10, 5, 22, '#231a30'); g.beginPath(); g.moveTo(hx + dx - 1, top + 10); g.lineTo(hx + dx + 2.5, top - 4); g.lineTo(hx + dx + 6, top + 10); g.fill(); }
  // three ranks of roofs, the nearer the darker, with steep gables, spires and lit windows
  const ranks = [['#2a1b2c', 146, 0.5, 11], ['#1c121f', 156, 0.34, 23], ['#110b14', 168, 0.2, 37]];
  for (const [col, base, lit, seed] of ranks) {
    for (let x = -10, i = 0; x < w; i++) {
      const bw = 12 + Math.floor(hash(i, seed) * 20), hh = 6 + Math.floor(hash(seed, i) * 14), roof = 7 + Math.floor(hash(i, seed + 1) * 10), top = base - hh;
      r(x, top, bw, 192 - top, col); g.fillStyle = col; g.beginPath(); g.moveTo(x - 1, top); g.lineTo(x + bw / 2, top - roof); g.lineTo(x + bw + 1, top); g.fill();
      r(x + bw / 2 - 1, top - roof, 1, roof, 'rgba(216,140,110,0.14)');
      if (hash(i, seed + 2) > 0.5) r(x + bw - 5, top - roof + 1, 3, roof - 2, col);
      for (let k = 0; k < 3; k++) if (hash(i * 3 + k, seed + 4) < lit) r(x + 2 + hash(k, i) * (bw - 5), top + 3 + hash(i, k + 9) * Math.max(1, hh - 6), 2, 2, hash(i, k) < 0.5 ? '#f0b050' : '#c86a2c');
      if (hash(i, seed + 6) > 0.86) { const sx = x + bw / 2, st = top - roof - 16 - hash(i, 8) * 14; r(sx - 3, st + 14, 7, top - st - 14, col); g.fillStyle = col; g.beginPath(); g.moveTo(sx - 4, st + 14); g.lineTo(sx + 0.5, st - 4); g.lineTo(sx + 5, st + 14); g.fill(); r(sx, st - 7, 1, 3, col); r(sx - 1, st + 19, 2, 3, '#e8a048'); }
      x += bw + 1;
    }
  }
  for (const [fx, fy, s] of [[w * 0.16, 156, 30], [w * 0.5, 162, 40], [w * 0.8, 150, 26]]) { const f = g.createRadialGradient(fx, fy, 1, fx, fy, s); f.addColorStop(0, 'rgba(255,150,60,0.6)'); f.addColorStop(0.4, 'rgba(216,80,30,0.26)'); f.addColorStop(1, 'rgba(216,80,30,0)'); g.fillStyle = f; g.fillRect(fx - s, fy - s, s * 2, s * 2); }
  CITY_W = w; return CITY = c;
}

// ---------------------------------------------------------------------------------------------- the wall
const WALLS = new Map();
function wallArt(w, arches) {
  const key = w + ':' + arches.join(','); let c = WALLS.get(key); if (c) return c;
  c = canvas(w, 192); const g = c.getContext('2d');
  masonry(g, 0, 32, w, 160, { tones: [['#3a3242', 3], ['#332c3c', 2], ['#413846', 2], ['#2c2634', 1]], mortar: '#171320', seed: 41, course: 9, block: 17, wear: 1.3 });
  const r = (x, y, ww, hh, col) => { g.fillStyle = col; g.fillRect(x, y, ww, hh); };
  for (const cx of arches) {
    // the dressed stones round the opening: a wider arch, stone by stone, lit on the inner edge
    for (let x = -HALF - 7; x <= HALF + 7; x++) {
      const top = Math.floor(archTop(x, HALF + 7)), inner = Math.abs(x) <= HALF ? Math.floor(archTop(x, HALF)) : SILL, a = Math.atan2(SPRING + 40 - top, x || 1), joint = Math.floor(a * 11) !== Math.floor(Math.atan2(SPRING + 40 - Math.floor(archTop(x + 1, HALF + 7)), x + 1) * 11);
      const lo = Math.abs(x) <= HALF ? inner : SILL; r(cx + x, top, 1, Math.max(0, lo - top), x < 0 ? '#5e5468' : '#4c4358'); r(cx + x, top, 1, 1, '#171320'); r(cx + x, top + 1, 1, 1, '#776c82');
      if (joint) r(cx + x, top + 1, 1, Math.min(9, lo - top), '#231e2c');
    }
    for (let y = SPRING + 8; y < SILL; y += 11) { r(cx - HALF - 7, y, 7, 1, '#231e2c'); r(cx + HALF + 1, y + 4, 7, 1, '#231e2c'); }
    // the opening itself, cut clean through
    for (let x = -HALF; x <= HALF; x++) { const top = Math.ceil(archTop(x, HALF)); g.clearRect(cx + x, top, 1, SILL - top); r(cx + x, top - 1, 1, 1, '#14101c'); }
    r(cx - HALF - 1, SPRING, 1, SILL - SPRING, '#14101c'); r(cx + HALF + 1, SPRING, 1, SILL - SPRING, '#8a7e94'); r(cx - HALF - 3, SPRING, 2, SILL - SPRING, '#3a3348');          // (the thickness of the wall)
    // capitals where the arch springs, and the sill
    for (const s of [-1, 1]) { const x = cx + s * (HALF + 4) - 6; r(x, SPRING - 3, 12, 7, '#14101c'); r(x + 1, SPRING - 2, 10, 2, '#8a7e94'); r(x + 1, SPRING, 10, 3, '#564c62'); }
    r(cx - HALF - 9, SILL, 2 * HALF + 19, 9, '#14101c'); r(cx - HALF - 8, SILL + 1, 2 * HALF + 17, 2, '#8a7e94'); r(cx - HALF - 8, SILL + 3, 2 * HALF + 17, 3, '#5a5066'); r(cx - HALF - 6, SILL + 6, 2 * HALF + 13, 2, '#3a3348');
    for (let i = 0; i < 24; i++) r(cx - HALF - 7 + Math.floor(hash(cx, i) * (2 * HALF + 14)), SILL + 1 + Math.floor(hash(i, cx) * 6), 2, 1, 'rgba(0,0,0,0.3)');
  }
  WALLS.set(key, c); return c;
}
export class BelfryWall {
  constructor(x, y, o) { this.x = x; this.y = y; this.w = o.w; this.arches = o.arches.map(t => t * T + 8); this.dead = false; this.t = 0; }
  get box() { return { x: this.x, y: this.y, w: 0, h: 0 }; }
  update(g) { this.t++; for (const [i, cx] of this.arches.entries()) g.fx.light(cx, 132, 46, 0.2 + 0.03 * Math.sin(this.t * 0.07 + i * 2), [1, 0.55, 0.3]); }
  drawBack(ctx, cx, cy) {
    ctx.drawImage(cityArt(this.w), Math.round(-cx * 0.62 - 30), Math.round(-cy));          // (the city is far off: it goes by more slowly than the wall)
    ctx.drawImage(wallArt(this.w, this.arches), Math.round(-cx), Math.round(-cy));
  }
  draw() { }
}

// ---------------------------------------------------------------------------------------------- the bells
export class CarillonBell {
  constructor(x, y, o) { this.x = x; this.y = y; this.i = o.i; this.k = BELL_K[o.i]; this.swing = 0; this.lit = 0; this.t = 0; this.dead = false; this.struck = null; }
  get box() { return { x: this.x - 16, y: PIVOT + 8, w: 32, h: this.y - PIVOT - 8 }; }          // (the bell, or the rope that hangs from it)
  ring(g, vol = 0.62) { this.swing = 1; this.lit = 42; A.peal(RATE[this.i], vol); g.fx.sparks(this.x, PIVOT + 14 + 24 * this.k, 5, [[1, 0.82, 0.45], [1, 0.95, 0.8]], 1.5, { gy: 0.04 }); }
  hit(g, dmg, dir, pr) {          // once a swing; no bounce, and no mana
    const blow = pr || g.player.atkId; if (this.struck === blow) return false; this.struck = blow;
    const ctl = g.props.find(p => p instanceof Carillon); if (ctl) ctl.strike(g, this); return false;
  }
  update(g) { this.t++; if (this.swing > 0) this.swing = Math.max(0, this.swing - 0.009); if (this.lit > 0) { this.lit--; g.fx.light(this.x, PIVOT + 30, 46, 0.55 * this.lit / 42, [1, 0.78, 0.4]); } }
  draw(ctx, cx, cy) {
    const x = Math.round(this.x - cx), top = Math.round(PIVOT - cy), a = Math.sin(this.t * 0.17 / Math.sqrt(this.k)) * 0.2 * this.swing, art = sizedBell(this.k), floor = Math.round(this.y - cy);
    const r = (xx, yy, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(xx, yy, w, h); };
    // the rope: from the side of the headstock, past the bell, to a knot a man could reach
    const side = Math.round(19 * this.k) + 3, sx = x + side, end = floor - 24;
    for (let y = top; y <= end; y++) { const k = (y - top) / (end - top), px = Math.round(sx + Math.sin(k * Math.PI) * a * 9 - k * 2); r(px - 1, y, 3, 1, '#140c06'); r(px, y, 1, 1, y % 3 ? '#9a8052' : '#5a4426'); }
    r(sx - 4, end, 5, 5, '#140c06'); r(sx - 3, end + 1, 3, 3, '#7c643c'); r(sx - 2, end + 5, 1, 4, '#8a7048');
    ctx.save(); ctx.translate(x, top); ctx.rotate(a);
    const cw = art.width, mouth = art.height - 6;
    r(-3, mouth - 2 + 8, 5, 6, '#0b0a0e'); r(-2, mouth - 1 + 8, 3, 4, '#57545f');          // (the clapper's ball, showing under the lip)
    ctx.drawImage(art, -Math.round(cw / 2), 8);
    // the headstock: a heavy block of oak on the crown, strapped with iron
    const hw = Math.round(11 * this.k) + 3;
    r(-hw - 1, -7, hw * 2 + 2, 18, '#0e0805'); r(-hw, -6, hw * 2, 16, '#3a2514'); r(-hw, -6, hw * 2, 2, '#86603a'); r(-hw, 0, hw * 2, 1, '#24160c'); r(-hw, 8, hw * 2, 2, '#24160c');
    for (const s of [-1, 1]) { const ix = s * (hw - 4) - 1; r(ix, -7, 3, 18, '#0b0a0e'); r(ix + 1, -6, 1, 16, '#57545f'); r(ix + 1, -3, 1, 1, '#a8a4b4'); r(ix + 1, 6, 1, 1, '#a8a4b4'); }
    ctx.restore();
    // the beam it turns on, let into the reveals of the arch
    r(x - HALF + 1, top - 3, 2 * HALF - 1, 6, '#0e0805'); r(x - HALF + 2, top - 2, 2 * HALF - 3, 4, '#4a301a'); r(x - HALF + 2, top - 2, 2 * HALF - 3, 1, '#86603a');
    for (let i = 0; i < 9; i++) r(x - HALF + 4 + Math.floor(hash(this.i, i) * (2 * HALF - 14)), top - 1 + (i % 3), 3 + (i % 4), 1, '#24160c');
    for (const s of [-1, 1]) { const bx = x + s * (HALF - 4) - 3; r(bx, top - 5, 7, 10, '#0b0a0e'); r(bx + 1, top - 4, 5, 8, '#2c2a33'); r(bx + 1, top - 4, 5, 1, '#8a8794'); r(bx + 3, top - 1, 1, 2, '#a8a4b4'); }
    r(x - 3, top - 3, 6, 6, '#0b0a0e'); r(x - 2, top - 2, 4, 4, '#57545f'); r(x - 2, top - 2, 2, 1, '#a8a4b4');          // (the pin)
  }
}

export class Carillon {          // the household that rings: not seen, but for the five studs of a bronze plate in the wall
  constructor(x, y, o, flags) { this.x = x; this.y = y; this.seq = o.seq; this.flag = o.flag; this.rounds = this.seq.length - 1; this.round = 0; this.phase = flags[o.flag] ? 'done' : 'idle'; this.k = 0; this.pos = 0; this.wait = 0; this.idle = 0; this.dead = false; }
  get box() { return { x: this.x, y: this.y, w: 0, h: 0 }; }
  get len() { return this.round + 2; }          // (round 0: two notes; the last round: all of them)
  bells(g) { return g.props.filter(p => p instanceof CarillonBell); }
  look(g, frames) { g.camFocus = { x: this.x, y: 108, until: g.frame + frames }; }          // (all four in view while they speak)
  show(g, wait) { this.phase = 'show'; this.k = 0; this.wait = wait; this.pos = 0; this.look(g, wait + this.len * 44 + 20); }
  strike(g, bell) {
    if (this.phase === 'show' || this.phase === 'song') return;          // (while they ring, they are listened to)
    bell.ring(g);
    if (this.phase === 'done') return;          // (afterwards they are only bells)
    if (this.phase === 'idle') { this.show(g, 90); return; }
    this.idle = 0;
    if (bell.i === this.seq[this.pos]) {
      if (++this.pos < this.len) return;
      if (this.round + 1 >= this.rounds) { this.phase = 'song'; this.k = -90; this.look(g, 90 + AIR[AIR.length - 1][1] + 110); return; }
      this.round++; g.after(24, () => A.bell(1175, 0.05, 1.2)); this.show(g, 110);
    } else { A.noise(0.35, 420, 90, 0.3, 'lowpass', 1); A.tone(92, 58, 0.45, 'sine', 0.22); g.shake(1, 6); this.show(g, 100); }          // (a wrong bell: a dead thud, and the peal begins again)
  }
  update(g) {
    if (this.phase === 'show') { if (--this.wait <= 0) { if (this.k < this.len) { const b = this.bells(g).find(q => q.i === this.seq[this.k]); if (b) b.ring(g); this.k++; this.wait = 44; } else { this.phase = 'listen'; this.pos = 0; this.idle = 0; } } }
    else if (this.phase === 'listen' && ++this.idle > 900) this.show(g, 60);          // (nobody answers: they ring again)
    else if (this.phase === 'song') {
      const k = this.k++, bells = this.bells(g);
      for (const [i, at] of AIR) if (at === k) { const b = bells.find(q => q.i === i); if (b) b.ring(g, 0.5); }
      if (k === AIR[AIR.length - 1][1] + 80) { this.phase = 'done'; g.save.flags[this.flag] = true; A.sfx('seal'); g.shake(2, 24); g.fx.flash([1, 0.85, 0.5], 0.2); g.popup(g.player.x, g.player.y - 52, 'THE KNELL IS RUNG', '#ffe9a0'); g.saveGame(); }
    }
  }
  draw(ctx, cx, cy) {
    const x = Math.round(this.x - cx), y = Math.round(178 - cy), n = this.rounds;
    ctx.fillStyle = '#0e0905'; ctx.fillRect(x - n * 4 - 3, y - 1, n * 8 + 6, 9); ctx.fillStyle = '#6e4b20'; ctx.fillRect(x - n * 4 - 2, y, n * 8 + 4, 7); ctx.fillStyle = '#b48a47'; ctx.fillRect(x - n * 4 - 2, y, n * 8 + 4, 1);
    for (let k = 0; k < n; k++) { const on = this.phase === 'done' || this.phase === 'song' || k < this.round; ctx.fillStyle = '#150d07'; ctx.fillRect(x - n * 4 + 1 + k * 8, y + 2, 5, 4); ctx.fillStyle = on ? '#ffd44a' : '#3a2a18'; ctx.fillRect(x - n * 4 + 2 + k * 8, y + 3, 3, 2); }          // (a stud for each round answered)
  }
}
