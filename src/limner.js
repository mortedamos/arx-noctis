// THE LIMNER'S ROOM (off the Portrait Gallery): five of the castle's painted portraits (portraitart.js - the same pictures that hang in the halls) stand against the wall, each showing the wrong face.  A blow turns a portrait to its next
// expression (glad, still, grieving, wrathful); on the desk lies a letter in the Lady's hand that says how each of the five looked when it was painted.  Set all five and the chest opens.
import { Audio_ as A } from './audio.js';
import { drawFramedPortrait, FH, FW } from './portraitart.js';
import { voice } from './story.js';

export const MOODS = 4;          // (the first four columns of the portrait atlas: happy, neutral, sad, angry)
export class LimnerFrame {
  constructor(x, y, o, flags) { this.x = x; this.y = y; this.i = o.i; this.ci = o.ci; this.frame = o.frame; this.flag = o.flag; this.goal = o.goal; this.m = (flags['lk_m' + o.i] ?? o.m) % MOODS; this.prev = this.m; this.fade = 1; this.cool = 0; this.pulse = 0; this.t = o.i * 7; this.dead = false; }
  get box() { return { x: this.x - FW / 2, y: this.y - FH, w: FW, h: FH }; }
  hit(g) {          // a blow turns the face; no bounce, and no mana
    if (this.cool > 0 || g.save.flags[this.flag]) return false;
    this.prev = this.m; this.m = (this.m + 1) % MOODS; g.save.flags['lk_m' + this.i] = this.m; this.fade = 0; this.cool = 16; A.sfx('click'); A.tone(330, 440, 0.18, 'sine', 0.04);
    g.fx.sparks(this.x, this.y - FH / 2, 6, [[0.9, 0.8, 0.6], [1, 1, 0.9]], 1.4, { gy: 0.02 }); return false;
  }
  check(g) {
    const all = g.props.filter(p => p instanceof LimnerFrame);
    if (all.length === 5 && all.every(f => f.m === f.goal) && !g.save.flags[this.flag]) {
      g.save.flags[this.flag] = true; A.sfx('seal'); g.shake(2, 24); g.fx.flash([1, 0.85, 0.5], 0.2);
      for (const f of all) { f.pulse = 90; g.fx.sparks(f.x, f.y - FH / 2, 12, [[1, 1, 1], [1, 0.85, 0.4]], 2.4, { gy: 0.03 }); }
      g.popup(all[2].x, this.y - FH - 14, 'THE HOUSEHOLD IS REMEMBERED', '#ffe9a0');
    }
  }
  update(g) { this.t++; if (this.cool > 0) this.cool--; if (this.pulse > 0) this.pulse--; if (this.fade < 1 && (this.fade = Math.min(1, this.fade + 1 / 14)) >= 1) this.check(g); g.fx.light(this.x, this.y - FH / 2, 30, 0.16 + (this.pulse ? 0.2 : 0), g.save.flags[this.flag] ? [1, 0.85, 0.45] : [0.9, 0.78, 0.55]); }
  draw(ctx, cx, cy) {
    const x = Math.round(this.x - cx), y = Math.round(this.y - cy); ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(x - FW / 2 - 1, y - 2, FW + 2, 3);          // (it stands on the floor, against the wall)
    drawFramedPortrait(ctx, x, y, { ci: this.ci, a: this.prev, b: this.m, t: this.fade, frame: this.frame }, { flash: this.fade < 0.18 });
  }
}
// the letter on the desk: a narrator's line, then the Lady's own words in her own hand, a box at a time (' ~ ' begins a new one)
export class LimnerLetter {
  constructor(x, y, o) { this.x = x; this.y = y; this.text = o.text; this.id = o.id; this.t = 0; this.dead = false; }
  get box() { return { x: this.x - 20, y: this.y - 30, w: 40, h: 30 }; }
  update(g) { this.t++; g.fx.light(this.x, this.y - 16, 40, 0.26 + 0.04 * Math.sin(this.t * 0.05), [0.6, 0.8, 1]); }
  interact(g) {
    g.save.flags['read_' + this.id] = true; const boxes = String(this.text).split(' ~ '), her = voice('THE LADY');
    const run = i => { if (i < boxes.length) g.showDialog(boxes[i], i === 0 ? { font: 'mixed', onClose: () => run(1) } : { ...her, onClose: () => run(i + 1) }); }; run(0); A.sfx('select'); return true;
  }
  draw() { }
}
