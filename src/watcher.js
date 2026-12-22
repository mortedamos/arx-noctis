// THE EYE IN THE VAULTS: something looks at him out of the dark of the back wall.  It opens behind his back, swells and sinks, its pupil following him; when he turns to look, it goes back into the stone.  It does
// nothing else.  (No hard edges anywhere: every pixel of it fades into what is round it.)
import { clamp, rand } from './util.js';


const cache = new Map();
// look: where the pupil sits (-5 .. 5); open: how far the lids are apart (0 .. 1, in quarters)
function eyeArt(look, open) {
  const key = look + ':' + open; let c = cache.get(key); if (c) return c;
  const K = 1.4, W = 78, H = 48, CX = 28, CY = 17, img = new ImageData(W, H), d = img.data;          // (worked out on a 56 x 34 eye, K times as big)
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), soft = (v, a, b) => clamp((v - a) / (b - a), 0, 1);
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const x = (px + 0.5) / K - 0.5, y = (py + 0.5) / K - 0.5, u = (x + 0.5 - CX) / 22, v = y + 0.5 - CY, lid = Math.max(0, 1 - u * u) * 10.5 * (open / 4), dist = Math.hypot(u, v / 13);
    let col = [30, 18, 44], a = 0.6 * (1 - soft(dist, 0.62, 1.22));          // the bruise of shadow round it
    const inside = Math.abs(u) < 1 ? lid - Math.abs(v) : -9;
    if (inside > -1.6) {
      const rim = 1 - soft(inside, -0.2, 2.6), ball = mix([168, 164, 150], [86, 70, 92], soft(Math.abs(u), 0.25, 1));
      col = mix(ball, [20, 8, 24], rim); a = Math.max(a, soft(inside, -1.6, 0.6) * 0.92);
      const ix = x + 0.5 - (CX + look), ir = Math.hypot(ix, v);
      if (ir < 8.4 && inside > 0) {
        let iris = mix([232, 168, 62], [128, 34, 40], soft(ir, 2.5, 7.6)); if ((Math.round(Math.atan2(v, ix) * 9) & 1) && ir > 3) iris = mix(iris, [40, 10, 14], 0.22);
        iris = mix(iris, [24, 6, 10], soft(ir, 6.2, 8.2)); if (Math.abs(ix) < 1.7 - Math.abs(v) * 0.17) iris = [8, 2, 6];
        col = mix(col, iris, (1 - soft(ir, 7.4, 8.4)) * soft(inside, 0, 1.8));
      }
      if (Math.hypot(ix + 2.6, v + 2.6) < 1.5 && inside > 1) col = [236, 232, 224];
      if (inside > 0 && ((px * 13 + py * 7) % 37) === 0 && Math.abs(u) > 0.42) col = mix(col, [150, 40, 48], 0.6);          // a vein or two
    }
    const crease = Math.abs(u) < 1.12 ? Math.abs(v + lid + 3.4 - Math.abs(u) * 2) : 9; if (crease < 1.4) { col = mix(col, [126, 104, 142], 1 - crease / 1.4); a = Math.max(a, 0.5 * (1 - crease / 1.4) * (1 - soft(Math.abs(u), 0.7, 1.12))); }
    const i = (py * W + px) * 4; d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = Math.round(a * 255);
  }
  c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').putImageData(img, 0, 0); cache.set(key, c); return c;
}

export class WatchingEye {
  constructor(x, y, o = {}) { this.x = x; this.y = y; this.spots = o.spots || [x]; this.ex = x; this.ey = 84; this.a = 0; this.away = 0; this.t = 0; this.blink = 0; this.look = 0; this.dead = false; }
  get box() { return { x: this.x, y: this.y, w: 0, h: 0 }; }
  update(g) {
    const p = g.player, facing = p.dir; this.t++;
    const seen = (this.ex - p.x) * facing > 12;          // he has turned toward it
    if (seen && this.a > 0) { this.a = Math.max(0, this.a - 1 / 22); this.away = 0; }
    else if (this.a <= 0) {          // gone: after a while it finds his back again
      if (++this.away > 100) {          // (an open stretch of wall behind him, not too near and not off the screen)
        const behind = this.spots.filter(s => (s - p.x) * facing < -40 && Math.abs(s - p.x) < 180);
        if (behind.length) { this.ex = behind[Math.floor(Math.random() * behind.length)] + rand(-10, 10); this.ey = rand(66, 100); this.a = 0.001; this.away = 0; } else this.away = 80;
      }
    } else this.a = Math.min(1, this.a + 1 / 120);
    if (this.blink > 0) this.blink--; else if (this.a > 0.5 && Math.random() < 0.006) this.blink = 14;
    this.look += (clamp((p.x - this.ex) / 24, -5, 5) - this.look) * 0.06;
    if (this.a > 0.05) {
      const k = this.shown();
      g.fx.light(this.ex, this.ey, 42, 0.5 * k, [0.66, 0.6, 0.9]);
      if (this.t % 9 === 0) g.fx.smoke(this.ex + rand(-24, 24), this.ey + rand(-8, 12), 1, { c0: [0.34, 0.26, 0.48], c1: [0.1, 0.07, 0.16], a: 0.13 * k, s0: 9, s1: 22, l: 1.5 });
    }
  }
  shown() { return this.a * (0.74 + 0.26 * Math.sin(this.t * 0.024)); }          // (it fades in and out as it watches)
  drawBack(ctx, cx, cy) {
    if (this.a <= 0.01) return;
    const b = this.blink, open = b ? Math.max(1, Math.round(Math.abs(b - 7) / 7 * 4)) : 4, was = ctx.globalAlpha;
    ctx.globalAlpha = was * this.shown(); ctx.drawImage(eyeArt(Math.round(this.look), open), Math.round(this.ex - cx) - 39, Math.round(this.ey - cy + Math.sin(this.t * 0.019) * 3) - 24); ctx.globalAlpha = was;
  }
  draw() { }
}
