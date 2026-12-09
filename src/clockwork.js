// The works of the Brazen Hierophant: the PENDULUM he sets swinging and THE HOURS (two great hands of light, and a third that sweeps the whole dial).  Here too is the cog BELT the Boiler Golem's floor turns into.
// The solid things are painted dot by dot at the game's own scale and then turned, so that they sit with the sprites; the light they give off is the effects layer's.
// None of them is a projectile: he owns them (see BossColossus), so no sword, Lacuna Shard or boss damage factor touches them.  Their damage is whatever he hands them.
import { gearSprite } from './world.js';
import { Audio_ as A } from './audio.js';
import { COLORS } from './fx.js';
import { drawText } from './font.js';
import { clamp, rand, overlap } from './util.js';

const DEG = Math.PI / 180, TAU = Math.PI * 2;
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

// ================================================================================================ THE HOURS
// Angles are measured like a clock's: 0 is twelve o'clock, and they grow clockwise.
const dirOf = a => [Math.sin(a), -Math.cos(a)];
const LEN = 620;          // (long enough to leave the screen from anywhere on it)
// frames: the two hands fade in (harmless) -> they stand, live -> the third hand shows itself at twelve (harmless) -> it goes once round the dial (4 s) -> everything fades
export const HOURS = { fade: 64, stand: 80, cue: 40, sweep: 240, out: 24 };
const SPEC = {          // half-width of the lit part, and how far from its line it hurts
  hour: { hw: 7, hurt: 5, body: '#c8902c', hi: '#fff2b4', low: '#6a4412', glow: 'rgba(255,196,80,' },
  minute: { hw: 5, hurt: 3.5, body: '#d8ab48', hi: '#fff8d0', low: '#76521a', glow: 'rgba(255,214,110,' },
  second: { hw: 3, hurt: 2.5, body: '#ff7a48', hi: '#ffe8c8', low: '#8a2410', glow: 'rgba(255,100,60,' },
};
const HANDS = {};
// one hand, lying along +x from the hub (at x = 0, in the middle row): a soft glow, a brass blade with a bright spine and rivets, and near the hub the ornament that tells the three apart
function handArt(kind) {
  if (HANDS[kind]) return HANDS[kind];
  const S = SPEC[kind], H = 40, mid = 20, c = canvas(LEN, H), g = c.getContext('2d'), px = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  px(8, mid - S.hw - 4, LEN - 8, S.hw * 2 + 8, S.glow + '0.14)'); px(8, mid - S.hw - 2, LEN - 8, S.hw * 2 + 4, S.glow + '0.26)');
  px(8, mid - S.hw + 1, LEN - 8, S.hw * 2 - 1, S.body); px(8, mid - S.hw + 1, LEN - 8, 1, S.hi); px(8, mid + S.hw - 1, LEN - 8, 1, S.low);
  px(8, mid, LEN - 8, 1, S.hi);          // (the light running down the middle of it)
  for (let x = 20; x < LEN; x += 14) { px(x, mid - Math.max(1, S.hw - 3), 2, 1, S.low); px(x, mid + Math.max(1, S.hw - 3), 2, 1, S.hi); }
  const disc = (cx, r, col) => { for (let y = -r; y <= r; y++) { const w = Math.floor(Math.sqrt(r * r - y * y)); px(cx - w, mid + y, w * 2 + 1, 1, col); } };
  const diamond = (cx, rw, rh, col) => { for (let y = -rh; y <= rh; y++) { const w = Math.round(rw * (1 - Math.abs(y) / (rh + 1))); px(cx - w, mid + y, w * 2 + 1, 1, col); } };
  if (kind === 'hour') { disc(52, 13, S.low); disc(52, 12, S.body); disc(52, 7, S.hi); disc(52, 5, S.low); diamond(76, 10, 9, S.low); diamond(76, 8, 7, S.body); px(70, mid, 13, 1, S.hi); }
  else if (kind === 'minute') { diamond(66, 18, 10, S.low); diamond(66, 16, 8, S.body); diamond(66, 8, 3, S.low); px(52, mid, 29, 1, S.hi); }
  else { disc(40, 6, S.low); disc(40, 5, S.body); disc(40, 2, S.hi); }
  return (HANDS[kind] = c);
}

// does the line from (x, y) along (dx, dy) pass within `pad` of this box?  (the line is clipped against the box, grown by pad)
export function rayHits(x, y, dx, dy, box, pad) {
  let t0 = 8, t1 = LEN;
  for (const [o, d, lo, hi] of [[x, dx, box.x - pad, box.x + box.w + pad], [y, dy, box.y - pad, box.y + box.h + pad]]) {
    if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) return false; continue; }
    const a = (lo - o) / d, b = (hi - o) / d; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
    if (t0 > t1) return false;
  }
  return true;
}

// a time of day for the two great hands: well apart, and at least one of them reaching down toward the floor (or they would not trouble anyone standing on it)
export function randomHours(rnd = Math.random) {
  for (let i = 0; i < 200; i++) {
    const h = Math.floor(rnd() * 12), m = Math.floor(rnd() * 12) * 5, ha = (h * 30 + m / 2) % 360, ma = m * 6;
    const apart = Math.abs(((ha - ma + 540) % 360) - 180), low = a => Math.abs(a - 180) <= 70;
    if (apart >= 60 && (low(ha) || low(ma))) return { h, m, ha: ha * DEG, ma: ma * DEG };
  }
  return { h: 4, m: 40, ha: 140 * DEG, ma: 240 * DEG };
}

export class ClockHands {
  constructor(x, y, dmg) {
    this.x = x; this.y = y; this.dmg = dmg; this.t = 0; this.done = false; this.time = randomHours(); this.phase = 'fade'; this.a = 0; this.second = 0;
  }
  // the live hands this frame, as [kind, angle]
  live() {
    const T = HOURS, t = this.t, a = T.fade, b = a + T.stand + T.cue, c = b + T.sweep, out = [];
    if (t < a || t >= c) return out;
    out.push(['hour', this.time.ha], ['minute', this.time.ma]);
    if (t >= b) out.push(['second', this.second]);
    return out;
  }
  step(g) {
    const T = HOURS, a = T.fade, cue = a + T.stand, b = cue + T.cue, c = b + T.sweep, t = ++this.t, p = g.player, fx = g.fx;
    this.phase = t < a ? 'fade' : t < cue ? 'stand' : t < b ? 'cue' : t < c ? 'sweep' : 'out';
    this.second = this.phase === 'sweep' ? (t - b) / T.sweep * TAU : 0;
    if (t === 2) A.sfx('toll');
    if (t === a) { A.sfx('toll'); g.shake(4, 16); fx.flash([1, 0.85, 0.5], 0.35); fx.ring(this.x, this.y, 130, [1, 0.8, 0.35], 26, 0.1); for (const ang of [this.time.ha, this.time.ma]) { const [dx, dy] = dirOf(ang); for (let s = 30; s < 260; s += 22) fx.sparks(this.x + dx * s, this.y + dy * s, 2, COLORS.gold, 2.2); } }
    if (t === cue) A.sfx('tick');
    if (this.phase === 'cue' && (t - cue) % 12 === 0) A.sfx('tick');
    if (this.phase === 'sweep') { if ((t - b) % 15 === 0) A.sfx('tick'); const [dx, dy] = dirOf(this.second); for (const s of [60, 130, 210]) fx.glow(this.x + dx * s, this.y + dy * s, 18, [1, 0.45, 0.2], 0.4); }
    if (t === c) { A.sfx('toll'); fx.ring(this.x, this.y, 150, [1, 0.85, 0.5], 30, 0.08); }
    if (this.phase !== 'out') for (const [ang, k] of [[this.time.ha, 1], [this.time.ma, 1]]) { const [dx, dy] = dirOf(ang), s = 40 + ((t * 3 * k) % 220); fx.light(this.x + dx * s, this.y + dy * s, 70, this.phase === 'fade' ? 0.3 : 0.8, [1, 0.8, 0.45]); fx.light(this.x + dx * 90, this.y + dy * 90, 70, this.phase === 'fade' ? 0.25 : 0.6, [1, 0.8, 0.45]); }
    fx.light(this.x, this.y, 150, 0.8, [1, 0.82, 0.5]);
    // the hurt: whichever live hand crosses him.  (A dash is untouchable - see Player: invT - and so goes clean through them.)
    if (!p.dead) {
      const box = p.hurtbox;
      for (const [kind, ang] of this.live()) {
        const [dx, dy] = dirOf(ang); if (!rayHits(this.x, this.y, dx, dy, box, SPEC[kind].hurt)) continue;
        if (p.dashT > 0) { if (t % 2 === 0) fx.sparks(p.x, p.y - 18, 3, COLORS.gold, 2.6); continue; }
        const side = Math.sign((p.x - this.x) * dy - (box.y + box.h / 2 - this.y) * dx) || 1, away = Math.sign(side * dy) || 1;          // (thrown off the side of the hand he is on)
        if (p.hurt(this.dmg, p.x - away * 8)) { fx.sparks(p.x, p.y - 18, 14, COLORS.gold, 4); break; }
      }
    }
    if (t >= c + T.out) this.done = true;
  }
  draw(ctx, cx, cy) {
    const T = HOURS, t = this.t, a = T.fade, cue = a + T.stand, b = cue + T.cue, c = b + T.sweep, x = Math.round(this.x - cx), y = Math.round(this.y - cy);
    const fade = this.phase === 'out' ? Math.max(0, 1 - (t - c) / T.out) : 1, born = Math.min(1, t / a);
    ctx.save(); ctx.imageSmoothingEnabled = false;
    // the dial: sixty marks and the four numbers
    ctx.globalAlpha = 0.75 * born * fade;
    for (let i = 0; i < 60; i++) { const [dx, dy] = dirOf(i * 6 * DEG), big = i % 5 === 0, r = 98; ctx.fillStyle = big ? '#ffe9a8' : '#a87c30'; ctx.fillRect(Math.round(x + dx * r) - (big ? 1 : 0), Math.round(y + dy * r) - (big ? 1 : 0), big ? 3 : 1, big ? 3 : 1); }
    for (const [txt, i] of [['XII', 0], ['III', 3], ['VI', 6], ['IX', 9]]) { const [dx, dy] = dirOf(i * 30 * DEG); drawText(ctx, txt, Math.round(x + dx * 86), Math.round(y + dy * 86) - 4, { align: 'center', color: '#e8c070', outline: '#1a0c04', font: 'body' }); }          // (the body face: the display face would write "Xii")
    const hand = (kind, ang, alpha) => { const art = handArt(kind); ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y); ctx.rotate(ang - Math.PI / 2); ctx.drawImage(art, 0, -20); ctx.restore(); };
    // the warning: the hand shows faint and brightens, with a thin line that flickers down its middle (as the floor marks of the other attacks fill)
    const warn = (kind, ang, k) => { hand(kind, ang, 0.12 + 0.45 * k); const [dx, dy] = dirOf(ang); ctx.globalAlpha = 0.35 + 0.65 * k; ctx.fillStyle = SPEC[kind].hi; for (let s = 12 + (t % 10); s < LEN * k; s += 10) { const px = Math.round(x + dx * s), py = Math.round(y + dy * s); if (px > -4 && px < 388 && py > -4 && py < 220) ctx.fillRect(px - 1, py - 1, 2, 2); } };
    if (this.phase === 'fade') { warn('hour', this.time.ha, born); warn('minute', this.time.ma, born); }
    else { hand('hour', this.time.ha, 0.96 * fade); hand('minute', this.time.ma, 0.96 * fade); }
    if (this.phase === 'cue') { warn('second', 0, (t - cue) / T.cue); const k = (t - cue) % 20; ctx.globalAlpha = 0.9; ctx.fillStyle = '#ffd0a0'; for (let i = 0; i < 3; i++) { const [dx, dy] = dirOf((10 + i * 9 + k * 0.4) * DEG), r = 70, px = Math.round(x + dx * r), py = Math.round(y + dy * r); ctx.fillRect(px - 1, py - 1, 3, 3); } }          // (three dots run clockwise from twelve: which way it will go)
    else if (this.phase === 'sweep') { for (let i = 3; i >= 1; i--) hand('second', this.second - i * 3.5 * DEG, 0.2 - i * 0.045); hand('second', this.second, 1); }
    else if (this.phase === 'out') hand('second', 0, 0.9 * fade);
    // the boss of the dial
    ctx.globalAlpha = born * fade; const sp = gearSprite(15, 10, 0); ctx.translate(x, y); ctx.rotate(this.t * 0.02); ctx.drawImage(sp, -sp.width / 2, -sp.height / 2);
    ctx.restore();
  }
}

// ================================================================================================ TURN BACK
// His last working: the hours run BACKWARD, to the night she knocked.  A red hand goes once round the wrong way (a dash goes through it) while the two great hands spin, ghostly and harmless; and then they
// stick, every time, at three minutes to four.  While they strain there he cannot let go of them, and nothing shields him.
export const BACK = { fade: 56, back: 200, stuck: 210, out: 36 };
export const STUCK_H = (3 * 30 + 57 / 2) * DEG, STUCK_M = 57 * 6 * DEG;
export class TurnBack {
  constructor(x, y, dmg) { this.x = x; this.y = y; this.dmg = dmg; this.t = 0; this.done = false; this.phase = 'fade'; this.second = 0; this.ha = STUCK_H + 1.5 * TAU; this.ma = STUCK_M + 6 * TAU; }
  step(g) {
    const T = BACK, a = T.fade, b = a + T.back, c = b + T.stuck, t = ++this.t, p = g.player, fx = g.fx;
    this.phase = t < a ? 'fade' : t < b ? 'back' : t < c ? 'stuck' : 'out';
    if (t === 2 || t === a) A.sfx('toll');
    if (this.phase === 'fade' && t % 12 === 0) A.sfx('tick');
    if (this.phase === 'back') {
      const k = (t - a) / T.back, e = 1 - (1 - k) * (1 - k);          // (fast at first, slowing as they near that minute)
      this.ha = STUCK_H + (1 - e) * 1.5 * TAU; this.ma = STUCK_M + (1 - e) * 6 * TAU; this.second = -k * TAU;
      if ((t - a) % 8 === 0) A.sfx('tick');
      const [dx, dy] = dirOf(this.second); for (const s of [60, 130, 210]) fx.glow(this.x + dx * s, this.y + dy * s, 18, [1, 0.3, 0.2], 0.4);
      for (let i = 0; i < 3; i++) { const r = rand(40, 150), q = rand(0, TAU); fx.emit({ x: this.x + Math.sin(q) * r, y: this.y - Math.cos(q) * r, vx: -Math.cos(q) * 2.2 - Math.sin(q) * 0.6, vy: -Math.sin(q) * 2.2 + Math.cos(q) * 0.6, life: 22, s0: 4, s1: 1, c0: [1, 0.9, 0.55], c1: [0.8, 0.45, 0.1], a0: 0.9, a1: 0, kind: 1 }); }          // (motes streaming round the wrong way)
      // the red hand: whoever it crosses (a dash goes clean through)
      if (!p.dead && t - a > 10 && rayHits(this.x, this.y, dx, dy, p.hurtbox, SPEC.second.hurt)) {
        if (p.dashT > 0) { if (t % 2 === 0) fx.sparks(p.x, p.y - 18, 3, COLORS.gold, 2.6); }
        else if (p.hurt(this.dmg, p.x - (Math.sign(dy) || 1) * 8)) fx.sparks(p.x, p.y - 18, 14, COLORS.gold, 4);
      }
    }
    if (t === b) { A.sfx('toll'); A.sfx('block'); g.shake(6, 24); fx.flash([1, 0.85, 0.55], 0.35); fx.ring(this.x, this.y, 130, [1, 0.8, 0.4], 28, 0.1); }
    if (this.phase === 'stuck') {          // they strain at it
      const j = (t - b) % 22, kick = j < 8 ? Math.abs(Math.sin(j * 1.2)) * 0.07 : 0; this.ha = STUCK_H + kick * 0.25; this.ma = STUCK_M + kick;
      if (j === 0) { A.sfx('tick'); A.sfx('gear'); g.shake(1.5, 6); const [dx, dy] = dirOf(this.ma); fx.sparks(this.x + dx * 80, this.y + dy * 80, 8, COLORS.gold, 3); }
    }
    if (t === c) { A.sfx('toll'); fx.ring(this.x, this.y, 150, [1, 0.5, 0.3], 30, 0.08); }
    fx.light(this.x, this.y, 150, 0.8, [1, 0.82, 0.5]);
    if (t >= c + T.out) this.done = true;
  }
  draw(ctx, cx, cy) {
    const T = BACK, t = this.t, a = T.fade, b = a + T.back, c = b + T.stuck, x = Math.round(this.x - cx), y = Math.round(this.y - cy);
    const fade = this.phase === 'out' ? Math.max(0, 1 - (t - c) / T.out) : 1, born = Math.min(1, t / 30);
    ctx.save(); ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 0.75 * born * fade;
    for (let i = 0; i < 60; i++) { const [dx, dy] = dirOf(i * 6 * DEG), big = i % 5 === 0, r = 98; ctx.fillStyle = big ? '#ffe9a8' : '#a87c30'; ctx.fillRect(Math.round(x + dx * r) - (big ? 1 : 0), Math.round(y + dy * r) - (big ? 1 : 0), big ? 3 : 1, big ? 3 : 1); }
    for (const [txt, i] of [['XII', 0], ['III', 3], ['VI', 6], ['IX', 9]]) { const [dx, dy] = dirOf(i * 30 * DEG); drawText(ctx, txt, Math.round(x + dx * 86), Math.round(y + dy * 86) - 4, { align: 'center', color: '#e8c070', outline: '#1a0c04', font: 'body' }); }
    const hand = (kind, ang, alpha) => { const art = handArt(kind); ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y); ctx.rotate(ang - Math.PI / 2); ctx.drawImage(art, 0, -20); ctx.restore(); };
    if (this.phase === 'back') for (let i = 3; i >= 1; i--) { hand('minute', this.ma + i * 0.16, 0.14 - i * 0.03); hand('hour', this.ha + i * 0.05, 0.14 - i * 0.03); }          // (the trail of their spinning)
    const great = this.phase === 'stuck' ? 0.66 : this.phase === 'out' ? 0.6 * fade : 0.34 * born;          // (ghostly while they spin, and spent when they stick: only the red hand ever hurts)
    hand('hour', this.ha, great); hand('minute', this.ma, great);
    if (this.phase === 'fade') { hand('second', 0, 0.15 + 0.55 * t / a); const k = t % 20; ctx.globalAlpha = 0.9; ctx.fillStyle = '#ffd0a0'; for (let i = 0; i < 3; i++) { const [dx, dy] = dirOf(-(10 + i * 9 + k * 0.4) * DEG), r = 70; ctx.fillRect(Math.round(x + dx * r) - 1, Math.round(y + dy * r) - 1, 3, 3); } }          // (three dots run from twelve the WRONG way)
    else if (this.phase === 'back') { for (let i = 3; i >= 1; i--) hand('second', this.second + i * 3.5 * DEG, 0.2 - i * 0.045); hand('second', this.second, 1); }
    ctx.globalAlpha = born * fade; const sp = gearSprite(15, 10, 0); ctx.translate(x, y); ctx.rotate(this.phase === 'stuck' ? Math.sin(t * 0.8) * 0.06 : -t * 0.05); ctx.drawImage(sp, -sp.width / 2, -sp.height / 2);
    ctx.restore();
  }
}

// ================================================================================================ THE PENDULUM
// Hung far above the roof, so that it sweeps a wide, shallow arc: low enough at the bottom of the swing to be jumped or dashed, high above a standing man at either end.
// A blow from it throws him, like the Boiler Golem's fists.  A DASH takes him clear of it whichever way he goes - through it or away: dash while it is coming and it cannot touch him until it is well past.
const BLADE = { w: 76, h: 40 };
const CUT = { x: 26, up: 4, down: 15 };          // what actually cuts: a box round the crescent, a good deal inside the picture (half its width, and how far above and below its middle)
const REACH = 175, CLEAR = 60;          // (a dash counts against it from this far off, and keeps it off him for this many frames)
const BLOW = { kb: 6.6, lift: 4.4, stun: 42, inv: 94, fling: true };
let BLADE_ART = null, ROD_ART = null;
function bladeArt() {          // a great crescent of steel under a brass collar; its middle is at (38, 18)
  if (BLADE_ART) return BLADE_ART;
  const c = canvas(BLADE.w, BLADE.h), g = c.getContext('2d'), px = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  for (let x = 0; x < BLADE.w; x++) {
    const u = (x - 37.5) / 38, belly = Math.round(18 + 19 * Math.sqrt(Math.max(0, 1 - u * u))), back = Math.round(18 + 3 * (1 - u * u) - 12 * Math.pow(Math.abs(u), 3));          // the curved edge below, the shallow back above, the horns turned up
    if (belly <= back) continue;
    px(x, back, 1, belly - back + 1, '#0d0f16'); px(x, back + 1, 1, belly - back - 1, '#767e94'); px(x, back + 1, 1, 2, '#b6bed2');
    const edge = Math.max(back + 2, belly - 5); px(x, edge, 1, belly - edge, '#c9d2e4'); px(x, belly - 2, 1, 1, '#ffffff');
    if (x % 7 === 3 && edge - back > 6) px(x, back + 5, 1, 2, '#4a5064');
  }
  px(30, 6, 16, 15, '#12090a'); px(31, 7, 14, 13, '#8a6220'); px(31, 7, 14, 2, '#f0cc70'); px(31, 18, 14, 2, '#4a3310'); px(34, 2, 8, 6, '#6a4c1c'); px(34, 2, 8, 1, '#d8b050');
  for (const [x, y] of [[33, 10], [41, 10], [33, 15], [41, 15]]) { px(x, y, 2, 2, '#2a1c0a'); px(x, y, 1, 1, '#ffe9a8'); }
  return (BLADE_ART = c);
}
function rodArt() {          // one length of the rod: two brass bars joined by links, repeated down it
  if (ROD_ART) return ROD_ART;
  const c = canvas(9, 16), g = c.getContext('2d'), px = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  px(1, 0, 3, 16, '#12090a'); px(5, 0, 3, 16, '#12090a'); px(2, 0, 1, 16, '#c89a3c'); px(6, 0, 1, 16, '#8a6220'); px(0, 6, 9, 4, '#12090a'); px(1, 7, 7, 2, '#a87c30'); px(2, 7, 1, 1, '#ffe9a8');
  return (ROD_ART = c);
}

export class Pendulum {
  // x: the middle of the swing; floor: the floor's height; swings: how many times it crosses; side: the end it starts from (-1 left, 1 right); half: frames to cross once
  constructor(x, floor, o = {}) {
    this.px = x; this.floor = floor; this.py = floor - 440; this.L = floor - 24 - this.py; this.amp = Math.asin((o.reach || 178) / this.L); this.swings = o.swings || 3; this.half = o.half || 90; this.side = o.side || 1; this.dmg = o.dmg || 20; this.warn = o.warn || 60; this.t = 0; this.done = false; this.ang = this.side * this.amp; this.alpha = 0; this.passed = -1; this.clear = 0;
  }
  bob(ang = this.ang) { return [this.px + Math.sin(ang) * this.L, this.py + Math.cos(ang) * this.L]; }
  // the part of it that cuts: the blade (a box round the crescent)
  get box() { const [x, y] = this.bob(); return { x: x - CUT.x, y: y - CUT.up, w: CUT.x * 2, h: CUT.up + CUT.down }; }
  get swinging() { return this.t > this.warn && this.t <= this.warn + this.swings * this.half; }
  step(g) {
    const t = ++this.t, fx = g.fx, p = g.player, end = this.warn + this.swings * this.half, OUT = 36;
    if (t <= this.warn) { this.alpha = Math.min(1, t / 30); this.ang = this.side * this.amp; if (t === 2) A.sfx('gear'); if (t % 10 === 0) A.sfx('tick'); }
    else if (t <= end) {          // each crossing eases away from one end, is fastest at the bottom, and eases into the other
      const k = t - this.warn, was = this.bob()[0]; this.ang = this.side * this.amp * Math.cos(Math.PI * k / this.half); this.alpha = 1;
      const n = Math.floor((k + this.half / 2) / this.half); if (Math.abs(this.ang) < 0.12 * this.amp * 2 && n !== this.passed) { this.passed = n; A.sfx('whoosh'); g.shake(1.5, 8); }
      const [bx, by] = this.bob(); fx.sparks(bx + rand(-24, 24), by + 14, 1, [[0.85, 0.9, 1], [0.5, 0.6, 0.8]], 1.4, { gy: 0.05 });
      const v = bx - was, gap = p.x - bx, coming = Math.abs(gap) < 40 || Math.sign(gap) === Math.sign(v) || Math.abs(v) < 2.5;          // (on him, heading for him, or hanging at the end of its swing about to come back)
      if (this.clear > 0) this.clear--;
      if (p.dashT > 0 && coming && Math.abs(gap) < REACH) this.clear = CLEAR;          // (each dash counts afresh)
      if (!p.dead && overlap(this.box, p.hurtbox)) {
        if (this.clear > 0) { if (t % 3 === 0) fx.sparks(p.x, p.y - 18, 2, COLORS.gold, 2.2); }
        else p.hurt(this.dmg, p.x - (Math.sign(v) || -this.side) * 10, BLOW);          // (thrown along the way it was swinging)
      }
    } else { this.alpha = Math.max(0, 1 - (t - end) / OUT); if (t >= end + OUT) this.done = true; }
    const [bx, by] = this.bob(); fx.light(bx, by, 80, 0.7 * this.alpha, [0.8, 0.85, 1]);
  }
  draw(ctx, cx, cy) {
    const t = this.t;
    ctx.save(); ctx.imageSmoothingEnabled = false;
    if (t <= this.warn) {          // the whole path it will take, dotted in the air, and the stretch of floor where it comes low enough to hit a standing man
      const k = t / this.warn;
      ctx.globalAlpha = 0.5 + 0.5 * k;
      for (let i = -18; i <= 18; i++) { if ((i + 18 + Math.floor(t / 4)) % 2) continue; const [x, y] = this.bob(this.amp * i / 18), px = Math.round(x - cx), py = Math.round(y - cy) + 12; ctx.fillStyle = '#1a0c04'; ctx.fillRect(px - 3, py - 3, 6, 6); ctx.fillStyle = '#ffe0a0'; ctx.fillRect(px - 2, py - 2, 4, 4); }
      let lo = null, hi = null; for (let i = -40; i <= 40; i++) { const [x, y] = this.bob(this.amp * i / 40); if (y + CUT.down >= this.floor - 36) { if (lo === null) lo = x - CUT.x; hi = x + CUT.x; } }
      if (lo !== null) { ctx.globalAlpha = 0.12 + 0.2 * k; ctx.fillStyle = '#ffb050'; ctx.fillRect(Math.round(lo - cx), Math.round(this.floor - 36 - cy), Math.round(hi - lo), 36); ctx.globalAlpha = 0.5 + 0.5 * k; ctx.fillRect(Math.round(lo - cx), Math.round(this.floor - 1 - cy), Math.round((hi - lo) * k), 1); }
    }
    ctx.globalAlpha = this.alpha;
    const rod = rodArt(), len = this.L - 14, from = Math.max(0, Math.floor((cy - this.py) / 16) * 16 - 32);          // (only the length that can be on the screen)
    ctx.translate(this.px - cx, this.py - cy); ctx.rotate(-this.ang);
    for (let s = from; s < len; s += 16) ctx.drawImage(rod, -4, Math.round(s));
    ctx.drawImage(bladeArt(), -BLADE.w / 2, Math.round(this.L) - 18);
    ctx.restore();
    if (this.swinging) { ctx.save(); ctx.globalAlpha = 0.16; ctx.fillStyle = '#cfe0ff'; for (let i = 1; i <= 4; i++) { const k = t - this.warn - i * 2; if (k < 0) continue; const [x, y] = this.bob(this.side * this.amp * Math.cos(Math.PI * k / this.half)); ctx.fillRect(Math.round(x - cx) - 26 + i * 3, Math.round(y - cy) + 12 - i, 52 - i * 6, 2); } ctx.restore(); }          // (a faint wake behind the blade)
  }
}

// ================================================================================================ THE BELT
// The floor turned into a cog belt: it carries whoever stands on it, and now and then (with a rattle and a blink of its arrows) it turns the other way.
export class CogBelt {
  constructor(floor, width, speed = 0.9) { this.floor = floor; this.width = width; this.speed = speed; this.t = 0; this.dir = Math.random() < 0.5 ? -1 : 1; this.v = 0; this.off = 0; this.next = 300; this.WARN = 54; }
  get warning() { return this.next <= this.WARN; }
  // returns the speed to carry the hero with this frame
  step(g) {
    this.t++; this.next--;
    if (this.next === this.WARN) A.sfx('gear');
    if (this.warning && this.next % 9 === 0) A.sfx('tick');
    if (this.next <= 0) { this.dir = -this.dir; this.next = Math.round(rand(250, 390)); A.sfx('gear'); g.shake(2, 10); }
    this.v += clamp(this.dir * this.speed - this.v, -0.07, 0.07); this.off += this.v;
    const cam = g.camera; if (this.t % 5 === 0) g.fx.sparks(cam.x + rand(0, 384), this.floor - 1, 1, COLORS.gold, 1.2, { gy: 0.08 });
    return this.v;
  }
  draw(ctx, cx, cy) {
    const y = Math.round(this.floor - cy), x0 = Math.max(16, Math.floor(cx) - 24), x1 = Math.min(this.width - 16, Math.floor(cx) + 408), w = Math.round(x1 - x0);
    if (w <= 0) return;
    ctx.save();
    ctx.fillStyle = '#12090a'; ctx.fillRect(Math.round(x0 - cx), y, w, 11);          // the trough it runs in
    const wrap = (v, m) => ((v % m) + m) % m;
    for (let x = Math.floor(x0 / 10) * 10 - 10 + wrap(this.off, 10); x < x1; x += 10) {          // the slats of the belt
      const l = Math.max(x0, x), r = Math.min(x1, x + 8); if (r <= l) continue; const sx = Math.round(l - cx), sw = Math.round(r - l);
      ctx.fillStyle = '#8a6220'; ctx.fillRect(sx, y, sw, 5); ctx.fillStyle = '#e8c66a'; ctx.fillRect(sx, y, sw, 1); ctx.fillStyle = '#4a3310'; ctx.fillRect(sx, y + 4, sw, 1);
    }
    const sp = gearSprite(6, 8, 0);
    for (let x = Math.floor(x0 / 48) * 48 + 24; x < x1; x += 48) { if (x < x0) continue; ctx.save(); ctx.translate(Math.round(x - cx), y + 8); ctx.rotate(this.off / 6); ctx.drawImage(sp, -sp.width / 2, -sp.height / 2); ctx.restore(); }
    // arrows over it, showing which way it runs; they blink and turn red before it reverses
    const hot = this.warning, show = !hot || Math.floor(this.next / 6) % 2 === 0;
    if (show) {
      ctx.fillStyle = hot ? '#ff6040' : '#ffd070'; const d = this.dir;
      for (let x = Math.floor(x0 / 64) * 64 - 64 + wrap(this.off, 64); x < x1; x += 64) { if (x < x0 + 4 || x > x1 - 6) continue; const sx = Math.round(x - cx); ctx.globalAlpha = 0.75; for (let r = -3; r <= 3; r++) ctx.fillRect(sx + d * (3 - Math.abs(r)), y - 8 + r, 2, 1); }
    }
    ctx.restore();
  }
}
