// THE LIMNER'S ROOM (off the Portrait Gallery): four of the castle's painted people, each on an easel and each showing the wrong face.  A blow turns a portrait to its next expression (glad, still, grieving,
// wrathful); on the desk lies a journal with no name in it that says how each of the four looked when it was painted.  Set all four and the chest opens.
import { Audio_ as A } from './audio.js';
import { drawFramedPortrait, BIGW, BIGH, FB } from './portraitart.js';

const BW = BIGW + FB * 2, BH = BIGH + FB * 2, LIFTED = 36;          // the big frame (72 x 88), and how far off the floor it rests
// a painter's easel: two splayed legs and a third behind, a ledge for the picture and a peg over it, in old oak, each limb dark-edged and lit from the left
let EASEL = null;
function easelArt() {
  if (EASEL) return EASEL;
  const W = 86, H = 136, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), r = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); }, hash = (a, b) => { const q = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return q - Math.floor(q); };
  const limb = (x0, y0, x1, y1, body, lit) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (const [w, dx, col] of [[5, 0, '#0e0805'], [3, 1, body], [1, 1, lit]]) for (let i = 0; i <= n; i++) r(Math.round(x0 + (x1 - x0) * i / n) + dx, Math.round(y0 + (y1 - y0) * i / n), w, 1, col); for (let i = 0; i < n; i += 5) if (hash(i, x0) > 0.45) r(Math.round(x0 + (x1 - x0) * i / n) + 2, Math.round(y0 + (y1 - y0) * i / n), 1, 2 + Math.floor(hash(x1, i) * 3), '#24160c'); };
  limb(41, 8, 41, H - 1, '#2e1d10', '#3a2514');          // the leg behind
  limb(39, 2, 8, H - 1, '#4a301a', '#86603a'); limb(43, 2, 74, H - 1, '#4a301a', '#684626');
  const ledge = H - LIFTED;
  r(3, ledge, 80, 7, '#0e0805'); r(4, ledge + 1, 78, 2, '#86603a'); r(4, ledge + 3, 78, 3, '#4a301a'); for (let i = 0; i < 22; i++) r(5 + Math.floor(hash(i, 3) * 70), ledge + 3 + (i % 3), 2 + Math.floor(hash(i, 5) * 5), 1, '#2e1d10');
  r(36, 0, 14, 8, '#0e0805'); r(37, 1, 12, 6, '#3a2514'); r(37, 1, 12, 1, '#86603a'); r(42, 3, 2, 2, '#c9a14a');          // the clamp and its pin
  return EASEL = c;
}

export const MOODS = 4;          // (the first four columns of the portrait atlas: happy, neutral, sad, angry)
export class LimnerFrame {
  constructor(x, y, o, flags) { this.x = x; this.y = y; this.i = o.i; this.ci = o.ci; this.frame = o.frame; this.flag = o.flag; this.goal = o.goal; this.m = (flags['lk_m' + o.i] ?? o.m) % MOODS; this.prev = this.m; this.fade = 1; this.cool = 0; this.pulse = 0; this.t = o.i * 7; this.dead = false; }
  get box() { return { x: this.x - BW / 2 + 4, y: this.y - LIFTED - BH, w: BW - 8, h: BH + LIFTED }; }          // (the picture, or the easel under it)
  hit(g, dmg, dir, pr) {          // a blow turns the face, once a swing; no bounce, and no mana
    const blow = pr || g.player.atkId; if (this.cool > 0 || this.struck === blow || g.save.flags[this.flag]) return false; this.struck = blow;
    this.prev = this.m; this.m = (this.m + 1) % MOODS; g.save.flags['lk_m' + this.i] = this.m; this.fade = 0; this.cool = 16; A.sfx('click'); A.tone(330, 440, 0.18, 'sine', 0.04);
    g.fx.sparks(this.x, this.y - LIFTED - BH / 2, 6, [[0.9, 0.8, 0.6], [1, 1, 0.9]], 1.4, { gy: 0.02 }); return false;
  }
  check(g) {
    const all = g.props.filter(p => p instanceof LimnerFrame);
    if (all.length && all.every(f => f.m === f.goal) && !g.save.flags[this.flag]) {
      g.save.flags[this.flag] = true; A.sfx('seal'); g.shake(2, 24); g.fx.flash([1, 0.85, 0.5], 0.2);
      for (const f of all) { f.pulse = 90; g.fx.sparks(f.x, f.y - LIFTED - BH / 2, 12, [[1, 1, 1], [1, 0.85, 0.4]], 2.4, { gy: 0.03 }); }
      g.popup((all[0].x + all[all.length - 1].x) / 2, this.y - LIFTED - BH - 8, 'THE HOUSEHOLD IS REMEMBERED', '#ffe9a0');
    }
  }
  update(g) { this.t++; if (this.cool > 0) this.cool--; if (this.pulse > 0) this.pulse--; if (this.fade < 1 && (this.fade = Math.min(1, this.fade + 1 / 14)) >= 1) this.check(g); g.fx.light(this.x, this.y - LIFTED - BH / 2, 62, 0.5 + (this.pulse ? 0.2 : 0), g.save.flags[this.flag] ? [1, 0.85, 0.45] : [0.9, 0.78, 0.55]); }
  draw(ctx, cx, cy) {
    const x = Math.round(this.x - cx), y = Math.round(this.y - cy), e = easelArt(); ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(x - 36, y - 2, 72, 3);
    ctx.drawImage(e, x - 43, y - e.height);
    drawFramedPortrait(ctx, x, y - LIFTED, { ci: this.ci, a: this.prev, b: this.m, t: this.fade, frame: this.frame }, { flash: this.fade < 0.18, big: true });
  }
}
// the journal on the desk: nobody's name is in it; a box at a time (' ~ ' begins a new one)
export class LimnerLetter {
  constructor(x, y, o) { this.x = x; this.y = y; this.text = o.text; this.id = o.id; this.t = 0; this.dead = false; }
  get box() { return { x: this.x - 20, y: this.y - 30, w: 40, h: 30 }; }
  update(g) { this.t++; g.fx.light(this.x, this.y - 16, 40, 0.26 + 0.04 * Math.sin(this.t * 0.05), [1, 0.8, 0.5]); }
  interact(g) {
    g.save.flags['read_' + this.id] = true; const boxes = String(this.text).split(' ~ ');
    const run = i => { if (i < boxes.length) g.showDialog(boxes[i], { font: 'mixed', onClose: () => run(i + 1) }); }; run(0); A.sfx('select'); return true;
  }
  draw() { }
}
