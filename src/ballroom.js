// WHAT HAPPENS IN THE BALLROOM.
//  * THE DANCERS COME BACK.  A little while after a couple is struck down another steps out of the air, so there are always several on the floor.
//  * THE MUSIC TAKES HER.  The first time he comes in, the Lady steps out (out of the wisp, if he carries it) and says the music is drawing her; a twelve-faced solid comes out of the dark to her (dodeca.js), draws her in and
//    shuts.  If he had the wisp he has lost it.  Then it is away round the room, bouncing like the dancers, in three-time, and faster than he can run.  He must chase it and strike it with the sword (nothing else marks it)
//    until it shatters.  The way out is sealed until then (drawSeal), and while she is held no door of the room opens to him.
//  * SHE IS FREED: she thanks him, and goes back into the wisp.
// Her words: [lady ballroom] and [lady ballroom free] in assets/dialogue.txt.  Save flags: ball_seen (it has taken her once: should he die and come back, it takes her again without the talk), ball_freed (for good).
import { Enemy } from './enemies.js';
import { PhantomDancers, swing, fine } from './dancers.js';
import { Dodecahedron } from './dodeca.js';
import { drawSheet } from './assets.js';
import { Audio_ as A } from './audio.js';
import { W, H, T, rand, clamp, TAU } from './util.js';

const RETURN = 480;          // frames before a couple comes back (and up to 3 seconds more)
const WAIT = 30;          // steps on his feet in the room before the music takes her
const HITS = 4;          // blows of the sword it takes to break the thing
const BAR = 26;          // the letterbox bars
const BREAK = 80;          // steps the seal on the way out takes to fly apart
const SOLID = new Dodecahedron();

const smooth = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
const lerp = (a, b, k) => a + (b - a) * k;
// is there room for a box w wide and h high standing with its foot at (x, y)?
function open(room, x, y, w, h) { for (let ty = Math.floor((y - h) / T); ty <= Math.floor((y - 1) / T); ty++) for (let tx = Math.floor((x - w / 2) / T); tx <= Math.floor((x + w / 2) / T); tx++) if (room.solid(tx, ty)) return false; return true; }
const onScreen = (g, x, y, m = 60) => x > g.camera.x - m && x < g.camera.x + W + m && y > g.camera.y - m && y < g.camera.y + H + m;
// her, small, inside the thing (x, y: its middle on the screen)
function prisoner(ctx, g, x, y, o = {}) {
  const s = o.scale || 0.72, sway = Math.sin(g.frame * 0.05) * 2.5, bob = Math.sin(g.frame * 0.071) * 1.5, f = Math.floor(g.frame / 8) % 7, at = { dir: o.dir || 1, scale: s, alpha: o.alpha === undefined ? 1 : o.alpha };
  drawSheet(ctx, 'ghost_lady', f, x + sway, y + 15 + bob, at);
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; drawSheet(ctx, 'ghost_lady', f, x + sway, y + 15 + bob, { ...at, alpha: at.alpha * 0.3 }); ctx.restore();          // (lit from within: she must show through the glass)
}
// a soft blue glow about her, where a scene has stood her
const halo = g => g.fx.glow(g.ghost.x, g.ghost.y - 22, 22, [0.55, 0.74, 1], 0.24 + 0.04 * Math.sin(g.ghost.t * 0.09));
// the light it throws, and the motes that fall from it
function shine(g, x, y, k = 1) {
  if (!onScreen(g, x, y)) return; const fx = g.fx;
  fx.glow(x, y, 46 * k, [0.55, 0.42, 1], 0.1 * k); fx.light(x, y, 92 * k, 0.5 * k, [0.7, 0.62, 1]);          // (a faint one: a bright glow would wash her out)
  if (g.frame % 3 === 0) fx.emit({ x: x + rand(-18, 18) * k, y: y + rand(-18, 18) * k, vx: rand(-0.15, 0.15), vy: rand(-0.35, 0.1), life: rand(30, 60), s0: rand(3, 6), s1: 1, c0: [1, 0.86, 0.5], c1: [0.55, 0.4, 1], a0: 0.85, a1: 0, kind: 6 });
}

// ------------------------------------------------------------------------------------------------ the keeper of the room
export class Ballroom {
  constructor(g, def) {
    this.g = g; this.want = def.spawns.filter(s => s.type === 'dancers').length; this.pend = []; this.still = 0;
    this.taken = false;          // the wisp is gone from him
    this.holds = false;          // she is in the thing: no ghost beside him, and he cannot leave without her
    this.shape = null; this.shards = null;
    this.exit = def.doors.find(d => d.room === 'an') || null; this.broke = 0;          // (the way out, sealed until the thing is shattered)
  }
  sealed(d) { return d.room === 'an' && !this.g.save.flags.ball_freed; }
  // where the foot of the sealed door stands, while there is anything of the seal to see
  seal() { const d = this.exit; return d && (this.broke > 0 || !this.g.save.flags.ball_freed) ? { x: d.x * T + 8, y: d.gy * T } : null; }
  // five ruled lines of music drawn across the doorway, and a five-sided seal on them; when the thing breaks they spring apart (behind the hero: game.js)
  drawSeal(ctx, cx, cy) {
    const at = this.seal(); if (!at) return; const g = this.g, x = at.x - cx, y = at.y - cy; if (x < -50 || x > W + 50 || y < -10 || y > H + 60) return;
    const k = g.save.flags.ball_freed ? this.broke / BREAK : 1, gone = 1 - k, t = g.frame, s = swing(g);
    ctx.save();
    ctx.fillStyle = 'rgba(18,6,40,' + (0.62 * k).toFixed(3) + ')'; ctx.beginPath(); ctx.moveTo(x - 15, y); ctx.lineTo(x - 15, y - 31); ctx.arc(x, y - 31, 15, Math.PI, 0); ctx.lineTo(x + 15, y); ctx.closePath(); ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    const gr = ctx.createRadialGradient(x, y - 24, 2, x, y - 24, 36); gr.addColorStop(0, 'rgba(150,110,255,' + ((0.2 + 0.18 * s) * k).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(150,110,255,0)'); ctx.fillStyle = gr; ctx.fillRect(x - 36, y - 60, 72, 72);
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(190,160,255,' + (0.85 * k).toFixed(3) + ')';
    for (let i = 0; i < 5; i++) { ctx.beginPath(); for (let q = -19; q <= 19; q += 2) ctx.lineTo(x + q * (1 + 0.5 * gone), y - 39 + i * 7.5 + Math.sin(q * 0.24 + t * 0.06 + i * 1.3) * (1 + 1.6 * s) + gone * ((i - 2) * 14 + q * (i % 2 ? 0.7 : -0.7))); ctx.stroke(); }
    const five = (r, turn) => { ctx.beginPath(); for (let i = 0; i < 5; i++) { const a = turn + i * TAU / 5; ctx.lineTo(x + Math.cos(a) * r, y - 24 + Math.sin(a) * r); } ctx.closePath(); };
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = k;
    five(10 + 14 * gone, -Math.PI / 2 + t * 0.011); ctx.fillStyle = '#1c0d36'; ctx.fill(); ctx.strokeStyle = '#e2d6ff'; ctx.stroke();
    five(5.5 + 6 * gone, Math.PI / 2 - t * 0.019); ctx.strokeStyle = '#ffd36a'; ctx.stroke();
    ctx.fillStyle = '#fff0c0'; ctx.fillRect(Math.round(x) - 1, Math.round(y) - 25, 2, 2);
    ctx.restore();
  }
  update() {
    const g = this.g, p = g.player, F = g.save.flags;
    if (this.broke > 0) this.broke--;
    const at = this.seal();
    if (at && onScreen(g, at.x, at.y - 24)) { g.fx.light(at.x, at.y - 24, 58, 0.34, [0.7, 0.58, 1]); if (g.frame % 14 === 0) g.fx.emit({ x: at.x + rand(-14, 14), y: at.y - rand(6, 42), vx: rand(-0.08, 0.08), vy: -rand(0.1, 0.3), life: rand(30, 56), s0: rand(3, 5), s1: 1, c0: [0.85, 0.76, 1], c1: [0.4, 0.3, 0.9], a0: 0.8, a1: 0, kind: 6 }); }
    if (!g.cutscene) this.returning();
    if (!F.ball_freed && !this.holds && !this.shards && !g.cutscene) {
      this.still = g.state === 'play' && !g.trans && !g.boss && !g.playerFrozen && !p.dead && p.onGround && g.fade < 0.1 ? this.still + 1 : 0;
      if (this.still > WAIT) { g.cutscene = { scene: new TrapScene(g, this, !!F.ball_seen) }; return; }
    }
    const s = this.shards;          // it has broken: the pieces fly, and she hangs in the air where it was until his feet are on the ground again
    if (s) {
      s.t++; shine(g, s.x, s.y, Math.max(0.35, 1 - s.t / 90));
      if (!g.cutscene && s.t > 24 && p.onGround && !p.dead && !g.trans) g.cutscene = { scene: new FreeScene(g, this) };
    }
  }
  // couples that have been struck down come back
  returning() {
    const g = this.g; let alive = 0; for (const e of g.enemies) if (e instanceof PhantomDancers && !e.dead) alive++;
    while (alive + this.pend.length < this.want) this.pend.push(RETURN + Math.floor(rand(0, 180)));
    for (let i = this.pend.length - 1; i >= 0; i--) if (--this.pend[i] <= 0) { if (this.summon()) this.pend.splice(i, 1); else this.pend[i] = 45; }
  }
  // a couple steps out of the air: somewhere with room for them, near enough to be met but never on top of him
  summon() {
    const g = this.g, r = g.room, p = g.player;
    for (let k = 0; k < 60; k++) {
      const tx = Math.floor(rand(4, r.w - 4)), gy = Math.floor(rand(4, r.h - 5)), x = tx * T + 8, y = gy * T + 8, d = Math.hypot(x - p.x, y - (p.y - 20));
      if (d < 130 || (k < 40 && d > 380) || !open(r, x, y + 24, 40, 50)) continue;
      const e = g.spawnEnemy('dancers', tx, gy); if (!e) return false; e.appear(75); return true;
    }
    return false;
  }
  // his sword has broken it
  broken(shape) {
    const g = this.g, p = g.player, x = shape.x, y = shape.cy;
    this.shape = null; this.shards = { x, y, spin: shape.spin, t: 0 }; g.save.flags.ball_freed = true; g.saveGame();          // (she is free from this instant, whatever happens next)
    if (this.exit) { this.broke = BREAK; const ex = this.exit.x * T + 8, ey = this.exit.gy * T - 24; g.after(30, () => { A.sfx('seal'); g.fx.ring(ex, ey, 56, [0.78, 0.66, 1], 34, 0.12); g.fx.sparks(ex, ey, 26, [[1, 1, 1], [1, 0.84, 0.45], [0.65, 0.5, 1]], 3, { gy: 0.1 }); }); }          // (and with it the seal on the way out)
    p.invT = Math.max(p.invT, 150); p.noBlink = true;
    A.sfx('shatter'); A.sfx('boom'); g.shake(5, 34); g.hitstop = 10; g.fx.flash([0.85, 0.8, 1], 0.55); g.blow(x, y, 0.8);
    g.fx.ring(x, y, 110, [0.8, 0.72, 1], 40, 0.1); g.fx.sparks(x, y, 44, [[1, 1, 1], [1, 0.84, 0.45], [0.65, 0.5, 1]], 4.6, { gy: 0.1 });
  }
  draw(ctx, cx, cy) {
    const s = this.shards; if (!s) return; const g = this.g, x = s.x - cx, y = s.y - cy;
    if (!(g.cutscene && g.cutscene.scene instanceof FreeScene)) prisoner(ctx, g, x, y, { scale: Math.min(0.96, 0.72 + s.t / 100), dir: g.player.x >= s.x ? 1 : -1 });
    if (s.t < 74) SOLID.draw(ctx, x, y, false, { t: s.spin + s.t * 0.01, brk: Math.min(1, s.t / 70), hurt: 1, flash: Math.max(0, 0.9 - s.t / 14), fade: s.t < 40 ? 1 : 1 - (s.t - 40) / 34 });
  }
  // while the thing is out of sight, a five-sided mark at the edge of the picture shows which way it has gone (on the clear layer above everything: Game.draw).  It keeps clear of the bars of life and the boxes of items.
  drawTracker(top, cx, cy) {
    const e = this.shape; if (!e || e.dead) return; const x = e.x - cx, y = e.cy - cy; if (x > -8 && x < W + 8 && y > -8 && y < H + 8) return;
    const mx = clamp(x, 14, W - 14), my = clamp(y, mx < 122 ? 48 : mx > W - 86 ? 70 : 16, H - 16), a = Math.atan2(y - my, x - mx), beat = 1 + 0.18 * Math.sin(this.g.frame * 0.16);
    top.save(); top.translate(Math.round(mx), Math.round(my)); top.scale(beat, beat);
    top.beginPath(); for (let i = 0; i < 5; i++) { const q = -Math.PI / 2 + i * TAU / 5; top.lineTo(Math.cos(q) * 7, Math.sin(q) * 7); } top.closePath();
    top.fillStyle = '#1a0c30'; top.fill(); top.strokeStyle = '#dccdff'; top.lineWidth = 1; top.stroke(); top.fillStyle = '#ffd36a'; top.fillRect(-1, -1, 3, 3);
    top.rotate(a); top.beginPath(); top.moveTo(14, 0); top.lineTo(9, -4); top.lineTo(9, 4); top.closePath(); top.fillStyle = '#dccdff'; top.fill(); top.strokeStyle = '#05030a'; top.lineWidth = 0.6; top.stroke();
    top.restore();
  }
}

// ------------------------------------------------------------------------------------------------ the thing, loose in the room
export class TrappedShape extends Enemy {
  canHurry() { return false; }          // (no monster: it keeps its own time on every level)
  constructor(g, x, y, o = {}) {
    super(g, x, y + 22, 44, 44, o); this.hp = this.maxHp = HITS; this.dmg = 0; this.xp = 0; this.gravity = false; this.kbRes = 1; this.harmless = true; this.always = true; this.name = 'the twelve-faced prison';
    this.spin = o.spin || 0; this.pulse = 0; this.safe = 45; this.burst = 50; this.highT = 0; this.pingT = 0; this.pace = 0;
    this.aim(o.hx || 1, o.hy || -1);
  }
  aim(x, y) { const sx = x < 0 ? -1 : 1, sy = y < 0 ? -1 : 1; x = Math.abs(x); y = Math.abs(y); const m = Math.hypot(x, y) || 1; x = Math.max(0.5, x / m); y = Math.max(0.32, y / m); const n = Math.hypot(x, y); this.hx = sx * x / n; this.hy = sy * y / n; }
  freeze() { return false; }
  ignite() { return false; }
  // only the sword marks it, a blow at a time
  hurt(dmg, dir, opts = {}) {
    if (this.dead) return false; const g = this.g, p = g.player;
    if (!opts.sword) { if (opts.salt) return false; if (this.pingT <= 0) { this.pingT = 60; A.sfx('block'); g.popup(this.x, this.y - this.h - 8, 'ONLY THE BLADE', '#cfc2ff'); } return true; }
    if (this.safe > 0 || this.lastHit === opts.id) return false;
    this.lastHit = opts.id; this.hp--; this.safe = 40; this.flashT = 12; A.sfx('hit'); A.sfx('crack'); g.hitstop = 6; g.shake(3, 12); g.blow(this.x, this.cy, 0.35);
    g.fx.ring(this.x, this.cy, 40, [0.9, 0.85, 1], 16, 0.2); g.fx.sparks(this.x, this.cy, 18, [[1, 1, 1], [1, 0.84, 0.45], [0.65, 0.5, 1]], 3.6, { gy: 0.08 });
    if (this.hp <= 0) { this.die(); return true; }
    this.burst = 55; this.aim((dir || (this.x >= p.x ? 1 : -1)) * rand(0.6, 1), this.cy > p.y - 56 ? -rand(0.4, 0.9) : rand(0.4, 0.9));          // (and it is off, the way the blow sent it)
    g.popup(this.x, this.y - this.h - 8, this.hp === 1 ? 'ONCE MORE!' : 'CRACKED', '#ffffff'); return true;
  }
  die() { if (this.dead) return; this.dead = true; if (this.g.ball) this.g.ball.broken(this); }
  ai(g) {
    const s = swing(g), want = 1.45 + 2.5 * s;          // (it never hangs still: a swift glide, and a surge on every second beat.  Nothing calls it back to him: the chase is the hunt, and a mark at the screen's edge says only which way - Ballroom.drawTracker)
    this.pace += (want - this.pace) * 0.2; let speed = this.pace;
    if (this.burst > 0) { this.burst--; speed += 2.6 * smooth(this.burst / 55); }          // (just freed, or just struck: away it goes, and settles)
    this.vx = this.hx * speed; this.vy = this.hy * speed; this.spin += 0.016 + speed * 0.011; this.pulse = s;
    if (this.cy < 8 * T) { if (++this.highT > 130) this.aim(this.hx, this.hy + 0.03); } else this.highT = 0;          // (nor stays up in the roof: its way bends down again)
    if (this.safe > 0) this.safe--; if (this.pingT > 0) this.pingT--;
    shine(g, this.x, this.cy, 1);
  }
  blocked(x, y) { return !open(this.g.room, x, y, this.w - 6, this.h - 2); }
  physics() {          // no weight; walls, floors and ceilings turn it away, planks do not
    if (this.flashT > 0) this.flashT--; if (this.hurtT > 0) this.hurtT--; if (!this.vx && !this.vy) return; let hit = false;
    if (this.blocked(this.x + this.vx, this.y)) { this.hx = -this.hx; hit = true; } else this.x += this.vx;
    if (this.blocked(this.x, this.y + this.vy)) { this.hy = -this.hy; hit = true; } else this.y += this.vy;
    if (!hit) return; const a = Math.atan2(this.hy, this.hx) + rand(-0.4, 0.4); this.aim(Math.abs(Math.cos(a)) * Math.sign(this.hx), Math.abs(Math.sin(a)) * Math.sign(this.hy)); this.vx = this.vy = 0;
    if (onScreen(this.g, this.x, this.cy)) { this.g.fx.sparks(this.x, this.cy, 7, [[1, 0.9, 0.7], [0.65, 0.5, 1]], 2.2); this.g.fx.ring(this.x, this.cy, 26, [0.75, 0.65, 1], 14, 0.2); }
  }
  draw(ctx, cx, cy) {
    const x = this.x - cx, y = this.cy - cy; if (x < -70 || x > W + 70 || y < -70 || y > H + 70) return;
    const o = { t: this.spin, pulse: this.pulse, hurt: (HITS - this.hp) / HITS, flash: this.flashT / 15 }, dir = this.g.player.x >= this.x ? 1 : -1, qx = Math.round(x), qy = Math.round(y);
    ctx.save(); ctx.translate(fine(this.g, x) - qx, fine(this.g, y) - qy);          // (to the dot of the screen, like the dancers: no hopping)
    SOLID.draw(ctx, qx, qy, true, o); prisoner(ctx, this.g, qx, qy, { dir }); SOLID.draw(ctx, qx, qy, false, o); prisoner(ctx, this.g, qx, qy, { dir, alpha: 0.34 });          // (and faintly over the near glass, so that she can always be made out)
    ctx.restore();
  }
}

// ------------------------------------------------------------------------------------------------ the music takes her
export class TrapScene {
  constructor(g, ball, again) {
    this.g = g; this.ball = ball; this.again = again; this.t = 0; this.phase = 'still'; this.bars = 0; this.spin = 0; this.size = 0; this.her = null;
    const p = g.player, r = g.room; p.vx = 0; g.playerFrozen = true; g.bannerObj = null; this.wisp = g.hasWisp();
    const room = d => { let q = 0; while (q < 260 && !r.solid(Math.floor((p.x + d * (q + 8)) / T), Math.floor((p.y - 40) / T))) q += 8; return q; };
    this.side = room(-1) >= room(1) ? -1 : 1; p.dir = this.side;          // (it all happens out on the open side of him)
    this.at = { x: p.x + this.side * 44, y: p.y - 6 };          // where she stands (her feet)
    this.from = { x: this.at.x + this.side * 200, y: this.at.y - 112 }; this.to = { x: this.at.x + this.side * 34, y: this.at.y - 24 };          // where the thing comes from, and where it stops (its middle)
    this.c = { ...this.from };
  }
  // she is there beside him
  appear(x, y) {
    const g = this.g, gh = g.ghost; gh.at = { ...this.at }; gh.x = this.at.x; gh.y = this.at.y; gh.snapped = true; gh.scene = 99999; gh.force = 99999; gh.a = this.wisp ? 0.5 : 0;
    A.sfx('ghost'); g.fx.ring(x, y, 60, [0.55, 0.78, 1], 40, 0.1); g.fx.flash([0.5, 0.75, 1], 0.22); g.fx.sparks(x, y, 24, [[0.7, 0.85, 1], [1, 1, 1]], 2.8);
  }
  go(phase) { this.phase = phase; this.t = 0; }
  // motes drawn off her towards the dark the music comes from
  drawnTo(x, y, n = 1) { const fx = this.g.fx; for (let i = 0; i < n; i++) { const q = Math.random(); fx.emit({ x: this.at.x + rand(-8, 8), y: this.at.y - rand(6, 40), vx: (x - this.at.x) / 60 * (0.6 + q), vy: (y - (this.at.y - 22)) / 60 * (0.6 + q) + rand(-0.3, 0.3), life: rand(26, 50), s0: rand(3, 6), s1: 1, c0: [0.75, 0.88, 1], c1: [0.62, 0.45, 1], a0: 0.9, a1: 0, kind: 6 }); } }
  // (while her words are up the scene's clock stands still, but the light goes on living: Game.step)
  talking() { this.age = (this.age || 0) + 1; if (this.age % 5 === 0) this.drawnTo(this.from.x, this.from.y); halo(this.g); }
  update() {
    const g = this.g, p = g.player, fx = g.fx, t = ++this.t; p.vx = 0; p.dir = this.side;
    this.bars = Math.min(1, this.bars + 0.05); if (g.ghost.at) { halo(g); fx.light(g.ghost.x, g.ghost.y - 22, 84, 0.64, [0.62, 0.8, 1]); }          // (she must be clearly seen)
    if (this.phase === 'still') {
      if (t >= (this.again ? 16 : 30)) { if (this.wisp) { this.go('turn'); A.sfx('enchant'); } else { this.appear(this.at.x, this.at.y - 22); this.go('her'); } }
    } else if (this.phase === 'turn') {          // the wisp flies out to where she will stand, and is her
      g.wispTo = { x: this.at.x, y: this.at.y - 28 };
      if (t >= 46) { g.wispTo = null; this.ball.taken = true; this.appear(this.at.x, this.at.y - 28); this.go('her'); }
    } else if (this.phase === 'her') {
      if (t >= (this.again ? 36 : 66)) { if (this.again) this.begin(); else { this.go('say'); g.talk(g.ladyLines('ballroom'), () => this.begin(), { high: p.y - g.camera.y > 160 }); } }          // (her words keep off the two of them: at the top when they stand low in the view, as on the dance floor; at the foot when high, as on the ledge by the Upper Hall's door)
    } else if (this.phase === 'come') {          // out of the dark it comes, growing, to her
      const n = this.again ? 70 : 118, k = smooth(t / n), mx = (this.from.x + this.to.x) / 2, my = this.from.y - 18, m = 1 - k;
      this.c = { x: m * m * this.from.x + 2 * m * k * mx + k * k * this.to.x, y: m * m * this.from.y + 2 * m * k * my + k * k * this.to.y };
      this.size = 0.2 + 0.8 * k; this.spin += 0.022 + 0.05 * k; shine(g, this.c.x, this.c.y, this.size);
      if (t % 3 === 0) this.drawnTo(this.c.x, this.c.y, k > 0.5 ? 2 : 1);
      if (g.ghost.at) { g.ghost.at.x = this.at.x + this.side * 7 * smooth((t / n - 0.55) / 0.45) + Math.sin(t * 0.8) * (k > 0.7 ? 1.2 : 0); }          // (she leans to it, trembling)
      if (t === n - 40) A.sfx('enchant');
      if (t >= n) { this.go('pull'); this.her = { x: g.ghost.x, y: g.ghost.y }; this.ball.holds = true; this.ball.taken = true; g.ghost.at = null; g.ghost.scene = 0; g.ghost.force = 0; g.ghost.a = 0; A.sfx('freeze'); }
    } else if (this.phase === 'pull') {          // and draws her in
      const k = Math.min(1, t / 58); this.spin += 0.08 + 0.1 * k; this.size = 1; this.k = k; shine(g, this.c.x, this.c.y, 1 + 0.3 * k); this.drawnTo(this.c.x, this.c.y, 3);
      fx.light(lerp(this.her.x, this.c.x, k * k), lerp(this.her.y, this.c.y + 15, k * k) - 22, 74, 0.56 * (1 - 0.6 * k), [0.62, 0.8, 1]);          // (the light goes in with her)
      if (k >= 1) { this.go('shut'); A.sfx('crack'); A.sfx('boom'); g.shake(4, 24); fx.flash([0.8, 0.72, 1], 0.5); fx.ring(this.c.x, this.c.y, 90, [0.75, 0.62, 1], 34, 0.12); fx.sparks(this.c.x, this.c.y, 34, [[1, 1, 1], [1, 0.84, 0.45], [0.65, 0.5, 1]], 3.8); }
    } else if (this.phase === 'shut') {
      this.spin += 0.2 * (1 - t / 52) + 0.02; shine(g, this.c.x, this.c.y, 1.2);
      if (t >= 50) this.finish();
    }
  }
  begin() { const g = this.g; this.go('come'); A.sfx('ghost'); g.shake(2, 30); }
  finish() {
    const g = this.g, p = g.player, B = this.ball, gh = g.ghost;
    g.wispTo = null; gh.at = null; gh.scene = 0; gh.force = 0; gh.a = 0;
    B.taken = true; B.holds = true;
    const c = this.phase === 'still' || this.phase === 'turn' || this.phase === 'her' || this.phase === 'say' ? this.to : this.c;
    const e = new TrappedShape(g, c.x, c.y, { spin: this.spin, hx: this.side, hy: -0.7 }); g.enemies.push(e); B.shape = e;
    g.save.flags.ball_seen = true; g.cutscene = null; g.playerFrozen = false; p.invT = Math.max(p.invT, 60); p.noBlink = true; g.saveGame();
    g.banner('SHE IS TRAPPED', 'STRIKE THE SHAPE UNTIL IT SHATTERS', 230, { y: 52, color: '#d4c4ff' });
  }
  drawWorld(ctx, cx, cy) {
    if (this.phase !== 'come' && this.phase !== 'pull' && this.phase !== 'shut') return;
    const g = this.g, x = this.c.x - cx, y = this.c.y - cy, o = { t: this.spin, size: this.size, pulse: this.phase === 'shut' ? 1 - this.t / 50 : 0.3 + 0.3 * Math.sin(this.spin * 3), flash: this.phase === 'shut' ? Math.max(0, 0.8 - this.t / 18) : 0 };
    if (this.phase === 'come') { SOLID.draw(ctx, x, y, true, o); SOLID.draw(ctx, x, y, false, o); return; }
    SOLID.draw(ctx, x, y, true, o);
    if (this.phase === 'pull') {          // she is stretched out towards it as she goes in
      const k = this.k || 0, e = k * k, hx = lerp(this.her.x - cx, x, e), hy = lerp(this.her.y - cy, y + 15, e), s = Math.sin(Math.PI * k);
      ctx.save(); ctx.translate(hx, hy - 20); ctx.scale(1 + 0.55 * s, 1 - 0.28 * s); drawSheet(ctx, 'ghost_lady', Math.floor(g.frame / 5) % 7, 0, 20, { dir: this.side, scale: lerp(1, 0.72, e), alpha: 0.95 }); ctx.restore();
    } else prisoner(ctx, g, x, y, { dir: -this.side });
    SOLID.draw(ctx, x, y, false, o); if (this.phase === 'shut') prisoner(ctx, g, x, y, { dir: -this.side, alpha: 0.34 });
  }
  drawTop(top) { if (this.bars > 0) { top.fillStyle = '#000'; const h = Math.round(BAR * this.bars); top.fillRect(0, 0, W, h); top.fillRect(0, H - h, W, h); } }
}

// ------------------------------------------------------------------------------------------------ and lets her go
export class FreeScene {
  constructor(g, ball) {
    this.g = g; this.ball = ball; this.t = 0; this.phase = 'drift'; this.bars = 0;
    const p = g.player, s = ball.shards, side = s.x >= p.x ? 1 : -1; p.vx = 0; p.dir = side; g.playerFrozen = true; g.bannerObj = null;
    this.from = { x: s.x, y: s.y + 20 }; this.to = { x: p.x + side * 38, y: p.y - 6 };
    const gh = g.ghost; ball.holds = false; gh.at = { ...this.from }; gh.x = this.from.x; gh.y = this.from.y; gh.snapped = true; gh.face = -side; gh.scene = 99999; gh.force = 99999; gh.a = 0.9; this.side = side;
  }
  go(phase) { this.phase = phase; this.t = 0; }
  talking() { const g = this.g; this.age = (this.age || 0) + 1; if (this.age % 7 === 0) g.fx.souls(g.ghost.x, g.ghost.y - 20, 1, [[0.7, 0.85, 1]]); halo(g); }
  update() {
    const g = this.g, p = g.player, gh = g.ghost, fx = g.fx, t = ++this.t; p.vx = 0; p.dir = this.side; p.invT = Math.max(p.invT, 60); this.bars = Math.min(1, this.bars + 0.05); if (gh.at) halo(g);
    if (this.phase === 'drift') {          // she comes down to him
      const k = smooth(t / 80); gh.at.x = lerp(this.from.x, this.to.x, k); gh.at.y = lerp(this.from.y, this.to.y, k) - Math.sin(Math.PI * k) * 16; gh.x = gh.at.x; gh.y = gh.at.y;
      fx.light(gh.x, gh.y - 22, 80, 0.7, [0.6, 0.8, 1]); if (t % 3 === 0) fx.souls(gh.x, gh.y - 18, 1, [[0.7, 0.85, 1]]);
      if (t >= 96) { this.go('say'); g.talk(g.ladyLines('ballroom free'), () => this.go('home'), { high: p.y - g.camera.y > 160 }); }
    } else if (this.phase === 'home') {
      if (this.ball.taken) {          // ... and back into the wisp
        if (t === 24) { const x = gh.x, y = gh.y - 28; this.ball.taken = false; gh.at = null; gh.face = 0; gh.scene = 0; gh.force = 0; gh.a = 0; p.lan = { x, y, trail: [] }; A.sfx('item'); fx.ring(x, y, 50, [0.55, 0.78, 1], 30, 0.1); fx.flash([0.5, 0.75, 1], 0.2); fx.sparks(x, y, 26, [[0.7, 0.85, 1], [1, 1, 1]], 3); }
        if (t >= 70) this.finish();
      } else if (t === 10) { gh.at = null; gh.face = 0; g.ladyFades(); } else if (t >= 56) this.finish();
    }
  }
  finish() {
    const g = this.g, p = g.player, B = this.ball, gh = g.ghost, back = g.save.flags.got_lantern;
    if (gh.at) { gh.at = null; gh.face = 0; gh.scene = 0; gh.force = 0; gh.a = 0; } else if (gh.scene > 60) g.ladyFades();
    B.taken = false; B.holds = false; B.shards = null; g.save.flags.ball_freed = true;
    g.cutscene = null; g.playerFrozen = false; p.invT = Math.max(p.invT, 40); p.noBlink = true; g.saveGame();
    g.banner('SHE IS FREE', back ? 'SHE TRAVELS WITH YOU AGAIN' : 'THE WAY ON IS OPEN', 170, { y: 52, color: '#bcd8ff' });
  }
  drawWorld() {}
  drawTop(top) { if (this.bars > 0) { top.fillStyle = '#000'; const h = Math.round(BAR * this.bars); top.fillRect(0, 0, W, h); top.fillRect(0, H - h, W, h); } }
}
