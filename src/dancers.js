// THE PHANTOM DANCERS of the Ballroom: a lord and a lady of the old court, still turning about each other.  They travel with the room's waltz - a long swell of movement on every second beat, falling back between to a slow
// drift that never quite stops (swing, below) - and when they meet a
// wall, a floor or a ceiling they spring off it a new way (planks they pass through).  Touching them hurts; they strike at nothing.  One couple is one creature.
// Their pictures are made in dancerart.js: long dead, in velvet gone nearly black, in three couples' colours between them.  The light in their eyes swells and dies away, slowly, each couple to its own time.
import { Enemy } from './enemies.js';
import { dancerFrame, warmDancers, COLOURINGS, MID, GROUND, TURNS, FLARES } from './dancerart.js';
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

// a place on the picture to the nearest dot of the screen, not of the art: the picture is drawn K times the art's size, and a slow drift rounded to whole art-pixels goes in hops
export const fine = (g, v) => Math.round(v * g.K) / g.K;
const WHITE = new WeakMap();
const white = c => { let w = WHITE.get(c); if (!w) { w = document.createElement('canvas'); w.width = c.width; w.height = c.height; const g = w.getContext('2d'); g.drawImage(c, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); WHITE.set(c, w); } return w; };
const MOON = [0.62, 0.68, 0.95], DUST = [[0.82, 0.94, 1], [0.32, 0.36, 0.7]], EYES = [0.35, 0.95, 1];          // (the thin cold light about them, the dust they shed, and the light of their eyes)
const SOFT = { kind: 0, size: 4 };          // (the dust thrown off them comes in soft motes: hard square sparks look wrong against them)
let made = 0;          // (colourings, and the timing of the eyes, are dealt out in turn)

export class PhantomDancers extends Enemy {
  constructor(g, x, y, o) {
    super(g, x, y + 22, 28, 44, o); this.hp = this.maxHp = 34; this.dmg = 10; this.xp = 24; this.gravity = false; this.kbRes = 0.8; this.name = 'phantom dancers'; this.deathFx = [[0.75, 0.84, 0.96], [0.26, 0.22, 0.5]];
    const a = rand(TAU); this.aim(Math.cos(a), Math.sin(a)); this.th = rand(TAU); this.flare = 0; this.trail = []; this.born = 0; this.bornAll = 1;
    this.always = true; this.nudge = 5;          // (they go on dancing about the room whether he is looking or not; nudge: room for their heads in the bestiary's frame)
    const n = made++; this.set = n % COLOURINGS; this.eyeAt = (n * 149) % 1000; this.eyeBeat = 340 + (n * 67) % 90; warmDancers();
  }
  // THE LIGHT IN THEIR EYES, 0 .. 1: it swells, stays a little, dies away and is gone a while - some six or seven seconds the round, never quite evenly; hers (who = 1) a moment behind his
  eyeLight(who) { const t = this.g.frame + this.eyeAt - who * 50, w = 0.5 - 0.5 * Math.cos(TAU * (t + 40 * Math.sin(t / 157 + this.eyeAt)) / this.eyeBeat), k = Math.max(0, Math.min(1, (w - 0.16) / 0.72)); return k * k * (3 - 2 * k); }
  // a couple steps out of the air (ballroom.js, when one that was struck down comes back): fading in over n steps, and neither to be hurt nor hurting till it is there
  appear(n) { this.born = this.bornAll = n; this.harmless = this.invuln = true; this.alpha = 0; const fx = this.g.fx; fx.ring(this.x, this.cy, 46, [0.5, 0.62, 0.9], 30, 0.1); fx.sparks(this.x, this.cy, 14, DUST, 2.2, SOFT); A.sfx('ghost'); }
  seen() { const c = this.g.camera; return Math.abs(this.x - c.x - W / 2) < W / 2 + 70 && Math.abs(this.cy - c.y - H / 2) < H / 2 + 70; }          // (only what can be seen sheds light and dust: there is only so much light to go round)
  // the way they are heading (never so flat or so steep that they only slide to and fro along one line)
  aim(x, y) { const sx = x < 0 ? -1 : 1, sy = y < 0 ? -1 : 1; x = Math.max(0.45, Math.abs(x)); y = Math.max(0.32, Math.abs(y)); const m = Math.hypot(x, y); this.hx = sx * x / m; this.hy = sy * y / m; }
  ai(g) {
    if (this.born > 0) {          // (still taking shape: they turn on the spot)
      this.born--; this.alpha = 1 - this.born / this.bornAll; this.vx = this.vy = 0; this.th += 0.07;
      if (this.born % 3 === 0 && this.seen()) { g.fx.emit({ x: this.x + rand(-18, 18), y: this.y - rand(0, 40), vx: rand(-0.15, 0.15), vy: -rand(0.2, 0.7), life: rand(24, 44), s0: rand(3, 6), s1: 1, c0: [0.6, 0.72, 0.95], c1: [0.18, 0.16, 0.4], a0: 0.7, a1: 0, kind: 0 }); g.fx.glow(this.x, this.cy, 30, MOON, 0.16 * this.alpha); }
      if (this.seen()) this.eyeGlow(g);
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
    if (g.frame % 10 === 0) g.fx.emit({ x: this.x + rand(-14, 14), y: this.y - rand(2, 18), vx: rand(-0.1, 0.1), vy: -rand(0.1, 0.3), life: rand(34, 60), s0: rand(2, 4), s1: 1, c0: [0.5, 0.62, 0.88], c1: [0.16, 0.14, 0.34], a0: 0.5, a1: 0, kind: 0 });
    g.fx.glow(this.x, this.cy, 24, MOON, 0.07); g.fx.light(this.x, this.cy, 56, 0.34, MOON); this.eyeGlow(g);
  }
  // the little light each lit eye sheds
  eyeGlow(g) { const al = this.alpha === undefined ? 1 : this.alpha; for (const [x, y, who] of dancerFrame(this.set, this.picture()).eyes) { const k = this.eyeLight(who) * al; if (k > 0.03) g.fx.glow(this.x - MID + x + 0.5, this.y + (this.lift || 0) - GROUND + y + 0.5, 3.5, EYES, 0.36 * k); } }
  blocked(x, y) { const room = this.g.room, hw = this.w / 2 - 1; for (let ty = Math.floor((y - this.h + 2) / T); ty <= Math.floor((y - 1) / T); ty++) for (let tx = Math.floor((x - hw) / T); tx <= Math.floor((x + hw) / T); tx++) if (room.solid(tx, ty)) return true; return false; }
  physics() {          // no weight; walls, floors and ceilings turn them away, planks do not
    if (this.flashT > 0) this.flashT--; if (this.hurtT > 0) this.hurtT--;
    if (!this.vx && !this.vy) return; const k = this.slowT > 0 ? 0.6 : 1; let hit = false;
    if (this.blocked(this.x + this.vx * k, this.y)) { this.hx = -this.hx; hit = true; } else this.x += this.vx * k;
    if (this.blocked(this.x, this.y + this.vy * k)) { this.hy = -this.hy; hit = true; } else this.y += this.vy * k;
    if (hit) { const a = Math.atan2(this.hy, this.hx) + rand(-0.4, 0.4), sx = Math.sign(this.hx), sy = Math.sign(this.hy); this.aim(Math.abs(Math.cos(a)) * sx, Math.abs(Math.sin(a)) * sy); this.vx = this.vy = 0; this.g.fx.sparks(this.x, this.cy, 4, DUST, 1.6, SOFT); }
  }
  picture() { const turn = Math.floor((((this.th % TAU) + TAU) % TAU) / TAU * TURNS) % TURNS, flare = Math.max(0, Math.min(FLARES - 1, Math.round((this.flare || 0) * (FLARES - 1)))); return flare * TURNS + turn; }
  draw(ctx, cx, cy) {
    const at = (img, x, y, alpha) => { ctx.save(); ctx.globalAlpha = alpha; ctx.translate(fine(this.g, x - cx), fine(this.g, y - cy + (this.lift || 0))); ctx.drawImage(img, -MID, -GROUND); ctx.restore(); };
    for (let k = this.trail.length - 1; k >= 0; k--) { const [x, y, i] = this.trail[k]; at(dancerFrame(this.set, i).body, x, y, 0.2 - k * 0.055); }
    const f = dancerFrame(this.set, this.picture()), al = this.alpha === undefined ? 1 : this.alpha; at(f.pic, this.x, this.y, al);
    ctx.save(); ctx.translate(fine(this.g, this.x - cx) - MID, fine(this.g, this.y - cy + (this.lift || 0)) - GROUND);          // (the eyes: left dark in the picture, and lit here)
    for (const [x, y, who] of f.eyes) { const k = this.eyeLight(who) * al; if (k < 0.02) continue; ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = k; ctx.fillStyle = '#8fd8d0'; ctx.fillRect(x, y, 1, 1); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.34 * k; ctx.fillStyle = '#46dce6'; ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); }
    ctx.restore();
    if (this.flashT > 0) at(white(f.body), this.x, this.y, 0.75);
  }
}
