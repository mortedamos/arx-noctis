// THE SIX: the men of the war, drawn dot by dot (facing right), hanging in the air or gliding.  A head shorter than they were in life beside him; gaunt, ragged, their faces lost in shadow with two cold points far back in
// them.  They are ghosts as the Lady is, and fainter: washed to moonlit blue, seen through, and from the waist down hardly there at all.  (six.js floats them.)
const hs = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const FEET = 75, AX = 20;          // (the grid the men are described on: the row their feet would stand on, and the middle column)
const K = 0.56, KH = 0.7;                    // (bodies at K, heads left a little larger at KH: seven eighths of the hero's height)
export const SIX_W = 34, SIX_H = 54, SIX_AX = 16, SIX_FEET = 51, SWAY_FRAMES = 8;
const CLOTH = 1, FACE = 2, STEEL = 3, WOOD = 4, FLAG = 5;
class Grid {
  constructor(phase, glide) { this.c = new Array(SIX_W * SIX_H).fill(null); this.t = new Uint8Array(SIX_W * SIX_H); this.k = K; this.px = AX; this.py = FEET; this.ox = SIX_AX; this.oy = SIX_FEET; this.phase = phase; this.glide = glide; }          // (phase 0..1: where the slow stir of their rags has got to; glide: under way, so everything loose trails behind)
  X(x) { return this.ox + (x - this.px) * this.k; }
  Y(y) { return this.oy + (y - this.py) * this.k; }
  put(x, y, col, tag = CLOTH) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= SIX_W || y >= SIX_H) return; const i = y * SIX_W + x; this.c[i] = typeof col === 'string' ? rgb(col) : col; this.t[i] = tag; }
  set(x, y, col, tag = CLOTH) { this.put(this.X(x), this.Y(y), col, tag); }
  head(fn) { const o = [this.k, this.px, this.py, this.ox, this.oy]; this.ox = this.X(AX + 1); this.oy = this.Y(24); this.px = AX + 1; this.py = 24; this.k = KH; fn(); [this.k, this.px, this.py, this.ox, this.oy] = o; }
  has(x, y) { return x >= 0 && y >= 0 && x < SIX_W && y < SIX_H && this.t[y * SIX_W + x] > 0; }
}
function poly(b, pts0, shade, tag = CLOTH) {
  const pts = pts0.map(p => [b.X(p[0]), b.Y(p[1])]), ys = pts.map(p => p[1]), top = Math.floor(Math.min(...ys)), bot = Math.ceil(Math.max(...ys));
  for (let y = top; y <= bot; y++) {
    const xs = []; for (let i = 0; i < pts.length; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length]; if ((y0 <= y + 0.5) !== (y1 <= y + 0.5)) xs.push(x0 + (x1 - x0) * (y + 0.5 - y0) / (y1 - y0)); }
    xs.sort((a, c) => a - c);
    for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.ceil(xs[k] - 0.5); x <= Math.floor(xs[k + 1] - 0.5); x++) { const col = shade(x, y, (x - xs[k]) / Math.max(1, xs[k + 1] - xs[k]), (y - top) / Math.max(1, bot - top)); if (col) b.put(x, y, col, tag); }
  }
}
function line(b, pts0, col, th = 1, tag = CLOTH) {
  const pts = pts0.map(p => [b.X(p[0]), b.Y(p[1])]); th = Math.max(1, Math.round(th * b.k));
  for (let i = 0; i < pts.length - 1; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); for (let k = 0; k <= n; k++) { const x = Math.round(x0 + (x1 - x0) * k / n), y = Math.round(y0 + (y1 - y0) * k / n); for (let a = 0; a < th; a++) for (let c = 0; c < th; c++) b.put(x + a, y + c, col, tag); } }
}
const BAYER = [[0.12, 0.62], [0.87, 0.37]];
const ramp = (R, v, x, y) => { v = Math.max(0, Math.min(R.length - 1.001, v)); const k = Math.floor(v); return R[v - k > BAYER[y & 1][x & 1] ? k + 1 : k]; };
const cloth = (R, base = 1.9, f = 11) => (x, y, u, v) => ramp(R, base + Math.sin(u * f + v * 2) * 0.9 + (u - 0.6) * 1.3 + (hs(x, y) - 0.5) * 0.9, x, y);
const SLATE = ['#07090f', '#121723', '#202838', '#333f54', '#4e5e78'], UMBER = ['#0b0806', '#19110d', '#2a1f18', '#41322a', '#5e4c40'], MOSS = ['#070a08', '#101812', '#1c2a20', '#2e4232', '#485e4a'], RUST = ['#0d0606', '#1c0c0c', '#301616', '#4a2422', '#683834'], ASHC = ['#0e0e10', '#1e1f22', '#33353a', '#4d5056', '#6e727a'];
const IRON = ['#0c0e12', '#232830', '#40474f', '#656d76', '#98a0aa'], POLE = ['#120d08', '#2a1e12', '#46341f'];
const steel = (base = 2.2) => (x, y, u, v) => ramp(IRON, base + (u - 0.55) * 2.4 - v * 0.7 + (hs(x * 3, y) - 0.5), x, y);

// the legs only hang: close together, the toes let fall, stirring a little, and trailing out behind when he is under way (stride, hunch: his own way of hanging there)
function legs(b, R, stride, hunch) {
  const trail = b.glide ? 8 : 2;
  for (const [off, hip, base, far] of [[0.3, AX - 4, 1.3, 1], [0, AX - 1, 2.1, 0.65]]) {
    const x = hip + hunch, s = Math.sin((b.phase + off) * Math.PI * 2), knee = x - trail * 0.35 * far + s * 0.4, foot = x - (trail + stride * 0.6) * far + s * 1.3, ky = 65, fy = FEET - 4;
    poly(b, [[x, 52], [x + 4, 52], [knee + 3, ky], [knee, ky]], cloth(R, base, 5)); poly(b, [[knee, ky], [knee + 3, ky], [foot + 3.4, fy], [foot - 0.4, fy]], cloth(UMBER, base - 0.2, 4)); line(b, [[foot + 1, fy], [foot + 2, fy + 4]], UMBER[1], 2);
    for (let y = 67; y < fy - 1; y += 3) { const u = knee + (foot - knee) * (y - ky) / Math.max(1, fy - ky); line(b, [[u, y], [u + 3, y - 1]], UMBER[3]); }
  }
}
function body(b, R, lean, long = 58, ragged = 1) {
  const hem = [], N = 9, back = (b.glide ? 3.5 : 0) + Math.sin(b.phase * Math.PI * 2) * 0.8; for (let i = 0; i <= N; i++) hem.push([AX + 8 - i * 16 / N - back * (0.4 + 0.6 * i / N), long + (i % 2 ? -2 - hs(i, long) * 5 * ragged : 1)]);
  poly(b, [[AX - 7 + lean, 28], [AX - 2 + lean, 25], [AX + 4 + lean, 25], [AX + 8 + lean, 29], [AX + 5, 40], [AX + 7, 49], ...hem, [AX - 7, 48], [AX - 5, 40]], cloth(R, 2.0));
  line(b, [[AX - 6, 44], [AX + 6, 44]], UMBER[0], 2); line(b, [[AX - 6, 44], [AX + 6, 44]], UMBER[3]); b.set(AX + 3, 44, IRON[4], STEEL);
  for (let x = -3; x <= 4; x += 3) for (let y = 30; y < 43; y += 2) b.set(AX + x + lean * (43 - y) / 18, y, R[1]);          // quilting
}
function cloak(b, R, lean, low = 62) {
  const hem = [], sway = Math.sin(b.phase * Math.PI * 2) * 1.6 + (b.glide ? 4.5 : 0); for (let i = 0; i < 8; i++) hem.push([AX - 14 + i * 1.8 - sway * (1 - i / 8), (i % 2 ? low - 11 : low) + hs(i, low) * 5 - i * 0.7 - (b.glide ? 4 * (1 - i / 8) : 0)]);
  poly(b, [[AX - 4 + lean, 26], [AX - 9 + lean, 31], [AX - 11, 44], ...hem, [AX - 1, 46], [AX + 1 + lean, 28]], cloth(R, 1.2, 13));
}
// the head: a shadow with two cold points far back in it; a chin, and (some) a frozen beard
function face(b, x, y, beard) {
  poly(b, [[x - 3, y], [x + 3, y], [x + 4, y + 4], [x + 3, y + 8], [x, y + 9], [x - 3, y + 6]], (px, py, u, v) => (u > 0.72 && v > 0.35 && v < 0.8 ? '#232a36' : '#05060b'), FACE);
  const ex = Math.round(b.X(x + 1)), ey = Math.round(b.Y(y + 4)); b.put(ex, ey, '#7fb4dc', FACE); b.put(ex + 2, ey, '#7fb4dc', FACE);
  if (beard) poly(b, [[x, y + 7], [x + 4, y + 7], [x + 3, y + 7 + beard], [x + 1, y + 6 + beard]], (px, py) => (hs(px, py) < 0.4 ? '#8ea6c0' : '#3a4656'), CLOTH);
  line(b, [[x - 1, y + 9], [x - 1, y + 11]], '#161a24', 3);
}
const arm = (b, pts, R) => { line(b, pts.map(p => [p[0], p[1] + 1]), R[0], 3); line(b, pts, R[2], 3); line(b, pts, R[3]); const [hx, hy] = pts[pts.length - 1]; for (const [dx, dy] of [[1, 0], [2, 0], [1, 1], [2, 2], [3, 1]]) b.set(hx + dx, hy + dy, '#6f7886', FACE); };

const MEN = [
  // the pikeman, in a kettle hat
  b => { line(b, [[AX + 10, 1], [AX + 10, FEET - 2]], POLE[2], 1, WOOD); line(b, [[AX + 11, 1], [AX + 11, FEET - 2]], POLE[0], 1, WOOD); poly(b, [[AX + 10.5, 0], [AX + 13, 6], [AX + 11, 10], [AX + 9, 6]], steel(2.8), STEEL);
    cloak(b, SLATE, 1, 56); legs(b, UMBER, 3, 0); body(b, ASHC, 1, 57); b.head(() => { face(b, AX + 1, 15, 5);
    poly(b, [[AX - 3, 15], [AX - 2, 10], [AX + 1, 8], [AX + 4, 10], [AX + 5, 15]], steel(2.5), STEEL); poly(b, [[AX - 7, 15], [AX + 9, 15], [AX + 8, 17], [AX - 6, 17]], steel(1.9), STEEL); });
    arm(b, [[AX + 1, 29], [AX + 3, 37], [AX + 7, 36]], ASHC); },
  // the war flail, hooded
  b => { line(b, [[AX + 7, 43], [AX - 9, 9]], POLE[2], 2, WOOD); line(b, [[AX - 9, 9], [AX - 13, 12]], IRON[3], 1, STEEL); poly(b, [[AX - 16, 11], [AX - 11, 12], [AX - 13, 26], [AX - 18, 25]], steel(2.0), STEEL); for (let y = 14; y < 26; y += 4) { b.set(AX - 19, y, IRON[4], STEEL); b.set(AX - 11, y + 1, IRON[4], STEEL); }
    legs(b, SLATE, 4, 0); body(b, UMBER, 2, 60); b.head(() => { face(b, AX + 2, 16, 0);
    poly(b, [[AX - 9, 12], [AX - 2, 13], [AX + 3, 11], [AX + 7, 16], [AX + 4, 16], [AX, 17], [AX - 1, 24], [AX + 6, 27], [AX - 7, 30], [AX - 5, 19]], cloth(RUST, 2.2, 8)); });
    arm(b, [[AX + 2, 29], [AX + 3, 38], [AX + 5, 40]], UMBER); },
  // the shield bearer, in a sallet, the great shield on his back
  b => { poly(b, [[AX - 16, 24], [AX - 11, 19], [AX - 5, 22], [AX - 3, 56], [AX - 9, 60], [AX - 15, 55]], (x, y, u, v) => (hs(x, y) < 0.06 ? '#0a0806' : ramp(UMBER, 2.4 - u * 1.6 + Math.sin(x * 2.4) * 0.7, x, y)), WOOD); line(b, [[AX - 11, 20], [AX - 9, 59]], UMBER[4], 1, WOOD); line(b, [[AX - 16, 24], [AX - 15, 55]], IRON[2], 1, STEEL);
    legs(b, ASHC, 2, 1); body(b, MOSS, 3, 55); b.head(() => { face(b, AX + 3, 17, 3);
    poly(b, [[AX - 4, 22], [AX - 1, 19], [AX, 12], [AX + 4, 11], [AX + 7, 14], [AX + 8, 19], [AX + 2, 19], [AX + 2, 21]], steel(2.4), STEEL); line(b, [[AX + 3, 19], [AX + 8, 19]], '#05060b', 1, FACE); });
    line(b, [[AX - 5, 26], [AX + 4, 42]], UMBER[3]); line(b, [[AX + 6, 46], [AX + 10, 55]], IRON[3], 1, STEEL); arm(b, [[AX + 3, 29], [AX + 1, 39], [AX + 4, 45]], MOSS); },
  // the gunner, in a flat cap with a broken feather
  b => { cloak(b, RUST, 0, 58); legs(b, MOSS, 5, 0); body(b, SLATE, 1, 55); b.head(() => { face(b, AX + 1, 15, 4);
    poly(b, [[AX - 6, 14], [AX - 3, 10], [AX + 4, 10], [AX + 8, 15], [AX + 1, 16]], cloth(RUST, 2.4, 9)); line(b, [[AX - 4, 11], [AX - 9, 7], [AX - 11, 9]], '#6b6a72'); });
    line(b, [[AX - 12, 19], [AX + 10, 37]], POLE[1], 3, WOOD); line(b, [[AX - 15, 16], [AX + 2, 30]], IRON[3], 2, STEEL); poly(b, [[AX + 7, 33], [AX + 13, 36], [AX + 14, 43], [AX + 9, 40]], cloth(UMBER, 2.2), WOOD);
    for (let i = 0; i < 6; i++) { const x = AX - 4 + i * 1.8, y = 29 + i * 2.4; b.set(x, y, UMBER[4]); b.set(x, y + 1, '#8a7a52', WOOD); b.set(x, y + 2, '#5b4e34', WOOD); }
    arm(b, [[AX + 2, 28], [AX + 5, 36], [AX + 8, 36]], SLATE); },
  // the youngest, bare-headed and bandaged, clutching a blanket about him
  b => { legs(b, UMBER, 1, 1); body(b, SLATE, 4, 52); b.head(() => { face(b, AX + 5, 21, 0);
    poly(b, [[AX + 1, 20], [AX + 4, 16], [AX + 9, 18], [AX + 10, 23], [AX + 5, 22], [AX + 2, 24], [AX + 1, 31], [AX - 1, 29]], (x, y) => (hs(x, y) < 0.3 ? UMBER[3] : UMBER[2])); line(b, [[AX + 1, 22], [AX + 10, 21]], '#a7a9ad', 2); b.set(AX + 3, 23, '#5a1a1a'); b.set(AX + 3, 24, '#3c1010'); line(b, [[AX + 1, 23], [AX - 1, 27]], '#8a8c90'); });
    poly(b, [[AX - 4, 29], [AX + 3, 28], [AX + 9, 32], [AX + 10, 40], [AX + 6, 38], [AX + 7, 47], [AX + 3, 43], [AX + 2, 54], [AX - 3, 46], [AX - 6, 52], [AX - 9, 42], [AX - 8, 33]], cloth(ASHC, 2.1, 14));
    arm(b, [[AX + 4, 33], [AX + 9, 37], [AX + 6, 35]], ASHC); },
  // the ensign, carrying what is left of a banner with nothing on it
  b => { line(b, [[AX - 6, 2], [AX + 6, 52]], POLE[2], 2, WOOD);
    poly(b, [[AX - 6, 2], [AX - 19, 5], [AX - 16, 9], [AX - 20, 15], [AX - 13, 14], [AX - 17, 24], [AX - 10, 18], [AX - 11, 30], [AX - 5, 20], [AX - 2, 19]], (x, y, u, v) => (hs(Math.floor(x / 2), Math.floor(y / 2)) < 0.09 ? null : ramp(RUST, 2.3 + Math.sin(x * 0.9 + y * 0.4 + b.phase * Math.PI * 2) * 1.1 - v, x, y)), FLAG);
    cloak(b, MOSS, 0, 64); legs(b, SLATE, 3, 0); body(b, RUST, 0, 56); b.head(() => { face(b, AX, 15, 6);
    poly(b, [[AX - 5, 21], [AX - 4, 12], [AX, 9], [AX + 4, 12], [AX + 5, 15], [AX - 1, 15], [AX - 2, 22]], cloth(ASHC, 2.3, 7)); line(b, [[AX - 4, 15], [AX + 6, 15]], IRON[2], 1, STEEL); });
    arm(b, [[AX + 1, 29], [AX + 4, 37], [AX + 2, 35]], RUST); },
];
export const SIX_COUNT = MEN.length;

const mix = (a, c, k) => [a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k, a[2] + (c[2] - a[2]) * k];
const WAIST = 23, GONE = 25;          // (picture rows: where they begin to fade out, and over how many)
// HER GHOST'S WASH (talkface.js): each colour drawn most of the way to a moonlit blue of its own brightness
const washed = (col, k, much) => { const t = [12 + 172 * k, 24 + 204 * k, 46 + 240 * k]; return mix(col, t.map(v => Math.min(255, v)), much); };
function paint(n, phase, glide) {
  const b = new Grid(phase, glide); MEN[n](b);
  const c = document.createElement('canvas'); c.width = SIX_W; c.height = SIX_H; const g = c.getContext('2d'), img = g.createImageData(SIX_W, SIX_H), p = img.data;
  const put = (x, y, col, a) => { const i = (y * SIX_W + x) * 4; p[i] = col[0]; p[i + 1] = col[1]; p[i + 2] = col[2]; p[i + 3] = a * 255; };
  const here = y => { const q = Math.max(0, Math.min(1, (y - WAIST) / GONE)); return Math.pow(1 - q, 1.5) + 0.015; };          // (how much of him is left at this height: the lower half goes, smoothly, into nothing)
  c.eyes = [];          // (where the two cold points are: six.js keeps them alight when the rest has all but gone)
  for (let y = 0; y < SIX_H; y++) for (let x = 0; x < SIX_W; x++) {
    const i = y * SIX_W + x, tag = b.t[i];
    if (!tag) { if (b.has(x - 1, y) || b.has(x + 1, y) || b.has(x, y - 1) || b.has(x, y + 1)) put(x, y, [128, 178, 238], 0.17 * here(y)); continue; }          // (a faint breath of light round him, no dark line)
    let col = b.c[i];
    const L = (0.3 * col[0] + 0.59 * col[1] + 0.11 * col[2]) / 255, eye = tag === FACE && col[2] > 200 && col[0] < 160;
    const front = !b.has(x + 1, y) && b.has(x - 1, y), top = !b.has(x, y - 1) && b.has(x, y + 1);
    let a = Math.min(0.9, 0.5 + 0.9 * L);          // (the dark of him is the thinnest, as the dark about her is)
    if (eye) { put(x, y, [205, 238, 255], 1); c.eyes.push([x, y]); continue; }
    if (tag === FACE) { col = washed(col, 0.12 + L, 0.35); a = L < 0.1 ? 0.7 : a; }          // (the hollow of the face stays dark, and holds together)
    else { col = washed(col, 0.42 + 1.05 * L, 0.76); if (top && hs(x, y * 5) < 0.75) { col = mix(col, [214, 236, 255], 0.7); a = Math.max(a, 0.78); } else if (front) { col = mix(col, [150, 196, 244], 0.65); a = Math.max(a, 0.7); } }
    put(x, y, col, a * here(y));
    if (!b.has(x, y + 1) && y < 30 && tag !== FACE && hs(x, y) < 0.1) { const len = 1 + Math.floor(hs(y, x) * 2); for (let k = 1; k <= len; k++) if (y + k < SIX_H && !b.has(x, y + k)) put(x, y + k, [170, 204, 236], 0.6 - k * 0.15); }          // ice hanging
  }
  g.putImageData(img, 0, 0); return c;
}
// man n (0..5), at frame 0..SWAY_FRAMES-1 of the stir of his rags; glide: under way.  Painted when first asked for.
const kept = new Map();
export function soldier(n, frame = 0, glide = false) { const key = (n * 16 + frame) * 2 + (glide ? 1 : 0); let c = kept.get(key); if (!c) { c = paint(n, frame / SWAY_FRAMES, glide); kept.set(key, c); } return c; }
