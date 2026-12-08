// THE PUZZLE CANDLES (props.js LitCandle): slender wrought-iron stands with a tallow candle melted over the dish, painted a pixel at a time in the black and bronze of the castle's candelabra (assets/env/cdl_b).
// Three heights: a stub on a short stand, a middling one and a tall one.  Each row is 14 pixels; the wick is the top two rows, and the feet stand on the bottom row.
const PAL = { k: '#0a0f0d', i: '#1f2618', b: '#6c4a14', g: '#b08a3e', W: '#f4e9c5', w: '#d3b685', s: '#8f6f4c', t: '#1c1209' };
const TOP = [          // (the candle and its dish, as the middling and tall stands carry it)
  '.......t......',
  '......t.......',
  '.....wtw......',
  '.....WWWs.....',
  '.....WWws.....',
  '.....WWwsw....',
  '.....WWwsw....',
  '.....WwwsW....',
  '....wWWwss....',
  '....wWWwss....',
  '..kkWWWwskkk..',
  '..kgbwbbsbbk..',
  '...kkbbbbkk...',
];
const KNOP = ['.....kbik.....', '....kgbiik....', '.....kbik.....'];
const FEET = ['.....kbik.....', '....ki.k.ik...', '...ki..k..ik..', '..kb...k...bk.', '.kbk...k...kbk', '.kk...kkk...kk'];
const ART = [
  ['.......t......', '......t.......', '.....wtw......', '.....WWWs.....', '.....WWwsw....', '....wWWwss....', '..kkWWWwskkk..', '..kgbwbbsbbk..', '...kkbbbbkk...', '......bk......', ...KNOP, ...FEET],
  [...TOP, '......bk......', ...KNOP, '......ik......', ...FEET],
  [...TOP, '......bk......', '......bk......', '......ik......', ...KNOP, '......ik......', '......bk......', '......ik......', '......bk......', '......ik......', ...FEET],
];
export const CANDLE_H = ART.map(rows => rows.length);          // how tall each stands, wick and all
const made = [];
export function candleArt(h) {
  if (!made[h]) {
    const c = document.createElement('canvas'); c.width = 14; c.height = ART[h].length; const x = c.getContext('2d');
    ART[h].forEach((row, j) => { for (let i = 0; i < row.length; i++) if (PAL[row[i]]) { x.fillStyle = PAL[row[i]]; x.fillRect(i, j, 1, 1); } });
    made[h] = c;
  }
  return made[h];
}
