// THE ANCIENT WALL CARVING of the Wisp Causeway (puzzleprops.js): a broken stretch of very old masonry standing out of the mire behind the levers, and cut into it a row of arched niches, one over each bog vent.  In each,
// in relief, is the vent as it is meant to be: IN FLAME where it must burn, ASLEEP with its bubbles rising where it must not.  No faces, no letters.  Pixel art painted once (for each pattern wanted); everything
// comes from fixed seeds, so nothing draws on the castle's random numbers.
//   carvingArt(goal) -> { wall: canvas (its foot stands on the floor), gx: [left of each carved figure], gy: their top, teal: [..], red: [..] (each figure alight, to lay over the stone) }
import { masonry, grain, chipEdges } from './masonry.js';
import { mulberry32 } from './util.js';

export const CARVE_W = 208, CARVE_H = 160;
const SPAN = 48;          // from one niche to the next (as the vents stand: three tiles)
const NICHE = { half: 17, top: 28, foot: 84 };
const FIG_W = 26, FIG_H = 37, FIG_Y = NICHE.foot - 4 - FIG_H;
export const CARVE_EYE = CARVE_H - (FIG_Y + FIG_H / 2);          // how high over the floor the middle of a figure is

const FLAME = [
  '..........#.......', '.........##.......', '........###.......', '.......####.......', '.......###........', '......####....#...', '......#####...#...', '..#...#####..##...',
  '..#..######..##...', '..##.#######.###..', '..##########.###..', '.###########.###..', '.#####.#########..', '######..#########.', '#####...##########', '#####....#########',
  '####......########', '####..##...#######', '####.###....######', '.###.####..######.', '.####.###.######..', '..####....#####...', '...#############..', '.....#########....',
];
const CONE = [
  '......##############......', '......##############......', '........##########........', '.......############.......', '.......############.......', '......##############......',
  '.....################.....', '.....################.....', '....##################....', '...####################...', '..######################..', '##########################',
];
const BUBBLES = [[10, 18, 4.2], [17, 10, 3.1], [11, 3.5, 2.2]];          // x, y, radius

// the shape of a figure: a vent, with fire standing out of it or with bubbles drifting up from it
function figure(burns) {
  const m = new Uint8Array(FIG_W * FIG_H), set = (x, y) => { if (x >= 0 && y >= 0 && x < FIG_W && y < FIG_H) m[y * FIG_W + x] = 1; };
  CONE.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '#') set(i, FIG_H - CONE.length + j); }));
  if (burns) FLAME.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '#') set(i + 4, j); }));
  else for (const [bx, by, r] of BUBBLES) for (let y = 0; y < FIG_H; y++) for (let x = 0; x < FIG_W; x++) if (Math.abs(Math.hypot(x - bx, y - by) - r) < 0.75) set(x, y);
  return m;
}
const has = (m, x, y) => x >= 0 && y >= 0 && x < FIG_W && y < FIG_H && m[y * FIG_W + x] === 1;
// a figure in relief: lit along its upper left, shaded below and to the right
function relief(c, m, x0, y0, tone, rand) {
  for (let y = 0; y < FIG_H; y++) for (let x = 0; x < FIG_W; x++) {
    if (!has(m, x, y)) continue;
    const lit = !has(m, x, y - 1) || !has(m, x - 1, y), dim = !has(m, x, y + 1) || !has(m, x + 1, y), k = rand();
    c.fillStyle = lit ? tone.hi : dim ? tone.lo : k < 0.1 ? tone.lo : k > 0.92 ? tone.hi : tone.mid;
    c.fillRect(x0 + x, y0 + y, 1, 1);
  }
}
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

// the broken outline of the wall (its top in steps and bites where stones have gone)
const OUTLINE = [[0, 48], [5, 48], [5, 37], [11, 37], [11, 24], [22, 24], [22, 14], [39, 14], [39, 8], [50, 8], [52, 17], [55, 18], [57, 26], [60, 23], [61, 12], [97, 12], [100, 20], [106, 20], [108, 6], [147, 6], [149, 13], [152, 15], [154, 30], [157, 27], [158, 16], [161, 10], [171, 10], [171, 18], [186, 18], [186, 31], [198, 31], [198, 50], [207, 50],
  [204, 72], [208, 96], [199, 99], [202, 128], [193, 131], [196, 160], [14, 160], [12, 134], [3, 131], [6, 101], [0, 97], [3, 68]];

function paint(goal) {
  const wall = canvas(CARVE_W, CARVE_H), c = wall.getContext('2d', { willReadFrequently: true }), rand = mulberry32(1541), r = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
  const mortar = '#1a221b', centres = [0, 1, 2, 3].map(i => CARVE_W / 2 + (i - 1.5) * SPAN);
  c.save(); c.beginPath(); OUTLINE.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.clip();
  masonry(c, 0, 0, CARVE_W, CARVE_H, { tones: [['#3f4b41', 5], ['#36413a', 3], ['#4a564a', 2]], mortar, course: 10, block: 17, seed: 31, wear: 1.7, hi: 'rgba(205,228,190,0.17)' });
  // the dressed slabs that carry the carving, a toothed lintel over them and a sill under
  masonry(c, 8, 22, CARVE_W - 16, 68, { tones: [['#566253', 4], ['#4f5b4e', 2]], mortar: '#2a342a', course: 35, block: 58, seed: 7, wear: 1.2, vary: 0.07, hi: 'rgba(215,235,200,0.16)' });
  r(8, 22, CARVE_W - 16, 2, 'rgba(0,0,0,0.35)');
  r(8, 15, CARVE_W - 16, 7, '#4b574a'); r(8, 15, CARVE_W - 16, 1, '#7a8a70'); r(8, 21, CARVE_W - 16, 1, '#232c23');
  for (let x = 11; x < CARVE_W - 12; x += 7) { if (rand() < 0.12) continue; r(x, 17, 3, 3, '#242d24'); r(x, 20, 3, 1, '#708066'); }
  r(5, 90, CARVE_W - 10, 5, '#556150'); r(5, 90, CARVE_W - 10, 1, '#889879'); r(5, 94, CARVE_W - 10, 1, '#2c362b'); r(7, 95, CARVE_W - 14, 2, 'rgba(0,0,0,0.45)');
  // the niches, cut a pixel at a time: shadowed under the arch, the lip below catching the light
  const inside = (cx, x, y, half) => Math.abs(x + 0.5 - cx) <= half && y < NICHE.foot + (half - NICHE.half) && (y >= NICHE.top + NICHE.half || Math.hypot(x + 0.5 - cx, y + 0.5 - (NICHE.top + NICHE.half)) <= half);
  for (const cx of centres) {
    for (let y = NICHE.top - 4; y < NICHE.foot + 3; y++) for (let x = Math.floor(cx - NICHE.half - 4); x < cx + NICHE.half + 4; x++) {
      if (inside(cx, x, y, NICHE.half)) {
        const shade = !inside(cx, x, y - 3, NICHE.half) || !inside(cx, x - 2, y, NICHE.half), k = rand();
        r(x, y, 1, 1, shade ? '#161d17' : k < 0.07 ? '#1e271f' : k > 0.95 ? '#333f31' : '#273127');
      } else if (inside(cx, x, y, NICHE.half + 2)) r(x, y, 1, 1, y > NICHE.top + NICHE.half + 6 && y >= NICHE.foot ? '#8a9a7a' : x < cx && y < NICHE.foot ? '#717f66' : '#3a4539');          // (the moulding round it)
    }
  }
  centres.forEach((cx, i) => {
    const m = figure((goal >> i) & 1), x0 = Math.round(cx - FIG_W / 2);
    for (let y = 0; y < FIG_H; y++) for (let x = 0; x < FIG_W; x++) if (has(m, x, y)) r(x0 + x + 1, FIG_Y + y + 2, 1, 1, '#0e130f');          // (its shadow on the back of the niche)
    relief(c, m, x0, FIG_Y, { hi: '#b4c29c', mid: '#85937a', lo: '#56624f' }, rand);
  });
  for (let i = 0; i < 3; i++) {          // between the niches, a column of small lozenges, much worn
    const x = Math.round((centres[i] + centres[i + 1]) / 2);
    for (const y of [47, 58, 69]) { for (let k = -2; k <= 2; k++) r(x - (2 - Math.abs(k)), y + k, (2 - Math.abs(k)) * 2 + 1, 1, '#2b352a'); r(x - 1, y + 3, 3, 1, '#7a886c'); }
  }
  const crack = (x, y, to, lean) => { for (; y < to; y++) { r(x, y, 1, 1, '#0f150f'); if (rand() < 0.4) r(x + 1, y, 1, 1, 'rgba(190,210,170,0.22)'); if (rand() < 0.55) x += rand() < 0.5 + lean ? 1 : -1; } };
  crack(103, 20, 46, 0.1); crack(107, 72, 113, -0.2); crack(190, 31, 62, 0.2); crack(34, 96, 134, -0.1); crack(158, 95, 150, 0.15); crack(57, 8, 23, 0);
  for (let n = 0; n < 5; n++) { const cx = centres[Math.floor(rand() * 4)] + (rand() - 0.5) * 30, cy = 30 + rand() * 52; for (let k = 0; k < 9; k++) r(Math.round(cx + (rand() - 0.5) * 7), Math.round(cy + (rand() - 0.5) * 5), 1 + (k & 1), 1, 'rgba(12,18,12,0.55)'); }          // (flakes gone from the face)
  // below the sill the wall sinks into shadow, so that the vents and levers stand clear of it; the wet line at its foot
  { const g = c.createLinearGradient(0, 96, 0, CARVE_H); g.addColorStop(0, 'rgba(6,14,10,0.18)'); g.addColorStop(1, 'rgba(6,14,10,0.62)'); c.fillStyle = g; c.fillRect(0, 96, CARVE_W, CARVE_H - 96); }
  grain(c, CARVE_W, CARVE_H, 5, 1.1);
  c.restore();
  chipEdges(c, CARVE_W, CARVE_H, 3, 0.2);
  // moss on every ledge, creeping down; vines hanging over from the top
  const img = c.getImageData(0, 0, CARVE_W, CARVE_H).data, solid = (x, y) => x >= 0 && x < CARVE_W && y >= 0 && y < CARVE_H && img[(y * CARVE_W + x) * 4 + 3] > 200;
  const MOSS = ['#33491f', '#466128', '#5d7d33', '#759a3e'], moss = (x, y, depth) => { for (let k = 0; k < depth; k++) if (rand() < 0.85 - k * 0.1) r(x, y + k, 1, 1, MOSS[k === 0 ? 2 + (rand() < 0.3 ? 1 : 0) : rand() < 0.5 ? 1 : 0]); };
  for (let x = 0, run = 0; x < CARVE_W; x++) { if (run <= 0 && rand() < 0.14) run = 4 + Math.floor(rand() * 14); if (run > 0) { run--; for (let y = 0; y < 60; y++) if (solid(x, y)) { moss(x, y - (rand() < 0.35 ? 1 : 0), 1 + Math.floor(rand() * rand() * 7)); break; } } }
  for (const [from, to] of [[8, 30], [52, 66], [112, 124], [144, 172], [190, 201]]) for (let x = from; x < to; x++) if (rand() < 0.8 && solid(x, 90)) moss(x, 89 + (rand() < 0.5 ? 1 : 0), 1 + Math.floor(rand() * rand() * 9));
  for (const cx of centres) for (let k = 0; k < 12; k++) { const side = rand() < 0.5 ? -1 : 1; moss(Math.round(cx + side * (NICHE.half - 1 - rand() * rand() * 12)), NICHE.foot - 1 - (rand() < 0.3 ? 1 : 0), 2); }
  const vine = (x, y, len) => { for (let k = 0; k < len; k++, y++) { r(Math.round(x), y, 1, 1, k % 5 ? '#2c421d' : '#486427'); if (rand() < 0.2) { const s = rand() < 0.5 ? -1 : 1; r(Math.round(x) + (s < 0 ? -2 : 1), y, 2, 1, rand() < 0.5 ? '#557530' : '#6e8f39'); r(Math.round(x) + s, y + 1, 1, 1, '#3d5a24'); } x += Math.sin(k * 0.23 + len) * 0.45 + (rand() - 0.5) * 0.3; } };
  for (const [x, len] of [[4, 62], [13, 36], [25, 17], [55, 49], [60, 23], [101, 15], [152, 58], [157, 27], [188, 20], [201, 74], [195, 41]]) for (let y = 0; y < 60; y++) if (solid(x, y)) { vine(x, y, len); break; }
  // stones that have fallen from it, lying at its foot
  for (const [x, y, w, h] of [[2, 148, 13, 9], [97, 151, 11, 7], [111, 147, 7, 6], [190, 150, 15, 8]]) { r(x, y, w, h, '#1a221b'); r(x + 1, y, w - 2, h - 1, '#3a453b'); r(x + 1, y, w - 2, 1, '#6c7a62'); r(x + w - 3, y + 1, 2, h - 2, '#28312a'); moss(x + 2 + Math.floor(rand() * (w - 5)), y, 2); moss(x + 3 + Math.floor(rand() * (w - 6)), y, 1); }

  const alight = (i, tone) => { const m = figure((goal >> i) & 1), cv = canvas(FIG_W, FIG_H); relief(cv.getContext('2d'), m, 0, 0, tone, mulberry32(7 + i)); return cv; };
  return {
    wall, gx: centres.map(x => Math.round(x - FIG_W / 2)), gy: FIG_Y,
    teal: [0, 1, 2, 3].map(i => alight(i, { hi: '#eafff6', mid: '#8fffd8', lo: '#3fc79a' })), red: [0, 1, 2, 3].map(i => alight(i, { hi: '#ffd9a8', mid: '#ff7a4a', lo: '#b93a22' })),
  };
}
const made = new Map();
export const carvingArt = goal => made.get(goal) || made.set(goal, paint(goal)).get(goal);
