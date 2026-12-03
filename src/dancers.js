// THE PHANTOM DANCERS of the Ballroom: a lord and a lady of the old court, still turning about each other.  They travel with the room's waltz - a long swell of movement on every second beat, falling back between to a slow
// drift that never quite stops (swing, below) - and when they meet a
// wall, a floor or a ceiling they spring off it a new way (planks they pass through).  Touching them hurts; they strike at nothing.  One couple is one creature.
// Their art is made here from two of the villagers' bodies, with the hats taken away and new heads painted (long pale-gold hair and a circlet for her; shoulder-length hair and a short beard for him - nobles, and nothing like the Lady's own
// ghost, who is the village woman with her hat, in cold blue): she in a ball gown of rose-white that flares as they turn, he with a gold chain; their arms are painted between them.
import { Enemy } from './enemies.js';
import { SHEET, drawSheet } from './assets.js';
import { Audio_ as A } from './audio.js';
import { W, H, T, rand, TAU } from './util.js';
import { WALTZ } from './waltzbeats.js';

// WHERE THE MUSIC IS: { n: which bar, f: how far through it, 0 .. 1 }.  When the waltz is the track playing, from its own bar lines (the take drifts a little: tools/beat-map.mjs reads them from the file); otherwise - another
// track standing in, or the waltz replaced and the map not yet made again - the room counts for itself at the same pace.
let heard = 0, heardAt = -99;
export function barNow(g) {
  const c = A.cur, el = c && c.real === 'ballroom' && c.el;
  if (el && !el.paused && (!el.duration || Math.abs(el.duration - WALTZ.seconds) < 1)) {
    if (heardAt !== g.frame) { const t = el.currentTime; heard = g.frame - heardAt > 5 || g.frame < heardAt || Math.abs(t - heard) > 0.25 ? t : heard + 1 / 60 + (t - heard - 1 / 60) * 0.12; heardAt = g.frame; }          // (a browser tells the time in uneven steps: it is followed smoothly)
    const B = WALTZ.bars; let lo = 0, hi = B.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (B[m] <= heard) lo = m; else hi = m - 1; }
    const next = lo + 1 < B.length ? B[lo + 1] : B[lo] + WALTZ.bar; return { n: lo, f: Math.max(0, Math.min(0.999, (heard - B[lo]) / (next - B[lo]))) };
  }
  const at = g.frame / (WALTZ.bar * 60); return { n: Math.floor(at), f: at - Math.floor(at) };
}
// THE SWING, 0 .. 1: how hard whatever moves to the music is pushing just now.  A push on every second beat of the waltz (so it falls across the bar lines, two against three), swelling and dying away without a corner in it.
export function swing(g) { const { n, f } = barNow(g), q = ((n * 3 + f * 3) / 2) % 1; return (0.5 + 0.5 * Math.cos(TAU * (q - 0.2))) ** 2; }
const CW = 76, CH = 66, GROUND = 62, MID = 38, TURNS = 24, FLARES = 3;

// a place on the picture to the nearest dot of the screen, not of the art: the picture is drawn K times the art's size, and a slow drift rounded to whole art-pixels goes in hops
export const fine = (g, v) => Math.round(v * g.K) / g.K;
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
// the first picture of a villager's standing sheet, on a canvas of its own, facing right
function figure(name) { const s = SHEET[name]; if (!s) return null; const c = mk(s.w, s.h), g = c.getContext('2d'); drawSheet(g, name, 0, s.w * s.ax, s.h * s.ay, { dir: s.face || 1 }); return c; }
// pixel art written out in letters
function paint(g, rows, x0, y0, ink) { rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ink[ch]) { g.fillStyle = ink[ch]; g.fillRect(x0 + x, y0 + y, 1, 1); } })); }
const HER_HEAD = [          // long hair down her back (h, lit l, shaded H), a circlet across it (g, its stone w), her face to the right
  '.....hlll....',
  '...hllllllh..',
  '..hllhhhhhhh.',
  '..hlggggggwg.',
  '.hllhhhhSSSh.',
  '.hlhhhhSSSSS.',
  '.hlhhhhSSESs.',
  '.hlhhHhSSSSSS',
  'hllhhH.hSSSL.',
  'hlhhH..hsSs..',
  'hlhhH....sS..',
  'hlhH.....sS..',
  'hlhhH........',
  '.hlhH........',
  '.hlhhH.......',
  '..hlhH.......',
  '..hhhH.......',
  '...hH........'];
const HIS_HEAD = [
  '...hhhh...',
  '..hhhllh..',
  '.hHhhhhhh.',
  '.HhhhSSSh.',
  '.HhhSSSSS.',
  '.HhhSSESs.',
  '.HhhsSSSSS',
  '.HHhsBBSs.',
  '.HHhhBBB..',
  '..HHh.Bs..'];
// washed into a ghost: every pixel's light and dark laid along a ramp of colour
function wash(c, dark, light) {
  const g = c.getContext('2d'), img = g.getImageData(0, 0, c.width, c.height), p = img.data;
  for (let i = 0; i < p.length; i += 4) { if (p[i + 3] < 8) continue; const l = Math.min(1, (0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2]) / 255 * 1.25); for (let k = 0; k < 3; k++) p[i + k] = dark[k] + (light[k] - dark[k]) * l; }
  g.putImageData(img, 0, 0); return c;
}
function lady() {
  const c = figure('npc_woman_idle'); if (!c) return null; const g = c.getContext('2d');
  g.clearRect(0, 0, c.width, 16); g.clearRect(0, 24, c.width, c.height - 24);          // (her hat and head; her skirt and apron)
  wash(c, [58, 34, 94], [250, 228, 250]);
  paint(g, HER_HEAD, 8, 5, { H: '#b0806e', h: '#e2b48c', l: '#ffe3bc', g: '#ffd35a', w: '#ffffff', S: '#f8e8f6', s: '#cfb4da', E: '#34204c', L: '#b4608e' });          // (painted after the wash: washed violet with the rest, hair read as a hood)
  for (const [x, y] of [[16, 16], [18, 17], [20, 16]]) { g.fillStyle = '#fffaf2'; g.fillRect(x, y, 1, 1); }          // (pearls at her throat)
  g.fillStyle = '#e8c86a'; g.fillRect(15, 23, 8, 1);          // (a girdle of gold)
  return c;
}
function lord() {
  const c = figure('npc_hatman_idle'); if (!c) return null; const g = c.getContext('2d');
  g.clearRect(0, 0, c.width, 19);
  paint(g, HIS_HEAD, 15, 9, { H: '#241812', h: '#4e362a', l: '#76523e', S: '#e4b088', s: '#b47c5a', E: '#1c1014', B: '#3e2a20' });
  wash(c, [24, 36, 74], [206, 232, 240]);
  for (const [x, y] of [[18, 22], [19, 23], [19, 24], [20, 25], [21, 26], [22, 25], [23, 24], [23, 23]]) { g.fillStyle = '#e8c86a'; g.fillRect(x, y, 1, 1); } g.fillStyle = '#fff0b8'; g.fillRect(21, 27, 1, 2);          // (a chain of office)
  return c;
}
// the gown, from the waist to the floor: wider and swung aside as they turn faster
function gown(g, x, flare, sway) {
  const top = GROUND - 22, N = 22, hem = 10 + flare * 4;
  for (let j = 0; j <= N; j++) {
    const k = j / N, half = Math.round(3.5 + (hem - 3.5) * Math.pow(k, 0.72)), cx = Math.round(x + sway * k * k), y = top + j;
    g.fillStyle = j >= N - 1 ? '#c9a45c' : '#d9c3e6'; g.fillRect(cx - half, y, half * 2 + 1, 1);
    for (const [f, col] of [[-0.62, '#9a7ab4'], [-0.18, '#a98ac2'], [0.34, '#9a7ab4'], [0.72, '#8a68a6']]) { const px = cx + Math.round(f * half); g.fillStyle = col; g.fillRect(px, y, 1, 1); if (j > 4) { g.fillStyle = '#f8ecfc'; g.fillRect(px - 1, y, 1, 1); } }
    g.fillStyle = '#7a5a98'; g.fillRect(cx - half, y, 1, 1); g.fillRect(cx + half, y, 1, 1);
    if (j === N - 4) for (let i = -half + 1; i < half; i += 3) { g.fillStyle = '#e8c86a'; g.fillRect(cx + i, y, 1, 1); }          // (a band of gold stitching above the hem)
  }
}
function arm(g, x0, y0, x1, y1, col, hand) {
  const n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  for (let i = 0; i <= n; i++) { const x = Math.round(x0 + (x1 - x0) * i / n), y = Math.round(y0 + (y1 - y0) * i / n); g.fillStyle = i > n - 2 ? hand : col; g.fillRect(x, y, 2, 2); }
}
// one picture of the pair: th = how far round they are, f = how fast they are turning (0 .. FLARES - 1)
function pose(her, him, th, f) {
  const c = mk(CW, CH), g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  const cs = Math.cos(th), sn = Math.sin(th), R = 9, hx = Math.round(MID - cs * R), lx = Math.round(MID + cs * R), side = lx >= hx ? 1 : -1;
  const put = (img, x, body, y, dir) => { g.save(); g.translate(x, y); g.scale(dir, 1); g.drawImage(img, -body, 0); g.restore(); };
  const him0 = () => put(him, hx, 20, GROUND - 51, side);
  const her0 = () => { gown(g, lx, f / (FLARES - 1), -side * (f / (FLARES - 1)) * 3 * (sn >= 0 ? 1 : -1)); put(her, lx, 18, GROUND - 45, -side); };
  if (sn >= 0) { him0(); her0(); } else { her0(); him0(); }
  if (Math.abs(cs) > 0.4) {          // (arm in arm: his hand at her waist, and their other hands joined and lifted; edge on, they are hidden behind one another)
    const mx = Math.round((hx + lx) / 2);
    arm(g, hx + side * 2, GROUND - 28, lx - side * 4, GROUND - 22, '#5a72a4', '#e8f4f4');
    arm(g, hx + side * 1, GROUND - 30, mx, GROUND - 35, '#7a92c0', '#e8f4f4'); arm(g, lx - side * 2, GROUND - 28, mx + side, GROUND - 35, '#cbb4dc', '#fbeefa');
  }
  const img = g.getImageData(0, 0, CW, CH), p = img.data;          // (they fade away toward the floor, as the dead do)
  for (let y = GROUND - 12; y < CH; y++) for (let x = 0; x < CW; x++) { const i = (y * CW + x) * 4 + 3; p[i] = p[i] * Math.max(0.3, 1 - (y - (GROUND - 12)) / 17); }
  g.putImageData(img, 0, 0); return c;
}
let ART = null;
export function dancerArt() {
  if (ART) return ART; const her = lady(), him = lord(); if (!her || !him) return null;
  ART = []; for (let f = 0; f < FLARES; f++) for (let i = 0; i < TURNS; i++) ART.push(pose(her, him, i / TURNS * TAU, f));
  return ART;
}
const WHITE = new WeakMap();
const white = c => { let w = WHITE.get(c); if (!w) { w = mk(c.width, c.height); const g = w.getContext('2d'); g.drawImage(c, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); WHITE.set(c, w); } return w; };

export class PhantomDancers extends Enemy {
  constructor(g, x, y, o) {
    super(g, x, y + 22, 28, 44, o); this.hp = this.maxHp = 34; this.dmg = 10; this.xp = 24; this.gravity = false; this.kbRes = 0.8; this.name = 'phantom dancers'; this.deathFx = [[0.93, 0.82, 1], [0.45, 0.35, 0.8]];
    const a = rand(TAU); this.aim(Math.cos(a), Math.sin(a)); this.th = rand(TAU); this.flare = 0; this.trail = []; this.born = 0; this.bornAll = 1;
    this.always = true;          // (they go on dancing about the room whether he is looking or not)
  }
  // a couple steps out of the air (ballroom.js, when one that was struck down comes back): fading in over n steps, and neither to be hurt nor hurting till it is there
  appear(n) { this.born = this.bornAll = n; this.harmless = this.invuln = true; this.alpha = 0; const fx = this.g.fx; fx.ring(this.x, this.cy, 46, [0.75, 0.65, 1], 30, 0.1); fx.sparks(this.x, this.cy, 14, [[1, 0.92, 1], [0.6, 0.5, 1]], 2.2); A.sfx('ghost'); }
  seen() { const c = this.g.camera; return Math.abs(this.x - c.x - W / 2) < W / 2 + 70 && Math.abs(this.cy - c.y - H / 2) < H / 2 + 70; }          // (only what can be seen sheds light and motes: there is only so much light to go round)
  // the way they are heading (never so flat or so steep that they only slide to and fro along one line)
  aim(x, y) { const sx = x < 0 ? -1 : 1, sy = y < 0 ? -1 : 1; x = Math.max(0.45, Math.abs(x)); y = Math.max(0.32, Math.abs(y)); const m = Math.hypot(x, y); this.hx = sx * x / m; this.hy = sy * y / m; }
  ai(g) {
    if (this.born > 0) {          // (still taking shape: they turn on the spot)
      this.born--; this.alpha = 1 - this.born / this.bornAll; this.vx = this.vy = 0; this.th += 0.07;
      if (this.born % 3 === 0 && this.seen()) { g.fx.emit({ x: this.x + rand(-18, 18), y: this.y - rand(0, 40), vx: rand(-0.15, 0.15), vy: -rand(0.2, 0.7), life: rand(24, 44), s0: rand(3, 6), s1: 1, c0: [0.9, 0.82, 1], c1: [0.4, 0.4, 0.9], a0: 0.9, a1: 0, kind: 6 }); g.fx.glow(this.x, this.cy, 30, [0.7, 0.6, 1], 0.3 * this.alpha); }
      if (this.born === 0) this.harmless = this.invuln = false;
      return;
    }
    const s = swing(g), want = 0.35 + 1.05 * s;          // (always drifting; the push of the music on top)
    this.pace = this.pace === undefined ? want : this.pace + (want - this.pace) * 0.2; const speed = this.pace;          // (eased, so that nothing - not even the music coming round to its start - can make them start up with a jerk)
    this.vx = this.hx * speed; this.vy = this.hy * speed;
    this.th += 0.018 + speed * 0.028; this.flare += (s - this.flare) * 0.14;
    this.lift = -2.4 * (1 - s);          // (they rise as the push dies)
    if (speed > 0.9 && g.frame % 4 === 0) { this.trail.unshift([this.x, this.y, this.picture()]); this.trail.length = Math.min(this.trail.length, 3); } else if (speed <= 0.9 && g.frame % 6 === 0) this.trail.pop();
    if (!this.seen()) return;
    if (g.frame % 7 === 0) g.fx.emit({ x: this.x + rand(-12, 12), y: this.y - rand(2, 18), vx: rand(-0.1, 0.1), vy: -rand(0.1, 0.35), life: rand(34, 60), s0: rand(3, 5), s1: 1, c0: [0.85, 0.75, 1], c1: [0.4, 0.4, 0.9], a0: 0.7, a1: 0, kind: 6 });
    g.fx.glow(this.x, this.cy, 24, [0.7, 0.6, 1], 0.2); g.fx.light(this.x, this.cy, 52, 0.42, [0.75, 0.66, 1]);
  }
  blocked(x, y) { const room = this.g.room, hw = this.w / 2 - 1; for (let ty = Math.floor((y - this.h + 2) / T); ty <= Math.floor((y - 1) / T); ty++) for (let tx = Math.floor((x - hw) / T); tx <= Math.floor((x + hw) / T); tx++) if (room.solid(tx, ty)) return true; return false; }
  physics() {          // no weight; walls, floors and ceilings turn them away, planks do not
    if (this.flashT > 0) this.flashT--; if (this.hurtT > 0) this.hurtT--;
    if (!this.vx && !this.vy) return; const k = this.slowT > 0 ? 0.6 : 1; let hit = false;
    if (this.blocked(this.x + this.vx * k, this.y)) { this.hx = -this.hx; hit = true; } else this.x += this.vx * k;
    if (this.blocked(this.x, this.y + this.vy * k)) { this.hy = -this.hy; hit = true; } else this.y += this.vy * k;
    if (hit) { const a = Math.atan2(this.hy, this.hx) + rand(-0.4, 0.4), sx = Math.sign(this.hx), sy = Math.sign(this.hy); this.aim(Math.abs(Math.cos(a)) * sx, Math.abs(Math.sin(a)) * sy); this.vx = this.vy = 0; this.g.fx.sparks(this.x, this.cy, 4, [[1, 0.9, 1], [0.6, 0.5, 1]], 1.6); }
  }
  picture() { const turn = Math.floor((((this.th % TAU) + TAU) % TAU) / TAU * TURNS) % TURNS, flare = Math.max(0, Math.min(FLARES - 1, Math.round((this.flare || 0) * (FLARES - 1)))); return flare * TURNS + turn; }
  draw(ctx, cx, cy) {
    const art = dancerArt(); if (!art) return;
    const at = (img, x, y, alpha) => { ctx.save(); ctx.globalAlpha = alpha; ctx.translate(fine(this.g, x - cx), fine(this.g, y - cy + (this.lift || 0))); ctx.drawImage(img, -MID, -GROUND); ctx.restore(); };
    for (let k = this.trail.length - 1; k >= 0; k--) { const [x, y, i] = this.trail[k]; at(art[i], x, y, 0.2 - k * 0.055); }
    const i = this.picture(); at(art[i], this.x, this.y, 0.9 * (this.alpha === undefined ? 1 : this.alpha));
    if (this.flashT > 0) at(white(art[i]), this.x, this.y, 0.75);
  }
}
