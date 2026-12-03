// THE HILL ABOVE PRAGUE, AT THE END OF THE GAME: green and in flower as the sun comes up.  The ground, the willow, the bushes and her grave are painted once, in daylight; a night copy is made from that painting,
// and the dawn is the daylight one coming up through it.  The grass blades and the flower heads are drawn live, so the morning wind moves them.  Willow, cypresses, bushes, rock, flowers and headstone are from
// the Graveyard 400 Assets pack (CREDITS.md); the turf and the blades are painted here.
// drawHillBack goes behind the Stranger and the Lady, drawHillFront in front of them.  k is how far the day has come (0 night .. 1 morning), t the ending's clock.
import { IMG } from './assets.js';
import { W, H, hash1, mulberry32, clamp } from './util.js';

const TOP = 36;                                   // (nothing on the hill stands higher than this)
export const GRAVE_X = 41, GRAVE_Y = 169;

// the line of the hill's top, the same two curves the ending has always had
export function crestY(x) {
  if (x <= 150) { const s = (-140 + Math.sqrt(19600 + 40 * x)) / 20; return (1 - s) * (1 - s) * 150 + 2 * (1 - s) * s * 140 + s * s * 160; }
  const s = (-200 + Math.sqrt(40000 + 136 * (x - 150))) / 68; return (1 - s) * (1 - s) * 160 + 2 * (1 - s) * s * 182 + s * s * 172;
}

// WHAT GROWS: [picture, x, y of its foot, height]
const TREES = [['gy_willow', 3, 164, 112], ['gy_bush', 27, 160, 17], ['gy_hedge', 128, 163, 13], ['gy_bush_fl', 148, 166, 12], ['gy_rock', 163, 171, 9], ['gy_bush', 232, 175, 13],
  ['gy_hedge', 288, 176, 15], ['gy_bush_fl', 320, 179, 13], ['gy_cypress', 354, 176, 46], ['gy_cypress', 372, 182, 72]];
const FLOWERS_BACK = [['gy_wf_white', 20, 170, 8], ['gy_lily', 56, 167, 12], ['gy_wf_blue', 61, 172, 8], ['gy_wf_poppy', 108, 166, 12], ['gy_daisy', 117, 171, 8], ['gy_wf_purple', 138, 172, 12],
  ['gy_wf_tall', 178, 167, 13], ['gy_wf_white', 191, 171, 7], ['gy_wf_blue', 209, 170, 9], ['gy_wf_poppy', 249, 177, 12], ['gy_wf_white', 261, 180, 8], ['gy_rose', 273, 177, 12],
  ['gy_wf_purple', 304, 180, 12], ['gy_wf_tall', 339, 181, 13], ['gy_daisy', 362, 185, 8]];
const FLOWERS_FRONT = [['gy_wf_white', 82, 192, 9], ['gy_wf_blue', 97, 213, 13], ['gy_wf_poppy', 114, 201, 12], ['gy_daisy', 130, 212, 9], ['gy_wf_white', 145, 195, 8], ['gy_wf_purple', 164, 215, 11],
  ['gy_daisy', 229, 214, 9], ['gy_wf_white', 247, 199, 9], ['gy_wf_tall', 267, 214, 18], ['gy_wf_blue', 285, 195, 11], ['gy_wf_poppy', 306, 213, 17], ['gy_wf_purple', 323, 195, 13],
  ['gy_wf_tall', 357, 215, 19], ['gy_wf_poppy', 43, 197, 16], ['gy_lily', 60, 210, 14], ['gy_wf_purple', 14, 216, 17]];
const BUSHES_FRONT = [['gy_hedge', 2, 198, 19], ['gy_bush_fl', 27, 209, 19], ['gy_tuft', 73, 217, 12], ['gy_tuft', 255, 218, 12], ['gy_rock', 340, 210, 16], ['gy_bush', 375, 213, 24], ['gy_bush_fl', 291, 218, 14], ['gy_tuft', 352, 216, 10]];
const OFFERINGS = [['gy_of_white', 29, 174, 13], ['gy_of_red', 52, 176, 13], ['gy_wreath', 40, 176, 12], ['gy_of_lav', 18, 178, 12], ['gy_lily', 63, 182, 12], ['gy_rose', 34, 184, 11]];          // (one more laid on her grave for every Page found)

const make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const pixels = c => c.getContext('2d', { willReadFrequently: true });

// the night's copy of a daylight painting: the same shapes in deep violet, with only a breath of their own light
function nightOf(day) {
  const c = make(day.width, day.height), g = pixels(c); g.drawImage(day, 0, 0);
  const id = g.getImageData(0, 0, c.width, c.height), p = id.data;
  for (let i = 0; i < p.length; i += 4) { if (!p[i + 3]) continue; const L = 0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2]; p[i] = 9 + L * 0.1; p[i + 1] = 6 + L * 0.11; p[i + 2] = 18 + L * 0.17; }
  g.putImageData(id, 0, 0); return c;
}

// one of the pack's pictures at a height, its leaves freshened to a spring green: { d: by day, n: by night }
const cache = new Map();
function art(name, h) {
  const key = name + ':' + h; let a = cache.get(key); if (a) return a;
  const src = IMG[name]; if (!src || !src.width) return null;
  const w = Math.max(1, Math.round(src.width * h / src.height)), d = make(w, h), g = pixels(d);
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, w, h);
  const id = g.getImageData(0, 0, w, h), p = id.data;
  for (let i = 0; i < p.length; i += 4) {
    const r = p[i], gr = p[i + 1], b = p[i + 2], mx = Math.max(r, gr, b), mn = Math.min(r, gr, b);
    if (mx > 0 && (mx - mn) / mx > 0.24 && gr >= r * 0.84 && gr > b * 1.15) { p[i] = r * 0.84; p[i + 1] = Math.min(255, gr * 1.13 + 5); p[i + 2] = b * 0.9; }          // (olive leaves turn green; stone, bark and petals keep their colour)
    else { p[i] = Math.min(255, r * 1.07); p[i + 1] = Math.min(255, gr * 1.07); p[i + 2] = Math.min(255, b * 1.05); }
  }
  // (crisp edges, and a touch sharper: they stand beside true pixel art)
  const q = new Uint8ClampedArray(p);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4; if (q[i + 3] < 100) { p[i + 3] = 0; continue; } p[i + 3] = 255;
    const sum = [0, 0, 0]; let n = 0; for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const X = x + ox, Y = y + oy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const j = (Y * w + X) * 4; if (q[j + 3] < 100) continue; sum[0] += q[j]; sum[1] += q[j + 1]; sum[2] += q[j + 2]; n++; }
    if (n) for (let c = 0; c < 3; c++) p[i + c] = q[i + c] + (q[i + c] - sum[c] / n) * 0.45;
  }
  g.putImageData(id, 0, 0); a = { d, n: nightOf(d) }; cache.set(key, a); return a;
}

// a flower LAID on the grave (one for each Page), told apart from those that grow there: a little brighter, with a dark line round it
function laid(name, h) {
  const key = 'laid ' + name + ':' + h; let a = cache.get(key); if (a) return a;
  const b = art(name, h); if (!b) return null; const c = make(b.d.width + 2, h + 2), g = c.getContext('2d'), ink = make(b.d.width, h), ig = ink.getContext('2d');
  ig.drawImage(b.d, 0, 0); ig.globalCompositeOperation = 'source-in'; ig.fillStyle = '#16200e'; ig.fillRect(0, 0, ink.width, h);
  g.globalAlpha = 0.6; for (const [ox, oy] of [[0, 1], [2, 1], [1, 0], [1, 2]]) g.drawImage(ink, ox, oy);
  g.globalAlpha = 1; g.drawImage(b.d, 1, 1); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.22; g.drawImage(b.d, 1, 1);
  a = { d: c, n: nightOf(c) }; cache.set(key, a); return a;
}

// THE TURF: bright along the crest where the sun strikes it, deepening toward the foot of the screen, mottled, grained, scratched with short blades and sprinkled with tiny meadow flowers
const RAMP = [[0, 146, 184, 64], [0.09, 112, 164, 54], [0.4, 74, 130, 48], [0.72, 50, 102, 42], [1, 28, 70, 34]];
function ramp(v) { let i = 1; while (i < RAMP.length - 1 && v > RAMP[i][0]) i++; const A = RAMP[i - 1], B = RAMP[i], q = clamp((v - A[0]) / (B[0] - A[0]), 0, 1); return [A[1] + (B[1] - A[1]) * q, A[2] + (B[2] - A[2]) * q, A[3] + (B[3] - A[3]) * q]; }
function noise(x, y) { const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y, s = v => v * v * (3 - 2 * v), at = (i, j) => hash1(i * 17.31 + j * 113.7), u = s(fx), v = s(fy); return (at(X, Y) * (1 - u) + at(X + 1, Y) * u) * (1 - v) + (at(X, Y + 1) * (1 - u) + at(X + 1, Y + 1) * u) * v; }
function paintTurf(g) {
  const c = make(W, H), cg = pixels(c), id = cg.createImageData(W, H), p = id.data, R = mulberry32(1541);
  const set = (x, y, col, k = 1) => { if (x < 0 || x >= W || y < 0 || y >= H) return; const i = (y * W + x) * 4; p[i] = col[0] * k; p[i + 1] = col[1] * k; p[i + 2] = col[2] * k; p[i + 3] = 255; };
  const shade = (x, y) => { const cy = Math.round(crestY(x)), v = (y - cy) / (H - cy), col = ramp(v), warm = Math.max(0, (x - 190) / 194) * Math.max(0, 1 - v * 2.2);
    const m = 0.86 + 0.2 * noise(x / 17, y / 5.5) + 0.12 * noise(x / 5, y / 2.6 + 40) - (x < 66 ? 0.16 * (1 - x / 66) * Math.min(1, v * 3) : 0);          // (the willow's shade)
    return [(col[0] + 52 * warm) * m, (col[1] + 22 * warm) * m, (col[2] - 6 * warm) * m]; };
  for (let x = 0; x < W; x++) for (let y = Math.round(crestY(x)); y < H; y++) { const col = shade(x, y), n = 0.94 + 0.12 * R(); set(x, y, col.map(v => Math.round(v * n / 7) * 7)); }
  for (let n = 0; n < 2100; n++) { const x = Math.floor(R() * W), cy = crestY(x), q = R(), y = Math.round(cy + 2 + q * (H - cy)), len = 1 + Math.floor(R() * (1.6 + q * 2.6)), col = shade(x, Math.min(H - 1, y)), k = R() < 0.55 ? 1.3 : 0.7; for (let j = 0; j < len; j++) if (y - j > crestY(x)) set(x + (j > 1 && R() < 0.5 ? 1 : 0), y - j, col, k * (1 + j * 0.05)); }
  const bloom = [[244, 240, 214], [250, 214, 92], [196, 150, 220], [236, 128, 118], [150, 176, 240]];
  for (let n = 0; n < 46; n++) { const x = Math.floor(R() * W), cy = crestY(x), y = cy + 4 + R() * (H - cy - 6), col = bloom[Math.floor(R() * bloom.length)], m = 1 + Math.floor(R() * 4); for (let i = 0; i < m; i++) { const X = x + Math.floor(R() * 11 - 5), Y = Math.round(y + R() * 5 - 2.5); if (Y > crestY(clamp(X, 0, W - 1)) + 2) { set(X, Y, col, 0.95); set(X, Y + 1, [52, 96, 40]); } } }
  cg.putImageData(id, 0, 0); g.drawImage(c, 0, 0);
}

// FARTHER OFF, between the city and the hill: two wooded folds of the land in the morning haze, round crowns and pointed firs, lit from the sun's side
const FOLDS = [{ y: 155, a: 3.2, w: 47, ph: 0.4, land: '#7c825c', wood: '#6a7556', lit: '#a39f68', n: 21 }, { y: 164, a: 3.6, w: 33, ph: 2.6, land: '#587244', wood: '#44603c', lit: '#86924e', n: 55 }];
function paintFar(g) {
  for (const f of FOLDS) {
    const R = mulberry32(f.n), top = x => Math.round(f.y + Math.sin(x / f.w + f.ph) * f.a + Math.sin(x / 13 + f.ph * 3) * 0.8);
    const dot = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    for (let x = 0; x < W; x++) { dot(x, top(x), 1, H - top(x), f.land); if (R() < 0.3) dot(x, top(x), 1, 1, f.lit); }
    for (let i = 0; i < 230; i++) { const x = Math.floor(R() * W), y = top(x) + 2 + Math.floor(R() * 13); dot(x, y, 2 + Math.floor(R() * 4), 1, R() < 0.5 ? f.lit : f.wood); }
    for (let x = 0; x < W; x += 2 + Math.floor(R() * 4)) {
      if (noise(x / 26, f.n) < 0.46) continue;          // (woods and open meadow by turns)
      const y = top(x) + 1 + Math.floor(R() * 3);
      if (R() < 0.36) { const h = 4 + Math.floor(R() * 5); for (let j = 0; j < h; j++) { const half = Math.floor((j + 1) / 3); dot(x - half, y - h + j, half * 2 + 1, 1, f.wood); if (j % 2) dot(x + half, y - h + j, 1, 1, f.lit); } }          // a fir
      else { const r = 2 + Math.floor(R() * 2); for (let j = 0; j <= r; j++) { const half = Math.round(Math.sqrt(r * r - (r - j) * (r - j)) * 0.9 + (j ? 0 : 0.6)); dot(x - half, y - r + j - 1, half * 2 + 1, 1, f.wood); } dot(x, y - r - 1, 2, 1, f.lit); dot(x + r - 1, y - r + 1, 1, 1, f.lit); }          // a round crown
    }
  }
}

// her grave: a grassed mound, the worn headstone of the first night (decor.js, 'grave'), and the white flowers that were there then
function paintGrave(g) {
  const R = mulberry32(7);
  g.fillStyle = '#2f4a22'; g.beginPath(); g.ellipse(GRAVE_X + 4, GRAVE_Y + 3, 23, 6, 0, Math.PI, 0); g.fill();
  g.fillStyle = '#5f8a34'; g.beginPath(); g.ellipse(GRAVE_X + 4, GRAVE_Y + 2, 20, 4, 0, Math.PI, 0); g.fill();
  const st = IMG.gy_stone_old || IMG.gy_stone; if (st) { const d = Math.round(GRAVE_X - st.width / 2), ink = make(st.width, st.height), ig = ink.getContext('2d'); ig.drawImage(st, 0, 0); ig.globalCompositeOperation = 'source-in'; ig.fillStyle = '#18220f'; ig.fillRect(0, 0, ink.width, ink.height);
    g.fillStyle = 'rgba(20,34,16,0.55)'; g.fillRect(d - 2, GRAVE_Y - 2, st.width + 5, 3); for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [-1, -1], [1, -1]]) g.drawImage(ink, d + ox, GRAVE_Y - st.height + oy); g.drawImage(st, d, GRAVE_Y - st.height); }          // (a dark line round it, so it stands out from the willow)
  for (const [nm, x, y, h] of [['gy_wf_white', 29, 171, 7], ['gy_daisy', 53, 171, 7]]) { const a = art(nm, h); if (a) g.drawImage(a.d, Math.round(x - a.d.width / 2), y - h); }
  for (let i = 0; i < 70; i++) { const x = Math.round(GRAVE_X - 18 + R() * 46), y = Math.round(GRAVE_Y - 1 + R() * 5); g.fillStyle = ['#8fba48', '#6c9c3a', '#44702c'][i % 3]; g.fillRect(x, y - 1 - (i % 4 === 0 ? 1 : 0), 1, 2 + (i % 4 === 0 ? 1 : 0)); }
}

let still = null;
function layers() {
  if (still) return still;
  const far = make(W, H); paintFar(pixels(far));
  const day = make(W, H), g = pixels(day); paintTurf(g);
  for (const [nm, x, y, h] of TREES) { const a = art(nm, h); if (!a) continue; const w = a.d.width; if (nm !== 'gy_willow') { g.fillStyle = 'rgba(18,40,18,0.45)'; g.beginPath(); g.ellipse(x, y - 1, w * 0.45, 2, 0, 0, Math.PI * 2); g.fill(); } g.drawImage(a.d, Math.round(x - w / 2), y - h); }
  paintGrave(g);
  const farNight = nightOf(far), fg = farNight.getContext('2d'); fg.globalCompositeOperation = 'source-atop'; fg.fillStyle = 'rgba(74,56,104,0.55)'; fg.fillRect(0, 0, W, H);          // (paler than the hill by night: it is farther off)
  still = { day, night: nightOf(day), far, farNight }; return still;
}

// THE BLADES: along the crest against the sky, over the slope behind the two of them, and in front, where they stand knee deep in it
const SHADES = [[[16, 12, 28], [46, 88, 34]], [[19, 15, 33], [82, 132, 44]], [[24, 20, 40], [128, 176, 58]], [[34, 28, 50], [198, 218, 100]]];          // [by night, by day], darkest to sunlit
function sow() {
  const R = mulberry32(88), crest = [], back = [], front = [];
  const blade = (list, x, y, h, c) => list.push({ x: Math.round(x), y: Math.round(y), h, c, lean: R() < 0.3 ? -1 : R() < 0.6 ? 1 : 0, ph: R() * 1.6 });
  for (let x = 0; x < W; x += 1.35) { const px = x + R() * 1.2, cy = crestY(clamp(px, 0, W - 1)), tall = noise(px / 11, 3.5); blade(crest, px, cy + 1 + R() * 2, 2 + Math.floor(R() * 2 + tall * 4), 1 + Math.floor(R() * 2) + (R() < 0.3 + 0.4 * px / W ? 1 : 0)); }
  for (let i = 0; i < 170; i++) { const x = R() * W, cy = crestY(x), y = cy + 5 + R() * Math.max(1, 186 - cy - 5); blade(back, x, y, 2 + Math.floor(R() * 3), Math.floor(R() * 3)); }
  for (let i = 0; i < 72; i++) { const x = 20 + R() * 220, y = 171 + R() * 10; if (x < 66 && y < 180) continue; blade(front, x, y, 2 + Math.floor(R() * 2), 1 + Math.floor(R() * 2)); }          // (about their feet: short, so it hides no one)
  for (let i = 0; i < 330; i++) { const x = R() * W, q = R(), y = 186 + q * 33; if (x > 158 && x < 226 && y < 202) continue; blade(front, x, y, 3 + Math.floor(R() * 3 + q * 4), Math.floor(R() * 3) + (R() < 0.12 ? 1 : 0)); }          // (thinner where CONTINUE is written)
  const clearOfStone = list => list.filter(b => b.x < GRAVE_X - 12 || b.x > GRAVE_X + 12);
  const byFoot = (a, b) => a.y - b.y; back.sort(byFoot); front.sort(byFoot);
  return { crest: clearOfStone(crest), back: clearOfStone(back), front };
}
let grass = null;

const wind = (x, t, ph) => Math.sin(t * 0.045 - x * 0.055 + ph) * 0.8 + Math.sin(t * 0.017 - x * 0.019) * 0.55;
function drawBlades(ctx, list, k, t) {
  const cols = SHADES.map(([n, d]) => `rgb(${Math.round(n[0] + (d[0] - n[0]) * k)},${Math.round(n[1] + (d[1] - n[1]) * k)},${Math.round(n[2] + (d[2] - n[2]) * k)})`);
  for (let c = 0; c < 4; c++) {
    ctx.fillStyle = cols[c];
    for (const b of list) { if (b.c !== c) continue; const tip = Math.round((b.lean * 0.6 + wind(b.x, t, b.ph)) * b.h / 5), low = Math.ceil(b.h / 2); ctx.fillRect(b.x, b.y - low, 1, low); if (Math.abs(tip) > 1) { ctx.fillRect(b.x + Math.sign(tip), b.y - low - 1, 1, 1); ctx.fillRect(b.x + tip, b.y - b.h - 1, 1, b.h - low); } else ctx.fillRect(b.x + tip, b.y - b.h, 1, b.h - low); }
  }
}
// a flower, its head nodding a pixel in the wind above its foot
function drawPlant(ctx, [nm, x, y, size], k, t, sways, make1 = art) {
  const a = make1(nm, size); if (!a) return; const w = a.d.width, h = a.d.height, left = Math.round(x - w / 2), top = y - h, cut = Math.ceil(h * 0.55), off = sways ? clamp(Math.round(wind(x, t, x * 0.7) * 0.75), -1, 1) : 0;
  const base = ctx.globalAlpha, put = (im, al) => { ctx.globalAlpha = base * al; ctx.drawImage(im, 0, 0, w, cut, left + off, top, w, cut); ctx.drawImage(im, 0, cut, w, h - cut, left, top + cut, w, h - cut); };
  if (k < 1) put(a.n, 1); if (k > 0) put(a.d, k); ctx.globalAlpha = base;
}

export function drawHillBack(ctx, k, t) {
  const L = layers(); grass = grass || sow();
  ctx.drawImage(L.farNight, 0, TOP, W, H - TOP, 0, TOP, W, H - TOP);
  if (k > 0) { ctx.save(); ctx.globalAlpha = k; ctx.drawImage(L.far, 0, TOP, W, H - TOP, 0, TOP, W, H - TOP); ctx.restore(); }
  ctx.drawImage(L.night, 0, TOP, W, H - TOP, 0, TOP, W, H - TOP);
  if (k > 0) { ctx.save(); ctx.globalAlpha = k; ctx.drawImage(L.day, 0, TOP, W, H - TOP, 0, TOP, W, H - TOP); ctx.restore(); }
  drawBlades(ctx, grass.crest, k, t);
  drawBlades(ctx, grass.back, k, t);
  for (const f of FLOWERS_BACK) drawPlant(ctx, f, k, t, true);
}

// the flowers laid on her grave: as many as the Pages found, coming into sight with the two of them (al)
export function drawOfferings(ctx, n, k, t, al) {
  ctx.save(); ctx.globalAlpha = al; for (const f of OFFERINGS.slice(0, n)) drawPlant(ctx, f, k, t, false, laid); ctx.restore();
}

export function drawHillFront(ctx, k, t) {
  grass = grass || sow();
  drawBlades(ctx, grass.front, k, t);
  for (const f of BUSHES_FRONT) drawPlant(ctx, f, k, t, f[0] === 'gy_tuft');
  for (const f of FLOWERS_FRONT) drawPlant(ctx, f, k, t, true);
  // willow leaves let go by the wind, carried down across the meadow once the sun is up
  const up = clamp((k - 0.6) / 0.4, 0, 1); if (up <= 0) return;
  for (let i = 0; i < 9; i++) {
    const r = hash1(i + 3.7), q = (t * (0.0016 + r * 0.0011) + hash1(i * 9.1)) % 1, x = 18 + r * 30 + q * (150 + r * 130), y = 70 + hash1(i * 5.3) * 60 + q * (70 + r * 40) + Math.sin(q * 21 + i * 2) * 4;
    ctx.fillStyle = `rgba(${i % 3 ? '190,214,96' : '236,226,140'},${(up * Math.min(1, (1 - q) * 4, q * 8)).toFixed(3)})`; const flip = Math.sin(q * 60 + i) > 0; ctx.fillRect(Math.round(x), Math.round(y), flip ? 2 : 1, flip ? 1 : 2);
  }
}
