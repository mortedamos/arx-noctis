// THE STRANGER'S HAIR in his sprite, made to look like his portrait: pale ash blond, longer and shaggy, a fringe broken over the brow, locks to the jaw and the nape.
// Works on the raw pixels of one sheet of the Gothic Hero, in place (assets.js, newHair): it finds the head in every frame by the shape of the old cream quiff and lays the new hair over it.

const CREAM = new Set([0xffd9b9, 0xaf9785, 0xffdbb9, 0xc69985]), LIGHT = new Set([0xffd9b9, 0xffdbb9]);
export const TONES = { 1: [244, 231, 196], 2: [215, 196, 154], 3: [168, 144, 106], 4: [112, 90, 64] };          // light, mid, shade, dark - taken from the portrait
// the old head of the idle pose, relative to the tip of the quiff (0, 0)
const OLD = [[0, 0], [-2, 1], [-1, 1], [0, 1], [1, 1], [-3, 2], [-2, 2], [-1, 2], [0, 2], [1, 2], [2, 2], [-4, 3], [-3, 3], [-2, 3], [-1, 3], [0, 3], [1, 3], [2, 3], [-6, 4], [-5, 4], [-4, 4], [-3, 4], [-2, 4], [-1, 4], [0, 4], [1, 4], [2, 4],
  [-6, 5], [-5, 5], [-3, 5], [-2, 5], [-1, 5], [0, 5], [1, 5], [-6, 6], [-5, 6], [-4, 6], [2, 6], [-6, 7], [-5, 7], [-6, 8], [-5, 9], [-4, 10]];

// the new head, same origin.  '.' leaves the picture as it is.  Columns run from -9 to +4, rows from -1.
const NEW = { x: -9, y: -1, rows: [
  '.......3...2..',
  '.....3.12.21..',
  '....21311212..',
  '...2113111311.',
  '..21131113112.',
  '.3113111311133',
  '..1131.3113.12',
  '.31131.1....2.',
  '..213......3..',
  '.3113.........',
  '..3.13........',
  '.3.3.2........',
  '...4..........',
] };

function hairOf(p, W, fw, fh, f) {
  const rgb = (x, y) => { const i = (y * W + f * fw + x) * 4; return p[i + 3] < 10 ? -1 : (p[i] << 16) | (p[i + 1] << 8) | p[i + 2]; };
  const seen = new Uint8Array(fw * fh); let best = null;
  for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) {
    if (seen[y * fw + x] || !CREAM.has(rgb(x, y))) continue;
    const st = [[x, y]], c = []; seen[y * fw + x] = 1;
    while (st.length) { const [a, b] = st.pop(); c.push([a, b, LIGHT.has(rgb(a, b))]); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = a + dx, ny = b + dy; if (nx >= 0 && ny >= 0 && nx < fw && ny < fh && !seen[ny * fw + nx] && CREAM.has(rgb(nx, ny))) { seen[ny * fw + nx] = 1; st.push([nx, ny]); } } }
    const xs = c.map(v => v[0]), ys = c.map(v => v[1]), wd = Math.max(...xs) - Math.min(...xs) + 1, ht = Math.max(...ys) - Math.min(...ys) + 1;
    if (c.length >= 8 && c.length <= 70 && wd <= 17 && ht <= 13 && (!best || c.length > best.length)) best = c;
  }
  return best;
}

// where the idle head sits in this frame: the offset that covers most of the frame's hair, and how well
function fit(hair) {
  const have = new Set(hair.map(([x, y]) => x + ',' + y)); let best = { score: 0, x: 0, y: 0 };
  for (const [hx, hy] of hair) for (const [ox, oy] of OLD) { const X = hx - ox, Y = hy - oy; let n = 0; for (const [a, b] of OLD) if (have.has((a + X) + ',' + (b + Y))) n++; const score = n / Math.max(hair.length, 30); if (score > best.score) best = { score, x: X, y: Y }; }
  return best;
}

export function restyleHair(p, W, fw, fh, n) {
  const report = [];
  for (let f = 0; f < n; f++) {
    const hair = hairOf(p, W, fw, fh, f); if (!hair) { report.push('none'); continue; }
    const put = (x, y, tone) => { if (x < 0 || y < 0 || x >= fw || y >= fh) return; const i = (y * W + f * fw + x) * 4, c = TONES[tone]; p[i] = c[0]; p[i + 1] = c[1]; p[i + 2] = c[2]; p[i + 3] = 255; };
    const at = fit(hair);
    // the old hair takes the new colours, in strands: light and shade by slanting bands
    for (const [x, y, light] of hair) put(x, y, light ? ((x * 2 + y) % 5 === 0 ? 2 : 1) : 3);
    if (at.score >= 0.7) NEW.rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] !== '.') put(at.x + NEW.x + i, at.y + NEW.y + j, +row[i]); });
    else {          // (a head turned some other way: ragged edges grown from the old hair instead - down and to the back)
      const have = new Set(hair.map(([x, y]) => x + ',' + y));
      for (const [x, y] of hair) { if (!have.has((x - 1) + ',' + y) && (x + y) % 2 === 0) put(x - 1, y, 3); if (!have.has(x + ',' + (y + 1)) && (x * 3 + y) % 3 === 0) { put(x, y + 1, 2); if ((x + y) % 2) put(x, y + 2, 3); } if (!have.has(x + ',' + (y - 1)) && (x * 5 + y) % 7 === 0) put(x, y - 1, 3); }
    }
    report.push(at.score.toFixed(2));
  }
  return report;
}
