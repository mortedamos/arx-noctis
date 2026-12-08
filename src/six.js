// THE SIX.  Once, on the Glacier Road: the six men he killed in the war walk the road with him.  They are hauntings, not foes - they have no health, never strike, and cannot be killed.
//  * He walks a little way in, and they stand up out of the snow behind him; the monsters of the road are not there that day (Game.loadRoom holds them back).
//  * They walk a few paces behind him, stop when he stops, and stand looking at him when he turns.
//  * Strike one and he falls, and rises again, and the cold of it slows the hero for a few seconds.
//  * At the far end they stop, the Lady speaks, and they fade.  Save flag: six_done.  (Leave the road, or die on it, before then and it all begins again.)
// Her words: [lady six] in assets/dialogue.txt.
import { soldier, SIX_W, SIX_H, SIX_AX, SIX_FEET, WALK_FRAMES } from './sixart.js';
import { Audio_ as A } from './audio.js';
import { RUN } from './physics.js';
import { W, T, clamp, rand, overlap } from './util.js';

export const SIX_ROOM = 'i3', SIX_FLAG = 'six_done';
const COME = 12;          // tiles he walks into the road before they are behind him
const NEAR = 13;          // tiles short of the far end where the walk is over
const HUSH = 0.3;          // what is left of the music while they are with him
// [which man (sixart.js), how far behind the hero his place is, in pixels]
const FILE = [[0, 32], [3, 52], [1, 72], [4, 93], [2, 114], [5, 136]];
const ease = q => { q = clamp(q, 0, 1); return q * q * q * (q * (q * 6 - 15) + 10); };
// THE LADY'S FADE (talkface.js): eased from one random height to the next, now and then far out of the world and always back again
const drift = s => { if (++s.t >= s.dur) { const far = s.to > 0.6 && Math.random() < 0.4; s.from = s.to; s.to = far ? rand(0.2, 0.4) : rand(0.68, 1); s.t = 0; s.dur = far || s.from < 0.6 ? rand(110, 190) : rand(90, 210); } };
const presence = s => s.from + (s.to - s.from) * ease(s.t / s.dur);

export class Six {
  constructor(g, def) {
    this.g = g; this.def = def; this.phase = 'wait'; this.t = 0; this.x0 = null; this.dir = 0; this.end = 0; this.men = []; this.hush = 1; this.done = 0;
    this.trail = new Map();          // where he has set his feet, by every 8 pixels along the road: the ground they walk
    this.comp = document.createElement('canvas'); this.comp.width = SIX_W; this.comp.height = SIX_H;
  }
  ground(x, was) { const k = Math.round(x / 8); for (let d = 0; d < 20; d++) { const y = this.trail.get(k + d * this.dir) ?? this.trail.get(k - d * this.dir); if (y !== undefined) return y; } return was; }
  get busy() { return this.phase !== 'wait' && this.phase !== 'gone'; }          // (they are on the road: nothing else may speak up)
  rise(dir) {
    const g = this.g, p = g.player; this.dir = dir; this.phase = 'walk'; this.t = 0; this.end = dir > 0 ? this.def.w * T - NEAR * T : NEAR * T;
    this.men = FILE.map(([n, off], i) => { const x = p.x - dir * off; return { n, off, x, y: this.ground(x, p.y), born: 1 + i * 24, a: 0, down: 0, away: dir, dist: 0, moving: false, face: dir, hit: 0, s: { from: 0.8, to: rand(0.7, 1), t: rand(0, 80), dur: rand(100, 200) } }; });
    if (g.save.flags.got_silberzahn || !g.save.flags.sword_lost) A.sfx('hum');          // (the sword knows them)
  }
  // a swing of the sword: whoever it passes through falls.  Returns true if one did.
  struck(box, dir, id) {
    if (this.phase !== 'walk') return false;
    const g = this.g; let any = false;
    for (const m of this.men) {
      if (m.down || m.a < 0.5 || m.hit === id || !overlap(box, { x: m.x - 8, y: m.y - 42, w: 16, h: 42 })) continue;
      m.hit = id; m.down = 1; m.away = dir; m.moving = false; any = true;
      g.fx.burst(m.x, m.y - 22, 14, [[0.85, 0.93, 1], [0.45, 0.62, 0.9]], { speed: 1.5, s0: 6, s1: 1.5 });
    }
    if (any) { A.sfx('ghost'); g.player.chill(210); }
    return any;
  }
  update() {
    const g = this.g, p = g.player; if (this.x0 === null) this.x0 = p.x;
    if (this.phase === 'gone') { if (this.hush < 1) A.hush = this.hush = Math.min(1, this.hush + 0.004); return; }
    if (p.onGround && !p.dead) this.trail.set(Math.round(p.x / 8), p.y);
    if (this.phase === 'wait') { if (p.onGround && !p.dead && !g.playerFrozen && !g.cutscene && !g.trans && Math.abs(p.x - this.x0) > COME * T) this.rise(Math.sign(p.x - this.x0)); return; }
    this.t++;
    if (this.phase !== 'fade' && this.hush > HUSH) A.hush = this.hush = Math.max(HUSH, this.hush - 0.006);
    if (this.t % 2 === 0) g.fx.emit({ x: g.camera.x + rand(-30, W + 30), y: g.camera.y - 6, vx: rand(-0.3, 0.05), vy: rand(0.3, 0.8), life: rand(180, 300), s0: rand(2, 3.6), s1: rand(1.5, 2.5), c0: [0.92, 0.97, 1], a0: 0.85, a1: 0.5, kind: 0 });          // (the snow comes thicker)
    const still = p.dead || this.phase === 'fade' || (this.phase === 'walk' && p.dir !== this.dir);          // (he has turned to look at them: they stand.  At the end of the road they come up to their places behind him)
    for (const [i, m] of this.men.entries()) {
      drift(m.s); const age = this.t - m.born;
      m.a = this.phase === 'fade' ? 1 - ease((this.t - this.done - i * 40) / 150) : ease(age / 100); m.moving = false;
      if (m.down) { if (++m.down > 160) m.down = 0; continue; }
      if (age < 70) { m.face = p.x >= m.x ? 1 : -1; continue; }
      const short = (p.x - this.dir * m.off - m.x) * this.dir;          // how far he is behind his place
      if (this.phase === 'walk' && short > 300) { m.x = p.x - this.dir * (m.off + 40); m.y = this.ground(m.x, m.y); m.born = this.t; m.a = 0; continue; }          // (left far behind: gone, and standing there again, nearer)
      if (!still && short > (Math.abs(p.vx) > 0.25 ? 1 : 12)) { const v = Math.min(RUN * 1.1, 0.25 + short * 0.055); m.x += v * this.dir; m.dist += v; m.moving = true; }
      m.face = m.moving ? this.dir : p.x >= m.x ? 1 : -1;
      m.y += (this.ground(m.x, m.y) - m.y) * 0.18;
    }
    if (this.phase === 'walk' && p.onGround && !p.dead && !g.playerFrozen && !g.cutscene && g.state === 'play' && (p.x - this.end) * this.dir >= 0) {
      this.phase = 'speak';
      g.ladySays(g.ladyLines('six'), () => { g.save.flags[SIX_FLAG] = true; g.saveGame(); this.phase = 'fade'; this.done = this.t; }, 90, { high: true });          // (her words stand at the top, so that they stay in sight)
    }
    if (this.phase === 'fade' && this.t - this.done > this.men.length * 40 + 150) this.phase = 'gone';
  }
  draw(ctx, cx, cy) {
    if (this.phase === 'wait' || this.phase === 'gone') return;
    const g = this.g, c = this.comp.getContext('2d');
    if (!g.hasWisp()) g.fx.light(g.player.x, g.player.y - 22, 56, 0.7, [0.7, 0.82, 1]);          // (without the wisp he would be lost in the dark ahead of them: their cold light takes him in too)
    for (let i = this.men.length - 1; i >= 0; i--) {          // (the farthest back first)
      const m = this.men[i], sx = Math.round(m.x - cx), sy = Math.round(m.y - cy); if (sx < -40 || sx > W + 40 || m.a < 0.02) continue;
      const fallen = m.down ? ease(m.down / 24) * (1 - ease((m.down - 105) / 55)) : 0, here = presence(m.s) * m.a * (1 - 0.55 * fallen);
      const pic = soldier(m.n, m.moving ? Math.floor(m.dist / 2.6) % WALK_FRAMES : -1);
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.clearRect(0, 0, SIX_W, SIX_H);
      c.globalAlpha = here; c.drawImage(pic, 0, 0); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.9 * here; c.drawImage(pic, 0, 0);
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-atop'; c.fillStyle = `rgba(105,180,255,${(0.05 + 0.34 * (1 - here)).toFixed(3)})`; c.fillRect(0, 0, SIX_W, SIX_H);          // (the further gone, the bluer)
      const glow = ctx.createRadialGradient(sx, sy - 22, 2, sx, sy - 22, 24); glow.addColorStop(0, `rgba(96,140,196,${(0.24 * here).toFixed(3)})`); glow.addColorStop(1, 'rgba(96,140,196,0)'); ctx.fillStyle = glow; ctx.fillRect(sx - 24, sy - 46, 48, 46);
      ctx.save(); ctx.translate(sx, sy + Math.round((1 - ease((this.t - m.born) / 100)) * 7)); if (fallen) ctx.rotate(m.away * 1.45 * fallen); if (m.face < 0) ctx.scale(-1, 1); ctx.drawImage(this.comp, -SIX_AX, -SIX_FEET); ctx.restore();
      ctx.fillStyle = `rgba(200,222,244,${(0.45 * m.a).toFixed(3)})`; for (let k = 0; k < 9; k++) { const s = Math.abs(Math.sin(k * 91.7 + m.n * 13.3)) % 1, u = Math.abs(Math.sin(k * 47.3 + m.n * 7.1)) % 1; ctx.fillRect(Math.round(sx - 9 + s * 19), Math.round(sy - u * u * 5), 1, 1); }
      g.fx.light(m.x, m.y - 24, 46, (0.85 + 0.35 * here) * m.a, [0.62, 0.76, 1]);          // (the light holds while they waver: on the dark road both together lost them altogether)
    }
  }
}
