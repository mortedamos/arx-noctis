// THE STEAM MANIFOLD (a room off the Escapement; the logic is in pipelogic.js, the words in assets/dialogue.txt).
// Over the wall, a grid of brass pipes - straight pieces and corners.  On the floor, three wheels: a blow turns one a little, and every pipe it drives turns a quarter.  The steam runs from the boiler to the vent as far as the pipes meet,
// and leaks from the first open end; when it comes out of the vent the chest below opens.
import { Audio_ as A } from './audio.js';
import { drawGear } from './gearart.js';
import { COLS, ROWS, N, E, S, W, GEARS, sidesOf, orient, flow } from './pipelogic.js';

const CELL = 24, RAD = 4.3, TAU = Math.PI * 2, SOLVE_Y = 152;
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const RAMP = ['#0d0906', '#241609', '#46300f', '#6c4b1b', '#957030', '#bf9a52', '#e3cd8c'].map(rgb), VERD = ['#2c4a3d', '#3f6b57'].map(rgb);
const LIGHT = (() => { const v = [-0.5, -0.62, 0.6], l = Math.hypot(...v); return v.map(a => a / l); })();          // (the light is from the upper left, as everywhere in the castle)
const cache = new Map(), canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

// one piece of pipe, shaded as a cylinder: each pixel's place across the pipe gives it a surface turned toward or away from the light.  A flange (with two bolts) at every side it opens on; verdigris and dark grime here and there.
function pieceArt(t, o) {
  const key = t + (t === 's' ? (o & 1) : o & 3); let c = cache.get(key); if (c) return c;
  const sides = sidesOf(t, o), img = new ImageData(CELL, CELL), d = img.data, put = (x, y, col) => { const k = (y * CELL + x) * 4; d[k] = col[0]; d[k + 1] = col[1]; d[k + 2] = col[2]; d[k + 3] = 255; };
  const corner = t === 'c' ? (sides === (E | S) ? [24, 24] : sides === (S | W) ? [0, 24] : sides === (W | N) ? [0, 0] : [24, 0]) : null, horiz = sides === (E | W);
  for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) {
    const px = x + 0.5, py = y + 0.5; let u, rx, ry;
    if (corner) { const dx = px - corner[0], dy = py - corner[1], dist = Math.hypot(dx, dy) || 1; u = dist - 12; rx = dx / dist; ry = dy / dist; }
    else if (horiz) { u = py - 12; rx = 0; ry = u < 0 ? -1 : 1; } else { u = px - 12; rx = u < 0 ? -1 : 1; ry = 0; }
    const f = u / RAD; let col = null;
    if (Math.abs(u) <= RAD) {
      const nz = Math.sqrt(Math.max(0, 1 - f * f)), s = rx * f * LIGHT[0] + ry * f * LIGHT[1] + nz * LIGHT[2], n = hash(x * 3 + (o & 3) * 17, y * 5 + 3);
      let idx = Math.abs(u) >= RAD - 0.9 ? 0 : s > 0.9 ? 6 : 1 + Math.floor(Math.min(1, Math.max(0, (s + 0.35) / 1.25)) * 4.99);
      if (idx > 1 && n > 0.9) idx--; else if (idx > 1 && n < 0.07) idx++;
      col = idx > 1 && n > 0.45 && n < 0.5 ? VERD[n > 0.48 ? 1 : 0] : RAMP[Math.min(6, idx)];
    }
    for (const [bit, e, cross, lit] of [[E, 24 - px, py - 12, py - 12], [W, px, py - 12, py - 12], [S, 24 - py, px - 12, px - 12], [N, py, px - 12, px - 12]]) {
      if (!(sides & bit) || e >= 3.2 || Math.abs(cross) > RAD + 2.2) continue;
      const rim = e > 2.2 || Math.abs(cross) > RAD + 1.3 || e < 0.01, idx = rim ? 0 : Math.max(2, Math.min(5, 4 - Math.round(lit / (RAD + 2) * 1.6) - (hash(x, y) > 0.8 ? 1 : 0)));
      col = RAMP[idx]; if (!rim && e > 0.6 && e < 1.6 && Math.abs(Math.abs(cross) - (RAD + 0.9)) < 0.6) col = RAMP[6];          // (a bolt)
    }
    if (col) put(x, y, col);
  }
  c = canvas(CELL, CELL); c.getContext('2d').putImageData(img, 0, 0); cache.set(key, c);
  const sh = canvas(CELL, CELL), g = sh.getContext('2d'); g.drawImage(c, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#000'; g.fillRect(0, 0, CELL, CELL); cache.set(key + 's', sh);
  return c;
}
const shadowOf = (t, o) => { pieceArt(t, o); return cache.get(t + (t === 's' ? (o & 1) : o & 3) + 's'); };
// the iron plate that closes the boiler's end of the pipe (a slot of fire in it) and the vent's (louvres)
function plateArt(kind) {
  const key = 'plate' + kind; let c = cache.get(key); if (c) return c;
  const W_ = 9, H_ = 34, img = new ImageData(W_, H_), d = img.data, put = (x, y, r, g, b) => { const k = (y * W_ + x) * 4; d[k] = r; d[k + 1] = g; d[k + 2] = b; d[k + 3] = 255; };
  for (let y = 0; y < H_; y++) for (let x = 0; x < W_; x++) {
    const n = hash(x * 9 + 2, y * 7 + kind.length), edge = x === 0 || y === 0 || x === W_ - 1 || y === H_ - 1; let v = edge ? 10 : 30 + Math.round(n * 16) + (x < 3 ? 12 : x > 6 ? -8 : 0) + (y < 3 ? 8 : y > H_ - 4 ? -8 : 0);
    put(x, y, v, v - 2, v + 4);
  }
  for (const [x, y] of [[2, 3], [6, 3], [2, H_ - 4], [6, H_ - 4]]) { put(x, y, 110, 98, 82); put(x + 1, y + 1, 12, 10, 14); }
  if (kind === 'boiler') for (let y = 13; y < 21; y++) for (let x = 2; x < 7; x++) put(x, y, 232 - Math.abs(y - 17) * 18, 112 - Math.abs(y - 17) * 12, 28);
  else for (let y = 8; y < 28; y += 4) for (let x = 2; x < 7; x++) put(x, y, 8, 6, 10);
  c = canvas(W_, H_); c.getContext('2d').putImageData(img, 0, 0); cache.set(key, c); return c;
}
const ease = k => 1 - Math.pow(1 - Math.min(1, Math.max(0, k)), 3);
const SMOKE = { c0: [0.86, 0.86, 0.9], c1: [0.6, 0.6, 0.66], a: 0.2, s0: 5, s1: 15, l: 0.8 };

export class PipeWorks {
  constructor(x, y, o, flags) {
    this.x = x; this.y = y; this.flag = o.flag; this.cells = o.cells; this.inRow = o.inRow; this.outRow = o.outRow; this.dead = false; this.t = 0;
    this.hits = Array.from({ length: GEARS }, (_, i) => (flags['pg_' + i] || 0) & 3); this.solved = !!flags[o.flag]; this.anim = new Array(this.cells.length).fill(null); this.look();
  }
  get box() { return { x: this.x, y: this.y, w: 0, h: 0 }; }
  get gx() { return this.x - COLS * CELL / 2; }
  get gy() { return this.y - SOLVE_Y; }
  look() { this.state = flow(this.cells, this.hits, this.inRow, this.outRow); }
  at(i) { return [this.gx + (i % COLS) * CELL + CELL / 2, this.gy + ((i / COLS) | 0) * CELL + CELL / 2]; }          // (the middle of a piece)
  turn(g, gear) {
    if (this.solved) return;
    const before = this.cells.map(c => orient(c, this.hits)); this.hits[gear] = (this.hits[gear] + 1) & 3; g.save.flags['pg_' + gear] = this.hits[gear];
    A.sfx('click'); A.tone(150, 80, 0.2, 'square', 0.06); A.tone(520, 400, 0.08, 'triangle', 0.04, 0.05);
    this.cells.forEach((c, i) => { if (!c.t || !c.g.includes(gear)) return; this.anim[i] = { t: 0 }; const [px, py] = this.at(i); g.fx.smoke(px, py, 2, { ...SMOKE, a: 0.3, s0: 4, s1: 12, l: 0.5 }); g.fx.sparks(px, py, 3, [[1, 0.8, 0.4], [1, 1, 0.8]], 1.4, { gy: 0.06 }); });
    this.look();
    if (this.state.ok) {
      this.solved = true; g.save.flags[this.flag] = true; A.sfx('seal'); A.sfx('steam'); g.shake(2, 30); g.fx.flash([1, 0.9, 0.7], 0.2);
      const [vx, vy] = this.vent(); g.popup(vx - 30, vy - 40, 'THE STEAM RUNS', '#ffe9a0'); g.fx.smoke(vx, vy, 10, { ...SMOKE, a: 0.4, s1: 28, l: 1.3 });
    }
  }
  vent() { return [this.gx + COLS * CELL + CELL + 4, this.gy + this.outRow * CELL + 12]; }
  update(g) {
    this.t++; for (let i = 0; i < this.anim.length; i++) if (this.anim[i] && ++this.anim[i].t > 16) this.anim[i] = null;
    const [bx, by] = [this.gx - CELL * 2 - 5, this.gy + this.inRow * CELL + 12], [vx, vy] = this.vent();
    g.fx.light(bx + 6, by, 40, 0.5 + 0.08 * Math.sin(this.t * 0.07), [1, 0.55, 0.2]);
    if (this.t % 7 !== 0) return;
    for (const i of this.state.wet) {          // steam in the pipes leaks where they stop short
      const [cx, cy] = this.at(i), sd = this.state.sides[i], x = i % COLS, y = (i / COLS) | 0;
      for (const [bit, dx, dy, ex, ey] of [[N, 0, -1, 0, -12], [E, 1, 0, 12, 0], [S, 0, 1, 0, 12], [W, -1, 0, -12, 0]]) {
        if (!(sd & bit)) continue; const nx = x + dx, ny = y + dy, open = nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS || !(this.state.sides[ny * COLS + nx] & (bit === N ? S : bit === S ? N : bit === E ? W : E));
        if (open && !(bit === E && x === COLS - 1 && y === this.outRow) && !(bit === W && x === 0 && y === this.inRow)) g.fx.smoke(cx + ex, cy + ey, 1, { ...SMOKE, a: 0.16, s0: 3, s1: 9, l: 0.6 });
      }
    }
    if (this.solved) { g.fx.smoke(vx + 6, vy, 2, { ...SMOKE, a: 0.26, s1: 22, drift: 0.15 }); if (this.t % 21 === 0) { const w = [...this.state.wet], [px, py] = this.at(w[(this.t / 21) % w.length | 0]); g.fx.smoke(px, py - 6, 1, { ...SMOKE, a: 0.1, s0: 3, s1: 8 }); } }
  }
  draw(ctx, cx, cy) {
    const gx = Math.round(this.gx - cx), gy = Math.round(this.gy - cy), ir = gy + this.inRow * CELL, or = gy + this.outRow * CELL;
    for (const k of [0, 1]) { const im = pieceArt('s', 0); ctx.drawImage(im, gx - CELL * (k + 1), ir); }          // (the pipe from the boiler, two lengths of it)
    ctx.drawImage(plateArt('boiler'), gx - CELL * 2 - 9, ir + (CELL - 34) / 2);
    ctx.drawImage(pieceArt('s', 0), gx + COLS * CELL, or); ctx.drawImage(plateArt('vent'), gx + COLS * CELL + CELL, or + (CELL - 34) / 2);
    ctx.globalAlpha = 0.32;
    this.cells.forEach((c, i) => { if (c.t) ctx.drawImage(shadowOf(c.t, orient(c, this.hits)), gx + (i % COLS) * CELL + 2, gy + ((i / COLS) | 0) * CELL + 3); });
    ctx.globalAlpha = 1;
    this.cells.forEach((c, i) => {
      if (!c.t) return; const px = gx + (i % COLS) * CELL, py = gy + ((i / COLS) | 0) * CELL, a = this.anim[i], o = orient(c, this.hits);
      if (!a) { ctx.drawImage(pieceArt(c.t, o), px, py); return; }
      ctx.save(); ctx.translate(px + CELL / 2, py + CELL / 2); ctx.rotate(-(1 - ease(a.t / 14)) * Math.PI / 2); ctx.drawImage(pieceArt(c.t, o), -CELL / 2, -CELL / 2); ctx.restore();          // (it comes round a quarter, clockwise, to its new place)
    });
  }
}
// the three wheels on the floor: each a different size and metal, so that a player can tell which turns what
const WHEELS = [{ R: 13, n: 10, style: 0 }, { R: 11, n: 9, style: 1 }, { R: 12, n: 11, style: 2 }];
export class PipeGear {
  constructor(x, y, o) { this.x = x; this.y = y; this.i = o.i; this.w = WHEELS[o.i % 3]; this.ang = o.i * 0.7; this.to = this.ang; this.cool = 0; this.dead = false; }
  get box() { return { x: this.x - 15, y: this.y - 32, w: 30, h: 32 }; }
  hit(g, dmg, dir, pr) {
    const works = g.props.find(p => p instanceof PipeWorks), blow = pr || g.player.atkId; if (this.cool > 0 || this.struck === blow || !works || works.solved) return false; this.struck = blow;          // (once a swing)
    this.cool = 20; this.to += TAU * 3 / this.w.n; works.turn(g, this.i); return false;          // (no bounce, and no mana)
  }
  update() { if (this.cool > 0) this.cool--; this.ang += (this.to - this.ang) * 0.2; if (Math.abs(this.to - this.ang) < 0.01) this.ang = this.to; }
  draw(ctx, cx, cy) {
    const x = Math.round(this.x - cx), y = Math.round(this.y - cy), { R, n, style } = this.w, hub = y - R - 5;
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(x - R, y - 2, R * 2, 2);
    ctx.fillStyle = '#0d0b10'; ctx.fillRect(x - 3, hub, 6, y - hub - 3); ctx.fillStyle = '#4a4254'; ctx.fillRect(x - 2, hub, 2, y - hub - 3); ctx.fillStyle = '#26212e'; ctx.fillRect(x, hub, 2, y - hub - 3);          // (the post it turns on)
    ctx.fillStyle = '#0d0b10'; ctx.fillRect(x - 8, y - 5, 16, 5); ctx.fillStyle = '#5a5266'; ctx.fillRect(x - 7, y - 4, 14, 1); ctx.fillStyle = '#2c2735'; ctx.fillRect(x - 7, y - 3, 14, 2);          // (and its foot)
    drawGear(ctx, x, hub, R, n, style, this.ang, 40 + this.i);
  }
}
