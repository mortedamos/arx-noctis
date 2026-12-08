// NOOKS: the shut places along a corridor where a find lies behind something that must be broken (or a portcullis that a lever raises).  There used to be one of them - a box on the road with its barrier on the right and
// steps up the left - and a castle had two score of it.  Now there are six, and any of them may be built facing either way:
//   box      the old one: the road goes over it by the steps, the barrier is at its far side
//   rise     a small hole at the foot of a thick hill that the road climbs over
//   cellar   the road is raised, and drops into a trench: the way in goes under the road
//   loft     a gallery overhead whose FLOOR is struck from below, then leapt up into with a double jump    (sword or Vitriol only: fire flies level)
//   hanging  a chamber hung from the ceiling, up two planks; the road walks under it
//   lid      shut on every side: the way in is down through the top                                       (crystal only: the sword does not strike downwards)
// Each is built on a stretch of level ground `w` columns wide whose floor row is gy, in the shape's own columns u = 0..w-1 (read from the other end when `flip`).  The road can be got past both ways whether or not
// the nook has been broken open (the box by a double jump on the way back, as it always was; the rest by climbs of three rows at most).  The validator proves that, room by room, and that nothing inside can be had
// without breaking in, and that the hero can get out again (validate.js).
import { TILE } from './world.js';

export const NOOKS = {
  box: { w: 14 },
  rise: { w: 16 },
  cellar: { w: 16 },
  loft: { w: 14, roofed: true, dj: true, gates: ['crack', 'crystal'], marked: true },          // (marked: its barrier has to be SEEN to be one - never a hollow wall that looks like any other)
  hanging: { w: 14, roofed: true },
  lid: { w: 16, gates: ['crystal'] },
};
const WEIGHT = { box: 2, rise: 2, cellar: 2, loft: 3, hanging: 3, lid: 7 };          // (a loft, a hung chamber and a lid fit fewer places than the rest: so where one can go, it is favoured)

// the shapes for the nooks of ONE room, in the order given: no shape twice in a room while another will serve.  roofed: the room has the plain low ceiling that a gallery or a hung chamber needs to hang from.
// dj: the room is built for the double jump - without it there is no loft, and the box is never turned round, or its tall face would meet the hero on the way in.
export function pickNooks(r, cells, roofed, dj) {
  const used = new Set();
  return cells.map(c => {
    const fits = Object.keys(NOOKS).filter(k => { const n = NOOKS[k]; return (!n.roofed || roofed) && (!n.dj || dj) && (!n.gates || n.gates.includes(c.gate)) && !(n.marked && c.hollow); });
    const fresh = fits.filter(k => !used.has(k)), shape = r.wpick((fresh.length ? fresh : fits).map(k => [k, WEIGHT[k]])), turn = r.chance(0.5);
    used.add(shape); return { shape, flip: turn && (dj || shape !== 'box') };
  });
}

// builds one.  gate: the tile its barrier is made of.  -> { tx, gy: where its find stands, gate: [[tx, ty], ...] the barrier's tiles, mid: its middle column }
export function buildNook(b, shape, flip, x0, gy, gate) {
  const w = NOOKS[shape].w, col = u => x0 + (flip ? w - 1 - u : u), tiles = [];
  const fill = (u, row, n, h, v = TILE.SOLID) => { for (let i = 0; i < n; i++) b.rect(col(u + i), row, 1, h, v); };          // (n columns from u, h rows down from row)
  const plank = (u, n, row) => fill(u, row, n, 1, TILE.PLAT);
  const hole = (u, row, n, h) => fill(u, row, n, h, TILE.EMPTY);
  const bar = (u, row, n, h) => { fill(u, row, n, h, gate); for (let i = 0; i < n; i++) for (let k = 0; k < h; k++) tiles.push([col(u + i), row + k]); };
  const end = (u, row) => ({ tx: col(u), gy: row, gate: tiles, mid: x0 + (w >> 1) });
  if (shape === 'box') {          // (not turned round, it is stone for stone the old B.cell)
    fill(0, gy - 1, 2, 1); fill(2, gy - 2, 2, 2);                    // the steps up on to it
    fill(4, gy - 4, 7, 4); hole(5, gy - 3, 5, 3); bar(10, gy - 3, 1, 3);
    return end(6, gy);
  }
  if (shape === 'rise') {
    plank(0, 3, gy - 3);                                             // up the near face: a plank half way
    fill(3, gy - 6, 8, 6); hole(4, gy - 3, 3, 3); bar(3, gy - 3, 1, 3);
    fill(11, gy - 4, 2, 4); fill(13, gy - 2, 2, 2);                  // and down the far side by steps
    return end(6, gy);
  }
  if (shape === 'cellar') {
    fill(0, gy - 2, 2, 2); fill(2, gy - 4, 2, 4);                    // up to the road...
    plank(4, 2, gy - 2); plank(7, 2, gy - 2);                        // ...the trench, with a plank on each side to climb out by...
    fill(9, gy - 4, 5, 4); hole(10, gy - 3, 3, 3); bar(9, gy - 3, 1, 3);          // ...the road again, and the room under it
    fill(14, gy - 2, 2, 2);
    return end(12, gy);
  }
  if (shape === 'loft') {
    const top = gy - 10;                                             // (the ceiling's first row of air)
    fill(3, top, 9, 2); fill(3, gy - 8, 1, 5); fill(11, gy - 8, 1, 5); fill(3, gy - 4, 9, 1);          // hung from the ceiling: its two walls and its floor (four rows of air inside, to get a leg over the edge in)
    bar(5, gy - 4, 3, 1);                                            // the part of the floor that gives (no plank under it: one there would box him in on the way down)
    return end(9, gy - 4);
  }
  if (shape === 'hanging') {
    const top = gy - 10;
    plank(0, 3, gy - 2); plank(4, 3, gy - 5);
    fill(7, top, 7, 6); hole(8, gy - 8, 5, 3); bar(7, gy - 8, 1, 3);
    return end(11, gy - 5);
  }
  // lid
  fill(0, gy - 1, 2, 1); fill(2, gy - 2, 2, 2);
  fill(4, gy - 4, 8, 4); hole(5, gy - 3, 6, 3); bar(7, gy - 4, 3, 1);
  plank(8, 2, gy - 2);                                               // (to climb out by)
  fill(12, gy - 2, 2, 2); fill(14, gy - 1, 2, 1);
  return end(5, gy);
}

// wall scenery (torches, banners ...) that would be drawn over a nook's stonework is taken down.  spans: [[first column, last column], ...] of the room's nooks.  No random numbers are drawn.
const SPAN = { torch: () => [-1, 0], dgtorch: () => [-1, 0], banner: d => [0, (d.len || 5) - 1], hang: () => [0, 3], barwin: () => [-3, 0], icicles: () => [0, 1] };          // (the rows each covers, counted from the one it is set at)
export function clearNooks(def, spans) {
  const W = def.w, stone = (tx, ty) => tx >= 0 && tx < W && ty >= 0 && ty < def.h && def.tiles[ty * W + tx] !== TILE.EMPTY;
  def.decos = def.decos.filter(d => {
    const f = SPAN[d.t], tx = Math.floor(d.x / 16), ty = Math.floor(d.y / 16); if (!f || !spans.some(([a, z]) => tx >= a - 1 && tx <= z + 1)) return true;
    const [lo, hi] = f(d); for (let k = lo; k <= hi; k++) for (let dx = -1; dx <= 1; dx++) if (stone(tx + dx, ty + k)) return false;
    return true;
  });
}
