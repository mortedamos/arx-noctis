// STONEWORK THAT IS NOT TOO CLEAN, for the buildings painted in code (the city gate, the Stone Bridge Tower, the Orloj Tower, the brick inside the towers).  Beside the sprite art, whose stone is uneven, chipped and stained,
// ruled courses of equal blocks looked new-made.  Here the courses differ in height and the blocks in length (some are split in two), corners are knocked off, the light along the edges is broken, the faces are speckled, pitted
// and here and there cracked, damp lies on them in patches, and the outlines of a building are nicked.  Everything comes from a hash of its place, so a building looks the same every time (and nothing touches the castle's own
// random numbers).
const rngOf = seed => { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const seedOf = (...a) => a.reduce((h, v) => Math.imul(h ^ (Math.round(v) | 0), 0x01000193) >>> 0, 0x811c9dc5);
const hs = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hs(i, j) * (1 - u) + hs(i + 1, j) * u) * (1 - v) + (hs(i, j + 1) * (1 - u) + hs(i + 1, j + 1) * u) * v; };

// o: tones [[colour, how often]], mortar, seed, course (height), block (length), wear (1 = as usual), vary (how much one stone differs from the next), hi / lo / pit / fleck (the colours of light, shade and speckle)
const PLAIN = { course: 8, block: 14, wear: 1, vary: 0.13, seed: 1, hi: 'rgba(240,228,215,0.17)', lo: 'rgba(0,0,0,0.26)', pit: 'rgba(0,0,0,0.2)', fleck: 'rgba(240,228,215,0.12)' };
const pick = (tones, k) => { let at = k * tones.reduce((s, t) => s + t[1], 0); for (const [col, n] of tones) { at -= n; if (at <= 0) return col; } return tones[0][0]; };

// one stone at (x, y): w x h with its mortar joint (the right column and the bottom row)
function stone(c, x, y, w, h, rnd, o) {
  const r = (a, b, ww, hh, col) => { c.fillStyle = col; c.fillRect(a, b, ww, hh); };
  const tone = pick(o.tones, rnd()), L = x, R = x + w - 1, T = y + (rnd() < 0.2 && h > 5 ? 1 : 0), B = y + h - 1 - (rnd() < 0.14 && h > 6 ? 1 : 0);
  if (R - L < 2 || B - T < 2) return;
  const W = R - L, H = B - T; r(L, T, W, H, tone);
  const k = (rnd() - 0.5) * o.vary * 2; r(L, T, W, H, k > 0 ? 'rgba(240,226,212,' + (k * 0.8).toFixed(3) + ')' : 'rgba(0,0,0,' + (-k * 1.3).toFixed(3) + ')');          // (no two quite the same shade)
  for (let i = L; i < R; i++) { if (rnd() < 0.7) r(i, T, 1, 1, o.hi); if (rnd() < 0.8) r(i, B - 1, 1, 1, o.lo); }          // (lit along the top, shaded along the foot: in broken lines)
  for (let j = T + 1; j < B - 1; j++) { if (rnd() < 0.28) r(L, j, 1, 1, o.hi); if (rnd() < 0.45) r(R - 1, j, 1, 1, o.lo); }
  for (const [a, b] of [[L, T], [R - 1, T], [L, B - 1], [R - 1, B - 1]]) if (rnd() < 0.42) r(a, b, 1, 1, o.mortar);          // (knocked corners)
  if (rnd() < 0.16 * o.wear && W > 5) { const n = 2 + Math.floor(rnd() * 2), i = L + 1 + Math.floor(rnd() * (W - n - 1)), top = rnd() < 0.5; r(i, top ? T : B - 1, n, 1, o.mortar); r(i + Math.floor(rnd() * 2), top ? T + 1 : B - 2, 1, 1, o.mortar); }          // (a chip out of an edge)
  for (let n = Math.floor(W * H * 0.1 + rnd()); n > 0; n--) r(L + Math.floor(rnd() * W), T + Math.floor(rnd() * H), 1 + (rnd() < 0.18 ? 1 : 0), 1, rnd() < 0.56 ? o.pit : o.fleck);          // (the grain of it)
  if (rnd() < 0.1 * o.wear && W > 4 && H > 4) { const i = L + 1 + Math.floor(rnd() * (W - 3)), j = T + 1 + Math.floor(rnd() * (H - 4)); r(i, j, 2, 2, 'rgba(0,0,0,0.32)'); r(i, j + 2, 2, 1, o.fleck); }          // (a pit with a lit lip)
  if (rnd() < 0.08 * o.wear && W > 6) { let i = L + 2 + Math.floor(rnd() * (W - 4)); for (let j = T; j < B; j++) { r(i, j, 1, 1, 'rgba(8,4,10,0.46)'); if (rnd() < 0.55) i = Math.max(L, Math.min(R - 1, i + (rnd() < 0.5 ? -1 : 1))); } }          // (a crack)
}
// a block of a course, which now and then is two small stones instead
function block(c, x, y, w, h, rnd, o) {
  const k = rnd();
  if (k < 0.09 && h >= 8) { const a = Math.round(h * (0.4 + rnd() * 0.2)); stone(c, x, y, w, a, rnd, o); stone(c, x, y + a, w, h - a, rnd, o); }
  else if (k < 0.16 && w >= 13) { const a = Math.round(w * (0.35 + rnd() * 0.3)); stone(c, x, y, a, h, rnd, o); stone(c, x + a, y, w - a, h, rnd, o); }
  else stone(c, x, y, w, h, rnd, o);
}
const span = (o, rnd) => Math.max(5, Math.round(o.block * (0.55 + rnd() * 0.95)));
const rise = (o, rnd) => o.course - 2 + Math.floor(rnd() * 4.4);

// a wall filling the rectangle (x, y, w, h) of a canvas
export function masonry(c, x, y, w, h, opts) {
  const o = { ...PLAIN, ...opts }; if (w <= 0 || h <= 0) return;
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = o.mortar; c.fillRect(x, y, w, h);
  const m = rngOf(seedOf(o.seed, x, y, 5)); for (let n = Math.floor(w * h * 0.04); n > 0; n--) { c.fillStyle = m() < 0.5 ? o.fleck : o.pit; c.fillRect(x + Math.floor(m() * w), y + Math.floor(m() * h), 1, 1); }          // (sandy mortar)
  for (let top = y, row = 0; top < y + h; row++) {
    const a = rngOf(seedOf(o.seed, row, x, 71)); let ch = rise(o, a); if (y + h - top - ch < 4) ch = y + h - top;
    for (let at = x - Math.floor(a() * o.block), i = 0; at < x + w; i++) { const b = rngOf(seedOf(o.seed, row, i, x, 13)), bw = span(o, b); block(c, at, top, bw, ch, b, o); at += bw; }
    top += ch;
  }
  c.restore();
}

// a tile of such a wall that repeats without a seam, W x H (for the backgrounds that are laid tile by tile)
export function masonryTile(W, H, opts) {
  const o = { ...PLAIN, ...opts }, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d'); c.fillStyle = o.mortar; c.fillRect(0, 0, W, H);
  for (let top = 0, row = 0; top < H; row++) {
    const a = rngOf(seedOf(o.seed, row, 71)); let ch = rise(o, a); if (H - top - ch < o.course - 3) ch = H - top;
    const shift = Math.floor(a() * o.block);
    for (let at = 0, i = 0; at < W; i++) {
      let bw = span(o, rngOf(seedOf(o.seed, row, i, 29))); if (W - at - bw < 6) bw = W - at;
      for (const off of [0, -W]) block(c, shift + at + off, top, bw, ch, rngOf(seedOf(o.seed, row, i, 13)), o);          // (the same stone drawn again where it runs over the edge)
      at += bw;
    }
    top += ch;
  }
  return cv;
}

// over a whole finished painting: a fine grain, slow patches of lighter and darker, and damp stains - so that ledges, copings and roofs are as uneven as the walls.  skip(x, y): leave that pixel alone
export function grain(c, w, h, seed = 1, k = 1, skip = null) {
  try {
    const img = c.getImageData(0, 0, w, h), a = img.data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4; if (a[i + 3] < 200 || (skip && skip(x, y))) continue;
      if (a[i] > 200 && a[i + 2] < 150) continue;          // (a lit window, gilding: left bright)
      const n = (hs(x + seed * 7, y) - 0.5) * 0.13 + (noise(x / 6 + seed, y / 5) - 0.5) * 0.12 + (noise(x / 27, y / 19 + seed) - 0.5) * 0.2, f = 1 + Math.round(n * k * 22) / 22, damp = Math.max(0, noise(x / 15 + 9, y / 22 + seed * 3) - 0.64) * 1.1 * k;
      for (let q = 0; q < 3; q++) a[i + q] = Math.max(0, Math.min(255, a[i + q] * f * (1 - damp) + [46, 50, 38][q] * damp));
    }
    c.putImageData(img, 0, 0);
  } catch { /* (a canvas the browser will not let us read: left as it is) */ }
}

// nicks out of the outline: the tops of copings and battlements, the corners of towers.  (Only where the edge is broad, so that poles and spikes stay whole, and never along the foot)
export function chipEdges(c, w, h, seed = 1, p = 0.12) {
  try {
    const img = c.getImageData(0, 0, w, h), a = img.data, on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && a[(y * w + x) * 4 + 3] > 200, gone = [], rnd = rngOf(seedOf(seed, w, h));
    for (let y = 1; y < h - 3; y++) for (let x = 1; x < w - 1; x++) {
      if (!on(x, y)) continue;
      const top = !on(x, y - 1) && on(x - 1, y) && on(x + 1, y) && on(x - 2, y) && on(x + 2, y) && on(x, y + 2), side = [-1, 1].some(d => !on(x + d, y) && on(x - d, y) && on(x - 3 * d, y)) && on(x, y - 1) && on(x, y + 1);
      if ((top || side) && rnd() < p) { gone.push([x, y]); if (top && rnd() < 0.4) gone.push([x + 1, y]); }
    }
    for (const [x, y] of gone) a[(y * w + x) * 4 + 3] = 0;
    c.putImageData(img, 0, 0);
  } catch { /* (as above) */ }
}
