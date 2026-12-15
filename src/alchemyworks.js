// What the Brazen Hierophant's alchemy does to a man.  Each is a thing in the game's list of shots (so a boss's death, or leaving the room, clears it); what is seen of it is mostly the three.js layer (alchemy.js).
//   NigredoBank    the black smoke his staff sweeps out along the floor: it can be jumped
//   Flask          a thrown flask of quicksilver (the sword or the Lacuna Shard can turn it aside)
//   Quicksilver    the vapour that hangs where a flask broke: get out of it
//   RedStone       the stone in his staff, broken loose: it follows, and the sword can cut it down
import { Projectile } from './projectiles.js';
import { Audio_ as A } from './audio.js';
import { COLORS } from './fx.js';
import { rand, clamp } from './util.js';

const NOWHERE = { x: -999, y: -999, w: 0, h: 0 };
const SILVER = [[1, 1, 1], [0.55, 0.65, 0.85]], BLOOD = [[1, 0.65, 0.35], [0.85, 0.05, 0.08]], VIOLET = [[0.75, 0.3, 0.8], [0.25, 0.04, 0.3]];

export class NigredoBank {
  // x: where the staff ends; floor; dir: which way it rolls
  constructor(x, floor, dir, dmg = 14, len = 124) {
    this.x = x; this.y = floor; this.dir = dir; this.len = len; this.dmg = dmg; this.t = 0; this.dead = false; this.owner = 'enemy'; this.pierce = true; this.reflected = true; this.destructible = false;
    this.h = null; this.GROW = 14; this.HOT = 28; this.LIVE = 52;          // (it hurts only while it rolls - no longer than a jump lasts - and then hangs thinning)
  }
  get reach() { return this.len * Math.min(1, this.t / this.GROW); }
  get box() { if (this.t < 3 || this.t > this.HOT) return NOWHERE; const w = this.reach; return { x: this.dir > 0 ? this.x : this.x - w, y: this.y - 24, w, h: 24 }; }          // (and what hurts is lower than what is seen)
  update(g) {
    this.t++;
    if (!this.h) this.h = g.fx.alchemy.cloud({ type: 0, x: this.x + this.dir * this.len / 2, y: this.y + 2, w: this.len + 20, h: 56, dir: this.dir, grow: 0, rise: 0.3, fall: 0.045, owner: this, hero: g.player });
    this.h.grow = Math.min(1.08, this.t / this.GROW); this.h.alpha = this.t > this.HOT ? Math.max(0.2, 1 - (this.t - this.HOT) / 22) : 1;
    const w = this.reach, x = this.x + this.dir * w;
    if (this.t < this.GROW) { g.fx.sparks(x, this.y - rand(2, 26), 2, VIOLET, 1.6, { gy: -0.02, kind: 0, size: 6 }); }          // (kind 0: round and soft - the plain spark is a square)
    if (this.t % 3 === 0 && this.t < this.LIVE) g.fx.emit({ x: this.x + this.dir * rand(6, Math.max(7, w)), y: this.y - rand(4, 30), vx: this.dir * rand(0.1, 0.5), vy: -rand(0.2, 0.7), life: rand(22, 40), s0: 5, s1: 1, c0: [0.9, 0.25, 0.3], c1: [0.35, 0.03, 0.35], a0: 0.8, a1: 0, kind: 0 });
    g.fx.light(this.x + this.dir * w * 0.6, this.y - 16, 60, 0.45, [0.7, 0.25, 0.8]);
    if (this.t > this.LIVE) this.dead = true;          // (the handle fades by itself)
  }
  draw() {}
}

// a little round flask with a long neck, silver inside
let FLASK_ART = null;
function flaskArt() {
  if (FLASK_ART) return FLASK_ART;
  const rows = ['...kk....', '...cc....', '...gw....', '...gg....', '..kggk...', '.kgwggk..', 'kgwsssgk.', 'ksssssSk.', 'ksSsssSk.', '.kSSSSk..', '..kkkk...'];
  const col = { k: '#0d0a14', c: '#8a5a2a', g: '#8fb0c0', w: '#f4fbff', s: '#c9d4e6', S: '#6c7894' };
  const c = document.createElement('canvas'); c.width = 9; c.height = rows.length; const x = c.getContext('2d');
  rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (col[r[i]]) { x.fillStyle = col[r[i]]; x.fillRect(i, j, 1, 1); } });
  return (FLASK_ART = c);
}

export class Flask {
  // thrown from (x, y) to break at (tx, floor)
  constructor(x, y, tx, floor, dmg = 9) {
    const T = 52, g = 0.17;
    this.x = x; this.y = y; this.floor = floor; this.grav = g; this.vx = (tx - x) / T; this.vy = (floor - 5 - y - g * T * (T + 1) / 2) / T;
    this.dmg = dmg; this.w = 9; this.h = 9; this.t = 0; this.dead = false; this.owner = 'enemy'; this.rot = 0; this.life = 200; this.pierce = false; this.reflected = false; this.destructible = false; this.k = { hitFx: SILVER };
  }
  get box() { return { x: this.x - 4, y: this.y - 4, w: 9, h: 9 }; }
  update(g) {
    this.t++; this.vy += this.grav; this.x += this.vx; this.y += this.vy; this.rot += 0.2 * Math.sign(this.vx || 1);
    if (this.t % 2 === 0) g.fx.emit({ x: this.x + rand(-2, 2), y: this.y + rand(-2, 2), vx: 0, vy: rand(0, 0.3), life: rand(12, 22), s0: 4, s1: 1, c0: SILVER[0], c1: SILVER[1], a0: 0.8, a1: 0, kind: 6 });
    g.fx.glow(this.x, this.y, 9, [0.7, 0.82, 1], 0.5); g.fx.light(this.x, this.y, 36, 0.5, [0.7, 0.8, 1]);
    if (this.y >= this.floor - 5 && this.vy > 0) { this.y = this.floor - 5; this.explode(g); return; }
    const r = g.room; if (r.solid(Math.floor(this.x / 16), Math.floor(this.y / 16)) || --this.life <= 0) this.explode(g);
  }
  explode(g) {
    if (this.dead) return; this.dead = true;
    A.sfx('shatter'); g.fx.sparks(this.x, this.y, 18, SILVER, 3.2, { gy: 0.14, kind: 0, size: 6 }); g.fx.ring(this.x, this.y, 22, [0.8, 0.88, 1], 14, 0.2);
    if (!this.reflected) g.addProjectile(new Quicksilver(this.x, this.floor));          // (a flask turned aside breaks harmlessly)
  }
  draw(ctx, cx, cy) { ctx.save(); ctx.translate(Math.round(this.x - cx), Math.round(this.y - cy)); ctx.rotate(this.rot); ctx.drawImage(flaskArt(), -4, -6); ctx.restore(); }
}

export class Quicksilver {
  get still() { return true; }          // (it stands where it was put: not hurried on the harder levels - game.js)
  constructor(x, floor, dmg = 8) {
    this.x = x; this.y = floor; this.dmg = dmg; this.t = 0; this.dead = false; this.owner = 'enemy'; this.pierce = true; this.reflected = true; this.destructible = false; this.h = null; this.FORM = 22; this.LIFE = 330;
  }
  get box() { return this.t > this.FORM && this.t < this.LIFE ? { x: this.x - 30, y: this.y - 28, w: 60, h: 28 } : NOWHERE; }
  update(g) {
    this.t++;
    if (!this.h) this.h = g.fx.alchemy.cloud({ type: 1, x: this.x, y: this.y + 1, w: 86, h: 50, grow: 0, rise: 0.12, fall: 0.025, owner: this, hero: g.player });
    this.h.grow = Math.min(1, this.t / this.FORM);
    if (this.t % 6 === 0) g.fx.emit({ x: this.x + rand(-28, 28), y: this.y - rand(0, 18), vx: rand(-0.12, 0.12), vy: -rand(0.1, 0.45), life: rand(30, 55), s0: 3.5, s1: 1, c0: SILVER[0], c1: SILVER[1], a0: 0.85, a1: 0, kind: 6 });
    g.fx.light(this.x, this.y - 14, 55, 0.4, [0.7, 0.8, 1]);
    if (this.t >= this.LIFE) this.dead = true;
  }
  draw() {}
}

export class RedStone extends Projectile {
  // caster: the Hierophant (it is born over his staff)
  constructor(caster, dmg = 13) {
    super(caster.x + caster.dir * 28, caster.y - 90, 0, 0, 'wisp', { dmg, life: 480 });
    this.caster = caster; this.destructible = true; this.w = 14; this.h = 16; this.spd = 0.5; this.BORN = 34; this.hs = null; this.k = { hitFx: BLOOD };
  }
  get box() { return this.t < this.BORN ? NOWHERE : { x: this.x - 7, y: this.y - 8, w: 14, h: 16 }; }
  update(g) {
    this.t++;
    if (!this.hs) this.hs = g.fx.alchemy.stone({ x: this.x, y: this.y, scale: 0.2, owner: this, fall: 0.14 });
    const p = g.player;
    if (this.t < this.BORN) { const c = this.caster; this.x += (c.x + c.dir * 28 - this.x) * 0.2; this.y += (c.y - 92 - this.y) * 0.2; this.vx = Math.sign(p.x - this.x) || 1; this.vy = 0; }
    else {
      if (this.t === this.BORN) { A.sfx('cast'); g.fx.ring(this.x, this.y, 20, [1, 0.3, 0.2], 14, 0.2); }
      const want = Math.atan2(p.y - 20 - this.y, p.x - this.x), cur = Math.atan2(this.vy, this.vx); let da = want - cur; da = Math.atan2(Math.sin(da), Math.cos(da));
      const a = cur + clamp(da, -0.045, 0.045); this.spd = Math.min(1.75, this.spd + 0.016); this.vx = Math.cos(a) * this.spd; this.vy = Math.sin(a) * this.spd; this.x += this.vx; this.y += this.vy;
      const floor = g.room.ph - 38; if (this.y > floor) this.y = floor;
      if (--this.life <= 0 || g.room.solid(Math.floor(this.x / 16), Math.floor(this.y / 16))) { this.explode(g); return; }
    }
    this.hs.x = this.x; this.hs.y = this.y; this.hs.scale = Math.min(1, 0.2 + this.t / this.BORN);
    g.fx.light(this.x, this.y, 62, 0.75, [1, 0.25, 0.2]);
    if (this.t % 2 === 0) g.fx.emit({ x: this.x - this.vx * 3 + rand(-3, 3), y: this.y + rand(-4, 4), vx: rand(-0.15, 0.15), vy: -rand(0.05, 0.4), life: rand(18, 32), s0: 4, s1: 1, c0: BLOOD[0], c1: BLOOD[1], a0: 0.9, a1: 0, kind: 6 });
  }
  explode(g) {
    if (this.dead) return; this.dead = true;
    A.sfx('shatter'); g.fx.burst(this.x, this.y, 10, BLOOD, { speed: 2, s0: 11, s1: 2 }); g.fx.sparks(this.x, this.y, 16, BLOOD, 3.4, { gy: 0.12 }); g.fx.ring(this.x, this.y, 22, [1, 0.3, 0.25], 14, 0.22);
  }
  draw() {}
}
