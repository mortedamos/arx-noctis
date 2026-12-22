// THE RIDDLE ROOMS (put late on the map, each with a Tinctura Exaltationis in a chest that opens when the riddle is answered):
//   The Year      - the Household Vaults, under the Catacombs.  A statue that has forgotten the year, and four stone slabs by its feet (RiddleStatue, YearSlab): a blow carves the next numeral; set 1541.
//   The Belfry    - belfry.js (over the Bell Tower and its descent).
//   The Manifold  - steampipes.js (off the Escapement).   The Likenesses - limner.js (off the Portrait Gallery).
// What the statue says is in assets/dialogue.txt: [statue year] (the first time, and again), [statue year after] (once it is answered).
import { Audio_ as A } from './audio.js';
import { text as dtext } from './dialogue.js';
import { IMG } from './assets.js';
import { drawText } from './font.js';

export const YEAR = [1, 5, 4, 1];
const cache = {}, canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

// ---------------------------------------------------------------------------------------------- THE YEAR
// the statue is the Dungeon pack's bust on its pillar (assets/env/dg_statue.png: six 32x96 frames, its eyes kindling and dying again): the eyes burn while it speaks
const SW = 32, SH = 96, DYING = [4, 2, 1];
export class RiddleStatue {
  constructor(x, y, o, flags) { this.x = x; this.y = y; this.flag = o.flag; this.t = 0; this.talking = false; this.after = 0; this.talked = false; this.dead = false; this.flags = flags; }
  get box() { return { x: this.x - 14, y: this.y - SH, w: 28, h: SH }; }
  update(g) { this.t++; if (this.after > 0 && !this.talking) this.after--; g.fx.light(this.x, this.y - 70, 52, 0.24 + 0.05 * Math.sin(this.t * 0.03) + (this.talking ? 0.14 : 0), this.talking ? [1, 0.45, 0.3] : g.save.flags[this.flag] ? [1, 0.85, 0.5] : [0.6, 0.7, 1]); }
  interact(g) {
    const S = g.save, done = !!S.flags[this.flag]; let raw;          // (it never says whether a year is too early or too late: the year is easily looked up)
    if (done) raw = dtext('statue year after') || 'Fifteen forty-one. Yes. Of course. Thank you. What I was set to keep is in the chest: it is yours.';
    else if (!this.talked && !S.flags.yr_heard) raw = dtext('statue year') || 'Time passes strangely when you are a statue, and you forget things. What year is it? Strike the stones by my feet.';
    else raw = dtext('statue year again') || 'What year is it? I know I had it. Strike the stones by my feet.';
    this.talked = true; this.talking = true; S.flags.yr_heard = true;
    const boxes = String(raw).split(' ~ '), run = i => { if (i < boxes.length) g.showDialog(boxes[i], { name: 'The Statue', font: 'mixed', onClose: () => run(i + 1) }); else { this.talking = false; this.after = 36; } }; run(0); A.sfx('select'); return true;
  }
  draw(ctx, cx, cy) {
    const im = IMG.dg_statue; if (!im) return;
    const f = this.talking ? 3 : this.after > 0 ? DYING[Math.min(2, Math.floor((36 - this.after) / 12))] : 0, x = Math.round(this.x - cx), y = Math.round(this.y - cy);
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(x - 13, y - 2, 26, 3); ctx.drawImage(im, f * SW, 0, SW, SH, x - SW / 2, y - SH, SW, SH);
  }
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
  hit(g, dmg, dir, pr) {          // a blow carves the next numeral (nine follows eight, and nought follows nine), once a swing; no bounce, and no mana
    const blow = pr || g.player.atkId; if (this.cool > 0 || this.struck === blow || g.save.flags[this.flag]) return false; this.struck = blow;
    this.prev = this.v; this.v = (this.v + 1) % 10; g.save.flags['yr_d' + this.i] = this.v; this.k = 0; this.cool = 22; A.chisel(1);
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
      if (k % 3 === 0) g.fx.sparks(lx, ly, 2, [[0.72, 0.68, 0.6], [0.5, 0.46, 0.4]], 1.3, { gy: 0.1 });
      if (k === 10 || k === 18) A.chisel(0.45);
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

