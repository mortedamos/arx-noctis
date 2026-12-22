// THE BELL OF THE BELL TOWER, painted once, pixel by pixel: an old bronze bell going green, its crown of loops strapped to an oak yoke, in a heavy timber frame, with an iron clapper and a hemp rope.
// It bears a band of worn lettering with a frieze of hanging points under it.  (Nothing on it is later than 1541, and nothing on it is a cross.)
// All measures are in game pixels, with the floor of the ledge at y = 0 and the middle of the bell at x = 0.
const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const hash = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const box = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };

export const PIVOT_Y = -52;          // where the yoke turns
export const CLAPPER_Y = -38;          // where the clapper hangs from, inside the bell
export const LEVER = [21, 3];          // the end of the ringing lever, from the pivot

const BRONZE = ['#150d07', '#24170b', '#3a2511', '#533618', '#6e4b20', '#8f672d', '#b48a47', '#dab975'];
const GREEN = ['#101b16', '#19291f', '#263d2e', '#35533f', '#486c53', '#628a6a'];
const OAK = { edge: '#0e0805', dark: '#24160c', mid: '#3a2514', body: '#4a301a', light: '#684626', pale: '#86603a' };
const IRON = { edge: '#0b0a0e', body: '#2c2a33', light: '#57545f', pale: '#8a8794' };

// the bell's own shape: how far it reaches to each side, from the crown (0) to the lip (1)
const SHAPE = [[0, 6.4], [0.06, 8.8], [0.14, 10.2], [0.42, 10.9], [0.64, 12.1], [0.78, 13.9], [0.88, 16], [0.95, 17.4], [1, 17.2]];
const reach = t => { for (let i = 1; i < SHAPE.length; i++) if (t <= SHAPE[i][0]) { const [a, u] = SHAPE[i - 1], [b, v] = SHAPE[i]; return u + (v - u) * (t - a) / (b - a); } return SHAPE[SHAPE.length - 1][1]; };

// the yoke, the loops and the bell: the part that swings.  Its pivot is at (24, 6) of the canvas.
function swinging() {
  const c = canvasOf(48, 50), g = c.getContext('2d'), CX = 24, TOP = 15, H = 29;
  // ---- the bell, row by row, lit from above and to the left
  const L = [-0.52, -0.5, 0.69], sag = x => Math.round((1 - (x / 18) * (x / 18)) * 2);          // (seen from a little above: every ring round it hangs lower in the middle; by column alone, so that no holes open between rows)
  const cells = new Map(), put = (x, y, v, green) => cells.set(x + ',' + y, { x, y, v, green });
  for (let row = 0; row <= H; row++) {
    const t = row / H, hw = reach(t), slope = Math.atan((reach(Math.min(1, t + 0.05)) - reach(Math.max(0, t - 0.05))) / (0.1 * H));
    for (let x = Math.ceil(-hw); x <= Math.floor(hw); x++) {
      const u = x / (hw + 0.4), nz = Math.sqrt(Math.max(0, 1 - u * u)), cs = Math.cos(slope);
      const d = u * cs * L[0] + -Math.sin(slope) * L[1] + nz * cs * L[2];
      let v = 0.9 + Math.max(0, d) * 4.6;
      v += Math.max(0, 1 - Math.abs(u + 0.46) / 0.14) * 1.5;          // the long gleam down its lit side
      v += u > 0.78 && u < 0.95 ? 0.9 : 0;          // and a little thrown back along the dark one
      v += (hash(x, row) - 0.5) * 0.9;          // (pitted with age)
      const y = TOP + row + sag(x);
      put(x, y, v, false);
      if (row === H) for (let k = 1; k <= 1; k++) put(x, y + k, v - 2.2, false);          // the thickness of the lip
    }
  }
  const at = (x, row) => (Math.abs(x) > reach(row / H) ? null : cells.get(x + ',' + (TOP + row + sag(x))));
  const lift = (x, row, dv) => { const q = at(x, row); if (q) q.v += dv; };
  // the raised rings: two about the shoulder with the lettering between, two above the sound bow, one at the lip
  for (let x = -19; x <= 19; x++) { for (const row of [4, 10, 21]) { lift(x, row, 1.7); lift(x, row + 1, -1.6); } lift(x, 24, 1.1); lift(x, 25, -1); lift(x, 27, 1.6); lift(x, 28, -0.8); }
  // the lettering: short upright strokes with a foot or a head to them, worn, never evenly spaced
  for (let x = -9, i = 0; x <= 8; i++) {
    const kind = Math.floor(hash(i, 7) * 4), pts = [[[0, 0], [0, 1], [0, 2]], [[0, 0], [0, 1], [0, 2], [1, 0]], [[0, 0], [0, 1], [0, 2], [1, 2]], [[0, 0], [1, 1], [1, 2]]][kind];
    for (const [dx, dy] of pts) if (hash(i * 5 + dx, dy) > 0.12) lift(x + dx, 6 + dy, 2);
    x += (kind === 0 ? 2 : 3) + (hash(i, 11) > 0.82 ? 1 : 0);
  }
  // under the lettering, a frieze of little hanging points, as the founders of the time liked
  for (let x = -12; x <= 12; x++) { const k = (x + 22) % 4; if (k < 3) lift(x, 12, 1.8); if (k === 1) { lift(x, 13, 1.8); lift(x, 14, 1); lift(x, 15, -0.8); } else lift(x, 13, -0.9); }
  // the green of old bronze: it runs down from under the rings, and lies thickest on the side away from the light
  for (const [from, n] of [[11, 4], [22, 5]]) for (let k = 0; k < n; k++) {
    const x = Math.round((hash(from, k) * 2 - 1) * (reach(from / H) - 1)), len = 2 + Math.floor(hash(k, from) * 7);
    for (let r = from + 1; r < Math.min(H + 1, from + 1 + len); r++) { const q = at(x, r); if (q && (r < from + len - 1 || hash(x, r) > 0.5)) q.green = true; }
  }
  for (const q of cells.values()) { const u = q.x / 18; if (u > 0.3 && hash(Math.floor((q.x + q.y) / 4), Math.floor(q.y / 3)) < (u - 0.3) * 1.25 && hash(q.x, q.y) > 0.16) q.green = true; }          // (in patches, not specks)
  // an old crack running up from the lip
  [[7, 29], [7, 28], [8, 27], [8, 26], [7, 25], [8, 24]].forEach(([x, r]) => { const q = at(x, r); if (q) { q.v = 0; q.green = false; } const s = at(x - 1, r); if (s) s.v += 1.2; });
  // the dark outline, then the bronze
  for (const q of cells.values()) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!cells.has((q.x + dx) + ',' + (q.y + dy))) box(g, CX + q.x + dx, q.y + dy, 1, 1, '#100904');
  for (const q of cells.values()) { const ramp = q.green ? GREEN : BRONZE, v = q.green ? q.v * 0.72 : q.v, n = Math.floor(v + (((q.x + q.y) & 1) && v % 1 > 0.62 ? 0.5 : 0)); box(g, CX + q.x, q.y, 1, 1, ramp[Math.max(0, Math.min(ramp.length - 1, n))]); }

  // ---- the loops of the crown
  for (const [ox, w] of [[-8, 5], [-2, 5], [4, 5]]) { box(g, CX + ox, 10, w, 6, '#100904'); box(g, CX + ox + 1, 11, w - 2, 5, BRONZE[ox < 0 ? 5 : 3]); box(g, CX + ox + 1, 11, 1, 5, BRONZE[ox < 0 ? 6 : 4]); box(g, CX + ox + 2, 12, 1, 3, '#100904'); }
  // ---- the yoke: a thick piece of oak, shaped to rise in the middle, its iron pins at the ends and the straps that hold the bell to it
  const yoke = [[CX - 16, 3, 32, 8], [CX - 10, 1, 20, 3]];
  for (const [x, y, w, h] of yoke) box(g, x - 1, y - 1, w + 2, h + 2, OAK.edge);
  for (const [x, y, w, h] of yoke) { box(g, x, y, w, h, OAK.body); box(g, x, y, w, 1, OAK.pale); }
  box(g, CX - 16, 9, 32, 2, OAK.mid); box(g, CX - 10, 3, 20, 1, OAK.body);
  for (let i = 0; i < 26; i++) { const x = CX - 15 + Math.floor(hash(i, 3) * 28), y = 4 + Math.floor(hash(i, 5) * 6); box(g, x, y, 2 + Math.floor(hash(i, 9) * 4), 1, hash(i, 13) < 0.6 ? OAK.dark : OAK.light); }
  for (const s of [-1, 1]) { const x = s < 0 ? CX - 22 : CX + 16; box(g, x, 4, 6, 5, IRON.edge); box(g, x + 1, 5, 4, 3, IRON.body); box(g, x + 1, 5, 4, 1, IRON.light); }
  for (const x of [CX - 8, CX + 5]) { box(g, x - 1, 0, 5, 13, IRON.edge); box(g, x, 1, 3, 11, IRON.body); box(g, x, 1, 1, 11, IRON.light); for (const y of [3, 8]) box(g, x + 1, y, 1, 1, IRON.pale); }
  // the lever the rope is tied to
  for (let i = 0; i <= 8; i++) { const x = CX + 14 + i, y = 7 + Math.round(i * 0.25); box(g, x, y - 1, 1, 4, OAK.edge); box(g, x, y, 1, 2, i % 3 ? OAK.light : OAK.body); }
  box(g, CX + 22, 8, 2, 3, IRON.light);
  return c;
}

// the clapper: an iron tongue.  It hangs from (4, 0) of its canvas.
function clapper() {
  const c = canvasOf(9, 36), g = c.getContext('2d');
  box(g, 3, 0, 3, 30, IRON.edge); box(g, 4, 0, 1, 30, IRON.light);
  const ball = [[3, 27, 3], [2, 28, 5], [1, 29, 7], [1, 30, 7], [1, 31, 7], [2, 32, 5], [3, 33, 3]];
  for (const [x, y, w] of ball) box(g, x - 1, y, w + 2, 1, IRON.edge);
  box(g, 3, 34, 3, 1, IRON.edge);
  for (const [x, y, w] of ball) box(g, x, y, w, 1, IRON.body);
  box(g, 2, 29, 2, 2, IRON.pale); box(g, 2, 29, 1, 1, '#b8b4c4'); box(g, 4, 34, 1, 2, IRON.body);
  return c;
}

// the frame: two posts with their braces on a sill, a tie beam over all, and the bearings the yoke turns in.  The floor is at row 70 of the canvas, the middle at column 40.
function frame() {
  const W = 80, F = 70, c = canvasOf(W, F + 1), g = c.getContext('2d'), CX = 40;
  const timber = (x, y, w, h, seed) => {          // a squared beam, rough from the adze
    box(g, x - 1, y - 1, w + 2, h + 2, OAK.edge); box(g, x, y, w, h, OAK.mid);
    const tall = h > w;
    box(g, x, y, tall ? 1 : w, tall ? h : 1, OAK.light); box(g, tall ? x + w - 1 : x, tall ? y : y + h - 1, tall ? 1 : w, tall ? h : 1, OAK.dark);
    for (let i = 0; i < w * h / 9; i++) { const px = x + 1 + Math.floor(hash(seed, i) * Math.max(1, w - 2)), py = y + 1 + Math.floor(hash(i, seed) * Math.max(1, h - 2)), n = 2 + Math.floor(hash(i, seed + 3) * 5), col = hash(i, seed + 7) < 0.66 ? OAK.dark : OAK.body; box(g, px, py, tall ? 1 : Math.min(n, x + w - px), tall ? Math.min(n, y + h - py) : 1, col); }
    for (let i = 0; i < 2; i++) { const a = Math.floor(hash(seed + i, 21) * ((tall ? h : w) - 4)) + 2; box(g, tall ? x + (i ? w - 1 : 0) : x + a, tall ? y + a : y + (i ? h - 1 : 0), tall ? 1 : 2, tall ? 2 : 1, OAK.edge); }          // (nicks out of its edges)
  };
  const brace = (x0, y0, x1, y1) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (const [dw, col] of [[5, OAK.edge], [3, OAK.mid], [1, OAK.light]]) for (let i = 0; i <= n; i++) { const x = Math.round(x0 + (x1 - x0) * i / n), y = Math.round(y0 + (y1 - y0) * i / n); box(g, x - (dw >> 1), y, dw, 1, col); } };
  for (const s of [-1, 1]) brace(CX + s * 26, F - 30, CX + s * 36, F - 4);
  for (const s of [-1, 1]) timber(CX + s * 26 - 3, F - 66, 6, 63, 11 + s);
  timber(CX - 33, F - 68, 66, 6, 3);          // the tie beam
  timber(CX - 38, F - 4, 76, 4, 5);          // the sill
  for (const s of [-1, 1]) {
    const x = CX + s * 26;
    box(g, x - 5, F + PIVOT_Y - 3, 10, 7, IRON.edge); box(g, x - 4, F + PIVOT_Y - 2, 8, 5, IRON.body); box(g, x - 4, F + PIVOT_Y - 2, 8, 1, IRON.light); box(g, x - 1, F + PIVOT_Y, 2, 2, IRON.edge);          // the bearing
    for (const y of [F - 58, F - 16]) { box(g, x - 4, y, 8, 3, IRON.edge); box(g, x - 3, y + 1, 6, 1, IRON.body); box(g, x - 2, y + 1, 1, 1, IRON.pale); }          // iron bands
    for (const [px, py] of [[x - 1, F - 65], [x - 1, F - 3]]) { box(g, px, py, 2, 2, IRON.edge); box(g, px, py, 1, 1, IRON.pale); }          // pegs
  }
  return c;
}

let ART = null;
export const bellArt = () => ART || (ART = { frame: frame(), swinging: swinging(), clapper: clapper() });

// the rope, from the end of the lever down to a knot a man can reach.  Painted pixel by pixel as it hangs, so that it moves with the lever
export function bellRope(ctx, x0, y0, x1, y1, sway) {
  const n = Math.max(1, Math.round(y1 - y0));
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = Math.round(x0 + (x1 - x0) * t + Math.sin(t * Math.PI) * sway), y = Math.round(y0) + i;
    box(ctx, x - 1, y, 3, 1, '#140c06'); box(ctx, x, y, 1, 1, (i % 3) === 0 ? '#5a4426' : '#9a8052');
  }
  const x = Math.round(x1), y = Math.round(y1);
  box(ctx, x - 2, y - 1, 5, 5, '#140c06'); box(ctx, x - 1, y, 3, 3, '#7c643c'); box(ctx, x - 1, y, 2, 1, '#b09660'); for (const [dx, h] of [[-1, 3], [0, 5], [1, 2]]) box(ctx, x + dx, y + 4, 1, h, dx ? '#5a4426' : '#8a7048');
}

// A BELL OF ANY SIZE, without its frame (the Belfry's four): the same shape, rings, lettering and green, k times as big.  Its crown loops are at the top, the lip 6 pixels above the bottom of the canvas.
const SIZED = new Map();
export function sizedBell(k) {
  let c = SIZED.get(k); if (c) return c;
  const H = Math.round(29 * k), half = Math.ceil(17.5 * k), CX = half + 1, TOP = 7;
  c = canvasOf(half * 2 + 3, TOP + H + 8); const g = c.getContext('2d');
  const L = [-0.52, -0.5, 0.69], wide = t => reach(t) * k, sag = x => Math.round((1 - (x / (18 * k)) * (x / (18 * k))) * 2 * k), cells = new Map();
  for (let row = 0; row <= H; row++) {
    const t = row / H, hw = wide(t), slope = Math.atan((wide(Math.min(1, t + 0.05)) - wide(Math.max(0, t - 0.05))) / (0.1 * H));
    for (let x = Math.ceil(-hw); x <= Math.floor(hw); x++) {
      const u = x / (hw + 0.4), nz = Math.sqrt(Math.max(0, 1 - u * u)), cs = Math.cos(slope), d = u * cs * L[0] + -Math.sin(slope) * L[1] + nz * cs * L[2];
      const v = 0.9 + Math.max(0, d) * 4.6 + Math.max(0, 1 - Math.abs(u + 0.46) / 0.14) * 1.5 + (u > 0.78 && u < 0.95 ? 0.9 : 0) + (hash(x + k * 31, row) - 0.5) * 0.9, y = TOP + row + sag(x);
      cells.set(x + ',' + y, { x, y, v, green: false }); if (row === H) cells.set(x + ',' + (y + 1), { x, y: y + 1, v: v - 2.2, green: false });
    }
  }
  const at = (x, row) => (Math.abs(x) > wide(row / H) ? null : cells.get(x + ',' + (TOP + row + sag(x)))), lift = (x, row, dv) => { const q = at(x, row); if (q) q.v += dv; }, R = v => Math.round(v * H / 29);
  for (let x = -half; x <= half; x++) { for (const row of [4, 10, 21]) { lift(x, R(row), 1.7); lift(x, R(row) + 1, -1.6); } lift(x, R(27), 1.6); lift(x, R(27) + 1, -0.8); }
  for (let x = Math.round(-9 * k), i = 0; x <= 8 * k; i++) { const tall = k > 0.9 ? 3 : 2; for (let dy = 0; dy < tall; dy++) if (hash(i * 5 + k, dy) > 0.14) lift(x, R(6) + dy, 2); if (k > 0.7 && hash(i, 7) > 0.5) lift(x + 1, R(6) + tall - 1, 2); x += 2 + (hash(i, 11) > 0.6 ? 1 : 0); }          // the worn lettering
  for (let x = Math.round(-12 * k); x <= 12 * k; x++) { const m = (x + 40) % 4; if (m < 3) lift(x, R(12), 1.8); if (m === 1) { lift(x, R(12) + 1, 1.8); if (k > 0.7) lift(x, R(12) + 2, 1); } }          // the frieze of points
  for (const [from, n] of [[11, 4], [22, 5]]) for (let j = 0; j < n; j++) { const x = Math.round((hash(from + k, j) * 2 - 1) * (wide(from / 29) - 1)), len = 2 + Math.floor(hash(j, from) * 7 * k); for (let q = R(from) + 1; q < Math.min(H + 1, R(from) + 1 + len); q++) { const cell = at(x, q); if (cell) cell.green = true; } }
  for (const q of cells.values()) { const u = q.x / (18 * k); if (u > 0.3 && hash(Math.floor((q.x + q.y) / 4) + k, Math.floor(q.y / 3)) < (u - 0.3) * 1.25 && hash(q.x, q.y) > 0.16) q.green = true; }
  for (const q of cells.values()) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!cells.has((q.x + dx) + ',' + (q.y + dy))) box(g, CX + q.x + dx, q.y + dy, 1, 1, '#100904');
  for (const q of cells.values()) { const ramp = q.green ? GREEN : BRONZE, v = q.green ? q.v * 0.72 : q.v, n = Math.floor(v + (((q.x + q.y) & 1) && v % 1 > 0.62 ? 0.5 : 0)); box(g, CX + q.x, q.y, 1, 1, ramp[Math.max(0, Math.min(ramp.length - 1, n))]); }
  const lw = Math.max(3, Math.round(5 * k));
  for (const ox of [-Math.round(8 * k), -Math.round(lw / 2), Math.round(8 * k) - lw]) { box(g, CX + ox, 0, lw, TOP + 1, '#100904'); box(g, CX + ox + 1, 1, lw - 2, TOP, BRONZE[ox < 0 ? 5 : 3]); }
  SIZED.set(k, c); return c;
}
