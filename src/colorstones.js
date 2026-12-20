// THE FOUR COLOUR STONES (the Great Work, off the foot of the Deep Graves): standing stones with a jewel set in each.  A blow turns a stone's jewel to the next colour.  When, from the left, they show black, white, golden yellow
// and red - the four colours of the Great Work, in their order - the chest beside them opens.  The open book in the Book Nook tells of it.
import { Audio_ as A } from './audio.js';

// [body, shade, light, glint] and the colour of the little light each sheds.  A blow goes on to the next one in this list.
export const STONE_COLOURS = [
  { name: 'black', c: ['#0d0b14', '#000000', '#3f3a5c', '#c4bef0'], rgb: [0.2, 0.16, 0.34] },
  { name: 'blue', c: ['#1f52c4', '#0c2466', '#4f8cf2', '#dbe8ff'], rgb: [0.25, 0.45, 1] },
  { name: 'white', c: ['#dedbd0', '#8d887c', '#f8f5ea', '#ffffff'], rgb: [0.85, 0.85, 0.8] },
  { name: 'green', c: ['#1c8a46', '#0a4524', '#45c976', '#d8ffe6'], rgb: [0.25, 0.9, 0.4] },
  { name: 'golden yellow', c: ['#e8ab10', '#8c5c04', '#ffd44a', '#fff6c8'], rgb: [1, 0.75, 0.2] },
  { name: 'red', c: ['#b4151f', '#57040a', '#ee434a', '#ffd4d4'], rgb: [1, 0.2, 0.2] },
];
export const STONE_GOAL = [0, 2, 4, 5];          // black, white, golden yellow, red

const W = 24, H = 40, CACHE = [];
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
// the stone without its jewel: weathered, lit from the left, outlined, with a carved socket and its place in the row cut under it
function stoneArt(i) {
  if (CACHE[i]) return CACHE[i];
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), put = (x, y, col, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  const half = y => (y < 2 ? 4 + y : y < 6 ? 5 + Math.floor(y / 2) : y > 35 ? 11 : y > 33 ? 10 : 8 + (hash(i * 7 + (y >> 2)) > 0.7 ? 1 : 0));
  const inside = (x, y) => y >= 0 && y < H && x >= 12 - half(y) && x < 12 + half(y);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!inside(x, y)) continue;
    const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || y === H - 1;
    const side = (x - 12) / half(y), n = hash(x * 3.7 + y * 11.3 + i * 29);
    let col = side < -0.45 ? '#6a657c' : side > 0.45 ? '#35313f' : '#4d4a5c';
    if (n > 0.86) col = side < 0 ? '#7e7890' : '#57536a'; else if (n < 0.12) col = '#2c2936';
    if (y > 33) col = n > 0.6 ? '#3c3946' : '#2e2b37';
    if (y > 28 && hash(x * 9.1 + y * 2.3 + i) > 1.34 - y / 60) col = n > 0.5 ? '#3f4a2c' : '#2a321f';          // (moss creeping up from the foot)
    put(x, y, edge ? '#0f0d16' : col);
  }
  for (let k = 0, x = 7 + (i % 3) * 4, y = 3; k < 8; k++) { put(x, y, '#201d29'); put(x + 1, y, '#76718a'); y++; x += hash(i * 13 + k) > 0.55 ? 1 : hash(i * 13 + k) < 0.3 ? -1 : 0; }          // (a crack)
  for (let y = -8; y <= 8; y++) for (let x = -8; x <= 8; x++) { const d = Math.hypot(x, y); if (d <= 7.6 && d > 5.4) put(12 + x, 15 + y, x + y < 0 ? '#1a1722' : '#8a859c'); }          // (the carved ring the jewel sits in)
  const stroke = (x, y, dx, dy, n) => { for (let k = 0; k < n; k++) { put(x + dx * k + 1, y + dy * k, '#8d889e'); put(x + dx * k, y + dy * k, '#14111b'); } };          // (I, II, III, IV)
  if (i === 3) { stroke(8, 26, 0, 1, 6); stroke(12, 26, 0.5, 1, 5); stroke(16, 26, -0.5, 1, 5); }
  else for (let k = 0; k <= i; k++) stroke(11 - i * 2 + k * 4, 26, 0, 1, 6);
  CACHE[i] = c; return c;
}
function jewel(g, x, y, col) {          // a domed stone: dark low on the right, lit high on the left, one bright glint
  const [body, shade, light, glint] = STONE_COLOURS[col].c;
  for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) {
    const d = Math.hypot(i, j); if (d > 5.3) continue;
    let c = body; if (d > 4.3) c = shade; else if (i + j > 3) c = shade; else if (Math.hypot(i + 1.6, j + 1.6) < 2.3) c = light;
    g.fillStyle = c; g.fillRect(x + i, y + j, 1, 1);
  }
  g.fillStyle = glint; g.fillRect(x - 3, y - 3, 2, 1); g.fillRect(x - 3, y - 2, 1, 1); g.fillRect(x + 2, y + 3, 1, 1);
}

export class ColorStone {
  constructor(x, y, o, flags) { this.x = x; this.y = y; this.i = o.i; this.flag = o.flag; this.c = flags[o.flag] ? STONE_GOAL[o.i] : flags['dgs_' + o.i] ?? o.c; this.t = o.i * 17; this.cool = 0; this.pulse = 0; this.dead = false; }
  get box() { return { x: this.x - 9, y: this.y - 36, w: 18, h: 36 }; }
  update(g) {
    this.t++; if (this.cool > 0) this.cool--; if (this.pulse > 0) this.pulse--;
    const { rgb } = STONE_COLOURS[this.c], solved = !!g.save.flags[this.flag];
    g.fx.light(this.x, this.y - 22, 30, 0.3 + (this.pulse ? 0.25 : 0) + (solved ? 0.15 : 0), rgb.map(v => v * 0.5));
    if (solved && this.t % 22 === 0) g.fx.emit({ x: this.x + (Math.random() - 0.5) * 10, y: this.y - 26, vx: 0, vy: -0.35, life: 34, s0: 4, s1: 1, c0: rgb, a0: 0.7, a1: 0, kind: 6 });
  }
  // a blow turns the jewel.  (false: a stone gives no mana back and no bounce, however often it is struck)
  hit(g) {
    if (this.cool > 0 || g.save.flags[this.flag]) return false;
    this.cool = 18; this.pulse = 16; this.c = (this.c + 1) % STONE_COLOURS.length; g.save.flags['dgs_' + this.i] = this.c;
    const rgb = STONE_COLOURS[this.c].rgb; A.sfx('block'); A.sfx('click'); g.shake(1, 4); g.fx.sparks(this.x, this.y - 25, 8, [[1, 1, 1], rgb], 2, { gy: 0.08 });
    const all = g.props.filter(p => p instanceof ColorStone);
    if (all.length === STONE_GOAL.length && all.every(s => s.c === STONE_GOAL[s.i])) {
      g.save.flags[this.flag] = true; A.sfx('seal'); g.shake(2, 24); g.fx.flash([1, 0.85, 0.5], 0.2);
      for (const s of all) { s.pulse = 90; g.fx.sparks(s.x, s.y - 25, 14, [[1, 1, 1], STONE_COLOURS[s.c].rgb], 3, { gy: 0.05 }); }
      g.popup((all[0].x + all[3].x) / 2, this.y - 52, 'THE GREAT WORK IS IN ORDER', '#ffe9a0');
    }
    return false;
  }
  draw(ctx, cx, cy) {
    const x = Math.round(this.x - cx), y = Math.round(this.y - cy);
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(x - 13, y - 2, 26, 2);
    ctx.drawImage(stoneArt(this.i), x - 12, y - H);
    jewel(ctx, x, y - H + 15, this.c);
  }
}
