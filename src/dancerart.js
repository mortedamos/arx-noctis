// THE PHANTOM DANCERS' PICTURES: a lord and a lady of the old court, long dead - tall and gaunt, hollow-eyed, in velvet gone nearly black with its gold tarnished, torn to ribbons at the hem, with only a thin cold moon on their edges.
// Everything is made here dot by dot (no sheet of sprites, and no blur of the canvas's own, which some browsers have not got): each figure is drawn facing right on a plain grid that remembers what every dot is (cloth, skin, hair,
// eye ...), the two are set about each other for the turn that is wanted, and the pair is then finished: the light on the edges, the hem coming apart, their own shadow close about them and a thin cold mist behind, so that the
// dark shapes stand off the wall.  Their eyes are left dark in the picture; the light that comes and goes in them is dancers.js's.  (A picture is made the first time it is wanted; warmDancers makes the rest ahead, a few at a time.)
import { TAU } from './util.js';
export const CW = 76, CH = 66, GROUND = 62, MID = 38, TURNS = 24, FLARES = 3;
const FW = 46, AX = 22;          // one figure's own grid, and the column of its spine
const hs = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };
const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const CLOTH = 1, FLESH = 2, SOCKET = 3, TRIM = 4, HAIR = 5, BEHIND = 6, HIS_EYE = 7, HER_EYE = 8;
class Grid {
  constructor(w, h) { this.w = w; this.h = h; this.c = new Array(w * h).fill(null); this.t = new Uint8Array(w * h); }
  set(x, y, col, tag = CLOTH) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = y * this.w + x; this.c[i] = typeof col === 'string' ? rgb(col) : col; this.t[i] = tag; }
  has(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h && this.t[y * this.w + x] > 0; }
  blit(src, at, anchor, dir) { for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) { const i = y * src.w + x; if (src.t[i]) this.set(at + dir * (x - anchor), y, src.c[i], src.t[i]); } }
}
const BAYER = [[0.12, 0.62], [0.87, 0.37]];
const ramp = (R, v, x, y) => { v = Math.max(0, Math.min(R.length - 1.001, v)); const k = Math.floor(v); return R[v - k > BAYER[y & 1][x & 1] ? k + 1 : k]; };          // (a place between two colours is dithered)
// a shape filled dot by dot: shade(x, y, u across it, v down it) gives the colour, or null for a hole
function poly(b, pts, shade, tag = CLOTH) {
  const ys = pts.map(p => p[1]), top = Math.floor(Math.min(...ys)), bot = Math.ceil(Math.max(...ys));
  for (let y = top; y <= bot; y++) {
    const xs = []; for (let i = 0; i < pts.length; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length]; if ((y0 <= y + 0.5) !== (y1 <= y + 0.5)) xs.push(x0 + (x1 - x0) * (y + 0.5 - y0) / (y1 - y0)); }
    xs.sort((a, c) => a - c);
    for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.ceil(xs[k] - 0.5); x <= Math.floor(xs[k + 1] - 0.5); x++) { const col = shade(x, y, (x - xs[k]) / Math.max(1, xs[k + 1] - xs[k]), (y - top) / Math.max(1, bot - top)); if (col) b.set(x, y, col, tag); }
  }
}
// cloth: deep folds running down, a grain like old paint, the light from the upper left
const cloth = (R, o) => (x, y, u, v) => { const fold = Math.sin(u * o.f + v * o.tw), grain = (hs(x, y) - 0.5) * 0.8, streak = (hs(x * 1.7, Math.floor((y + hs(x, 2) * 9) / 9)) - 0.5) * 1.1; return ramp(R, o.base + fold * 1.05 - (u - 0.35) * 1.5 + grain + streak, x, y); };
function line(b, pts, col, th = 1, tag = CLOTH) { for (let i = 0; i < pts.length - 1; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); for (let k = 0; k <= n; k++) { const x = Math.round(x0 + (x1 - x0) * k / n), y = Math.round(y0 + (y1 - y0) * k / n); for (let a = 0; a < th; a++) for (let c = 0; c < th; c++) b.set(x + a, y + c, col, tag); } } }
function head(b, rows, x0, y0, ink) { rows.forEach((row, y) => [...row].forEach((ch, x) => { const m = ink[ch]; if (m) b.set(x0 + x, y0 + y, m[0], m[1]); })); }
// the faces, written out: hair k h l, skin S s d, the sockets O, the eye in the socket e, the mouth m, beard b, her circlet g w
const HIS_HEAD = ['...khhhk...', '.khhllhhhk.', 'khhlhhhhhhk', 'khhhhsSSSsk', 'khhhsddSddk', 'khhhsOOsOOk', 'khhksOesOes', 'khk.dsSSsd.', 'khk.dssSd..', '.k..bbmmb..', '.....bbbk..', '......bk...'];
const HER_HEAD = ['....khhk...', '..khllllhk.', '.khlhhhhhhk', 'khlhgwggggk', 'khlhsSSSSsk', 'khlhsddSddk', 'khlhsOOsOOk', 'khlksOesOes', 'khlk.sSSsd.', 'khlk.dsSd..', 'hlhk..smm..', 'hlh....dd..'];

// ------------------------------------------------------------ the colours, darkest to lightest.  Three couples' worth: plum and wine, faded ivory and black, drowned green
const ASH = ['#221f2c', '#4a4354', '#746b7c', '#a79ea6', '#d3cbc8'], BRASS = ['#1f170c', '#43321a', '#6b5126', '#957636', '#c2a459'];
const SETS = [
  { her: ['#08050e', '#150d22', '#251838', '#3a2852', '#574074'], him: ['#0a0407', '#1a0a12', '#2e101d', '#461a2a', '#662c3a'], fur: ['#17131a', '#2b252e', '#443b46', '#625761', '#877a80'], herHair: ['#2c2630', '#524a56', '#807680', '#aea4a8', '#d8d0cc'], hisHair: ['#050408', '#0d0a13', '#191420', '#292232', '#40374a'] },
  { her: ['#1c1822', '#38323e', '#5a525c', '#80767a', '#aca29c'], him: ['#040407', '#0c0c13', '#171822', '#262836', '#3c4052'], fur: ['#141016', '#251c24', '#3a2c34', '#56404a', '#765a62'], herHair: ['#040307', '#0c0911', '#17121e', '#272030', '#3d3448'], hisHair: ['#2a2830', '#4a4852', '#706e7a', '#9a98a4', '#c6c4cc'] },
  { her: ['#03090b', '#08171a', '#10282b', '#1d4040', '#31605c'], him: ['#05070c', '#0d1220', '#172036', '#25324e', '#3a4a6a'], fur: ['#101614', '#1e2824', '#31403a', '#495c52', '#6a7e70'], herHair: ['#1f0d0a', '#3a1810', '#5c2a18', '#854224', '#ac6438'], hisHair: ['#1e2226', '#383e44', '#586068', '#7e8890', '#aab4b8'] },
];
export const COLOURINGS = SETS.length;
const inks = (hair, eye) => ({ k: [hair[0], HAIR], h: [hair[2], HAIR], l: [hair[3], HAIR], S: [ASH[4], FLESH], s: [ASH[3], FLESH], d: [ASH[1], FLESH], O: ['#07040b', SOCKET], e: ['#07040b', eye], m: ['#140a12', SOCKET], b: [hair[1], HAIR], g: [BRASS[2], TRIM], w: [BRASS[4], TRIM] });

// ------------------------------------------------------------ the lady, facing right: a narrow laced bodice and bare shoulders, long lank hair, a long gown torn to ribbons at the hem with a train dragging behind (flare 0 .. 1: how fast they turn)
function lady(S, flare) {
  const b = new Grid(FW, CH), V = S.her, H = S.herHair;
  poly(b, [[16, 10], [21, 15], [19, 23], [17, 28], [14 - flare, 33], [14 - flare * 2, 29], [10 - flare * 3, 35 + flare], [11 - flare * 2, 26], [7 - flare * 3, 27], [12 - flare, 19], [11 - flare, 14]], (x, y, u, v) => (hs(x, Math.floor(y / 4) + 3) < 0.1 && v > 0.55 ? null : ramp(H, 1.45 + Math.sin(x * 1.9 + y * 0.5) * 1.15 - v * 0.7 + (hs(x, y) - 0.5), x, y)), HAIR);
  line(b, [[15, 10], [12, 9], [9 - flare, 11]], H[1], 1, HAIR); line(b, [[12, 20], [8 - flare * 2, 21], [6 - flare * 3, 24]], H[1], 1, HAIR);          // locks that lift, as if under water
  const hemX = flare * 5, hem = [], N = 16; for (let i = 0; i <= N; i++) hem.push([33 + flare * 3 - i * (30 + flare * 8) / N, GROUND + (i % 2 ? -3 - hs(i, 4) * 6 : 1 + hs(i, 9) * 1.5)]);
  poly(b, [[20, 33], [24, 33], [26, 40], [29, 51], ...hem, [8 - hemX, 54], [13 - hemX * 0.5, 45], [18, 37]], (x, y, u, v) => (v > 0.45 && hs(Math.floor(x / 2) + 11, Math.floor(y / 3)) < 0.035 ? null : cloth(V, { f: 17, tw: 3 + flare * 3, base: 1.65 })(x, y, u, v)));          // the gown, moth-holed
  poly(b, [[22, 35], [24, 35], [27, 48], [29, 57], [24, 55], [23, 59], [22, 47]], (x, y, u, v) => (hs(x, y) < 0.22 + v * 0.35 ? null : (x + y) % 4 === 0 && (x - y + 80) % 4 === 0 ? BRASS[3] : ramp(BRASS, 0.7 + Math.sin(u * 7) * 0.6 + hs(y, x) * 0.7, x, y)), TRIM);          // the brocaded forepart, mostly rotted away
  poly(b, [[18, 21], [24, 21], [25, 23], [19, 23]], (x, y, u) => ramp(ASH, 3.3 - u * 1.5 + (hs(x, y) - 0.5) * 0.5, x, y), FLESH);          // her shoulders
  poly(b, [[18, 18], [22, 18], [22, 22], [19, 22]], (x, y, u, v) => ramp(ASH, 2.6 - u * 0.6 - (v < 0.4 ? 1 : 0), x, y), FLESH);          // and throat
  poly(b, [[16, 23], [26, 23], [25, 27], [24, 31], [23, 35], [22, 37], [20, 33], [18, 28]], cloth(V, { f: 9, tw: 1, base: 1.9 }));          // the bodice
  line(b, [[17, 23], [25, 23]], BRASS[2], 1, TRIM); for (let y = 25; y < 36; y += 2) b.set(22 + (y % 4 === 1 ? 0 : 1), y, BRASS[y < 29 ? 3 : 2], TRIM);
  b.set(21, 21, BRASS[4], TRIM); b.set(23, 22, ASH[1], FLESH);
  line(b, [[19, 34], [24, 34]], BRASS[2], 1, TRIM); for (let j = 1; j < 17; j++) if (j % 3) b.set(23 + j * 0.16 + flare * j * 0.12, 34 + j, BRASS[j % 3 === 1 ? 3 : 1], TRIM);          // a girdle and its chain
  head(b, HER_HEAD, 15, 8, inks(H, HER_EYE));
  return b;
}
// ------------------------------------------------------------ the lord, facing right: gaunt, a mangy fur on his shoulders and a yellowed ruff, his gown hanging in tatters behind, legs that give out into nothing
function lord(S, flare) {
  const b = new Grid(FW, CH), K = S.him, F = S.fur;
  const tail = [[16, 18], [13, 27], [11 - flare * 3, 38], [6 - flare * 5, 52]]; for (let i = 0; i < 8; i++) tail.push([7 - flare * 4 + i * 1.6, (i % 2 ? 43 : 53) + hs(i, 2) * 6 - i * 0.6]);
  poly(b, [...tail, [19, 36], [21, 20]], (x, y, u, v) => (v > 0.5 && hs(Math.floor(x / 2), Math.floor(y / 3) + 5) < 0.05 ? null : cloth(K, { f: 13, tw: 1.6, base: 1.25 })(x, y, u, v)));
  const leg = (x0, y0, x1, y1, base) => poly(b, [[x0, y0], [x0 + 3.4, y0], [x1 + 1.8, y1], [x1, y1]], (x, y, u, v) => (v > 0.55 && hs(x, y * 3) < (v - 0.55) * 1.5 ? null : ramp(K, base - u * 1.4 + (hs(x, y) - 0.5) * 0.9, x, y)));
  leg(18, 38, 14, 62, 1.9); leg(21, 38, 26, 62, 2.4);
  poly(b, [[16, 18], [26, 19], [25, 26], [24, 33], [26, 38], [23, 42], [18, 41], [18, 33], [15, 24]], cloth(K, { f: 10, tw: 0.8, base: 2.0 }));          // doublet and hips
  for (let y = 21; y < 33; y += 2) b.set(23 - (y > 27 ? 1 : 0), y, BRASS[y % 4 === 1 ? 3 : 2], TRIM);
  line(b, [[18, 33], [24, 33]], BRASS[1], 1, TRIM); b.set(22, 33, BRASS[4], TRIM);
  for (let i = 0; i <= 10; i += 2) b.set(17 + i * 0.8, 20 + Math.sin(i / 10 * Math.PI) * 6, BRASS[i % 4 ? 2 : 3], TRIM);          // the chain of his office
  poly(b, [[13, 18], [17, 15], [20, 18], [23, 16], [28, 19], [26, 22], [25, 21], [22, 22], [20, 21], [18, 24], [16, 22], [13, 24], [12, 21]], (x, y, u, v) => (hs(x * 3, y) < 0.1 ? null : ramp(F, 3.2 - v * 2.4 - u * 0.9 + (hs(x, y * 2) - 0.5) * 2.4, x, y)));          // the fur
  head(b, HIS_HEAD, 16, 5, inks(S.hisHair, HIS_EYE));
  for (let x = 17; x <= 25; x++) { b.set(x, 17 + (x > 22 ? 1 : 0), ASH[x % 2 ? 3 : 1], FLESH); if (x % 2) b.set(x, 18 + (x > 22 ? 1 : 0), ASH[2], FLESH); }          // the ruff
  line(b, [[18, 8], [17, 13], [15, 18], [16, 21]], S.hisHair[2], 1, HAIR); line(b, [[16, 9], [14, 14], [13, 17]], S.hisHair[1], 1, HAIR);          // lank hair
  return b;
}
const sleeve = (b, pts, R) => { line(b, pts.map(p => [p[0], p[1] + 1]), R[0], 2); line(b, pts, R[2], 2); line(b, pts, R[3], 1); };
const FIGURES = new Map();
const figures = (set, f) => { const key = set * FLARES + f; let p = FIGURES.get(key); if (!p) { const S = SETS[set], flare = f / (FLARES - 1); FIGURES.set(key, p = { S, flare, him: lord(S, flare), her: lady(S, flare) }); } return p; };
// the two together: th = how far round they are of each other
function couple(set, th, f) {
  const { S, flare, him, her } = figures(set, f);
  const b = new Grid(CW, CH), cs = Math.cos(th), sn = Math.sin(th), R = 11, hx = Math.round(MID - cs * R), lx = Math.round(MID + cs * R), side = lx >= hx ? 1 : -1;
  const dancing = Math.abs(cs) > 0.4, mx = Math.round((hx + lx) / 2);          // (edge on, their arms are hidden behind one another)
  const waist = () => { if (!dancing) return; const pts = [[hx + side, 21], [hx + side * 5, 28], [lx - side * 3, 32]]; line(b, pts, S.him[1], 2, BEHIND); line(b, pts, S.him[2], 1, BEHIND); };          // (his arm, going round behind her)
  const him0 = () => b.blit(him, hx, AX - 1, side), her0 = () => b.blit(her, lx, AX - 1, -side);
  if (sn >= 0) { him0(); waist(); her0(); } else { her0(); him0(); waist(); }
  if (dancing) {
    const flesh = (list, i) => { for (const [x, y] of list) b.set(x, y, ASH[i], FLESH); };
    sleeve(b, [[hx + side * 3, 20], [mx - side * 4, 24], [mx - side, 17]], S.him);
    sleeve(b, [[lx - side * 4, 24], [mx + side * 4, 27], [mx + side, 18]], S.her);
    poly(b, [[mx + side * 3, 27], [mx + side * 6, 26], [mx + side * 5, 31], [mx + side * 6, 38 + flare * 3], [mx + side * 4, 33], [mx + side * 3, 41 + flare * 2], [mx + side * 2, 32]], (x, y, u, v) => (hs(x, y) < v * 0.4 ? null : ramp(S.her, 2.6 - v * 1.2 + (hs(x * 2, y) - 0.5) * 1.6, x, y)));          // her hanging sleeve, a long torn bell of cloth from the elbow
    const m = x => mx + side * x;          // their two hands, long and thin
    flesh([[m(-1), 17], [m(-1), 16], [m(0), 15], [m(0), 14]], 2); flesh([[m(1), 17], [m(1), 16], [m(1), 15], [m(0), 16]], 4); flesh([[m(0), 13], [m(2), 15]], 3);
    const w = lx - side * 3; flesh([[w, 31], [w + side, 31], [w + side * 2, 32], [w + side, 33], [w + side * 3, 34]], 2);          // and his fingers at her side
  }
  return b;
}

// ------------------------------------------------------------ finishing
const mix = (a, c, k) => [a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k, a[2] + (c[2] - a[2]) * k];
const noise = (x, y) => { const at = (i, j) => hs(i, j * 7.31), fx = x / 2.2, fy = y / 4.5, ix = Math.floor(fx), iy = Math.floor(fy), u = fx - ix, v = fy - iy, m = (A, B, k) => A + (B - A) * k * k * (3 - 2 * k); return m(m(at(ix, iy), at(ix + 1, iy), u), m(at(ix, iy + 1), at(ix + 1, iy + 1), u), v); };
const KERNELS = new Map();
function blur(src, sigma) {          // a soft blur of one layer of the picture, across and then down; beyond the edges there is nothing
  let k = KERNELS.get(sigma); if (!k) { const r = Math.ceil(sigma * 2.6); let sum = 0; k = []; for (let i = -r; i <= r; i++) { const v = Math.exp(-i * i / (2 * sigma * sigma)); k.push(v); sum += v; } KERNELS.set(sigma, k = k.map(v => v / sum)); }
  const r = (k.length - 1) / 2, mid = new Float32Array(CW * CH), out = new Float32Array(CW * CH);
  for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) { const v = src[y * CW + x]; if (v) for (let i = Math.max(-r, -x); i <= Math.min(r, CW - 1 - x); i++) mid[y * CW + x + i] += v * k[i + r]; }
  for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) { const v = mid[y * CW + x]; if (v) for (let i = Math.max(-r, -y); i <= Math.min(r, CH - 1 - y); i++) out[(y + i) * CW + x] += v * k[i + r]; }
  return out;
}
let SMOKE = null;
function smoke() {          // the vapour where the floor ought to meet them: the same under every picture
  if (SMOKE) return SMOKE; const a = new Float32Array(CW * CH);
  for (let n = 0; n < 34; n++) {
    const cx = MID + (hs(n, 1) + hs(n, 8) - 1) * 28, cy = GROUND + 1 - Math.pow(hs(n, 2), 1.6) * 12, rx = 2 + hs(n, 5) * 4, ry = 0.8 + hs(n, 6) * 1.4, al = 0.14 + 0.24 * hs(n, 3);
    for (let y = Math.max(0, Math.floor(cy - ry)); y <= Math.min(CH - 1, Math.ceil(cy + ry)); y++) for (let x = Math.max(0, Math.floor(cx - rx)); x <= Math.min(CW - 1, Math.ceil(cx + rx)); x++) {
      let inside = 0; for (const dx of [0.17, 0.5, 0.83]) for (const dy of [0.17, 0.5, 0.83]) if (((x + dx - cx) / rx) ** 2 + ((y + dy - cy) / ry) ** 2 <= 1) inside++;
      a[y * CW + x] += al * inside / 9 * (1 - a[y * CW + x]);
    }
  }
  return (SMOKE = blur(a, 1.3));
}
function canvas(rgba) {          // dots held as colour already weighed by how solid they are, made into a canvas
  const c = document.createElement('canvas'); c.width = CW; c.height = CH; const g = c.getContext('2d'), img = g.createImageData(CW, CH), p = img.data;
  for (let i = 0; i < CW * CH; i++) { const a = rgba[i * 4 + 3]; if (a <= 0) continue; for (let k = 0; k < 3; k++) p[i * 4 + k] = rgba[i * 4 + k] / a; p[i * 4 + 3] = a * 255; }
  g.putImageData(img, 0, 0); return c;
}
const over = (dst, i, col, a) => { if (a <= 0) return; for (let k = 0; k < 3; k++) dst[i * 4 + k] = col[k] * a + dst[i * 4 + k] * (1 - a); dst[i * 4 + 3] = a + dst[i * 4 + 3] * (1 - a); };
function finish(b) {
  const col = new Array(CW * CH), alpha = new Float32Array(CW * CH), eyes = [];
  for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
    const i = y * CW + x, tag = b.t[i]; if (!tag) continue;
    const eye = tag === HIS_EYE || tag === HER_EYE, hard = eye || tag === SOCKET, low = Math.max(0, (y - 36) / (GROUND - 36));          // (low: 0 at the waist .. 1 at the floor)
    const lit = tag !== BEHIND && ((!b.has(x - 1, y) && b.has(x + 1, y)) || (!b.has(x, y - 1) && b.has(x, y + 1) && b.has(x + 1, y) && b.has(x - 1, y))), dim = !b.has(x + 1, y) || !b.has(x, y + 1);          // (only what has some body to it takes the light: a thread outlined would look like wire)
    let c = b.c[i]; if (!hard) { if (lit) c = mix(c, [150, 172, 220], tag === FLESH ? 0.22 : 0.62 * (1 - 0.65 * low)); else if (dim) c = mix(c, [4, 2, 10], 0.45); }
    let a = tag === FLESH || hard ? 0.97 : 0.96 - 0.42 * low;
    const gone = Math.max(0, (y - 46) / 17); if (gone > 0) a *= Math.max(0, Math.min(1, (noise(x, y) - gone * 0.92 + 0.3) / 0.22));          // the hem coming apart
    col[i] = c; alpha[i] = a; if (eye && a > 0.5) eyes.push([x, y, tag === HER_EYE ? 1 : 0]);
  }
  const mist = blur(alpha, 4.2), shade = blur(alpha, 1.3), vapour = smoke(), all = new Float32Array(CW * CH * 4), body = new Float32Array(CW * CH * 4);
  for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
    const i = y * CW + x, edge = Math.min(1, (x + 0.5) / 8, (CW - x - 0.5) / 8) * Math.min(1, (y + 0.5) / 6, (CH - y - 0.5) / 6);          // (mist and shadow die away before the picture ends)
    const m = Math.min(1, mist[i]), s = Math.min(1, shade[i]);
    over(all, i, [139, 154, 216], (1 - (1 - m) * (1 - m)) * 0.34 * edge); over(all, i, [7, 3, 15], (1 - (1 - s) * (1 - s)) * 0.45 * edge); over(all, i, [38, 28, 56], vapour[i]);
    if (alpha[i] > 0) { over(all, i, col[i], alpha[i]); over(body, i, col[i], alpha[i]); }
  }
  return { pic: canvas(all), body: canvas(body), eyes };          // (pic: as they are seen; body: the two figures alone; eyes: [x, y, whose - 0 his, 1 hers])
}

// ------------------------------------------------------------ the pictures, kept once made.  set: which colouring; i = how fast they turn (0 .. FLARES - 1) * TURNS + how far round (0 .. TURNS - 1)
const PER = FLARES * TURNS, ALL = COLOURINGS * PER, MADE = [];
export function dancerFrame(set, i) { const key = set * PER + i; return MADE[key] || (MADE[key] = finish(couple(set, i % TURNS / TURNS * TAU, Math.floor(i / TURNS)))); }
// makes the rest ahead of need, a few thousandths of a second at a time, so that the room never stops to draw
let warming = false, next = 0;
export function warmDancers() {
  if (warming || next >= ALL || typeof document === 'undefined') return; warming = true;
  const step = () => { const t = performance.now(); while (next < ALL && performance.now() - t < 4) { dancerFrame(Math.floor(next / PER), next % PER); next++; } if (next < ALL) setTimeout(step, 24); else warming = false; };
  setTimeout(step, 0);
}
