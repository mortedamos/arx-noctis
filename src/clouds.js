// DRIFTING CLOUDS for the open skies (world.js lays them between the sky picture and the first silhouettes, so they pass behind the hills and across the moon).
// Painted once per sky as pixel art, one dot to a game pixel: a strip two screens wide that joins onto itself, from noise stretched long and low, in a few flat tones with a dithered fringe,
// lit along the top by the moon, or from underneath by the sunset and the burning town.  Two strips to a sky, the far one slower and fainter; drawing them costs two or three pictures a frame.
import { W, H, hash1 } from './util.js';

const SW = 768, SH = 88;          // one strip
// body / thin / wisp: the cloud from its thickest to its fringe; top, under: the lit edges ('' = none)
const SKIES = {
  moon: { body: 'rgba(24,31,58,0.80)', thin: 'rgba(36,48,84,0.58)', wisp: 'rgba(58,74,118,0.42)', top: 'rgba(128,148,196,0.72)', under: '', cut: 0.5 },
  storm: { body: 'rgba(14,19,38,0.88)', thin: 'rgba(28,38,68,0.66)', wisp: 'rgba(50,64,104,0.46)', top: 'rgba(104,124,172,0.62)', under: '', cut: 0.46 },
  dusk: { body: 'rgba(76,48,94,0.68)', thin: 'rgba(112,72,114,0.50)', wisp: 'rgba(150,100,134,0.36)', top: 'rgba(130,94,138,0.55)', under: 'rgba(226,142,150,0.72)', cut: 0.5 },
  burning: { body: 'rgba(40,20,32,0.80)', thin: 'rgba(78,36,42,0.56)', wisp: 'rgba(120,56,48,0.40)', top: 'rgba(60,30,44,0.55)', under: 'rgba(240,124,56,0.80)', cut: 0.48 },
};

// smooth noise that repeats every `per` cells across
function noise(x, y, per, seed) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const at = (i, j) => hash1(((i % per) + per) % per * 12.9898 + j * 78.233 + seed * 37.719), mix = (a, b, k) => a + (b - a) * k;
  return mix(mix(at(ix, iy), at(ix + 1, iy), u), mix(at(ix, iy + 1), at(ix + 1, iy + 1), u), v);
}

const strips = new Map();
// layer 0 = far (smaller clouds), 1 = near
function strip(kind, layer) {
  const key = kind + layer; let c = strips.get(key); if (c) return c;
  const P = SKIES[kind], cells = layer ? 5 : 8, cw = SW / cells, ch = cw / 4.2, seed = layer ? 3 : 11;
  const dens = new Float32Array(SW * SH);
  for (let y = 0; y < SH; y++) {
    const env = Math.pow(Math.sin(Math.PI * (y + 0.5) / SH), 0.55);          // (thinning away to nothing at the top and foot of the band)
    for (let x = 0; x < SW; x++) {
      let v = 0, amp = 0.55, k = 1;
      for (let o = 0; o < 4; o++) { v += amp * noise(x / cw * k, y / ch * k, cells * k, seed + o * 5); amp *= 0.52; k *= 2; }
      dens[y * SW + x] = (v / 1.03 - P.cut) * env;
    }
  }
  c = document.createElement('canvas'); c.width = SW; c.height = SH; const g = c.getContext('2d');
  const d = (x, y) => y < 0 || y >= SH ? -1 : dens[y * SW + ((x + SW) % SW)];
  for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) {
    const v = d(x, y); if (v <= 0) continue;
    let col = v > 0.085 ? P.body : v > 0.035 ? P.thin : (x + y) % 2 ? P.wisp : '';          // (the fringe is every other dot)
    if (v > 0.03 && P.top && d(x, y - 2) <= 0.012) col = P.top;
    else if (v > 0.03 && P.under && d(x, y + 3) <= 0.02) col = P.under;
    if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }
  }
  strips.set(key, c); return c;
}

// kind: a key of SKIES; y: the top of the near strip on the screen; alpha: how strongly (the burning sky is laid over the dusk one as the town catches); bands: how many are stacked up the sky (1 = a single bank, as for
// clouds that lie below him)
export function drawClouds(g, kind, camX, y, t, alpha = 1, bands = 4) {
  if (alpha <= 0.01) return;
  const a0 = g.globalAlpha;
  for (const [layer, speed, par, dy, a] of [[0, 0.07, 0.012, -30, 0.62], [1, 0.17, 0.028, 0, 1]]) {
    const img = strip(kind, layer);
    for (let up = 0; up < bands; up++) {          // (a tall room shows a lot of sky above the first band: more of them higher up, thinning)
      const top = Math.round(y + dy - up * 104); if (top + SH < 0) break; if (top > H) continue;
      const off = Math.floor((((camX * par + t * speed + layer * 211 + up * 293) % SW) + SW) % SW);
      g.globalAlpha = a0 * a * alpha * Math.pow(0.78, up);
      for (let x = -off; x < W; x += SW) g.drawImage(img, x, top);
    }
  }
  g.globalAlpha = a0;
}
