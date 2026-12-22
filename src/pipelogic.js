// THE STEAM MANIFOLD: the pipes, as arithmetic only (no drawing, so the level generator can use it).  steampipes.js draws them.
// A grid of pipe pieces (straight or corner) lies over the wall; three wheels on the floor each turn some of them a quarter.  The steam runs from the boiler on the left to the vent on the right, as far as the pipes meet.
export const N = 1, E = 2, S = 4, W = 8, COLS = 6, ROWS = 3, GEARS = 3;
const CORNER = [E | S, S | W, W | N, N | E];          // a corner piece turned 0, 1, 2, 3 quarters clockwise: which two of its sides it opens on
export const sidesOf = (t, o) => (!t ? 0 : t === 's' ? (o & 1 ? N | S : E | W) : CORNER[o & 3]);
export const orient = (cell, hits) => { let o = cell.o; for (const g of cell.g) o += hits[g]; return o & 3; };          // (cell.g: the wheels that turn it; hits: how many quarters each has been turned)
const DIRS = [[N, 0, -1, S], [E, 1, 0, W], [S, 0, 1, N], [W, -1, 0, E]];
// where the steam gets to: the pieces it wets, and whether it comes out of the vent
export function flow(cells, hits, inRow, outRow) {
  const sides = cells.map(c => sidesOf(c.t, orient(c, hits))), wet = new Set(), q = [], first = inRow * COLS;
  if (sides[first] & W) { wet.add(first); q.push(first); }
  while (q.length) {
    const i = q.pop(), x = i % COLS, y = (i / COLS) | 0;
    for (const [bit, dx, dy, opp] of DIRS) {
      if (!(sides[i] & bit)) continue; const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      const j = ny * COLS + nx; if (!wet.has(j) && (sides[j] & opp)) { wet.add(j); q.push(j); }
    }
  }
  const last = outRow * COLS + COLS - 1; return { wet, sides, ok: wet.has(last) && !!(sides[last] & E) };
}
// the fewest quarters (all wheels together) that bring the steam through, and which wheels: null if there is no way
export function bestWay(cells, hits0, inRow, outRow) {
  let best = null;
  for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) for (let c = 0; c < 4; c++) {
    const h = [(hits0[0] + a) & 3, (hits0[1] + b) & 3, (hits0[2] + c) & 3];
    if (flow(cells, h, inRow, outRow).ok && (!best || a + b + c < best.n)) best = { n: a + b + c, turns: [a, b, c] };
  }
  return best;
}
// a new set of pipes.  r: the level's random numbers (r.i(a, b) both ends included, r.chance(p), r.shuffle(list)).  -> { cells, inRow, outRow, way }
export function makePipes(r) {
  for (let tries = 0; tries < 600; tries++) {
    let x = 0, y = r.i(0, ROWS - 1); const path = [{ x, y }], moves = [], seen = new Set([y * COLS]);
    for (let guard = 0; guard < 40; guard++) {          // (the true way: from the boiler, always rightwards, up or down as it likes)
      const opts = []; if (x < COLS - 1) opts.push(E);
      for (const [bit, dy] of [[N, -1], [S, 1]]) { const ny = y + dy, back = moves.length && moves[moves.length - 1] === (bit === N ? S : N); if (ny >= 0 && ny < ROWS && !seen.has(ny * COLS + x) && !back) opts.push(bit); }
      if (x === COLS - 1 && (!opts.length || r.chance(0.45))) break;
      const vert = opts.filter(o => o !== E), pick = opts.includes(E) && (!vert.length || r.chance(0.55)) ? E : vert[r.i(0, vert.length - 1)];
      if (pick === undefined) break; moves.push(pick);
      if (pick === E) x++; else y += pick === N ? -1 : 1; path.push({ x, y }); seen.add(y * COLS + x);
    }
    if (path[path.length - 1].x !== COLS - 1 || path.length < 8) continue;
    const L = path.length, cells = Array.from({ length: COLS * ROWS }, () => ({ t: null, o: 0, g: [] })), sol = new Map();
    let corners = 0;
    path.forEach((p, k) => {
      const entry = k === 0 ? W : (moves[k - 1] === E ? W : moves[k - 1] === N ? S : N), exit = k === L - 1 ? E : moves[k], mask = entry | exit, straight = mask === (E | W) || mask === (N | S);
      if (!straight) corners++; sol.set(p.y * COLS + p.x, { t: straight ? 's' : 'c', o: straight ? (mask === (E | W) ? 0 : 1) : CORNER.indexOf(mask) });
    });
    if (corners < 3) continue;
    // which wheel turns which piece: every piece of the true way answers to one wheel, some to a second; the other pieces answer to a wheel or to none
    const used = [0, 0, 0];
    for (const [i, s] of sol) { const g1 = r.i(0, GEARS - 1); cells[i] = { t: s.t, o: s.o, g: [g1] }; used[g1]++; if (r.chance(0.28)) { const g2 = (g1 + 1 + r.i(0, GEARS - 2)) % GEARS; cells[i].g.push(g2); used[g2]++; } }
    if (used.some(n => n < 2 || n > 6)) continue;
    for (let i = 0; i < cells.length; i++) if (!sol.has(i) && r.chance(0.7)) cells[i] = { t: r.chance(0.4) ? 's' : 'c', o: r.i(0, 3), g: r.chance(0.55) ? [r.i(0, GEARS - 1)] : [] };
    const turned = [r.i(0, 3), r.i(0, 3), r.i(0, 3)]; if (turned.filter(n => n).length < 2) continue;
    for (const [i] of sol) { const c = cells[i]; c.o = (c.o - c.g.reduce((a, g) => a + turned[g], 0)) & 3; }          // (laid out solved, then every wheel turned back the other way: the quarters each still wants are `turned`)
    const inRow = path[0].y, outRow = path[L - 1].y, start = flow(cells, [0, 0, 0], inRow, outRow);
    if (start.ok) continue;
    const way = bestWay(cells, [0, 0, 0], inRow, outRow); if (!way || way.n < 4 || way.turns.filter(n => n).length < 2) continue;          // (never one wheel's work, never two turns)
    return { cells, inRow, outRow, way };
  }
  return null;
}
