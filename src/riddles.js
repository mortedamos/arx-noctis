// THE RIDDLE ROOMS (put late on the map, each with a Tinctura Exaltationis in a chest that opens when the riddle is answered):
//   The Year      - the Household Vaults, under the Catacombs.  A statue that has forgotten the year, and four stone slabs by its feet (RiddleStatue, YearSlab): a blow carves the next numeral; set 1541.
//   The Knell     - the top of the Bell Tower Descent.  Four bells: strike one and the household rings a peal, a note longer each round; answer it bell for bell (Carillon, CarillonBell).
//   The Manifold  - steampipes.js (off the Escapement).   The Likenesses - limner.js (off the Portrait Gallery).
// What the statue says is in assets/dialogue.txt: [statue year] (the first time, and again), [statue year after] (once it is answered).
import { Audio_ as A } from './audio.js';
import { text as dtext } from './dialogue.js';
import { IMG } from './assets.js';
import { drawText } from './font.js';
import { bellArt, PIVOT_Y, CLAPPER_Y } from './bellart.js';

export const YEAR = [1, 5, 4, 1];
const STATUE_SC = 0.72;
const cache = {}, canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

// ---------------------------------------------------------------------------------------------- THE YEAR
export class RiddleStatue {
  constructor(x, y, o, flags) { this.x = x; this.y = y; this.flag = o.flag; this.t = 0; this.talked = false; this.dead = false; this.flags = flags; }
  get box() { const im = IMG.cemetery_statue, w = Math.round(im.width * STATUE_SC * 0.7), h = Math.round(im.height * STATUE_SC); return { x: this.x - w / 2, y: this.y - h, w, h }; }
  update(g) { this.t++; g.fx.light(this.x, this.y - 30, 58, 0.26 + 0.05 * Math.sin(this.t * 0.03), g.save.flags[this.flag] ? [1, 0.85, 0.5] : [0.6, 0.7, 1]); }
  interact(g) {
    const S = g.save, done = !!S.flags[this.flag]; let raw;          // (it never says whether a year is too early or too late: the year is easily looked up)
    if (done) raw = dtext('statue year after') || 'Fifteen forty-one. Yes. Of course. Thank you. What I was set to keep is in the chest: it is yours.';
    else if (!this.talked && !S.flags.yr_heard) raw = dtext('statue year') || 'Time passes strangely when you are a statue, and you forget things. What year is it? Strike the stones by my feet.';
    else raw = dtext('statue year again') || 'What year is it? I know I had it. Strike the stones by my feet.';
    this.talked = true; S.flags.yr_heard = true;
    const boxes = String(raw).split(' ~ '), run = i => { if (i < boxes.length) g.showDialog(boxes[i], { name: 'The Statue', font: 'mixed', onClose: () => run(i + 1) }); }; run(0); A.sfx('select'); return true;
  }
  draw(ctx, cx, cy) { const im = IMG.cemetery_statue, w = Math.round(im.width * STATUE_SC), h = Math.round(im.height * STATUE_SC); ctx.drawImage(im, Math.round(this.x - cx - w / 2), Math.round(this.y - cy - h), w, h); }
}
// A headstone of the Graveyard pack's (the same stone as the Lady's), with a numeral cut into its face in the castle's own display letters: a pale lip where the light catches the lower edge of the cut, the cut itself dark.
function slabArt(v) {
  const key = 'slab' + v; if (cache[key]) return cache[key];
  const c = canvas(23, 32), g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  if (IMG.gy_stone) g.drawImage(IMG.gy_stone, 0, 0); else { g.fillStyle = '#6a657c'; g.fillRect(0, 0, 23, 32); }
  drawText(g, String(v), 12.4, 10.6, { scale: 2, color: 'rgba(226,220,204,0.55)', align: 'center', font: 'display' });
  drawText(g, String(v), 11.4, 9.6, { scale: 2, color: '#17121c', align: 'center', font: 'display' });
  return cache[key] = c;
}
export class YearSlab {
  constructor(x, y, o, flags) { this.x = x; this.y = y; this.i = o.i; this.flag = o.flag; this.v = flags['yr_d' + o.i] ?? o.v; this.prev = this.v; this.k = 99; this.cool = 0; this.pulse = 0; this.t = o.i * 9; this.dead = false; }
  get box() { return { x: this.x - 12, y: this.y - 32, w: 24, h: 32 }; }
  get cutting() { return this.k < 22; }
  hit(g) {          // a blow carves the next numeral (nine follows eight, and nought follows nine); no bounce, and no mana
    if (this.cool > 0 || g.save.flags[this.flag]) return false;
    this.prev = this.v; this.v = (this.v + 1) % 10; g.save.flags['yr_d' + this.i] = this.v; this.k = 0; this.cool = 22; A.sfx('click');
    g.fx.smoke(this.x, this.y - 20, 4, { c0: [0.62, 0.58, 0.52], c1: [0.42, 0.4, 0.36], a: 0.36, s0: 4, s1: 11, l: 0.6 }); g.fx.sparks(this.x, this.y - 20, 6, [[0.74, 0.7, 0.62], [0.5, 0.46, 0.4]], 1.8, { gy: 0.1 });
    return false;
  }
  check(g) {
    const all = g.props.filter(p => p instanceof YearSlab);
    if (all.length === 4 && all.every(d => d.v === YEAR[d.i]) && !g.save.flags[this.flag]) {
      g.save.flags[this.flag] = true; A.sfx('seal'); g.shake(2, 24); g.fx.flash([1, 0.85, 0.5], 0.2);
      for (const d of all) { d.pulse = 90; g.fx.sparks(d.x, d.y - 20, 14, [[1, 1, 1], [1, 0.85, 0.4]], 3, { gy: 0.05 }); }
      g.popup((all[0].x + all[3].x) / 2, this.y - 52, 'THE YEAR IS REMEMBERED', '#ffe9a0');
    }
  }
  update(g) {
    this.t++; if (this.cool > 0) this.cool--; if (this.pulse > 0) this.pulse--;
    if (this.k < 22) {          // the chisel works down the face of the stone: dust and chips at the cut, and a tap
      const k = ++this.k, ly = this.y - 32 + 8 + (k / 22) * 18, lx = this.x + Math.sin(k * 1.7) * 5;
      if (k % 2 === 0) g.fx.smoke(lx, ly, 1, { c0: [0.6, 0.56, 0.5], c1: [0.42, 0.4, 0.36], a: 0.3, s0: 3, s1: 8, l: 0.55 });
      if (k % 3 === 0) { g.fx.sparks(lx, ly, 2, [[0.72, 0.68, 0.6], [0.5, 0.46, 0.4]], 1.3, { gy: 0.1 }); A.tone(1500 - (k % 9) * 90, 650, 0.045, 'square', 0.03); }
      if (k === 22) this.check(g);
    }
    g.fx.light(this.x, this.y - 20, 24, 0.18 + (this.pulse ? 0.22 : 0), g.save.flags[this.flag] ? [1, 0.85, 0.4] : [0.8, 0.68, 0.4]);
  }
  draw(ctx, cx, cy) {
    const x = Math.round(this.x - cx) - 11, y = Math.round(this.y - cy) - 32;
    ctx.fillStyle = 'rgba(0,0,0,0.38)'; ctx.fillRect(x - 1, y + 30, 25, 2);
    ctx.drawImage(slabArt(this.cutting ? this.prev : this.v), x, y);
    if (this.cutting) { const h = Math.round(8 + (this.k / 22) * 18); ctx.drawImage(slabArt(this.v), 0, 0, 23, h, x, y, 23, h); }          // (the new numeral takes the stone from the top downwards, over the old)
  }
}

// ---------------------------------------------------------------------------------------------- THE KNELL
// Four bells of the Bell Tower's own sprite (bellart.js), each of another metal: bronze, verdigris, iron and silver.
const NOTES = [196, 233, 294, 349], BELL_RGB = [[1, 0.7, 0.3], [0.4, 1, 0.8], [0.8, 0.6, 1], [0.8, 0.9, 1]], METAL = [null, ['#3fa08a', 0.4], ['#2a2840', 0.55], ['#c8d4ee', 0.5]];
function bellSprite(i) {
  const key = 'bell' + i; if (cache[key]) return cache[key];
  const art = bellArt().swinging, c = canvas(art.width, art.height), g = c.getContext('2d'); g.drawImage(art, 0, 0);
  if (METAL[i]) { g.globalCompositeOperation = 'source-atop'; g.globalAlpha = METAL[i][1]; g.fillStyle = METAL[i][0]; g.fillRect(0, 0, c.width, c.height); }
  return cache[key] = c;
}
export class CarillonBell {
  constructor(x, y, o) { this.x = x; this.y = y; this.i = o.i; this.swing = 0; this.lit = 0; this.t = o.i * 13; this.dead = false; }
  get box() { return { x: this.x - 20, y: this.y - 64, w: 40, h: 50 }; }
  ring(g) { this.swing = 1; this.lit = 40; A.bell(NOTES[this.i], 0.13, 1.5); g.fx.sparks(this.x, this.y - 30, 6, [BELL_RGB[this.i], [1, 1, 1]], 1.6, { gy: 0.04 }); }
  hit(g) { const ctl = g.props.find(p => p instanceof Carillon); if (ctl) ctl.strike(g, this); return false; }          // (a blow rings it; no bounce, no mana)
  update(g) { this.t++; if (this.swing > 0) this.swing = Math.max(0, this.swing - 0.012); if (this.lit > 0) this.lit--; if (this.lit > 0) g.fx.light(this.x, this.y - 32, 42, 0.5 * this.lit / 40, BELL_RGB[this.i]); }
  draw(ctx, cx, cy) {
    const x = Math.round(this.x - cx), y = Math.round(this.y - cy), a = Math.sin(this.t * 0.5) * 0.16 * this.swing, px = x, py = y - 60, art = bellArt();          // (hung from its pivot, as the Bell Tower's is)
    ctx.fillStyle = '#0f0d16'; ctx.fillRect(x - 1, y - 144, 3, py - 6 - (y - 144)); ctx.fillStyle = '#8a8aa0'; ctx.fillRect(x, y - 144, 1, py - 6 - (y - 144));          // (the chain from the beam)
    const hx = px - (CLAPPER_Y - PIVOT_Y) * Math.sin(a), hy = py + (CLAPPER_Y - PIVOT_Y) * Math.cos(a); ctx.save(); ctx.translate(hx, hy); ctx.rotate(-a * 0.6); ctx.drawImage(art.clapper, -4, 0); ctx.restore();
    ctx.save(); ctx.translate(px, py); ctx.rotate(a); ctx.drawImage(bellSprite(this.i), -24, -6); ctx.restore();
  }
}
export class Carillon {          // the household that rings: not seen, but for the beam the bells hang from and the five marks on it
  constructor(x, y, o, flags) { this.x = x; this.y = y; this.seq = o.seq; this.flag = o.flag; this.w = o.w || 120; this.rounds = this.seq.length - 1; this.round = 0; this.phase = flags[o.flag] ? 'done' : 'idle'; this.k = 0; this.pos = 0; this.wait = 0; this.idle = 0; this.dead = false; }
  get box() { return { x: this.x, y: this.y, w: 0, h: 0 }; }
  get len() { return this.round + 2; }          // (round 0: two notes; the last round: all of them)
  bells(g) { return g.props.filter(p => p instanceof CarillonBell); }
  show(g, wait) { this.phase = 'show'; this.k = 0; this.wait = wait; this.pos = 0; }
  strike(g, bell) {
    if (this.phase === 'done' || this.phase === 'show') return;          // (while it rings, it is listened to)
    bell.ring(g);
    if (this.phase === 'idle') { this.show(g, 70); return; }
    this.idle = 0;
    if (bell.i === this.seq[this.pos]) {
      if (++this.pos < this.len) return;
      if (this.round + 1 >= this.rounds) { this.phase = 'done'; g.save.flags[this.flag] = true; for (const b of this.bells(g)) { b.lit = 90; A.bell(NOTES[b.i], 0.1, 3, 0.25 + b.i * 0.08); } A.sfx('seal'); g.shake(2, 24); g.fx.flash([1, 0.85, 0.5], 0.2); g.popup(this.x, this.y - 70, 'THE KNELL IS RUNG', '#ffe9a0'); return; }
      this.round++; A.bell(NOTES[3] * 2, 0.07, 1.4, 0.3); this.show(g, 110);
    } else { A.tone(110, 60, 0.4, 'sawtooth', 0.1); A.tone(95, 55, 0.4, 'square', 0.06, 0.05); g.shake(1, 6); this.show(g, 90); }          // (a wrong bell: a dull note, and the peal begins again)
  }
  update(g) {
    if (this.phase === 'show') { if (--this.wait <= 0) { if (this.k < this.len) { const b = this.bells(g).find(q => q.i === this.seq[this.k]); if (b) b.ring(g); this.k++; this.wait = 40; } else { this.phase = 'listen'; this.pos = 0; this.idle = 0; } } }
    else if (this.phase === 'listen' && ++this.idle > 840) this.show(g, 60);          // (nobody answers: it rings again)
  }
  draw(ctx, cx, cy) {
    const x = Math.round(this.x - cx), y = Math.round(this.y - cy), w = this.w;
    ctx.fillStyle = '#0f0d16'; ctx.fillRect(x - w / 2 - 1, y - 147, w + 2, 9); ctx.fillStyle = '#3a2616'; ctx.fillRect(x - w / 2, y - 146, w, 7); ctx.fillStyle = '#6a4526'; ctx.fillRect(x - w / 2, y - 146, w, 1); ctx.fillStyle = '#26170d'; ctx.fillRect(x - w / 2, y - 140, w, 1);          // (the beam under the ceiling)
    for (let k = 0; k < this.rounds; k++) { const on = this.phase === 'done' || k < this.round; ctx.fillStyle = '#0f0d16'; ctx.fillRect(x - 22 + k * 9, y - 144, 5, 5); ctx.fillStyle = on ? '#ffd44a' : '#3a3450'; ctx.fillRect(x - 21 + k * 9, y - 143, 3, 3); }          // (a mark for each round answered)
  }
}
