// THE RAFT ON THE BLACK WATER (def.ferry: levelgen genRiver).  It stands in for the room's moving platforms (room.movers): it carries whoever stands on it.
//  * It waits at the bank he came by; a moment after he steps aboard it casts off, and the silent ferryman poles it over.  It always comes to the bank he is standing on.
//  * Boughs and fallen trunks stand across the way, to be leapt (the ferryman only bows his head).
//  * Swamp things haul themselves aboard; spiders let themselves down out of the dark.
//  * In the dark behind, smiles come and go (smiles.js): they cannot be struck, and they spit what the wizards and the portraits throw.
//  * Over the side costs blood, and he finds himself on the raft again.
import { BEAST_TYPES } from './beasts.js';
import { Smiles } from './smiles.js';
import { Audio_ as A } from './audio.js';
import { GRAV } from './physics.js';
import { COLORS } from './fx.js';
import { W, H, T, clamp, rand, overlap, approach } from './util.js';

const WAIT = 34;          // steps he must stand on it before it casts off
const FAR_LINE = 20;          // how far above the deck the river's far edge lies
const SPLASH = [[0.55, 0.68, 0.85], [0.18, 0.28, 0.4]];
const hs = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };
const ease = q => { q = clamp(q, 0, 1); return q * q * (3 - 2 * q); };
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const dot = (x, px, py, col) => { x.fillStyle = col; x.fillRect(Math.round(px), Math.round(py), 1, 1); };

// ------------------------------------------------------------------------------------------------ what comes aboard
// Their footing is the raft's deck, not the room's tiles.  Over the side and they are gone.
const deckPhysics = Base => class extends Base {
  physics() {
    const s = this.slab; this.x += s.dx; if (this.flashT > 0) this.flashT--; if (this.hurtT > 0) this.hurtT--;
    if (this.coming) return;
    const sv = this.vx; if (this.slowT > 0) this.vx *= 0.6; this.vy = Math.min(this.vy + GRAV, 6); this.x += this.vx; this.y += this.vy; this.vx = sv;
    this.onGround = false;
    if (Math.abs(this.x - s.x) <= s.w / 2 && this.y >= s.y && this.y - this.vy <= s.y + 4) { this.y = s.y; this.vy = 0; this.onGround = true; }
    if (this.y > s.y + 22) { const g = this.g; A.sfx('splash'); g.fx.burst(this.x, s.y + 8, 12, SPLASH, { speed: 1.8, s0: 7, s1: 1.5, up: -0.8 }); this.die(); }
  }
};
// a swamp thing hauls itself up over the end of the raft
class Climber extends deckPhysics(BEAST_TYPES.swampthing) {
  constructor(g, x, y, o) { super(g, x, y, o); this.slab = o.slab; this.coming = 1; this.harmless = true; }
  ai(g) {
    const s = this.slab;
    if (this.coming) {
      const k = this.coming++ / 60; this.y = s.y + 40 * (1 - ease(k)); this.face(); this.harmless = true;
      if (this.coming % 7 === 0) g.fx.burst(this.x + rand(-10, 10), s.y + 7, 3, SPLASH, { speed: 0.9, s0: 5, s1: 1, up: -0.5 });
      if (k >= 1) { this.coming = 0; this.harmless = false; this.y = s.y; this.cool = 30; }
      return;
    }
    super.ai(g); if (this.state === 'walk') { const d = Math.abs(this.dx()); this.vx = approach(this.vx, d > 26 ? this.dir * 0.42 : 0, 0.06); if (Math.abs(this.x + this.dir * 12 - s.x) > s.w / 2 && Math.sign(this.x - s.x) === this.dir) this.vx = 0; }          // (walking it will not take itself over the side; a blow may)
  }
  draw(ctx, cx, cy) {
    if (!this.coming) { super.draw(ctx, cx, cy); return; }
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, Math.round(this.slab.y - cy) + 6); ctx.clip(); super.draw(ctx, cx, cy); ctx.restore();          // (what is still under water is not seen)
  }
}
// a spider lets itself down on its thread
class Dropper extends deckPhysics(BEAST_TYPES.swampspider) {
  constructor(g, x, y, o) { super(g, x, y, o); this.slab = o.slab; this.coming = 1; this.cool = 40; }
  ai(g) {
    const s = this.slab;
    if (this.coming) { this.coming++; this.y = Math.min(s.y, this.y + 1.15 + Math.sin(this.coming * 0.09) * 0.5); this.face(); if (this.y >= s.y) { this.coming = 0; this.y = s.y; this.cool = 40; this.state = 'patrol'; } return; }
    const d = Math.abs(this.dx()); this.st++; if (this.cool > 0) this.cool--;
    if (this.state === 'patrol') {
      if (Math.abs(this.x - s.x) > s.w / 2 - 12) this.dir = this.x < s.x ? 1 : -1;
      this.vx = approach(this.vx, this.dir * 0.5, 0.05); if (d < 90 && this.cool <= 0 &&Math.abs(g.player.y - this.y) < 40) { this.state = 'crouch'; this.st = 0; this.vx = 0; this.face(); A.sfx('tell'); }
    } else if (this.state === 'crouch') { this.vx = 0; if (this.st > 22) { this.state = 'leap'; this.st = 0; this.vy = -3.1; this.vx = this.dir * 1.7; A.sfx('flap'); } }          // TELL: it squats before it springs (and may spring clean over the side)
    else if (this.onGround && this.st > 6) { this.state = 'patrol'; this.cool = 80 + rand(40); this.vx = 0; }
  }
  draw(ctx, cx, cy) {
    if (this.coming) { const x = Math.round(this.x - cx), y = Math.round(this.y - cy) - 12; ctx.fillStyle = 'rgba(196,204,214,0.5)'; ctx.fillRect(x, 0, 1, Math.max(0, y)); }
    super.draw(ctx, cx, cy);
  }
}
for (const [cls, base] of [[Climber, 'SwampThing'], [Dropper, 'SwampSpider']]) Object.defineProperty(cls, 'name', { value: base });          // (what they are hurt most by goes by the name of their kind: vuln.js)
BEAST_TYPES.raftthing = Climber; BEAST_TYPES.raftspider = Dropper;

// ------------------------------------------------------------------------------------------------ the pictures of what stands across the way
// a gnarled limb reaching over the deck at shin height (box: 9 wide), or the end of a great fallen trunk (box: 18 wide)
const SNAG = { bough: { w: 9, h: 12, lift: 5, ax: 12, ay: 22 }, trunk: { w: 18, h: 19, lift: 4, ax: 12, ay: 22 } };          // (ax, ay: where in its picture the middle of that box lies)
function paintSnag(kind) {
  if (kind === 'bough') {          // the end of the limb at (12, 22), where it must be leapt; from there it runs up and away to the right, to the tree it grew from
    const [c, x] = mk(46, 34), run = [[4, 25, 2.2], [12, 22, 4.6], [20, 19, 3.2], [29, 12, 2.8], [38, 8, 3.4], [45, 3, 3.8]];
    for (let i = 0; i + 1 < run.length; i++) { const [x0, y0, r0] = run[i], [x1, y1, r1] = run[i + 1], n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)); for (let k = 0; k <= n; k++) { const px = x0 + (x1 - x0) * k / n, py = y0 + (y1 - y0) * k / n, r = r0 + (r1 - r0) * k / n; for (let j = -Math.round(r); j <= Math.round(r); j++) dot(x, px, py + j, j <= -Math.round(r) ? '#a8946c' : j === 1 - Math.round(r) ? '#6e5a3e' : j >= Math.round(r) - 1 ? '#100b07' : hs(Math.round(px), Math.round(py + j)) < 0.3 ? '#2c2015' : '#473522'); } }
    for (const [ax, ay, dx, dy, n] of [[11, 18, -0.5, -1, 8], [13, 26, -0.2, 1, 6], [5, 25, -1, 0.2, 5], [27, 12, -0.6, -1, 9], [24, 18, 0.5, 1, 6], [36, 8, 0.3, -1, 7]]) for (let i = 0; i < n; i++) dot(x, ax + dx * i + (i > n / 2 ? 1 : 0), ay + dy * i, i < n / 2 ? '#6e5a3e' : '#8a7656');          // broken twigs
    for (const [mx0, my0] of [[16, 18], [31, 9]]) for (let i = 0; i < 6; i++) { dot(x, mx0 + i, my0 + hs(i, mx0) * 2, '#5a7a4a'); if (hs(i, my0) < 0.5) for (let j = 1; j < 2 + hs(my0, i) * 5; j++) dot(x, mx0 + i, my0 + 4 + j, '#33482f'); }          // moss, hanging
    return c;
  }
  // the trunk: its broken end at (12, 22), where it must be leapt; the length of it runs back up to the right, to the roots that hold it
  const [c, x] = mk(48, 36), mx = 12, my = 22, R = 10;
  for (let i = 0; i <= 32; i++) { const px = mx + i, py = my - i * 0.42, r = R - i * 0.07; for (let j = -Math.round(r); j <= Math.round(r); j++) { const bark = hs(Math.floor((i + j * 0.3) / 4), j); dot(x, px, py + j, j <= 1 - Math.round(r) ? '#9a8660' : j <= 3 - Math.round(r) ? '#5e4c34' : j >= Math.round(r) - 1 ? '#0e0a06' : bark < 0.28 ? '#1e150d' : bark > 0.8 ? '#4c3a26' : '#35271a'); } }          // the bark
  for (let y = -R; y <= R; y++) for (let px = -R; px <= R; px++) { const d = Math.hypot(px * 1.25, y); if (d > R) continue; dot(x, mx + px, my + y, d > R - 2 ? (y < 0 ? '#7a6644' : '#241a10') : Math.floor(d / 2.2 + hs(px, y) * 0.4) % 2 ? '#6e5636' : '#92764c'); }          // the broken end, ringed
  for (let i = -6; i <= 6; i++) dot(x, mx + i * 0.4 + (i % 3 === 0 ? 1 : 0), my + i, '#241a10');          // a split
  for (const [bx, by, n] of [[24, 8, 7], [36, 3, 5]]) for (let i = 0; i < n; i++) { dot(x, bx - i * 0.4, by - i, '#35271a'); dot(x, bx - i * 0.4 + 1, by - i, '#5e4c34'); }          // stumps of limbs
  for (let i = 0; i < 26; i++) { const u = hs(i, 7) * 28; dot(x, mx + u, my - u * 0.42 - R + 1 + hs(i, 8) * 3, '#5a7a4a'); }          // moss
  return c;
}
const SNAG_PICS = {};
const snagPic = kind => SNAG_PICS[kind] || (SNAG_PICS[kind] = paintSnag(kind));

// ------------------------------------------------------------------------------------------------ the raft itself
export class Ferry {
  constructor(g, def, pos) {
    const d = def.ferry; this.g = g; this.d = d; this.def = def; this.t = 0; this.v = 0; this.course = 0; this.stood = 0; this.moored = false; this.next = 0; this.voyage = 0; this.from = 0;
    const back = pos.x > def.w * T / 2;          // (he came by the far bank: the raft waits there)
    this.slab = { d: { light: [0.5, 0.66, 0.92] }, x: back ? d.x1 : d.x0, y: d.y, dx: 0, dy: 0, w: d.w, active: true }; this.list = [this.slab];
    this.face = back ? -1 : 1; this.bow = 0; this.snags = d.snags.map(s => ({ ...s, hit: 0 })); this.smiles = new Smiles(g);
    this.bankL = d.x0 - d.w / 2 - 1; this.bankR = d.x1 + d.w / 2 + 1;
  }
  aboard(p) { const s = this.slab; return p.ride === s || (Math.abs(p.x - s.x) <= s.w / 2 + 6 && p.y <= s.y + 4 && p.y > s.y - 100); }
  // before the hero moves (Game.stepPlay): where the raft goes, and everything that happens on the way
  step(init, g) {
    if (init || !g) return;
    this.t++; const s = this.slab, d = this.d, p = g.player;
    const onL = p.x < this.bankL, onR = p.x > this.bankR, aboard = !p.dead && this.aboard(p);
    if ((onL || onR) && p.onGround) { this.moored = false; this.stood = 0; this.course = onL ? (s.x > d.x0 ? -1 : 0) : (s.x < d.x1 ? 1 : 0); }          // (it comes to him)
    else if (p.ride === s && !this.course && !this.moored) {
      if (++this.stood >= WAIT) { this.course = s.x < (d.x0 + d.x1) / 2 ? 1 : -1; this.face = this.course; this.from = s.x; this.next = 0; this.voyage++; this.smiles.begin(); A.sfx('splash'); }
    }
    // its own way through the water: slow to gather, slow to come in
    const goal = this.course < 0 ? d.x0 : d.x1, left = Math.abs(goal - s.x), top = d.speed * (onL || onR ? 2.2 : 1) * clamp(left / 46 + 0.15, 0.15, 1);
    this.v = approach(this.v, this.course * top, 0.012);
    const x = this.course ? clamp(s.x + this.v, d.x0, d.x1) : s.x; s.dx = x - s.x; s.x = x;
    if (this.course && Math.abs(goal - s.x) < 0.2) { s.x = goal; this.course = 0; this.v = 0; this.stood = 0; this.moored = p.ride === s; this.face = goal === d.x0 ? 1 : -1; }
    const under = this.course && aboard, way = d.x1 - d.x0, along = way ? Math.abs(s.x - this.from) / way : 0;
    // what comes aboard
    if (under) while (this.next < d.boarders.length && along >= d.boarders[this.next].at) this.board(g, d.boarders[this.next++].kind);
    // what stands across the way
    for (const o of this.snags) {
      const k = SNAG[o.kind]; if (o.hit === this.voyage || p.dead || !this.course) continue;
      if (overlap({ x: o.x - k.w / 2, y: s.y - k.lift - k.h, w: k.w, h: k.h }, p.hurtbox) && p.hurt(o.kind === 'trunk' ? 11 : 8, p.x + this.course * 10, { kb: 0.7, unblockable: true })) { o.hit = this.voyage; A.sfx('break'); g.fx.burst(o.x, s.y - 12, 9, [[0.5, 0.4, 0.28], [0.2, 0.15, 0.1]], { speed: 1.8, s0: 6, s1: 1.5 }); }
    }
    const man = this.ferrymanX(); let near = 0; for (const o of this.snags) near = Math.max(near, 1 - Math.abs(o.x - man - this.face * 4) / 34); this.bow += (ease(near * 1.6) - this.bow) * 0.14;
    this.smiles.step(g, under && along > 0.05 && along < 0.94, this.course);
    // what lies on the deck goes with it
    for (const k of g.pickups) if (k.y >= s.y - 44 && k.y <= s.y + 6 && Math.abs(k.x - s.x) <= s.w / 2 + 26) { k.x += s.dx; k.x = clamp(k.x, s.x - s.w / 2 + 6, s.x + s.w / 2 - 6); }
    // over the side
    if (!p.dead && p.y > s.y + 20 && p.x > this.bankL - 4 && p.x < this.bankR + 4) {
      A.sfx('splash'); g.fx.burst(p.x, s.y + 8, 18, SPLASH, { speed: 2.2, s0: 8, s1: 1.5, up: -1 });
      p.hurt(10, p.x, { kb: 0, unblockable: true });
      if (!p.dead) { p.x = s.x; p.y = s.y; p.vx = p.vy = 0; p.dashT = 0; p.flungT = 0; p.diving = false; p.onGround = true; p.ride = s; p.invT = Math.max(p.invT, 90); g.fx.flash([0.4, 0.5, 0.8], 0.25); g.fx.burst(p.x, p.y - 16, 10, COLORS.blue, { speed: 1.5 }); }
    }
  }
  board(g, kind) {
    const s = this.slab, ahead = this.course || 1;
    if (kind === 'thing') {
      const side = (g.player.x - s.x) * ahead > 22 ? -ahead : ahead, e = g.spawnEnemy('raftthing', 0, 0, { slab: s });          // (over the bow, unless he is standing there: the ferryman has the stern)
      e.x = s.x + side * (s.w / 2 - 9); e.y = s.y + 40; A.sfx('splash');
    } else {
      const e = g.spawnEnemy('raftspider', 0, 0, { slab: s }), at = clamp(g.player.x - s.x + (Math.random() < 0.5 ? -1 : 1) * rand(18, 34), -s.w / 2 + 12, s.w / 2 - 12);
      e.x = s.x + at; e.y = s.y - 168;
    }
  }
  // a falling (or standing) hero touches the deck: he stands on it, and rides it
  land(p) {
    const s = this.slab; if (p.dead) { p.ride = null; return; }
    if (p.vy >= 0 && Math.abs(p.x - s.x) <= s.w / 2 + 2 && p.y >= s.y - 1 && p.y <= s.y + Math.max(6, p.vy + 2) && p.y - p.vy <= s.y + 3) { p.y = s.y; p.vy = 0; p.onGround = true; p.ride = s; } else p.ride = null;
  }
  ferrymanX() { return this.slab.x - this.face * (this.slab.w / 2 - 13); }          // (he stands at the stern)

  // behind everything that moves: the river's far water, the smiles over it, the raft and the man who poles it
  draw(ctx, cx, cy) {
    const s = this.slab, floor = Math.round(s.y - cy), far = floor - FAR_LINE, t = this.t;
    ctx.fillStyle = 'rgba(2,3,10,0.3)'; ctx.fillRect(0, 0, W, far);
    const water = ctx.createLinearGradient(0, far, 0, H); water.addColorStop(0, '#0a101c'); water.addColorStop(1, '#010208'); ctx.fillStyle = water; ctx.fillRect(0, far, W, H - far);
    ctx.fillStyle = 'rgba(120,150,190,0.16)'; ctx.fillRect(0, far, W, 1);
    for (let i = 0; i < 96; i++) { const y = far + Math.floor(Math.pow(hs(i, 1), 1.3) * (H - far)), depth = (y - far) / Math.max(1, H - far), len = 2 + Math.floor(hs(i, 3) * 10); ctx.fillStyle = `rgba(110,140,180,${(0.07 + 0.18 * hs(i, 4)).toFixed(3)})`; ctx.fillRect(((hs(i, 2) * 420 - cx * (0.35 + depth * 0.65) - t * (0.08 + depth * 0.25)) % 420 + 420) % 420 - 18, y, len, 1); }
    this.smiles.draw(ctx, cx, cy, t);
    for (const o of this.snags) {          // the drowned tree each one grows from, standing behind
      const x = Math.round(o.x - cx); if (x < -30 || x > W + 30) continue;
      const tx = x + (o.kind === 'bough' ? 32 : 33), tall = o.kind === 'bough' ? 52 : 30;
      for (let y = floor - tall; y < floor + 8; y++) { const lean = Math.round((floor - y) * 0.1), half = 4 + (y > floor - 7 ? Math.round((y - floor + 7) * 0.4) : 0); ctx.fillStyle = '#17110c'; ctx.fillRect(tx + lean - half, y, half * 2, 1); ctx.fillStyle = '#4a3c2a'; ctx.fillRect(tx + lean - half, y, 1, 1); ctx.fillStyle = '#2a2016'; ctx.fillRect(tx + lean - half + 1, y, 2, 1); }
      ctx.fillStyle = '#2a2016'; for (let i = 0; i < 13; i++) { ctx.fillRect(tx + Math.round(tall * 0.1) + i, floor - tall - Math.round(i * 0.8), 2, 2); ctx.fillRect(tx + Math.round(tall * 0.1) - i, floor - tall + 3 - Math.round(i * 0.45), 2, 2); }
    }
    this.raft(ctx, Math.round(s.x - cx - s.w / 2), floor, s.w);
    this.ferryman(ctx, Math.round(this.ferrymanX() - cx), floor); this.g.fx.light(this.ferrymanX(), s.y - 26, 30, 0.45, [0.55, 0.68, 0.95]);
  }
  raft(ctx, left, y, w) {
    const t = this.t;
    for (let i = 0; i < w; i++) {
      const log = Math.floor(i / 21), sag = Math.round(hs(log, 5));
      ctx.fillStyle = '#7d6648'; ctx.fillRect(left + i, y + sag, 1, 1);
      for (let j = 1 + sag; j < 7 + sag; j++) { const k = j - sag; ctx.fillStyle = k < 3 ? (hs(i, j) < 0.2 ? '#46341f' : '#5c4830') : k < 6 ? (hs(i * 3, j) < 0.25 ? '#2a1e14' : '#3d2d1e') : '#171009'; ctx.fillRect(left + i, y + j, 1, 1); }
      if (i % 21 === 0) { ctx.fillStyle = '#0c0806'; ctx.fillRect(left + i, y + sag, 1, 7); }
    }
    for (const at of [8, w >> 1, w - 10]) { ctx.fillStyle = '#8a7a52'; ctx.fillRect(left + at, y - 1, 1, 9); ctx.fillStyle = '#5b4e34'; ctx.fillRect(left + at + 1, y - 1, 1, 9); }          // the ropes that bind it
    const lap = Math.round(Math.sin(t * 0.07));
    ctx.fillStyle = 'rgba(6,10,20,0.65)'; ctx.fillRect(left - 4, y + 5 + lap, w + 8, 4);
    ctx.fillStyle = 'rgba(130,170,210,0.35)'; ctx.fillRect(left - 6, y + 5 + lap, w + 12, 1);
    if (this.course) { const stern = this.course > 0 ? left : left + w; ctx.fillRect(stern - (this.course > 0 ? 30 : 0), y + 8 + lap, 30, 1); ctx.fillRect(stern - (this.course > 0 ? 50 : -28), y + 11, 22, 1); }          // its wake
  }
  // as tall as the hero: hooded, ragged, his back to whoever rides; he never turns round
  ferryman(ctx, X, floor) {
    const tall = 45 - Math.round(this.bow * 13), top = floor - tall, dip = this.course ? Math.sin(this.t * 0.045) : 0, f = this.face;
    for (let y = 0; y < tall; y++) {
      const half = y < 10 ? 1 + y * 0.58 : y < 13 ? 7 : 5.6 + (y - 13) * 0.12 + Math.sin(y * 0.8) * 0.5, lean = (tall - y) * (0.05 + 0.02 * dip + this.bow * 0.28);
      for (let i = -Math.round(half); i <= Math.round(half); i++) { if (y > tall - 11 && hs(i + 20, Math.floor(y / 3)) < (y - tall + 11) * 0.035) continue; const lit = i >= Math.round(half) - 1, edge = i <= -Math.round(half) + 1; dot(ctx, X + f * (i + lean), top + y, lit ? '#6f87b0' : edge ? '#384662' : Math.abs(i - 1) < 1 && y > 12 ? '#2c3246' : Math.abs(i + 3) < 1 && y > 18 ? '#10121c' : hs(i * 2, y) < 0.2 ? '#11131d' : '#1d2133'); }
    }
    for (let y = 3; y < 9; y++) for (let i = 0; i < 4; i++) dot(ctx, X + f * (i + this.bow * 11 + dip), top + y, '#010103');          // the hood is empty of light
    ctx.fillStyle = '#3a4560'; for (let i = -5; i <= 4; i++) ctx.fillRect(Math.round(X + f * (i + this.bow * 8)), top + 10 + Math.abs(i >> 2), 1, 1);          // the edge of the hood, over his shoulders
    for (let i = 0; i < 64; i++) { const px = X + f * (18 - i * (0.5 + 0.12 * dip)), py = floor - 47 + i + Math.round(this.bow * 6 * (1 - i / 64)); dot(ctx, px, py, '#8a7048'); dot(ctx, px + 1, py, '#3c2e1c'); }          // the pole, down into the water behind him
    for (let i = 0; i < 3; i++) dot(ctx, X + f * (7 - i), floor - tall + 20 + i * 0.4, '#a8a6b2');          // his hands on it
  }
  // in front of the hero: the limbs that reach over the deck
  drawFront(ctx, cx, cy) {
    const floor = Math.round(this.slab.y - cy);
    for (const o of this.snags) {
      const x = Math.round(o.x - cx); if (x < -30 || x > W + 30) continue;
      const k = SNAG[o.kind], pic = snagPic(o.kind); ctx.drawImage(pic, x - k.ax, floor - k.lift - Math.round(k.h / 2) - k.ay);
      this.g.fx.light(o.x, this.slab.y - 14, 26, 0.45, [0.6, 0.72, 0.9]);          // (a little cold light on each, so that it can be seen coming)
    }
  }
}
