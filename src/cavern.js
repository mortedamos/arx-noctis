// THE ROCK OF AN OPEN DESCENT (the Lower Road; genCavern in levelgen.js furnishes it and proves it).  Where genShaft stacks one kind of level over and over, this strings unlike SECTIONS down a wide shaft:
//   cavern  - a tall open chamber: ledges jutting from the walls and islands of rock, over an uneven floor
//   split   - a pillar of rock down the middle, with a way down on each side of it that meet underneath
//   terrace - broad steps of rock going down from one side to the other (no level floor at all)
//   ledge   - a low gallery over one uneven floor
// Each section has a BARRIER at its foot (the floor, or the steps) with one gap through it, never under the gap before.  A plank hangs under every gap and ledges lead down from it, so the way back up is
// always there.  Nothing here proves anything: genCavern walks the shape with the real physics both ways, and no single leap may take the hero more than MAX_FALL tiles down.
import { TILE } from './world.js';

export const MAX_FALL = 12;          // tiles (the old level-on-level shafts allowed 10; a screen is 13 and a half)
const GAP = 6, RUN = 10;          // (the width of a way through a barrier; the longest column of open air left anywhere)
const TALL = { cavern: 14, split: 14, terrace: 13, ledge: 8 };          // each section's height before the spare rows are shared out
const MOST = { cavern: 15, split: 15, terrace: 14, ledge: 9 }, LEAST = { cavern: 12, split: 13, terrace: 11, ledge: 7 };          // (none so tall that the plank under its gap hangs more than a leap above its floor)

export function layCavern(b, r, { T, floor }) {
  const W = b.w, core = new Set(), ledges = [], planks = [], key = (x, y) => y * W + x, inside = (x, y) => x >= 0 && x < W && y >= 0 && y < b.h;
  const get = (x, y) => (inside(x, y) ? b.def.tiles[y * W + x] : TILE.SOLID);
  const stand = (x, y) => { if (inside(x, y)) { b.put(x, y, TILE.SOLID); core.add(key(x, y)); } };          // rock he is meant to walk on
  const loose = new Set();          // the rock that is only there for its shape (hanging, ragged, the walls): genCavern may take some away again
  const keep = new Set();          // the air over and beside every gap: a leap across it needs the height, so nothing else may hang there
  const free = (x, y) => !keep.has(key(x, y)) && ![1, 2, 3].some(k => core.has(key(x, y + k)));          // may more rock go at (x, y) without taking the headroom of a floor under it?
  const extra = (x, y) => { if (inside(x, y) && free(x, y)) { if (get(x, y) !== TILE.SOLID) loose.add(key(x, y)); b.put(x, y, TILE.SOLID); } };
  const clamp = (v, a, z) => Math.max(a, Math.min(z, v));
  // a ledge to stand on, from x0 to x1 (run into the wall if it ends close to one); its ragged underside is added when everything else is down
  const ledge = (x0, x1, y, thick = 2) => {
    x0 = Math.round(x0); x1 = Math.round(x1); if (x0 < 4) x0 = 0; if (x1 > W - 5) x1 = W - 1;
    for (let x = x0; x <= x1; x++) if (!keep.has(key(x, y))) stand(x, y); ledges.push({ x0, x1, y, thick });
  };
  const open = (x0, x1, y0, y1) => { for (let x = x0 - 1; x <= x1 + 1; x++) for (let y = y0 - 3; y <= y1 + 4; y++) if (core.has(key(x, y)) || keep.has(key(x, y))) return false; return true; };

  // ---- which sections, how tall, and where each barrier lets him through
  let kinds;          // (one of each big kind, one cavern or terrace more, and two low galleries; no two alike together, and no split way straight after a terrace - steps end at a wall, and the pillar is met from the middle)
  for (let t = 0; t < 60; t++) {
    kinds = r.shuffle(['cavern', 'split', 'terrace', r.pick(['cavern', 'terrace']), 'ledge', 'ledge']);
    if (kinds.every((k, i) => !i || (k !== kinds[i - 1] && !(k === 'split' && kinds[i - 1] === 'terrace')))) break; kinds = null;
  }
  if (!kinds) return null;
  const heights = kinds.map(k => TALL[k]); let spare = floor - T - heights.reduce((a, h) => a + h, 0), guard = 0;
  while (spare !== 0 && guard++ < 200) { const i = r.i(0, kinds.length - 1), d = Math.sign(spare); if (heights[i] + d > MOST[kinds[i]] || heights[i] + d < LEAST[kinds[i]]) continue; heights[i] += d; spare -= d; }
  if (spare !== 0) return null;
  const ZONE = { L: () => r.i(6, 7), M: () => (W >> 1) + r.i(-1, 1), R: () => W - r.i(7, 8) };          // (far apart: a fall that drifts from one plank cannot reach the next gap)
  const gaps = []; let was = 'L';          // (the way in is at the top left)
  for (let i = 0; i < kinds.length; i++) {          // gaps[i] lets him INTO kinds[i]
    const into = kinds[i], from = i ? kinds[i - 1] : null;
    let can = ['L', 'M', 'R'].filter(z => z !== was);
    if (into === 'split') can = ['M'];          // (he drops onto the head of the pillar, and chooses a side)
    else if (from === 'terrace') can = [was === 'L' ? 'R' : 'L'];          // (steps run from one side right across to the other)
    else if (into === 'terrace' || from === 'split' || kinds[i + 1] === 'split') can = can.filter(z => z !== 'M');          // (so they start at a side; the pillar's two ways meet under it; and the gap before the pillar's is to one side)
    if (!can.length) return null;
    const z = r.pick(can); gaps.push(ZONE[z]()); was = z;
  }
  const span = c => [c - (GAP >> 1), c - (GAP >> 1) + GAP - 1];          // the columns of a gap

  const roomOver = (c, y) => { const [g0, g1] = span(c); for (let x = g0 - 3; x <= g1 + 3; x++) for (let k = 1; k <= 5; k++) keep.add(key(x, y - k)); };
  // ---- a barrier: an uneven floor at row y (steps of one tile) with a gap round column c
  const barrier = (y, c, flatTo = 0) => {
    const [g0, g1] = c === null ? [-9, -9] : span(c); let x = 0, h = 0;
    while (x < W) {
      const len = r.i(4, 8); h = x < flatTo || x + len > g0 - 2 && x < g1 + 3 || c === null ? 0 : (h === 0 ? -r.i(0, 1) : 0);
      for (let i = x; i < Math.min(W, x + len); i++) if (i < g0 || i > g1) { stand(i, y + h); if (h) stand(i, y); }
      if (c !== null) for (const [a, z] of [[x, Math.min(x + len, g0) - 1], [Math.max(x, g1 + 1), Math.min(W, x + len) - 1]]) if (z >= a) ledges.push({ x0: a, x1: z, y, thick: r.i(1, 4) });          // (a lumpy mass of rock under the floor, not a ruled line)
      x += len;
    }
  };
  // the plank under a gap: as wide as the gap, it catches whoever drops through, and is the step back up
  const plankUnder = (c, y) => { const x = span(c)[0]; for (let i = 0; i < GAP; i++) core.add(key(x + i, y + 4)); planks.push({ x, len: GAP, y: y + 4 }); return x + (GAP >> 1); };
  // a broad ledge five rows under the plank, a little to one side of it: -> its middle column
  const catchUnder = (c, y) => { const mid = clamp(c + r.pick([-2, -1, 1, 2]), 5, W - 6), len = r.i(8, 10); ledge(clamp(mid - (len >> 1), 1, W - 2), clamp(mid - (len >> 1) + len - 1, 1, W - 2), y + 9, r.i(2, 3)); return mid; };
  // ledges leading from the plank (column x0, row y0) down toward row y1, never more than five rows apart, wandering across the width
  const route = (x0, y0, y1, lo = 1, hi = W - 2) => {
    const m = Math.max(1, Math.ceil((y1 - y0) / 5.4)); let x = x0, dir = x0 < (lo + hi) / 2 ? 1 : -1;
    for (let k = 1; k < m; k++) {
      const y = y0 + Math.round(k * (y1 - y0) / m), len = r.i(5, 9);
      x += dir * r.i(6, 9); if (x > hi - 4) { x = hi - 4; dir = -1; } if (x < lo + 4) { x = lo + 4; dir = 1; } else if (r.chance(0.25)) dir = -dir;
      ledge(clamp(x - (len >> 1), lo, hi), clamp(x - (len >> 1) + len - 1, lo, hi), y, r.i(2, 3));
    }
  };

  // ---- the way in, then the sections
  { let y = T; for (let i = 0; i < kinds.length; i++) { roomOver(gaps[i], y); y += heights[i]; } }          // (gaps[i] is cut in the floor at the head of section i)
  barrier(T, gaps[0], 9);
  let top = T; const marks = [], prizes = [];
  for (let i = 0; i < kinds.length; i++) {
    const kind = kinds[i], bottom = i === kinds.length - 1 ? floor : top + heights[i], cin = gaps[i], cout = i === kinds.length - 1 ? null : gaps[i + 1];
    const under = plankUnder(cin, top);
    marks.push({ kind, top, bottom });
    if (kind === 'cavern' && cout !== null) {          // an overhang above the way on: nobody drops into it from high up
      const len = r.i(10, 13), a = clamp(cout - (len >> 1) + r.i(-2, 2), 1, W - len - 1); ledge(a, a + len - 1, bottom - 6, 1);
    }
    if (kind === 'terrace' && cout !== null) { const [g0, g1] = span(cout); ledge(cout < W / 2 ? 0 : g0, cout < W / 2 ? g1 : W - 1, bottom - 7, 2); }          // (out from the wall, over the foot of the steps)
    if (kind === 'ledge') {
      barrier(bottom, cout);
      if (r.chance(0.7)) { const x = clamp(under + (under < W / 2 ? 1 : -1) * r.i(12, 18), 3, W - 8); if (open(x, x + 4, bottom - 4, bottom - 4)) ledge(x, x + 4, bottom - 4, 1); }
    } else if (kind === 'cavern') {
      if (heights[i] > 14) route(catchUnder(under, top), top + 9, bottom); else route(under, top + 4, bottom);          // (in the tallest, whoever drops through the plank must land on something)
      barrier(bottom, cout);
      for (let n = 0, tries = 0; n < 3 && tries < 60; tries++) { const len = r.i(3, 6), x = r.i(1, W - len - 2), y = r.i(top + 6, bottom - 5); if (open(x - 2, x + len + 1, y, y)) { ledge(x, x + len - 1, y, r.i(2, 3)); n++; } }
    } else if (kind === 'split') {
      const pc = (W >> 1) + r.i(-2, 2), head = top + 7, foot = bottom - 6;
      ledge(pc - 4, pc + 3, head, 1);
      for (let y = head + 1; y <= foot; y++) { const a = pc - 3 + (y % 5 === 2 ? 1 : 0), z = pc + 2 - (y % 7 === 3 ? 1 : 0); for (let x = a; x <= z; x++) b.put(x, y, TILE.SOLID); }
      for (const side of [-1, 1]) {
        if (cout !== null && (side < 0) === (cout < W / 2)) {          // the side that leads on: one broad shelf from the wall, out over the way down
          ledge(side < 0 ? 0 : cout - r.i(6, 8), side < 0 ? cout + r.i(6, 8) : W - 1, bottom - 6, 2); continue;
        }
        const m = Math.max(1, Math.ceil((bottom - head) / 5.4));
        for (let k = 1; k < m; k++) {
          const y = head + Math.round(k * (bottom - head) / m) + (side > 0 && k < m - 1 ? r.i(0, 1) : 0), len = r.i(6, 9), atWall = k % 2 === 0;
          if (side < 0) atWall ? ledge(0, len - 1, y, r.i(2, 3)) : ledge(pc - 3 - len, pc - 4, y, r.i(1, 2));
          else atWall ? ledge(W - len, W - 1, y, r.i(2, 3)) : ledge(pc + 3, pc + 2 + len, y, r.i(1, 2));
          if (atWall && cout !== null) prizes.push({ x: side < 0 ? 2 : W - 3, y });          // (something worth having down the side that does not lead on)
        }
      }
      barrier(bottom, cout);
    } else {          // terrace: steps from the side away from the way on, down to it
      const toRight = cout === null ? cin < W / 2 : cout > W / 2, [g0, g1] = cout === null ? [W, W] : span(cout);
      const x0 = toRight ? 0 : (cout === null ? 0 : g1 + 1), x1 = toRight ? (cout === null ? W - 1 : g0 - 1) : W - 1, first = top + 6, n = Math.max(2, Math.ceil((bottom - first) / 4) + 1), wide = (x1 - x0 + 1) / n;
      for (let k = 0; k < n; k++) {
        const slot = toRight ? k : n - 1 - k, a = Math.round(x0 + slot * wide), z = Math.round(x0 + (slot + 1) * wide) - 1, y = first + Math.round(k * (bottom - first) / (n - 1));
        if (cout === null && k === n - 1) continue;          // (the lowest step is the floor of the shaft itself)
        for (let x = a; x <= z; x++) stand(x, y); ledges.push({ x0: a, x1: z, y, thick: 3 });
        if (k) { const edge = toRight ? a : z, up = first + Math.round((k - 1) * (bottom - first) / (n - 1)); for (let q = up + 1; q < y; q++) b.put(edge, q, TILE.SOLID); }          // (the face of the step: no gap to slip through)
      }
      if (cout === null) barrier(floor, null);
      else for (let x = toRight ? g1 + 1 : 0; x < (toRight ? W : g0); x++) stand(x, bottom);          // (and past the gap, to the far wall)
      if (cout !== null) ledges.push({ x0: toRight ? g1 + 1 : 0, x1: toRight ? W - 1 : g0 - 1, y: bottom, thick: 2 });
      const stepAt = clamp(Math.floor((toRight ? under - x0 : x1 - under) / wide), 0, n - 1), landY = first + Math.round(stepAt * (bottom - first) / (n - 1));
      if (landY - (top + 4) > 7) { const c = catchUnder(under, top); if (landY - (top + 9) > 5) route(c, top + 9, landY, Math.max(1, under - 8), Math.min(W - 2, under + 8)); }
    }
    top = bottom;
  }
  if (top !== floor) return null;

  // ---- wherever a column of air is still long enough to fall a long way down, a shelf goes into it (these are what make no two chambers alike)
  const hopeless = new Set();
  for (let pass = 0; pass < 80; pass++) {
    let worst = null;
    for (let x = 1; x < W - 1; x++) for (let y = T + 1, run = 0; y <= floor; y++) {
      if (get(x, y) === TILE.EMPTY && !core.has(key(x, y))) { run++; continue; }
      if (run > RUN && !hopeless.has(key(x, y)) && (!worst || run > worst.run || (run === worst.run && r.chance(0.2)))) worst = { x, y0: y - run, y1: y, run };
      run = 0;
    }
    if (!worst) break;
    const mid = worst.y0 + (worst.run >> 1), len = r.i(4, 8); let done = false;
    for (const dy of [0, 1, -1, 2, -2, 3, -3]) { for (const w of [len, 4, 3]) { for (const dx of r.shuffle([0, 1, 2, 3, 4, 5, 6, 7]).filter(d => d < w)) { const a = clamp(worst.x - dx, 1, W - w - 1); if (open(a, a + w - 1, mid + dy, mid + dy)) { ledge(a, a + w - 1, mid + dy, r.i(1, 3)); done = true; break; } } if (done) break; } if (done) break; }
    if (!done) hopeless.add(key(worst.x, worst.y1));          // (genCavern's own check has the last word)
  }

  // ---- the ragged parts, now that every floor is down: rock under the ledges, rubble on them, and walls that are not straight
  for (const l of ledges) {
    let a = l.x0, z = l.x1;
    for (let k = 1; k < l.thick; k++) { a += a > 0 ? r.i(0, 2) : 0; z -= z < W - 1 ? r.i(0, 2) : 0; for (let x = a; x <= z; x++) if (get(x, l.y + k) === TILE.EMPTY) extra(x, l.y + k); }
    for (let x = l.x0 + 1; x < l.x1; x += r.i(4, 8)) if (r.chance(0.3) && [2, 3, 4, 5].every(k => get(x, l.y + k) === TILE.EMPTY)) { extra(x, l.y + 1); if (r.chance(0.4)) extra(x, l.y + 2); }          // (rock hanging)
  }
  const wall = { l: 1, r: 1 };
  for (let y = 2; y < floor; y++) {
    if (y % 3 === 0) for (const s of ['l', 'r']) wall[s] = clamp(wall[s] + r.i(-1, 1), 0, 3);
    if (y >= T - 4 && y <= T + 1) continue;          // (the way in)
    if (y >= floor - 5) continue;          // (the doors at the foot)
    for (let i = 0; i < wall.l; i++) if (get(i, y) === TILE.EMPTY) extra(i, y);
    for (let i = 0; i < wall.r; i++) if (get(W - 1 - i, y) === TILE.EMPTY) extra(W - 1 - i, y);
  }
  for (const p of planks) for (let i = 0; i < p.len; i++) if (get(p.x + i, p.y) === TILE.EMPTY) b.put(p.x + i, p.y, TILE.PLAT);
  const rows = [...new Set([T, ...ledges.map(l => l.y), floor])].sort((p, q) => p - q);
  // A SHELF set in afterwards, in the way of a leap that went too far: wherever there is room to stand on it and it takes no headroom from a floor under it.  -> a function that takes it away again, or null
  const shelf = (x0, x1, y) => {
    x0 = Math.max(1, x0); x1 = Math.min(W - 2, x1); if (x1 - x0 < 1 || y <= T + 1 || y >= floor - 3) return null;
    for (let x = x0; x <= x1; x++) if (get(x, y) !== TILE.EMPTY || !free(x, y) || core.has(key(x, y + 4)) || [1, 2, 3].some(k => get(x, y - k) === TILE.SOLID)) return null;
    for (let x = x0; x <= x1; x++) b.put(x, y, TILE.SOLID);
    return () => { for (let x = x0; x <= x1; x++) b.put(x, y, TILE.EMPTY); };
  };
  return { rows, gaps: gaps.map((c, i) => ({ x0: span(c)[0], x1: span(c)[1], y: marks[i].top })), marks, prizes, shelf, loose };
}
