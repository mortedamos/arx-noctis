// THE SIGN OF ARX NOCTIS, which hangs on the castle's banners (decor.js): the eclipsed sun - a black disc in a pale rim, with eight broad rays about it.
// The castle is an evil place, so no cross hangs in it; no ray runs straight up or across, so that nothing here can be read as one.  Alike in all four quarters.
// Painted once as pixel art, one dot to a game pixel (a smooth canvas path would look geometric on the 3x canvas).
const COL = { k: '#0d0711', w: '#fff6d8', p: '#dfe4ff', q: '#a7a6d8', v: '#6d6598' };          // the black sun, the white of its flanks, then the pale light going cold toward the tips
const EDGE = 'rgba(8,3,10,0.6)';          // a dark line about it, so that it stands out of any cloth (the faintest tips, 'v', get none)
const S = 18;

// what is at a dot dx, dy from the middle ('' = nothing)
function dot(dx, dy) {
  const r = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
  if (r <= 4.8) return 'k';
  if (r <= 5.9) return Math.abs(dy) < 2.6 ? 'w' : 'p';
  for (let n = 0; n < 8; n++) {
    const t = Math.PI / 8 + n * Math.PI / 4, d = Math.atan2(Math.sin(a - t), Math.cos(a - t));          // (how far round from this ray)
    if (Math.abs(d) < 1 && r <= 9.6 && Math.abs(r * Math.sin(d)) <= 1.7 * (1 - (r - 5.9) / 4.5)) return r > 8.4 ? 'v' : r > 7.2 ? 'q' : 'p';
  }
  return '';
}

let art = null;
// 20 x 20: draw it with its left edge 10 left of the middle
export function sigilArt() {
  if (art) return art;
  const p = Array.from({ length: S }, (_, j) => Array.from({ length: S }, (_, i) => dot(i + 0.5 - S / 2, j + 0.5 - S / 2)));
  art = document.createElement('canvas'); art.width = art.height = S + 2; const g = art.getContext('2d');
  const solid = (i, j) => i >= 0 && j >= 0 && i < S && j < S && p[j][i] !== '' && p[j][i] !== 'v';
  g.fillStyle = EDGE;
  for (let j = -1; j <= S; j++) for (let i = -1; i <= S; i++) if (!solid(i, j) && (solid(i - 1, j) || solid(i + 1, j) || solid(i, j - 1) || solid(i, j + 1))) g.fillRect(i + 1, j + 1, 1, 1);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) if (p[j][i]) { g.fillStyle = COL[p[j][i]]; g.fillRect(i + 1, j + 1, 1, 1); }
  return art;
}

// the same sun painted large, still one dot to a game pixel (the small one blown up shows as blocks): it stands behind the words of the opening scroll
let great = null;
export function greatSigil(k = 8) {
  if (great) return great;
  const n = Math.round(S * k); great = document.createElement('canvas'); great.width = great.height = n; const g = great.getContext('2d');
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const c = dot((i + 0.5) / k - S / 2, (j + 0.5) / k - S / 2); if (c) { g.fillStyle = COL[c]; g.fillRect(i, j, 1, 1); } }
  return great;
}
