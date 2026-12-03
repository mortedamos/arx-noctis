// THE ARMS OF THE CITY OF PRAGUE, as they were in 1541: on red, a wall with three towers, the middle one the tallest, each with a battlemented head.  Redrawn from simple shapes, pixel by pixel, after a photograph (the user's)
// of the city's shield carved and painted on a stone wall.  Two sizes ('large' 31 x 33 and 'small' 17 x 18, each with a 1 px dark edge round it) and two finishes: 'paint' (red field, the towers pale stone standing proud of
// it, as in the photograph) and 'stone' (carved but unpainted, for walls that carry no colour).  Used on the gate on the Hill (citygate.js), the Stone Bridge Tower (bridgetower.js) and the city's banners and flags (cityflags.js).
const SHAPES = {
  large: { w: 31, h: 33,
    inset: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 2, 2, 2, 3, 4, 4, 5, 6, 7, 8, 10, 12, 13, 15],          // how far each row of the shield draws in from its sides
    towers: [[11, 3, 2, 2], [14, 3, 3, 2], [18, 3, 2, 2], [11, 5, 9, 4], [13, 9, 5, 10],          // the middle tower: three teeth, its head, its shaft
      [1, 7, 2, 2], [4, 7, 3, 2], [8, 7, 2, 2], [1, 9, 9, 4], [4, 13, 4, 6],          // the left tower
      [21, 7, 2, 2], [24, 7, 3, 2], [28, 7, 2, 2], [21, 9, 9, 4], [23, 13, 4, 6],          // the right tower
      [10, 16, 2, 3], [19, 16, 2, 3], [4, 19, 23, 5]] },          // the teeth of the wall between them, and the wall
  small: { w: 17, h: 18,
    inset: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 2, 3, 4, 6, 7],
    towers: [[6, 2, 1, 1], [8, 2, 1, 1], [10, 2, 1, 1], [6, 3, 5, 2], [7, 5, 3, 6], [1, 4, 1, 1], [3, 4, 1, 1], [1, 5, 3, 2], [2, 7, 2, 4], [13, 4, 1, 1], [15, 4, 1, 1], [13, 5, 3, 2], [13, 7, 2, 4], [5, 10, 1, 1], [11, 10, 1, 1], [2, 11, 13, 3]] },
};
const INKS = {
  paint: { field: ['#a8382a', '#b4432f', '#972f22'], shade: '#6a1f19', stone: ['#c8beac', '#d5ccbd', '#b6ab98'], hi: '#ece5d6', lo: '#8b806f', edge: '#26120f' },
  stone: { field: ['#4c4136', '#55493c', '#433a30'], shade: '#2b241d', stone: ['#bfac8e', '#ccba9c', '#ae9c80'], hi: '#e6d7ba', lo: '#7a6a55', edge: '#17120e' },
};
const cache = {};
const hs = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };

const standing = S => (x, y) => S.towers.some(([a, b, w, h]) => x >= a && x < a + w && y >= b && y < b + h);
const mottle = (x, y) => { const k = hs(x * 1.7 + 3, y * 2.3 + 1); return k > 0.82 ? 1 : k < 0.16 ? 2 : 0; };          // (a little mottling: old paint on old stone)
const relief = (tower, x, y, I) => (!tower(x, y - 1) ? I.hi : !tower(x, y + 1) || !tower(x + 1, y) ? I.lo : I.stone[mottle(x, y)]);          // (carved in relief: lit along the top, shaded below and to the right)

// THE TOWERS BY THEMSELVES, for cloth that is itself the red field: 19 x 14 pixels with their top left corner at (x, y), and a one pixel shadow below and to the right of them (drawn at this size, not shrunk from the shield)
const CLOTH = { towers: [[6, 0, 2, 2], [9, 0, 1, 2], [11, 0, 2, 2], [6, 2, 7, 2], [8, 4, 3, 6], [0, 3, 1, 1], [2, 3, 1, 1], [4, 3, 1, 1], [0, 4, 5, 2], [2, 6, 2, 4], [14, 3, 1, 1], [16, 3, 1, 1], [18, 3, 1, 1], [14, 4, 5, 2], [15, 6, 2, 4], [5, 8, 2, 2], [12, 8, 2, 2], [2, 10, 15, 4]] };
export function drawCharge(g, x, y) {
  const I = INKS.paint, tower = standing(CLOTH);
  for (let cy = 0; cy <= 14; cy++) for (let cx = 0; cx <= 19; cx++) {
    const col = tower(cx, cy) ? relief(tower, cx, cy, I) : tower(cx, cy - 1) || tower(cx - 1, cy) ? I.shade : null;
    if (col) { g.fillStyle = col; g.fillRect(x + cx, y + cy, 1, 1); }
  }
}

// a canvas holding the arms (w + 2 by h + 2 pixels): draw it with its pixels kept square (no smoothing)
export function pragueArms(size = 'large', finish = 'paint') {
  const key = size + ' ' + finish; if (cache[key]) return cache[key];
  const S = SHAPES[size], I = INKS[finish], cv = document.createElement('canvas'); cv.width = S.w + 2; cv.height = S.h + 2; const c = cv.getContext('2d');
  const shield = (x, y) => y >= 0 && y < S.h && x >= S.inset[y] && x < S.w - S.inset[y];
  const tower = standing(S);
  for (let y = -1; y <= S.h; y++) for (let x = -1; x <= S.w; x++) {
    let col = null;
    if (!shield(x, y)) { if ([-1, 0, 1].some(i => [-1, 0, 1].some(j => shield(x + i, y + j)))) col = I.edge; }
    else if (tower(x, y)) col = relief(tower, x, y, I);
    else col = tower(x, y - 1) || tower(x - 1, y) || !shield(x, y - 1) ? I.shade : I.field[mottle(x, y)];          // (the towers throw their shadow on the field)
    if (col) { c.fillStyle = col; c.fillRect(x + 1, y + 1, 1, 1); }
  }
  return (cache[key] = cv);
}
