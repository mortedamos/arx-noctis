// THE SITTERS' ROOM, behind a portrait in the gallery.  Five great frames hang the length of a well-lit room, and a bell-rope hangs at either end.
//  * Walk in, and one by one the people in the pictures climb down, in full view, with every lamp burning.
//  * Once their feet are on the floor they move only while his back is turned.  Look at one and it stands, stock still, looking back.
//  * A touch hurts.  A blow of the sword sends one back into its frame for a while; nothing kills them.
//  * Press UP under a rope to pull it: the haul takes a moment, done facing the wall (a step away, a jump or a touch lets it go).  With BOTH pulled the bells ring them back into their pictures for good, and the chests are unlocked.  Save flag: sit_done.
// Her words: [lady sitters] in assets/dialogue.txt.
import { Enemy } from './enemies.js';
import { sitter, stand, glints, faceOf, greatFrame, SIT_PIC_FW, LIFT, SIT_FRAMES, SIT_COUNT } from './sitterart.js';
import { Audio_ as A } from './audio.js';
import { Input } from './input.js';
import { T, clamp, rand, overlap } from './util.js';

export const SIT_DONE = 'sit_done';
const SPEED = 0.62, CLIMB = 96, BACK = 34, REST = 420, PULL = 48;
const WAKE = 11 * T;          // how far into the room he walks before the first of them stirs
const ease = q => { q = clamp(q, 0, 1); return q * q * (3 - 2 * q); };

export class Sitter extends Enemy {
  constructor(g, x, y, o = {}) {
    super(g, x, y, 14, 42, o); this.n = (o.n || 0) % SIT_COUNT; this.name = 'sitter'; this.home = x; this.floor = y; this.hp = this.maxHp = 999; this.dmg = 9; this.xp = 0; this.gravity = false; this.kbRes = 1;
    this.calm = true; this.invuln = true; this.harmless = true; this.dir = faceOf(this.n); this.state = 'hung'; this.st = 0; this.wait = 24 + this.n * 70; this.pause = 0; this.dist = 0; this.pose = 0; this.from = null;
    (g.room.away ||= {})[this.n] = false;
  }
  get hanging() { return this.y - LIFT + 1; }
  send(state) { this.state = state; this.st = 0; this.invuln = this.harmless = state !== 'free'; this.vx = 0; this.g.room.away[this.n] = state !== 'hung'; }
  recall() { if (this.state === 'hung') return; this.from = [this.x, this.feetNow()]; this.send('back'); const g = this.g; g.fx.burst(this.x, this.floor - 22, 10, [[0.8, 0.66, 0.4], [0.3, 0.2, 0.1]], { speed: 1.4, s0: 7, s1: 1 }); A.sfx('ghost'); }
  // where its feet are just now (it hangs, climbs, stands or is drawn back)
  feetNow() {
    const hung = this.floor - 2 * LIFT + 7;
    if (this.state === 'climb') return hung + (this.floor - hung) * ease((this.st - 34) / (CLIMB - 34));
    if (this.state === 'back') return this.from[1] + (hung - this.from[1]) * ease(this.st / BACK);
    return this.floor;
  }
  hurt(dmg, dir, opts = {}) {
    if (this.invuln || this.dead || (opts.id && this.lastHit === opts.id)) return false; if (opts.id) this.lastHit = opts.id;
    this.flashT = 6; A.sfx('hit'); this.g.fx.sparks(this.x, this.floor - 24, 8, [[1, 0.9, 0.6], [0.6, 0.4, 0.2]], 2.6, { dir: dir > 0 ? 0 : Math.PI, spread: 1 }); this.recall(); return true;          // (no blow does it any harm: it only goes home for a while)
  }
  ai(g) {
    const p = g.player, done = !!g.save.flags[SIT_DONE]; this.st++;
    if (done && (this.state === 'climb' || this.state === 'free')) { this.recall(); return; }
    if (this.state === 'hung') {
      if (done || (p.x < WAKE && !g.sitStirred) || g.playerFrozen) { this.st = 0; return; }
      g.sitStirred = true; if (this.st >= this.wait) { this.send('climb'); A.sfx('ghost'); }
      return;
    }
    if (this.state === 'climb') {
      if (this.st === 34) { A.sfx('door'); g.fx.burst(this.x, this.floor - 34, 8, [[0.8, 0.66, 0.4], [0.3, 0.2, 0.1]], { speed: 0.9, s0: 6, s1: 1 }); }
      if (this.st >= CLIMB) { this.send('free'); this.dir = p.x >= this.x ? 1 : -1; g.fx.burst(this.x, this.floor - 2, 6, [[0.5, 0.45, 0.4], [0.3, 0.28, 0.26]], { speed: 1, s0: 8 }); A.sfx('land'); if (!g.save.flags.lady_sitters && !g.playerFrozen) { g.save.flags.lady_sitters = true; g.ladySays(g.ladyLines('sitters'), () => g.saveGame(), 30, { high: true }); } }
      return;
    }
    if (this.state === 'back') { this.x = this.from[0] + (this.home - this.from[0]) * ease(this.st / BACK); if (this.st >= BACK) { this.x = this.home; this.dir = faceOf(this.n); this.send('hung'); this.wait = REST + Math.round(rand(0, 120)); } return; }
    // on the floor: it moves only while his back is to it
    this.vx = 0; if (this.pause > 0) { this.pause--; return; }
    const gap = p.x - this.x, behind = (this.x - p.x) * p.dir < -2;
    if (!behind || g.playerFrozen || p.dead || Math.abs(gap) < 5) return;
    this.dir = gap > 0 ? 1 : -1; this.vx = this.dir * SPEED; this.dist += SPEED; this.pose = Math.floor(this.dist / 5) % SIT_FRAMES;
    if (this.t % 46 === 0) A.sfx('step');
  }
  physics() { this.x = clamp(this.x + this.vx, 2 * T, (this.g.room.w - 3) * T); this.y = this.floor; if (this.flashT > 0) this.flashT--; }
  touch() { const p = this.g.player; if (this.harmless || this.pause > 0) return; if (overlap(this.hurtbox, p.hurtbox) && p.hurt(this.dmg, this.x)) this.pause = 80; }
  draw(ctx, cx, cy) {
    if (this.state === 'hung') return;
    const x = this.x - cx, y = this.feetNow() - cy, pose = this.state === 'free' ? this.pose : this.state === 'climb' && this.st > 62 ? 0 : -1, pic = sitter(this.n, pose);
    const shake = this.state === 'climb' && this.st < 34 ? Math.round(Math.sin(this.st * 1.7)) : 0;
    ctx.save(); if (this.state === 'back') ctx.globalAlpha = 1 - 0.5 * ease(this.st / BACK);
    const sh = ctx.createRadialGradient(x, this.floor - cy, 1, x, this.floor - cy, 11); sh.addColorStop(0, 'rgba(0,0,0,0.4)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = sh; ctx.fillRect(x - 11, this.floor - cy - 3, 22, 4);
    stand(ctx, pic, x + shake, y, this.dir);
    if (this.state === 'free' && !this.vx) glints(ctx, pic, x, y, this.dir, 0, 0.9);          // (watched, it watches)
    ctx.restore();
    if (this.state !== 'free') this.g.fx.light(this.x, this.feetNow() - 30, 30, 0.35, [1, 0.8, 0.5]);
  }
}

// THE PORTRAIT IN THE GALLERY.  It hangs lower than the others and its eyes follow him.  Two blows of the sword and it swings out on its hinges: there is a door behind it.  (Save flag o.id; levelgen lateDoor.)
export class SecretPortrait {
  constructor(x, y, o = {}) { this.x = x; this.y = y; this.id = o.id; this.opened = !!o.open; this.k = this.opened ? 1 : 0; this.hp = 2; this.cool = 0; this.shake = 0; this.look = 0; this.dead = false; }
  get box() { return this.opened ? { x: 0, y: -9999, w: 0, h: 0 } : { x: this.x - 18, y: this.y - 56, w: 36, h: 56 }; }
  hit(g) {
    if (this.opened || this.cool > 0) return false; this.cool = 16; this.shake = 12; A.sfx('hit'); g.fx.sparks(this.x, this.y - 30, 8, [[1, 0.9, 0.55], [0.5, 0.3, 0.1]], 2.4, { gy: 0.15 });
    if (--this.hp > 0) { A.sfx('click'); g.shake(1, 5); return true; }
    this.opened = true; g.save.flags[this.id] = true; g.saveGame(); A.sfx('door'); A.sfx('gear'); g.shake(1.5, 20); g.fx.burst(this.x - 20, this.y - 6, 10, [[0.5, 0.45, 0.4], [0.3, 0.28, 0.26]], { speed: 1.2, s0: 10 }); return true;
  }
  update(g) { if (this.cool > 0) this.cool--; if (this.shake > 0) this.shake--; if (this.opened && this.k < 1) this.k = Math.min(1, this.k + 0.022); this.look = clamp(Math.round((g.player.x - this.x) / 40), -1, 1); }
  draw(ctx, cx, cy) {
    const x = Math.round(this.x - cx), foot = Math.round(this.y - cy) - 2, k = ease(this.k), jolt = this.shake ? (this.shake % 4 < 2 ? 1 : -1) : 0;
    ctx.save(); ctx.translate(x - SIT_PIC_FW / 2 - Math.round(9 * k) + jolt, 0); ctx.scale(1 - 0.8 * k, 1);          // (hinged at its left edge: open, it stands nearly edge on beside the door)
    greatFrame(ctx, SIT_PIC_FW / 2, foot, 0, () => { const pic = sitter(0), feet = foot + 1; stand(ctx, pic, SIT_PIC_FW / 2, feet, 1); glints(ctx, pic, SIT_PIC_FW / 2, feet, 1, this.look, 0.9); });
    if (k > 0) { ctx.fillStyle = 'rgba(0,0,0,' + (0.45 * k).toFixed(2) + ')'; ctx.fillRect(0, foot - 60, SIT_PIC_FW, 60); }
    ctx.restore();
  }
}

// A BELL-ROPE: press UP beneath it to haul it down.
export class BellPull {
  constructor(x, y, o = {}) { this.x = x; this.y = y; this.i = o.i || 0; this.p = 0; this.holding = false; this.done = false; this.dead = false; this.t = 0; this.ring = 0; }
  get box() { return { x: this.x - 12, y: this.y - 44, w: 24, h: 44 }; }
  get open() { return this.done; }          // (Game.nearInteractable leaves an `open` thing alone)
  interact(g) { if (this.done || g.save.flags[SIT_DONE]) return false; if (!this.holding) { this.holding = true; A.sfx('click'); } return true; }
  update(g) {
    this.t++; if (this.ring > 0) this.ring--;
    if (g.save.flags[SIT_DONE]) { this.done = true; return; }
    const p = g.player, near = Math.abs(p.x - this.x) < 16 && p.onGround && !p.dead && !g.playerFrozen;
    if (this.holding && near && !Input.held.left && !Input.held.right && !p.hurtT) {
      this.p++; p.vx = 0; p.dir = this.x < g.room.w * T / 2 ? -1 : 1;          // (he faces the wall to haul on it)
      if (this.p % 16 === 1) A.sfx('click');
      if (this.p >= PULL) this.pulled(g);
    } else { this.holding = false; if (this.p > 0) this.p = Math.max(0, this.p - 2); }
  }
  pulled(g) {
    this.done = true; this.holding = false; this.ring = 150; A.sfx('toll'); g.shake(2, 14); g.fx.ring(this.x, 3 * T, 34, [1, 0.85, 0.5], 24, 0.2);
    const ropes = g.props.filter(o => o instanceof BellPull);
    if (ropes.every(o => o.done)) {
      g.save.flags[SIT_DONE] = true; g.saveGame();
      g.after(36, () => { A.sfx('toll'); A.sfx('unseal'); g.shake(2.5, 24); g.fx.flash([1, 0.9, 0.6], 0.25); g.popup(g.player.x, g.player.y - 52, 'THE CHESTS ARE UNLOCKED', '#e8d8a0'); });
    } else g.popup(this.x, this.y - 54, 'ONE BELL - NOW THE OTHER', '#e8d8a0');
  }
  draw(ctx, cx, cy) {
    const x = Math.round(this.x - cx), top = Math.round(2 * T - cy), drop = this.done ? 9 : Math.round(this.p / PULL * 9), end = Math.round(this.y - cy) - 34 + drop;
    const swing = this.ring > 0 ? Math.sin(this.ring * 0.35) * this.ring / 150 * 0.6 : this.holding ? Math.sin(this.p * 0.2) * 0.15 : 0;
    ctx.save(); ctx.translate(x, top + 7); ctx.rotate(swing);          // the bell, on its yoke under the ceiling
    ctx.fillStyle = '#1a0f06'; ctx.fillRect(-1, -7, 3, 4); ctx.fillStyle = '#5a3c12'; ctx.fillRect(-4, -3, 9, 7); ctx.fillStyle = '#9a7022'; ctx.fillRect(-3, -3, 6, 7); ctx.fillStyle = '#e0b650'; ctx.fillRect(1, -2, 1, 5); ctx.fillStyle = '#5a3c12'; ctx.fillRect(-6, 4, 13, 3); ctx.fillStyle = '#c49a38'; ctx.fillRect(-6, 4, 13, 1); ctx.restore();
    for (let y = top + 14; y < end; y++) { const k = (y - drop) % 6; ctx.fillStyle = '#12060a'; ctx.fillRect(x - 2, y, 4, 1); ctx.fillStyle = k < 3 ? '#7a1a26' : '#52101a'; ctx.fillRect(x - 1, y, 2, 1); if (k === 1) { ctx.fillStyle = '#b8323e'; ctx.fillRect(x, y, 1, 1); } }          // the rope
    ctx.fillStyle = '#8a641c'; ctx.fillRect(x - 3, end, 6, 3); ctx.fillStyle = '#e8c868'; ctx.fillRect(x - 3, end, 6, 1);          // its brass collar, and the tassel
    for (let i = -3; i <= 3; i++) { ctx.fillStyle = i % 2 ? '#52101a' : '#8a2230'; ctx.fillRect(x + i, end + 3, 1, 6 + (Math.abs(i) < 2 ? 2 : 0)); }
    if (this.p > 0 && !this.done) { ctx.fillStyle = '#0a0608'; ctx.fillRect(x - 10, end + 15, 20, 4); ctx.fillStyle = '#e8c868'; ctx.fillRect(x - 9, end + 16, Math.round(18 * this.p / PULL), 2); }
  }
}
