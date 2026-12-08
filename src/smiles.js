// THE SMILES over the Black Water (ferry.js): eyes and grinning mouths in the dark behind the raft, bat-sized and smaller, made of the same purple and blue fire that the wizards and the haunted
// portraits throw.  They gather (the eyes before the mouth), waver in and out of the world like ghosts, brighten, spit, and are gone.  They are not there to be struck: only what they throw is.
//   purple spits the wizards' orb; blue lets go a wisp that follows (a blade cuts it).
import { Projectile, HomingWisp } from './projectiles.js';
import { Audio_ as A } from './audio.js';
import { W, clamp, rand } from './util.js';

const hs = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };
const ease = q => { q = clamp(q, 0, 1); return q * q * q * (q * (q * 6 - 15) + 10); };
const TONE = {
  purple: { core: '#f1dcff', mid: '#b46bff', low: '#5a22b0', glow: [0.7, 0.3, 1], c0: [0.85, 0.55, 1], c1: [0.35, 0.1, 0.75] },
  blue: { core: '#e0f2ff', mid: '#62aeff', low: '#1d46b8', glow: [0.4, 0.7, 1], c0: [0.55, 0.85, 1], c1: [0.1, 0.3, 1] },
};
// the two parts of one face, as dots [x, y, which of the three tones]: 17 across, the eyes just above the mouth
function shapes(kind) {
  const eyes = [], mouth = [], A8 = 8;
  for (const s of [-1, 1]) for (const [x, y, t] of [[5, -6, 1], [4, -6, 0], [3, -5, 0], [2, -4, 1], [4, -5, 0], [3, -4, 1]]) eyes.push([s * x, y, t]);
  for (let x = -A8; x <= A8; x++) {
    const u = x / A8, bend = 1 - u * u, lift = 2 * Math.pow(Math.abs(u), 4), top = Math.round(2.3 * bend - lift); let bot = Math.round(5.3 * bend - lift);
    if (kind === 'torn') bot += Math.round((hs(x, 4) - 0.5) * 2);
    mouth.push([x, top, 0]); if (bot > top) mouth.push([x, bot, 0]);
    for (let y = top + 1; y < bot; y++) {
      const i = x + A8;
      const tooth = kind === 'clench' ? i % 3 !== 0 && y !== Math.round((top + bot) / 2) : kind === 'needle' ? (i % 3 === 0 && y - top <= 1) || (i % 3 === 2 && bot - y <= 1) : hs(x, 9) < 0.45 && (hs(x, 2) < 0.5 ? y - top <= 2 : bot - y <= 1);
      mouth.push([x, y, tooth ? 1 : 2]);
    }
  }
  return { eyes, mouth };
}
const KINDS = ['needle', 'torn', 'clench'];
const SHAPES = Object.fromEntries(KINDS.map(k => [k, shapes(k)]));
function dots(ctx, list, x, y, tn, a, wob, hot) {
  const col = [tn.core, tn.mid, tn.low];
  for (const [dx, dy, t] of list) {
    const j = Math.round(Math.sin(wob * 0.09 + dx * 0.55) * 0.55);          // (it wavers, as flame does)
    ctx.globalAlpha = a * (t === 2 ? 0.6 : 0.85 + 0.15 * Math.sin(wob * 0.3 + dx + dy * 2));
    ctx.fillStyle = hot && t === 1 ? tn.core : col[t]; ctx.fillRect(x + dx, y + dy + j, 1, 1);
  }
  ctx.globalAlpha = 1;
}

const GATHER = 70, STAY = 250, LEAVE = 85, FLARE = 160, SPIT = FLARE + 32, LIFE = GATHER + STAY + LEAVE;
const COUNT = 4, DMG = 7;
// THE LADY'S FADE (talkface.js): eased from one random height to the next, now and then far out of the world and always back again
const waver = () => ({ from: rand(0.25, 1), to: rand(0.25, 1), t: rand(0, 80), dur: rand(90, 190) });
const drift = s => { if (++s.t >= s.dur) { const far = s.to > 0.6 && Math.random() < 0.4; s.from = s.to; s.to = far ? rand(0.2, 0.4) : rand(0.68, 1); s.t = 0; s.dur = far || s.from < 0.6 ? rand(110, 190) : rand(90, 210); } };
const solidness = s => s.from + (s.to - s.from) * ease(s.t / s.dur);
const flareOf = f => (f.t > FLARE && f.t < FLARE + 34 ? Math.sin((f.t - FLARE) / 34 * Math.PI) : 0);

export class Smiles {
  constructor(g) { this.g = g; this.list = []; this.begin(); }
  // a voyage begins: the first comes after a while, the others one by one
  begin() { if (this.list.every(f => f.t <= 0)) this.list = Array.from({ length: COUNT }, (_, i) => ({ i, t: -(90 + i * 105), x: 0, y: 0, kind: KINDS[i % 3], tone: i % 2 ? 'blue' : 'purple', s: waver() })); }
  // a place on the screen for it: in the dark above the water, not right over the hero's head, not on top of another
  place(f) {
    const g = this.g, hero = g.player.x - g.camera.x; let x = 0, y = 0;
    for (let n = 0; n < 12; n++) { x = rand(30, W - 30); y = rand(36, 118); if (Math.abs(x - hero) > 56 && this.list.every(o => o === f || o.t <= 0 || Math.abs(o.x - x) + Math.abs(o.y - y) > 66)) break; }
    f.x = x; f.y = y; f.kind = KINDS[Math.floor(rand(0, 3))]; f.tone = Math.random() < 0.5 ? 'blue' : 'purple'; f.s = waver();
  }
  // under: the raft is under way with him on it (only then do new ones come, and only then do they spit)
  step(g, under, course) {
    const p = g.player;
    for (const f of this.list) {
      if (f.t <= 0) { if (under && ++f.t === 1) this.place(f); continue; }
      f.t++; f.x -= 0.2 * (course || 0.4); drift(f.s);
      if (!under && f.t < GATHER + STAY) f.t = GATHER + STAY;          // (the crossing is over: they leave)
      if (f.t > LIFE) { f.t = -Math.round(rand(30, 150)); continue; }
      if (under && f.t === SPIT && f.x > 14 && f.x < W - 14 && !p.dead && !g.playerFrozen) {
        const x = g.camera.x + f.x, y = g.camera.y + f.y - 4, a = Math.atan2(p.y - 20 - y, p.x - x);
        g.addProjectile(f.tone === 'blue' ? new HomingWisp(x, y, Math.cos(a) * 0.9, Math.sin(a) * 0.9, DMG, 'blue') : new Projectile(x, y, Math.cos(a) * 1.5, Math.sin(a) * 1.5, 'orb', { dmg: DMG, life: 240 }));
        A.sfx('cast'); g.fx.ring(x, y, 16, TONE[f.tone].glow, 14, 0.25);
      }
    }
  }
  draw(ctx, cx, cy, frame) {
    const g = this.g;
    for (const f of this.list) {
      if (f.t <= 0 || f.t > LIFE) continue;
      const flare = flareOf(f), solid = Math.max(solidness(f.s), Math.min(1, flare * 1.4)), tn = TONE[f.tone];          // (it always comes back before it spits)
      const ea = ease(f.t / GATHER) * (1 - ease((f.t - GATHER - STAY) / LEAVE)) * solid, ma = ease((f.t - 26) / GATHER) * (1 - ease((f.t - GATHER - STAY + 20) / LEAVE)) * solid;
      const x = Math.round(f.x), y = Math.round(f.y + Math.sin((f.t + f.i * 40) * 0.035) * 2);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = tn.mid; ctx.shadowBlur = 7;
      dots(ctx, SHAPES[f.kind].mouth, x, y, tn, ma, frame + f.i * 17, false);
      dots(ctx, SHAPES[f.kind].eyes, x, y, tn, ea, frame + f.i * 29, flare > 0.3);
      ctx.restore();
      const wx = f.x + cx, wy = y + cy;
      g.fx.glow(wx, wy, 14, tn.glow, 0.18 * ea);
      for (const s of [-1, 1]) g.fx.glow(wx + s * 3.5, wy - 5, 4 + 2 * flare, tn.glow, (0.2 + 0.3 * flare) * ea);
      if ((frame + f.i) % 5 === 0 && ea > 0.3) {
        const src = Math.random() < 0.35 ? SHAPES[f.kind].eyes : SHAPES[f.kind].mouth, d = src[Math.floor(Math.random() * src.length)];
        g.fx.emit({ x: wx + d[0], y: wy + d[1], vx: rand(-0.12, 0.12), vy: -rand(0.1, 0.35), life: rand(16, 28), s0: 3, s1: 0.5, c0: tn.c0, c1: tn.c1, a0: 0.75 * ea, a1: 0, kind: 6 });
      }
    }
  }
}
