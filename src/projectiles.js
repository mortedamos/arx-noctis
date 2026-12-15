// Projectiles & ground hazards.
import { drawSheet } from './assets.js';
import { Audio_ as A } from './audio.js';
import { COLORS } from './fx.js';
import { T, rand, TAU, clamp, approach } from './util.js';
import { TILE } from './world.js';
import { TUNE } from './enchant.js';

const KINDS = {
  bone: { sheet: 'bone', n: 4, w: 8, h: 8, grav: 0.12, spin: 0.3, glow: null, hitFx: COLORS.white, dmg: 7 },
  orb: { sheet: 'orb_dark', n: 2, w: 9, h: 9, grav: 0, glow: [0.7, 0.3, 1], hitFx: COLORS.purple, dmg: 8, fxTrail: COLORS.purple },
  feather: { sheet: 'feather_p', n: 1, w: 12, h: 6, grav: 0, aim: true, glow: [0.7, 0.85, 1], hitFx: COLORS.white, dmg: 10, fxTrail: COLORS.white },
  gear: { sheet: 'gear', n: 4, w: 10, h: 10, grav: 0.16, bounce: 0.75, spin: 0.25, glow: [1, 0.75, 0.3], hitFx: COLORS.gold, dmg: 12, bounces: 4 },
  fire: { sheet: 'fireball', n: 3, w: 12, h: 12, grav: 0, glow: [1, 0.5, 0.15], hitFx: COLORS.fire, dmg: 10, flipDir: true, orb: true },
  skull: { sheet: 'fireskull', n: 8, w: 14, h: 14, grav: 0, glow: [0.4, 0.9, 1], hitFx: COLORS.blue, dmg: 12, scale: 0.38, fxTrail: COLORS.blue, spinFrames: true },
  spore: { sheet: 'orb_dark', n: 2, w: 10, h: 10, grav: 0, glow: [0.4, 1, 0.4], hitFx: COLORS.green, dmg: 9, scale: 1.5, fxTrail: COLORS.green },
  tide: { sheet: 'orb_dark', n: 2, w: 10, h: 10, grav: 0, glow: [0.4, 0.8, 1], hitFx: COLORS.blue, dmg: 9, scale: 1.5, fxTrail: COLORS.blue },
  blood: { sheet: 'orb_dark', n: 2, w: 9, h: 9, grav: 0, glow: [1, 0.1, 0.2], hitFx: COLORS.red, dmg: 9, scale: 1.3, fxTrail: COLORS.red },
  page: { sheet: 'feather_p', n: 1, w: 12, h: 6, grav: 0, aim: true, glow: [1, 0.9, 0.6], hitFx: COLORS.white, dmg: 9, fxTrail: COLORS.gold },          // (a page torn from a haunted book)
  ink: { sheet: 'orb_dark', n: 2, w: 9, h: 9, grav: 0, glow: [0.95, 0.75, 0.3], hitFx: COLORS.gold, dmg: 9, scale: 1.3, fxTrail: COLORS.gold },
  wisp: { sheet: 'orb_dark', n: 1, w: 12, h: 12, grav: 0, glow: [0.4, 0.7, 1], hitFx: COLORS.blue, dmg: 8, orb: true },                                  // (a haunted portrait's blue fire - see HomingWisp)
  shard: { sheet: 'feather_p', n: 1, w: 10, h: 7, grav: 0, aim: true, glow: [0.6, 0.85, 1], hitFx: COLORS.ice, dmg: 7 },
  ember: { sheet: 'fireball', n: 3, w: 8, h: 8, grav: 0.04, glow: [1, 0.4, 0.1], hitFx: COLORS.fire, dmg: 7, scale: 0.6, orb: true },          // (orb: burning light + flame particles in the effects layer, not the fireball sprite)
};

export class Projectile {
  constructor(x, y, vx, vy, kind, o = {}) {
    const K = KINDS[kind]; this.k = K; this.kind = kind; this.x = x; this.y = y; this.vx = vx; this.vy = vy; this.owner = 'enemy'; this.dmg = o.dmg || K.dmg; this.w = K.w; this.h = K.h;
    this.life = o.life || 300; this.t = 0; this.dead = false; this.bounces = K.bounces || 0; this.rot = 0; this.pierce = !!o.pierce; this.hitSet = new Set(); this.fireTiles = false;
    this.grav = o.grav !== undefined ? o.grav : K.grav; this.scale = o.scale || K.scale || 1; this.dir = vx >= 0 ? 1 : -1; Object.assign(this, o.extra || {});
  }
  get box() { return { x: this.x - this.w / 2, y: this.y - this.h / 2, w: this.w, h: this.h }; }
  update(g) {
    this.t++; this.vy += this.grav; this.x += this.vx; this.y += this.vy; if (this.k.aim) this.rot = Math.atan2(this.vy, this.vx); else if (this.k.spin) this.rot += this.k.spin * Math.sign(this.vx || 1);
    this.dir = this.vx >= 0 ? 1 : -1;
    if (--this.life <= 0) this.dead = true;
    const tx = Math.floor(this.x / T), ty = Math.floor(this.y / T), v = g.room.get(tx, ty);
    if (g.room.solid(tx, ty)) {
      if (this.fireTiles && v === TILE.BARRICADE) g.burnBarricade(tx, ty);
      if (this.fireTiles && v === TILE.ICE) g.meltIce(tx, ty);
      if (this.bounces > 0 && this.k.bounce) { this.bounces--; this.y -= this.vy; this.vy = -Math.abs(this.vy) * this.k.bounce; this.x -= this.vx; A.sfx('gear'); if (this.bounces === 0) this.dead = true; }
      else { this.explode(g); return; }
    }
    if (this.k.orb) g.fx.fireOrb(this.x, this.y, this.vx, this.vy, this.scale * (this.k.scale ? 1.4 : 1));
    else if (this.k.glow) g.fx.glow(this.x, this.y, 16 * this.scale + 6, this.k.glow, 0.35);
    if (this.k.fxTrail && this.t % 2 === 0) g.fx.emit({ x: this.x + rand(-2, 2), y: this.y + rand(-2, 2), vx: -this.vx * 0.1, vy: rand(-0.2, 0.2), life: rand(10, 20), s0: 8 * this.scale + 4, s1: 1, c0: this.k.fxTrail[0], c1: this.k.fxTrail[1], a0: 0.8, a1: 0, kind: 2 });
  }
  explode(g) { this.dead = true; g.fx.burst(this.x, this.y, 8, this.k.hitFx, { speed: 1.8, s0: 12, s1: 2 }); g.fx.sparks(this.x, this.y, 5, this.k.hitFx, 2); if (this.k.glow) g.fx.glow(this.x, this.y, 30, this.k.glow, 0.6, 6); }
  draw(ctx, cx, cy) {
    if (this.k.orb) return;                                                  // a burning ball is drawn by the effects layer (fx.fireOrb)
    const f = this.k.spinFrames ? Math.floor(this.t / 4) : this.k.n > 1 ? Math.floor(this.t / 4) : 0;
    drawSheet(ctx, this.k.sheet, f, this.x - cx, this.y - cy, { dir: this.k.flipDir ? this.dir : 1, scale: this.scale, rot: this.k.aim || this.k.spin ? this.rot : 0, ay: 0.5 });
  }
}

const TONES = { blue: { glow: [0.4, 0.7, 1], c0: [0.5, 0.8, 1], c1: [0.2, 0.4, 1] }, fire: { glow: [1, 0.55, 0.2], c0: [1, 0.8, 0.35], c1: [0.95, 0.25, 0.05] }, purple: { glow: [0.7, 0.4, 1], c0: [0.85, 0.6, 1], c1: [0.4, 0.15, 0.8] } };
// a wisp of blue fire that follows the hero for a while (a haunted portrait lets them go).  It turns at a limited rate, so it can be dodged; the sword can cut it down.
export class HomingWisp extends Projectile {
  constructor(x, y, vx, vy, dmg = 8, tone = 'blue') { super(x, y, vx, vy, 'wisp', { dmg, life: 330 }); this.tone = tone; this.TN = TONES[tone] || TONES.blue; this.destructible = true; this.w = 12; this.h = 12; this.spd = Math.hypot(vx, vy) || 1; this.ph = rand(TAU); }
  update(g) {
    this.t++; if (--this.life <= 0) { this.explode(g); return; }
    const p = g.player, want = Math.atan2(p.y - 20 - this.y, p.x - this.x), cur = Math.atan2(this.vy, this.vx);
    let da = want - cur; da = Math.atan2(Math.sin(da), Math.cos(da)); const a = cur + clamp(da, -0.06, 0.06) + Math.sin(this.t * 0.12 + this.ph) * 0.035;       // a little waver, like a flame
    this.spd = Math.min(1.5, this.spd + 0.012); this.vx = Math.cos(a) * this.spd; this.vy = Math.sin(a) * this.spd; this.x += this.vx; this.y += this.vy; this.dir = this.vx >= 0 ? 1 : -1;
    if (g.room.solid(Math.floor(this.x / T), Math.floor(this.y / T))) { this.explode(g); return; }
    const T_ = this.TN; g.fx.fire(this.x, this.y + 4, { scale: 0.5, color: this.tone, n: 1 }); g.fx.glow(this.x, this.y, 10, T_.glow, 0.5); g.fx.light(this.x, this.y, 40, 0.55, T_.glow);
    if (this.t % 3 === 0) g.fx.emit({ x: this.x - this.vx * 2 + rand(-2, 2), y: this.y + rand(-2, 2), vx: rand(-0.1, 0.1), vy: -rand(0.1, 0.4), life: rand(16, 28), s0: 6, s1: 1, c0: T_.c0, c1: T_.c1, a0: 0.8, a1: 0, kind: 6 });
  }
  explode(g) { this.dead = true; g.fx.burst(this.x, this.y, 8, COLORS[this.tone] || COLORS.blue, { speed: 1.6, s0: 9, s1: 2 }); g.fx.sparks(this.x, this.y, 6, [[1, 1, 1], this.TN.c0], 2.2); g.fx.ring(this.x, this.y, 12, this.TN.glow, 12, 0.25); A.sfx('hit'); }
  draw() {}                                                                                                                                       // (all of it is in the effects layer)
}

// a shard of magical ice, flung by a haunted book: it flies straight and fast, leaving a cold glitter
export class IceShard extends Projectile {
  constructor(x, y, vx, vy, dmg = 7) { super(x, y, vx, vy, 'shard', { dmg, life: 220 }); this.w = 10; this.h = 7; this.rot = Math.atan2(vy, vx); }
  update(g) { super.update(g); if (this.t % 2 === 0) g.fx.emit({ x: this.x + rand(-2, 2), y: this.y + rand(-2, 2), vx: rand(-0.1, 0.1), vy: rand(0.05, 0.3), life: rand(14, 26), s0: 3, s1: 0.5, c0: [0.85, 0.97, 1], c1: [0.4, 0.7, 1], a0: 1, a1: 0, kind: 6 }); }
  draw(ctx, cx, cy) {
    ctx.save(); ctx.translate(Math.round(this.x - cx), Math.round(this.y - cy)); ctx.rotate(this.rot);
    ctx.fillStyle = '#7fb8ff'; ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-5, -3.2); ctx.lineTo(-3, 0); ctx.lineTo(-5, 3.2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#dff4ff'; ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-3, -1.4); ctx.lineTo(-2, 0); ctx.closePath(); ctx.fill(); ctx.restore();
  }
}

// a bolt of lightning called down on a spot: the floor is marked, a moment later the sky strikes it
export class SkyBolt {
  get still() { return true; }          // (it stands where it was put: not hurried on the harder levels - game.js)
  constructor(x, y, o = {}) { this.x = x; this.y = y; this.warn = o.warn || 42; this.active = 12; this.dmg = o.dmg || 9; this.w = 22; this.h = 180; this.t = 0; this.dead = false; this.owner = 'enemy'; this.vx = 0; this.vy = 0; this.pierce = true; this.reflected = true; this.fired = false; this.destructible = false; }
  get box() { return this.t >= this.warn && this.t < this.warn + this.active ? { x: this.x - this.w / 2, y: this.y - this.h, w: this.w, h: this.h } : { x: -999, y: -999, w: 0, h: 0 }; }
  update(g) {
    this.t++; const col = [0.7, 0.85, 1];
    if (this.t < this.warn) { const k = this.t / this.warn; g.fx.glow(this.x, this.y - 2, 12 + k * 14, col, 0.25 + k * 0.5); if (this.t % 6 === 0) g.fx.ring(this.x, this.y - 2, 14 + k * 10, col, 12, 0.3, 3); }
    else if (this.t < this.warn + this.active) { if (!this.fired) { this.fired = true; g.fx.bolt(this.x + rand(-6, 6), g.camera.y - 20, this.x, this.y - 2, { width: 18, life: 22, segs: 18 }); g.fx.flash([0.7, 0.8, 1], 0.3); A.sfx('crack'); g.shake(2, 8); } g.fx.light(this.x, this.y - 40, 90, 1, col); }
    else this.dead = true;
  }
  draw() {}
}

export class Fireball extends Projectile {
  constructor(x, y, dir, dmg, owner = 'player') {
    super(x, y, dir * 3.3, 0, 'fire', { dmg, life: 120, extra: { owner } }); this.fireTiles = true; this.w = 14; this.h = 12; this.scale = 1;
  }
  explode(g) { super.explode(g); A.sfx('hit'); g.fx.ring(this.x, this.y, 16, [1, 0.6, 0.2], 14, 0.3); }
}

// the small fireball a Flame-enchanted sword flings with every slash: weak and short-ranged (does NOT burn barricades)
export class SwordFire extends Fireball {
  constructor(x, y, dir, dmg) { super(x, y, dir, dmg, 'player'); this.life = TUNE.fireballLife; this.fireTiles = false; this.scale = 0.75; this.w = 12; this.h = 10; }
}

// A GEAR SHAKEN LOOSE FROM THE CEILING (the Boiler Golem's slam).  It rattles in the roof (dust trickles down, and a ring on the floor shows where it will land), drops, hits the floor with a bounce, then ROLLS away in a random direction, throwing sparks,
// until it runs into a wall (where it breaks) or its time is up.  It hurts whatever it touches and keeps going: jump it, or dash through it.  (It has no vx / vy on purpose: the Mirror Shard cannot turn it.)
export class RollingGear {
  constructor(x, y, o = {}) {
    this.x = x; this.y = y; this.fall = 0; this.roll = 0; this.owner = 'enemy'; this.kind = 'gear'; this.k = { glow: [1, 0.75, 0.3] }; this.dmg = o.dmg || 11; this.size = o.size || 22; this.w = this.size - 6; this.h = this.size - 6;
    this.delay = o.delay || 0; this.life = (o.life || 330) + this.delay; this.t = 0; this.dead = false; this.pierce = true; this.rot = rand(TAU); this.rollDir = o.dir || (Math.random() < 0.5 ? -1 : 1); this.speed = o.speed || rand(1.5, 2.4); this.grounded = false; this.bounced = 0; this.floorY = o.floorY;
  }
  get box() { const r = this.size / 2; return this.delay > 0 ? { x: -9999, y: -9999, w: 1, h: 1 } : { x: this.x - this.w / 2, y: this.y - this.h / 2 + 1, w: this.w, h: this.h }; }
  update(g) {
    const room = g.room, r = this.size / 2; this.t++;
    if (--this.life <= 0) { this.explode(g); return; }
    if (this.delay > 0) {                                                                                         // still in the roof: it rattles and the dust comes down
      this.delay--; if (this.t % 2 === 0) g.fx.emit({ x: this.x + rand(-8, 8), y: this.y + rand(-2, 4), vx: rand(-0.2, 0.2), vy: rand(0.4, 1.2), life: rand(24, 40), s0: 3, s1: 7, c0: [0.55, 0.5, 0.46], c1: [0.3, 0.28, 0.28], a0: 0.6, a1: 0, kind: 5 });
      if (this.t % 6 === 0) g.fx.emit({ x: this.x + rand(-6, 6), y: this.y + 4, vx: rand(-0.3, 0.3), vy: rand(0.5, 1.6), gy: 0.12, life: 28, s0: 2, s1: 1, c0: [0.8, 0.7, 0.55], a0: 1, a1: 0, kind: 1 });
      if (this.delay === 0) A.sfx('gear'); return; }
    this.rot += (this.grounded ? this.roll : 0.12 * this.rollDir) * 0.9 / (r / 8);
    this.fall = Math.min(this.fall + 0.3, 6.5); this.y += this.fall;
    const tx = Math.floor(this.x / T), fy = Math.floor((this.y + r) / T);
    if (this.fall > 0 && room.solid(tx, fy) && this.y + r > fy * T) {                                            // it hits the floor
      this.y = fy * T - r;
      if (this.fall > 2.8 && this.bounced < 1) { this.bounced++; if (this.bounced === 1) { A.sfx('boom'); g.shake(2, 8); g.fx.ring(this.x, fy * T, 36, [1, 0.8, 0.45], 14, 0.2, 3); g.fx.burst(this.x, fy * T - 2, 8, [[0.6, 0.55, 0.5], [0.25, 0.23, 0.25]], { speed: 1.2, s0: 8, s1: 2, up: 0.7 }); g.fx.sparks(this.x, fy * T - 4, 10, COLORS.gold, 3.2, { gy: 0.2 }); } this.fall = -this.fall * 0.3; }
      else { this.fall = 0; this.grounded = true; }
    } else if (this.grounded && this.fall > 0.4) this.grounded = false;                                          // (rolled off an edge: it falls)
    if (this.grounded) {                                                                                         // rolling
      this.roll = approach(this.roll, this.rollDir * this.speed, 0.08); this.x += this.roll;
      const lead = Math.floor((this.x + this.rollDir * r) / T), cy = Math.floor((this.y - 2) / T);
      if (room.solid(lead, cy) || this.x < 12 || this.x > room.pw - 12) { this.explode(g); return; }             // (a wall: it breaks)
      if (this.t % 2 === 0) g.fx.sparks(this.x - this.rollDir * r * 0.5, this.y + r - 1, 2, COLORS.gold, 2.4, { gy: 0.2 });
      if (this.t % 18 === 0) A.sfx('gear');
    }
    g.fx.glow(this.x, this.y, 22, [1, 0.7, 0.28], 0.3); g.fx.light(this.x, this.y, 46, 0.45, [1, 0.7, 0.3]);
  }
  explode(g) { this.dead = true; A.sfx('gear'); g.fx.burst(this.x, this.y, 8, COLORS.gold, { speed: 2, s0: 9, s1: 2 }); g.fx.sparks(this.x, this.y, 12, COLORS.gold, 3.4, { gy: 0.2 }); g.fx.glow(this.x, this.y, 34, [1, 0.7, 0.3], 0.6, 6); }
  draw(ctx, cx, cy) {
    if (this.delay > 0 || this.fall > 0 && !this.grounded && this.floorY !== undefined) {                      // where it will land
      const fy = this.floorY; if (fy !== undefined) { const p = 0.5 + 0.5 * Math.sin(this.t * 0.5); ctx.save(); ctx.strokeStyle = 'rgba(255,190,90,' + (0.35 + 0.4 * p).toFixed(2) + ')'; ctx.fillStyle = 'rgba(255,170,70,0.14)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(Math.round(this.x - cx), Math.round(fy - cy - 1), 15, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore(); }
    }
    if (this.delay > 0) return;
    drawSheet(ctx, 'gear', Math.floor(this.t / 4) % 4, this.x - cx, this.y - cy, { scale: this.size / 10, rot: this.rot, ay: 0.5 });
  }
}

// moving ground wave (boss stomps)
export class Shockwave {
  constructor(x, y, dir, o = {}) { this.x = x; this.y = y; this.dir = dir; this.speed = o.speed || 2.2; this.dmg = o.dmg || 12; this.w = 16; this.h = o.h || 16; this.life = o.life || 60; this.owner = 'enemy'; this.t = 0; this.dead = false; this.color = o.color || COLORS.warm; this.k = { glow: null }; this.vx = dir; this.vy = 0; this.big = o.big || false; this.flame = o.fire || (o.big ? 'fire' : 'warm'); }
  get box() { return { x: this.x - this.w / 2, y: this.y - this.h, w: this.w, h: this.h }; }
  update(g) {
    this.t++; this.x += this.dir * this.speed; if (--this.life <= 0) this.dead = true;
    const tx = Math.floor((this.x + this.dir * 8) / T), ty = Math.floor((this.y - 4) / T); if (g.room.solid(tx, ty)) this.dead = true;
    if (!g.room.solid(Math.floor(this.x / T), Math.floor((this.y + 4) / T))) this.dead = true;
    g.fx.fire(this.x, this.y, { scale: 0.9, color: this.flame, n: 2 }); if (this.t % 3 === 0) g.fx.burst(this.x, this.y - 2, 2, [[0.6, 0.55, 0.5], [0.2, 0.2, 0.25]], { speed: 0.8, s0: 8, s1: 2, up: 0.6, l0: 10, l1: 22 });
  }
  draw() {}
}

// stationary flames on the floor (from burning ghouls, boss attacks)
export class FirePatch {
  get still() { return true; }          // (it stands where it was put: not hurried on the harder levels - game.js)
  constructor(x, y, life = 200, o = {}) { this.x = x; this.y = y; this.life = life; this.max = life; this.w = o.w || 18; this.h = 12; this.dmg = o.dmg || 6; this.owner = 'enemy'; this.dead = false; this.t = 0; this.hazard = true; this.color = o.color || 'fire'; this.vx = 0; this.vy = 0; }
  get box() { return { x: this.x - this.w / 2, y: this.y - this.h, w: this.w, h: this.h }; }
  update(g) { this.t++; if (--this.life <= 0) this.dead = true; const k = Math.min(1, this.life / 40); g.fx.fire(this.x + (this.w > 20 ? (Math.random() - 0.5) * (this.w - 14) : 0), this.y, { scale: (0.6 + 0.4 * k) * (this.w / 18), color: this.color, n: 1 }); }
  draw() {}
}
