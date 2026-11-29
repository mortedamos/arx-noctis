// THE FROZEN FALLS of the Black Ice Falls, painted as pixel art (one pixel of the picture to one of the game's), like the ice cave behind them: columns of ice side by side, each rounded and lit from the left,
// knuckled where the water froze in waves, a frosted shoulder where it went over the lip, icicles under it, and a lumpy mound of frozen splash at the foot.  Each fall is painted once, the first time it is
// seen, from its own lip, drop and landing (d.lip, d.dir, d.from: the water's surface at the lip; d.to: what it lands on).  game.js strikes the odd spark off art.glints.
const PAL = [[5, 13, 26], [10, 29, 50], [18, 49, 79], [32, 78, 112], [62, 122, 160], [128, 190, 220], [232, 250, 255], [3, 9, 19]];          // (dark to light; the last is the line round the shaded side)
const EDGE = 7;
const BAYER = [0.125, 0.625, 0.875, 0.375];
const CACHE = new WeakMap();

const rngOf = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const noiseOf = r => { const v = Array.from({ length: 256 }, r); return x => { const i = Math.floor(x), f = x - i, a = v[i & 255], b = v[(i + 1) & 255]; return a + (b - a) * f * f * (3 - 2 * f); }; };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

function paint(d) {
  const s = d.dir, top = Math.round(d.from), foot = Math.round(d.to), lip = Math.round(d.lip);
  const x0 = lip - (s > 0 ? 18 : 38), W = 56, y0 = top - 8, H = Math.max(24, foot - y0), floor = foot - y0;          // (the picture's box in the world; `floor`: the first row of it that is under the landing)
  const rnd = rngOf(Math.imul(lip, 7919) ^ Math.imul(top, 104729) ^ (s > 0 ? 1 : 2)), n1 = noiseOf(rnd), n2 = noiseOf(rnd), n3 = noiseOf(rnd);
  const col = new Int8Array(W * H).fill(-1), al = new Uint8Array(W * H), bare = new Uint8Array(W * H);          // (bare: icicles and spikes - too thin to take an outline)
  const set = (x, y, c, a = 242) => { if (x < 0 || x >= W || y < 0 || y >= H || y >= floor) return; col[y * W + x] = c; al[y * W + x] = a; };
  const thin = (x, y, c) => { if (x >= 0 && x < W && y >= 0 && y < floor) { set(x, y, c); bare[y * W + x] = 1; } };
  const has = (x, y) => x >= 0 && x < W && y >= 0 && y < H && col[y * W + x] >= 0;
  const SX = u => lip + s * u - x0;          // the picture column that lies u pixels out past the lip
  const drop = foot - top;

  // the curtain: its outer and inner faces, row by row (dd: rows below the water at the lip)
  const outer = dd => (dd < 0 ? 5 + dd * 1.2 : 5 + 15 * Math.sqrt(Math.min(1, dd / 34))) + (dd > 12 ? Math.round((n1(dd * 0.21) - 0.5) * 3.4) : 0);
  const inner = dd => (dd < 11 ? -6 : -6 + 11 * Math.sqrt(Math.min(1, (dd - 11) / 34))) + (dd > 24 ? Math.round((n2(dd * 0.19 + 40) - 0.5) * 3.4) : 0);
  // behind: the sheet itself, dim, in four soft columns
  const strands = [{ f: 0.12, w: 0.17, z: 0.5 }, { f: 0.38, w: 0.22, z: 1.4 }, { f: 0.66, w: 0.2, z: 1.0 }, { f: 0.9, w: 0.13, z: 0.1 }];
  for (let py = 0; py < floor; py++) {
    const dd = py + y0 - top; if (dd < -3) continue;
    const a = inner(dd), b = outer(dd), span = Math.max(1, b - a);
    const row = strands.map((q, i) => ({ z: q.z, x: SX(a + span * q.f + (n3(dd * 0.07 + i * 31) - 0.5) * 2.4), r: Math.max(0.9, span * q.w * (0.8 + 0.5 * n1(dd * 0.1 + i * 57))) }));
    for (let px = 0; px < W; px++) {
      const u = (x0 + px + 0.5 - lip) * s;
      let best = null, bh = -1, bn = 0;
      for (const t of row) { const nx = (px + 0.5 - t.x) / t.r; if (Math.abs(nx) > 1) continue; const h = t.z + Math.sqrt(1 - nx * nx); if (h > bh) { bh = h; best = t; bn = nx; } }
      if (!best) { if (u > a + 1 && u < b - 1) set(px, py, 1, 200); continue; }
      const v = (0.5 - 0.5 * bn + 0.22 * Math.sqrt(1 - bn * bn)) * 2.3 + (n2((px + x0) * 1.9 + n1(dd * 0.045) * 4) - 0.5) * 1.6 + BAYER[(px & 1) + ((py & 1) << 1)] - 0.3;
      set(px, py, clamp(Math.floor(v), 1, 3), 236);
    }
  }
  // in front: tiers of lobes, each a run of water that froze as it hung - narrow where it leaves the sheet, swelling to a round end, a drip of ice under it, its shadow on what lies below.  The upper ones
  // hang over the lower, so they are painted from the foot upwards
  const lobes = [];
  for (let yy = 0, k = 0; yy < drop - 10; yy += 11 + rnd() * 6, k++) for (const f of (k & 1 ? [0.28, 0.72] : [0.16, 0.5, 0.84])) lobes.push({ f: clamp(f + (rnd() - 0.5) * 0.16, 0.1, 0.9), dd: Math.round(yy + rnd() * 8 - 6), len: Math.round(13 + rnd() * 13), R: (k & 1 ? 3.7 : 2.6) + rnd() * 1.2, tip: rnd() < 0.7 ? 3 + Math.floor(rnd() * 7) : 0, shine: rnd() < 0.34 });          // (three and two by turns, so they lap like slates)
  lobes.sort((p, q) => q.dd + q.len - (p.dd + p.len));
  const shade = (x, y, by) => { if (has(x, y)) col[y * W + x] = Math.max(1, col[y * W + x] - by); };
  for (const l of lobes) {
    for (let j = 0; j < l.len + l.tip; j++) {
      const dd = l.dd + j, py = dd + top - y0; if (dd < -2 || py >= floor) continue;
      const a = inner(dd), span = Math.max(1, outer(dd) - a), cx = SX(a + span * l.f), neck = l.len - l.R, hang = j >= l.len;
      const r = hang ? (j < l.len + l.tip * 0.55 ? 1 : 0.5) : j < neck ? l.R * (0.45 + 0.55 * j / Math.max(1, neck)) : l.R * Math.sqrt(Math.max(0.06, 1 - ((j - neck) / l.R) ** 2));
      for (let px = Math.floor(cx - r); px <= Math.ceil(cx + r); px++) {
        const nx = (px + 0.5 - cx) / Math.max(0.5, r); if (Math.abs(nx) > 1 || (j < 4 && BAYER[(px & 1) + ((py & 1) << 1)] > j / 4)) continue;          // (its top melts into the sheet behind)
        const v = (0.5 - 0.5 * nx + 0.22 * Math.sqrt(1 - nx * nx) + 0.45 * (j / l.len - 0.55)) * 3.3 + 0.8 + (n2((px + x0) * 2.3 + l.f * 90) - 0.5) * 0.9 + (BAYER[(px & 1) + ((py & 1) << 1)] - 0.5) * 0.6;
        let c = clamp(Math.floor(v), 1, 5);
        if (hang) c = j === l.len + l.tip - 1 ? 6 : nx < 0 ? 5 : 3;
        else if (j >= neck && nx < 0.25 && j >= l.len - 2) c = Math.max(c, 5);          // (the light caught round its lower lip)
        else if (l.shine && j > l.len * 0.3 && j < neck + 1 && nx > -0.7 && nx < -0.2) c = 6;
        if (hang) thin(px, py, c); else set(px, py, c);
      }
      if (!hang && j > 3) shade(Math.ceil(cx + r - 0.4), py, 2);          // (a dark line down its shaded side)
      if (j === l.len - 1) for (let px = Math.floor(cx - l.R * 0.7); px <= Math.ceil(cx + l.R * 0.9); px++) { shade(px, py + 1, 3); shade(px, py + 2, 1); }
    }
  }
  // flaws: dark bubbles, and a few pale cracks running slantwise
  for (let i = 0; i < drop / 5; i++) { const x = Math.round(SX(rnd() * 15 + 3)), y = Math.round(8 + rnd() * drop); if (has(x, y)) set(x, y, 1); }
  for (let i = 0; i < drop / 22; i++) { let x = Math.round(SX(rnd() * 12 + 5)), y = Math.round(24 + rnd() * (drop - 28)); const lean = rnd() < 0.5 ? -1 : 1, len = 3 + Math.floor(rnd() * 4); for (let j = 0; j < len; j++) { if (has(x, y)) { set(x, y, 5, 220); if (has(x, y + 1)) set(x, y + 1, 1); } x += lean; y += j & 1; } }
  // the frost crust on the shoulder, with little knobs standing on it
  for (let px = 0; px < W; px++) for (let py = 0; py < 22; py++) if (has(px, py)) { set(px, py, 6); if (has(px, py + 1)) set(px, py + 1, rnd() < 0.6 ? 5 : 4); if (rnd() < 0.3 && py > 0) set(px, py - 1, 5); break; }
  // icicles (only where nothing is yet: they hang behind the curtain)
  const icicle = (u, py, len, wide) => { const cx = Math.round(SX(u)); for (let j = 0; j < len; j++) { const w = Math.max(1, Math.round(wide * (1 - j / len))), lx = cx - (w >> 1); for (let k = 0; k < w; k++) if (!has(lx + k, py + j)) thin(lx + k, py + j, j >= len - 2 ? 6 : k === 0 ? 5 : k === w - 1 && w > 1 ? 3 : 4); } };
  for (const [dd, len, wide] of [[12, 17 + rnd() * 7, 3], [16, 8 + rnd() * 5, 2], [21, 14 + rnd() * 8, 3], [32, 8 + rnd() * 7, 2]]) icicle(inner(dd) - 2, dd + top - y0, Math.round(len), wide);          // (a fringe under the shoulder: they hang straight while the face curves away from them)
  for (let dd = 20 + Math.floor(rnd() * 12); dd < drop - 20; dd += 14 + Math.floor(rnd() * 20)) { const out = rnd() < 0.65; icicle(out ? outer(dd) - 0.2 : inner(dd) + 0.2, dd + top - y0 - 1, 7 + Math.floor(rnd() * 8), 3); }          // (drips caught down its two faces)
  // the splash, caught as it broke: lumps of ice heaped at the foot (those behind first), spikes thrown up round them, a skin of frost along the floor
  for (const [u0, rx, h0] of [[-1, 5, 6], [24, 5, 6], [5, 6.5, 11], [18, 6.5, 10], [12, 7.5, 15], [6, 4.5, 6], [19, 4, 5]]) {
    const u = u0 + (rnd() - 0.5) * 2.4, h = h0 + Math.round((rnd() - 0.5) * 3), cx = SX(u);
    for (let py = floor - h - 1; py < floor; py++) for (let px = Math.floor(cx - rx - 1); px <= cx + rx + 1; px++) {
      const nx = (px + 0.5 - cx) / rx, ny = (floor - py - 0.5) / h, q = nx * nx + ny * ny + (n3(px * 0.9 + py * 0.7) - 0.5) * 0.3; if (q > 1) continue;
      let c = clamp(Math.floor((0.6 * ny - 0.6 * nx + 0.15) * 3.2 + 1.7 + (BAYER[(px & 1) + ((py & 1) << 1)] - 0.5) * 0.6), 1, 5);
      if (q > 0.6 && nx > 0.15) c = 1; else if (q > 0.6 && ny > 0.35) c = Math.max(c, 4);          // (each lump rimmed, so they read one from another)
      if (nx < -0.2 && nx > -0.55 && ny > 0.58 && ny < 0.72 && rx > 4.8) c = 6;
      set(px, py, c);
    }
  }
  for (const [u0, h0, lean] of [[-6, 7, -2.5], [1, 11, -1.5], [22, 12, 2.5], [28, 6, 2]]) {
    const u = u0 + (rnd() - 0.5) * 3, h = h0 + Math.round((rnd() - 0.5) * 4);
    for (let j = 0; j < h; j++) { const x = Math.round(SX(u + lean * j / h)), py = floor - 1 - j, w = j < h * 0.35 ? 3 : j < h * 0.7 ? 2 : 1; for (let k = 0; k < w; k++) if (!has(x + k - (w >> 1), py)) thin(x + k - (w >> 1), py, j >= h - 2 ? 6 : k === 0 ? 5 : 3); }
  }
  for (let u = -13; u < 34; u++) { const x = Math.round(SX(u)); if (!has(x, floor - 1) && rnd() < 0.65) set(x, floor - 1, rnd() < 0.2 ? 5 : 3, 210); }
  // the outline: a dark line down the shaded side and underneath, a pale rim where the light falls
  const was = col.slice(), filled = (x, y) => x >= 0 && x < W && y >= 0 && (y >= floor || (y < H && was[y * W + x] >= 0));
  for (let y = 0; y < floor; y++) for (let x = 0; x < W; x++) {
    const k = y * W + x, c = was[k]; if (c < 0 || bare[k]) continue;
    if (!filled(x + 1, y) || !filled(x, y + 1)) { if (c !== 6) { col[k] = EDGE; al[k] = 235; } } else if (!filled(x - 1, y)) col[k] = Math.max(c, 4); else if (!filled(x, y - 1)) col[k] = Math.max(c, 5);
  }
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), img = g.createImageData(W, H), px = img.data, shine = [];
  for (let i = 0; i < W * H; i++) { const c = col[i]; if (c < 0) continue; const p = PAL[c]; px[i * 4] = p[0]; px[i * 4 + 1] = p[1]; px[i * 4 + 2] = p[2]; px[i * 4 + 3] = al[i]; if (c === 6) shine.push([i % W, (i / W) | 0]); }
  g.putImageData(img, 0, 0);
  const glints = []; for (let i = 0, n = Math.min(14, shine.length); i < n; i++) glints.push(shine[Math.floor((i + rnd() * 0.8) * shine.length / n)]);          // (spread down the whole fall: shine is in row order)
  return { c: cv, x: x0, y: y0, w: W, h: H, glints, run: x => Math.round(SX(x)), drop, seed: Math.floor(rnd() * 997) };
}

export function frozenArt(d) { let a = CACHE.get(d); if (!a || a.to !== d.to) { a = paint(d); a.to = d.to; CACHE.set(d, a); } return a; }

export function drawFrozenFall(g, d, cx, cy, t) {
  const a = frozenArt(d), X = a.x - cx, Y = a.y - cy;
  if (Y > 240 || Y + a.h < -8) return;
  g.drawImage(a.c, X, Y);
  for (let i = 0; i < a.glints.length; i++) {          // a glint now and then, each in its own time
    const w = Math.pow(Math.abs(Math.sin((t || 0) * 0.021 + i * 2.17 + a.seed)), 24); if (w < 0.25) continue;
    const x = X + a.glints[i][0], y = Y + a.glints[i][1]; g.fillStyle = 'rgba(240,253,255,' + Math.min(1, w).toFixed(2) + ')'; g.fillRect(x, y, 1, 1);
    if (w > 0.75) { g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3); }
  }
  const slide = ((t || 0) * 0.7 + a.seed) % (a.drop + 220); if (slide > 30 && slide < a.drop - 6) { g.fillStyle = 'rgba(240,253,255,0.7)'; g.fillRect(X + a.run(12), Y + 8 + Math.round(slide), 1, 4); }          // (and one slides all the way down it)
}
