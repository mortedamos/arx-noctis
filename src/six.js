// THE SIX.  Once, on the Glacier Road: the six men he killed in the war come along the road with him, floating.  They are hauntings, not foes - they have no health, never strike, and cannot be killed.
//  * He walks a little way in, and they rise up out of the snow behind him; the monsters of the road are not there that day (Game.loadRoom holds them back).
//  * They drift a few paces behind him, hang still when he stops, and hang there looking at him when he turns.  They never touch the ground.
//  * Strike one and he comes apart like breath on a cold morning, and after a little draws together again; the cold of it slows the hero for a few seconds.
//  * At the far end they stop, the Lady speaks, and they fade.  Save flag: six_done.  (Leave the road, or die on it, before then and it all begins again.)
// Her words: [lady six] in assets/dialogue.txt.
// Each of the six hidden SKULLS belongs to one of them (skull 1..6: the men of sixart.js in order).  Break it and he stands there a moment (Shade, below), looks at the hero, and comes apart.
import { soldier, SIX_W, SIX_H, SIX_AX, SIX_FEET, SWAY_FRAMES } from './sixart.js';
import { Audio_ as A } from './audio.js';
import { RUN } from './physics.js';
import { W, T, clamp, rand, overlap } from './util.js';

export const SIX_ROOM = 'i3', SIX_FLAG = 'six_done';
const COME = 12;          // tiles he walks into the road before they are behind him
const NEAR = 13;          // tiles short of the far end where the walk is over
const HUSH = 0.3;          // what is left of the music while they are with him
const FLOAT = 7, BOB = 2.5;          // how high off the ground they hang, and how far they rise and sink (px)
const APART = 270, BLOWN = 75, BACK = 180;          // frames, for one the sword has passed through: how long till he is whole; by when the last of him is lost to sight; and when it begins to come together again
const STAY = 190;          // frames the owner of a broken skull hangs there before he begins to go
// [how much of his picture is there: laid on, and laid on again as light; how blue it is at the least; how strong the glow about him; how much light he casts; how dark a hollow he stands in]
const FAINT = [0.46, 0.1, 0.05, 0.09, 1, 0];          // as the six go on their road
const PLAIN = [0.95, 0.35, 0.12, 0.13, 0.15, 0.7];          // the owner of a skull: there only a moment, in any room at all, so he must not be lost against it
// [which man (sixart.js), how far behind the hero his place is, in pixels]
const FILE = [[0, 32], [3, 52], [1, 72], [4, 93], [2, 114], [5, 136]];
const ease = q => { q = clamp(q, 0, 1); return q * q * q * (q * (q * 6 - 15) + 10); };
// THE LADY'S FADE (talkface.js): eased from one random height to the next, now and then far out of the world and always back again
const drift = s => { if (++s.t >= s.dur) { const far = s.to > 0.6 && Math.random() < 0.4; s.from = s.to; s.to = far ? rand(0.2, 0.4) : rand(0.68, 1); s.t = 0; s.dur = far || s.from < 0.6 ? rand(110, 190) : rand(90, 210); } };
const presence = s => s.from + (s.to - s.from) * ease(s.t / s.dur);
// his picture in crumbs of four dots, each with its own way to go: mostly the way the blow went ('away', in the picture's own facing), and up
const crumble = (pic, away) => {
  const d = pic.getContext('2d').getImageData(0, 0, SIX_W, SIX_H).data, there = (x, y) => d[(y * SIX_W + x) * 4 + 3] > 24, bits = [];
  for (let y = 0; y < SIX_H; y += 2) for (let x = 0; x < SIX_W; x += 2) if (there(x, y) || there(x + 1, y) || there(x, y + 1) || there(x + 1, y + 1)) bits.push({ x, y, vx: away * rand(0.1, 1.2) + rand(-0.35, 0.35), vy: rand(-0.8, 0.3), life: rand(28, BLOWN), ph: rand(0, 6.3) });
  return bits;
};
const blown = k => 22 * (1 - Math.exp(-k / 22));          // how far a crumb has got after k frames: fast off, then hanging

export class Six {
  constructor(g, def) {
    this.g = g; this.def = def; this.phase = 'wait'; this.t = 0; this.x0 = null; this.dir = 0; this.end = 0; this.men = []; this.hush = 1; this.done = 0; this.look = FAINT;
    this.trail = new Map();          // where he has set his feet, by every 8 pixels along the road: the ground they walk
    this.comp = document.createElement('canvas'); this.comp.width = SIX_W; this.comp.height = SIX_H;
  }
  ground(x, was) { const k = Math.round(x / 8); for (let d = 0; d < 20; d++) { const y = this.trail.get(k + d * this.dir) ?? this.trail.get(k - d * this.dir); if (y !== undefined) return y; } return was; }
  get busy() { return this.phase !== 'wait' && this.phase !== 'gone'; }          // (they are on the road: nothing else may speak up)
  rise(dir) {
    const g = this.g, p = g.player; this.dir = dir; this.phase = 'walk'; this.t = 0; this.end = dir > 0 ? this.def.w * T - NEAR * T : NEAR * T;
    this.men = FILE.map(([n, off], i) => { const x = p.x - dir * off; return { n, off, x, y: this.ground(x, p.y), born: 1 + i * 24, a: 0, apart: 0, away: dir, bits: null, pose: null, v: 0, lean: 0, lift: 0, moving: false, face: dir, hit: 0, s: { from: 0.8, to: rand(0.7, 1), t: rand(0, 80), dur: rand(100, 200) } }; });
    if (g.save.flags.got_silberzahn || !g.save.flags.sword_lost) A.sfx('hum');          // (the sword knows them)
  }
  pose(m) { return soldier(m.n, Math.floor((this.t + m.n * 23) / 9) % SWAY_FRAMES, m.moving); }
  // a swing of the sword: whoever it passes through comes apart.  Returns true if one did.
  struck(box, dir, id) {
    if (this.phase !== 'walk') return false;
    const g = this.g; let any = false;
    for (const m of this.men) {
      if (m.apart || m.a < 0.5 || m.hit === id || !overlap(box, { x: m.x - 8, y: m.y - 46, w: 16, h: 42 })) continue;
      m.pose = this.pose(m); m.bits = crumble(m.pose, dir * m.face);
      m.hit = id; m.apart = 1; m.away = dir; m.moving = false; m.v = 0; any = true;
      g.fx.burst(m.x, m.y - 27, 14, [[0.85, 0.93, 1], [0.45, 0.62, 0.9]], { speed: 1.5, s0: 6, s1: 1.5 });
    }
    if (any) { A.sfx('ghost'); g.player.chill(210); }
    return any;
  }
  // his skull is broken while they are walking the road: there is only the one of him, so he leaves his place, rises where it lay, and falls in again behind
  summon(n, x, y) { const m = this.men.find(q => q.n === n); if (!m) return; Object.assign(m, { x, y, born: this.t, a: 0, v: 0, apart: 0, bits: null, pose: null, s: { from: 0.97, to: 0.97, t: 0, dur: STAY + 100 } }); A.sfx('ghost'); }          // (and holds steady while he is seen: no fading away at the very moment)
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
      m.lift = FLOAT + Math.sin(this.t * 0.043 + m.n * 1.9) * BOB; m.lean += ((m.moving ? 0.13 : 0) - m.lean) * 0.07;
      m.a = this.phase === 'fade' ? 1 - ease((this.t - this.done - i * 40) / 150) : ease(age / 100); m.moving = false;
      if (m.apart) { if (++m.apart > APART) { m.apart = 0; m.bits = m.pose = null; } continue; }
      if (age < 70) { m.face = p.x >= m.x ? 1 : -1; continue; }
      const short = (p.x - this.dir * m.off - m.x) * this.dir;          // how far he is behind his place
      if (this.phase === 'walk' && short > 300) { m.x = p.x - this.dir * (m.off + 40); m.y = this.ground(m.x, m.y); m.born = this.t; m.a = 0; continue; }          // (left far behind: gone, and standing there again, nearer)
      const want = !still && short > (Math.abs(p.vx) > 0.25 ? 1 : 12) ? Math.min(RUN * 1.1, 0.25 + short * 0.055) : 0;          // (nothing that floats starts or stops at once)
      m.v += (want - m.v) * (want > m.v ? 0.09 : 0.07); if (m.v < 0.04 && !want) m.v = 0; m.x += m.v * this.dir; m.moving = m.v > 0.12;
      m.face = m.moving ? this.dir : p.x >= m.x ? 1 : -1;
      m.y += (this.ground(m.x, m.y) - m.y) * 0.09;
    }
    if (this.phase === 'walk' && p.onGround && !p.dead && !g.playerFrozen && !g.cutscene && g.state === 'play' && (p.x - this.end) * this.dir >= 0) {
      this.phase = 'speak';
      g.ladySays(g.ladyLines('six'), () => { g.save.flags[SIX_FLAG] = true; g.saveGame(); this.phase = 'fade'; this.done = this.t; }, 90, { high: true });          // (her words stand at the top, so that they stay in sight)
    }
    if (this.phase === 'fade' && this.t - this.done > this.men.length * 40 + 150) this.phase = 'gone';
  }
  draw(ctx, cx, cy) {
    if (this.phase === 'wait' || this.phase === 'gone') return;
    const g = this.g, c = this.comp.getContext('2d'), [veil, shine, blue, glow, lit, hollow] = this.look;
    if (this.lamp !== false && !g.hasWisp()) g.fx.light(g.player.x, g.player.y - 22, 56, 0.7, [0.7, 0.82, 1]);          // (without the wisp he would be lost in the dark ahead of them: their cold light takes him in too)
    for (let i = this.men.length - 1; i >= 0; i--) {          // (the farthest back first)
      const m = this.men[i], sx = Math.round(m.x - cx), sy = Math.round(m.y - cy); if (sx < -40 || sx > W + 40 || m.a < 0.02) continue;
      const q = m.apart > BACK ? ease((m.apart - BACK) / (APART - BACK)) : 0;          // (undone: how far he has come together again)
      const whole = !m.apart ? 1 : m.apart < 10 ? 1 - m.apart / 10 : ease((q - 0.6) / 0.4);          // (how much of the figure stands there as one)
      const body = !m.apart ? 1 : m.apart < 45 ? 1 - m.apart / 45 : q;          // (and of what goes with him: his glow, his motes, his light)
      const here = presence(m.s) * m.a, under = (1 - ease((this.t - m.born) / 100)) * 12, hy = Math.round(sy - m.lift + under);          // (a new one rises out of the snow)
      const pic = m.apart ? m.pose : this.pose(m);
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.clearRect(0, 0, SIX_W, SIX_H);
      c.globalAlpha = veil * here; c.drawImage(pic, 0, 0); c.globalCompositeOperation = 'lighter'; c.globalAlpha = shine * here; c.drawImage(pic, 0, 0);          // (lit from within, as her picture is)
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-atop'; c.fillStyle = `rgba(105,180,255,${(blue + 0.34 * (1 - here)).toFixed(3)})`; c.fillRect(0, 0, SIX_W, SIX_H);          // (the further gone, the bluer)
      c.globalCompositeOperation = 'source-over'; c.fillStyle = `rgba(205,238,255,${(0.75 * here).toFixed(3)})`; for (const [ex, ey] of pic.eyes) c.fillRect(ex, ey, 1, 1);          // (the eyes stay when little else does)
      if (hollow * here * body > 0.01) { const gr = ctx.createRadialGradient(sx, hy - 27, 6, sx, hy - 27, 25); gr.addColorStop(0, `rgba(4,9,22,${(hollow * here * body).toFixed(3)})`); gr.addColorStop(1, 'rgba(4,9,22,0)'); ctx.fillStyle = gr; ctx.fillRect(sx - 25, hy - 52, 50, 50); }          // (a darkness behind him, so that something pale shows against anything)
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const puff = (x, y, r, a) => { if (a < 0.005) return; const gr = ctx.createRadialGradient(x, y, 1, x, y, r); gr.addColorStop(0, `rgba(120,170,240,${a.toFixed(3)})`); gr.addColorStop(1, 'rgba(120,170,240,0)'); ctx.fillStyle = gr; ctx.fillRect(x - r, y - r, r * 2, r * 2); };
      puff(sx, hy - 28, 27, glow * here * body);
      if (m.apart && m.apart < 90) { const u = m.apart / 90; for (let k = 0; k < 3; k++) puff(sx + m.away * (6 + k * 8) * u * (2 - u), hy - 38 + k * 10 - u * 14, 7 + u * (11 + k * 4), 0.17 * (1 - u) * m.a); }          // (the mist of him, rolling off the way the blow went)
      ctx.restore();
      ctx.save(); ctx.translate(sx, hy); if (m.face < 0) ctx.scale(-1, 1); if (m.lean > 0.005 && !m.apart) ctx.transform(1, 0, -m.lean, 1, -m.lean * 24, 0);          // (gliding, he leans into it about the chest)
      if (whole > 0) { ctx.globalAlpha = whole; ctx.drawImage(this.comp, -SIX_AX, -SIX_FEET); }
      if (m.apart) {          // the crumbs of him: blown off and dying away, and later gathered in again
        const k = Math.min(m.apart, BLOWN), far = m.apart > BACK ? blown(BLOWN) * (1 - q) : blown(k);
        ctx.globalCompositeOperation = 'lighter';
        for (const b of m.bits) {
          const a = m.apart > BACK ? q * (1 - whole) : (1 - m.apart / b.life) * (1 - whole); if (a < 0.03) continue;
          const x = b.x + b.vx * far + Math.sin(b.ph + m.apart * 0.07) * far * 0.13, y = b.y + b.vy * far - (m.apart > BACK ? (1 - q) * 6 : m.apart * 0.09), size = far > 12 ? 1 : 2;
          ctx.globalAlpha = Math.min(1, a * 1.2) * 0.7 * here; ctx.drawImage(pic, b.x, b.y, 2, 2, Math.round(x) - SIX_AX, Math.round(y) - SIX_FEET, size, size);
        }
      }
      ctx.restore();
      ctx.save(); ctx.globalCompositeOperation = 'lighter';          // pale motes rising about him, and past where his feet should be
      for (let k = 0; k < 7; k++) { const s = Math.abs(Math.sin(k * 91.7 + m.n * 13.3)) % 1, u = (this.t * (0.004 + 0.003 * s) + k / 7 + s) % 1, v = Math.sin(Math.PI * u) * 0.45 * m.a * body; ctx.fillStyle = `rgba(190,226,255,${v.toFixed(3)})`; ctx.fillRect(Math.round(sx - 9 + s * 18 + Math.sin(u * 5 + k) * 2), Math.round(sy + 1 - u * 32), 1, 1); }
      ctx.restore();
      if (body > 0.02) g.fx.light(m.x, m.y - 30, 44, (0.36 + 0.16 * here) * lit * m.a * body, [0.62, 0.76, 1]);          // (the light holds while they waver: on the dark road both together lost them altogether)
    }
  }
}

// THE OWNER OF A BROKEN SKULL: man n, for a few moments, where it lay.  He is a sight and nothing more - the sword goes through him and nothing comes of it.  (Drawn as the Six are, only plainer to see.)
export class Shade extends Six {
  constructor(g, n, x, y) {
    super(g, null); this.phase = 'walk'; this.lamp = false; this.over = false; this.look = PLAIN;
    this.men = [{ n, x, y, born: 0, a: 0, apart: 0, away: 0, bits: null, pose: null, lean: 0, lift: FLOAT, moving: false, face: g.player.x >= x ? 1 : -1, s: { from: 0.97, to: 0.97, t: 0, dur: 1 } }];          // (steady: he is not there long enough to waver)
    A.sfx('ghost');
  }
  struck() { return false; }
  update() {
    const m = this.men[0], p = this.g.player; this.t++;
    m.lift = FLOAT + Math.sin(this.t * 0.043 + m.n * 1.9) * BOB; m.a = ease(this.t / 55);
    if (!m.apart) { m.face = p.x >= m.x ? 1 : -1; if (this.t >= STAY) { m.pose = this.pose(m); m.bits = crumble(m.pose, 0); m.apart = 1; } }          // (and goes up in motes)
    else if (++m.apart > BLOWN) this.over = true;
  }
}
