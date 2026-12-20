// UNDER THE GRAVES: the Deep Graves, the crypt of the Great Work, and the ground below the grass in the Quiet Corner.  The rock is one rough mass, not tiles: broken stone fitted by chance, a pale lip where he
// walks, ragged teeth underneath, and darker the further in.  The stone is worked out once for a room's size; the mass is cut to the room's tiles whenever they are painted (rockLayer).  Behind it is the Bone
// Hall's own stonework, without its windows: all of this is underground (drawBarrow).
import { mulberry32 } from './util.js';
import { TILE, pixelBone, pixelSkull } from './world.js';

const T = 16, CW = 15, CH = 11, STONE = new Map();
const hash = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const TONES = [[20, 15, 16], [44, 34, 30], [57, 45, 38], [70, 56, 46], [88, 72, 58]];          // (the crack between two stones, then dark to light)
const GREYS = [[17, 15, 20], [39, 37, 43], [49, 47, 54], [61, 58, 66], [77, 74, 82]];          // (the same stone where the bone begins: colder)
const LIP = [[160, 139, 106], [123, 104, 82], [89, 73, 59]];

// which stone, and how lit, at every pixel of a room this size: stones of no two sizes, lit from the upper left, with a fine crack between them
function stones(pw, ph) {
  const key = pw + 'x' + ph; if (STONE.has(key)) return STONE.get(key);
  const nx = Math.ceil(pw / CW) + 2, ny = Math.ceil(ph / CH) + 2, pts = new Float32Array(nx * ny * 3);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = (j * nx + i) * 3; pts[k] = (i - 1 + 0.15 + 0.7 * hash(i, j)) * CW + (j % 2) * CW / 2; pts[k + 1] = (j - 1 + 0.15 + 0.7 * hash(i + 41, j + 7)) * CH; pts[k + 2] = hash(i + 9, j + 23); }
  const out = new Uint8Array(pw * ph);
  for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) {
    const ci = Math.floor(x / CW) + 1, cj = Math.floor(y / CH) + 1; let d1 = 1e9, d2 = 1e9, best = 0;
    for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 2; i <= ci + 1; i++) {
      if (i < 0 || j < 0 || i >= nx || j >= ny) continue;
      const k = (j * nx + i) * 3, dx = x - pts[k], dy = (y - pts[k + 1]) * 1.3, d = Math.sqrt(dx * dx + dy * dy);
      if (d < d1) { d2 = d1; d1 = d; best = k; } else if (d < d2) d2 = d;
    }
    if (d2 - d1 < 1.1) continue;          // (0: the crack)
    const u = (x - pts[best]) + (y - pts[best + 1]) * 1.3, h = hash(x, y);
    let s = 2 + (pts[best + 2] > 0.66 ? 1 : pts[best + 2] < 0.3 ? -1 : 0);
    if (u < -4) s++; else if (u > 5) s--;
    if (h > 0.95) s++; else if (h < 0.05) s--;
    out[y * pw + x] = Math.max(1, Math.min(4, s));
  }
  STONE.set(key, out); return out;
}

// THE MASS: every solid tile of the room (below def.rockFrom, if it has one), as a picture the size of the room
export function rockLayer(room) {
  const w = room.w, h = room.h, pw = w * T, ph = h * T, from = room.rockFrom || 0, S = stones(pw, ph);
  const tile = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? TILE.SOLID : room.tiles[y * w + x]);
  const air = (x, y) => { const v = tile(x, y); return v === TILE.EMPTY || v === TILE.PLAT || v === TILE.SPIKE || v === TILE.GATE; };
  const rock = (x, y) => y >= from && x >= 0 && y >= 0 && x < w && y < h && room.tiles[y * w + x] === TILE.SOLID;
  // how deep in each tile lies (in tiles from the air), and so how dark it is
  const DARK = [0, 0, 0.24, 0.45, 0.6], dark = new Float32Array(w * h);
  for (let ty = 0; ty < h; ty++) for (let tx = 0; tx < w; tx++) {
    if (!rock(tx, ty)) continue; let d = 4;
    for (let r = 1; r < 4 && d === 4; r++) for (let j = -r; j <= r && d === 4; j++) for (let i = -r; i <= r; i++) if (air(tx + i, ty + j)) { d = r; break; }
    dark[ty * w + tx] = DARK[d];
  }
  const shade = (x, y) => {          // (smooth from tile to tile, so that the dark never shows the squares)
    const fx = x / T - 0.5, fy = y / T - 0.5, ix = Math.floor(fx), iy = Math.floor(fy), ax = fx - ix, ay = fy - iy;
    const at = (i, j) => dark[Math.max(0, Math.min(h - 1, j)) * w + Math.max(0, Math.min(w - 1, i))];
    return (at(ix, iy) * (1 - ax) + at(ix + 1, iy) * ax) * (1 - ay) + (at(ix, iy + 1) * (1 - ax) + at(ix + 1, iy + 1) * ax) * ay;
  };
  // ragged edges: a slow wobble along a face, with a chip now and then
  const wob = (v, seed, amp) => { const k = Math.floor(v / 5), f = v / 5 - k, a = hash(k, seed), b = hash(k + 1, seed); return Math.floor(amp * (a + (b - a) * f)) + (hash(v, seed + 3) > 0.83 ? 1 : 0); };
  const c = document.createElement('canvas'); c.width = pw; c.height = ph; const g = c.getContext('2d', { willReadFrequently: true }), img = g.createImageData(pw, ph), D = img.data;
  const set = (x, y, rgb, k = 1) => { if (x < 0 || y < 0 || x >= pw || y >= ph) return; const n = (y * pw + x) * 4; D[n] = rgb[0] * k; D[n + 1] = rgb[1] * k; D[n + 2] = rgb[2] * k; D[n + 3] = 255; };
  const EDGE = [13, 10, 13], cold = y => (room.boneFrom === undefined ? 0 : Math.max(0, Math.min(1, (y / T - room.boneFrom) / (room.boneFull - room.boneFrom))));
  for (let ty = from; ty < h; ty++) for (let tx = 0; tx < w; tx++) {
    if (!rock(tx, ty)) continue;
    const U = air(tx, ty - 1), Dn = air(tx, ty + 1), L = air(tx - 1, ty), R = air(tx + 1, ty);
    for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) {
      const x = tx * T + i, y = ty * T + j;
      const l = L ? wob(y, 11, 3) : 0, r = R ? wob(y, 23, 3) : 0, b = Dn ? wob(x, 37, 5) : 0;
      if ((L && i < l) || (R && i >= T - r) || (Dn && j >= T - b)) continue;
      if ((U && L && i + j < 3) || (U && R && T - 1 - i + j < 3) || (Dn && L && i + (T - 1 - j) < 6) || (Dn && R && T - 1 - i + (T - 1 - j) < 6)) continue;          // (the corners knocked off)
      const s = S[y * pw + x], rgb = hash(x * 0.7, y * 0.7) < cold(y) ? GREYS[s] : TONES[s];
      if (U && j < 3) set(x, y, LIP[j === 0 && hash(x, ty) > 0.86 ? 1 : j], j === 2 && hash(x, 5) > 0.6 ? 0.7 : 1);          // (where he walks)
      else if ((Dn && j >= T - b - 1) || (R && i >= T - r - 1) || (L && i <= l)) set(x, y, EDGE);
      else set(x, y, rgb, (1 - shade(x, y)) * (L && i <= l + 2 ? 1.22 : R && i >= T - r - 3 ? 0.72 : Dn && j >= T - b - 4 ? 0.66 : 1));
    }
    // teeth of rock hanging from a ceiling with room under it
    if (Dn && air(tx, ty + 2) && hash(tx, ty + 77) < 0.3) {
      const x0 = tx * T + 3 + Math.floor(hash(tx, ty) * 9), len = 4 + Math.floor(hash(ty, tx) * 9), top = (ty + 1) * T - 4;
      for (let k = 0; k < len + 4; k++) { const half = Math.max(0, Math.round(2.6 * (1 - k / (len + 4)))); for (let i = -half; i <= half; i++) set(x0 + i, top + k, i === -half ? TONES[3] : i === half ? EDGE : TONES[1], 0.9); }
    }
  }
  g.putImageData(img, 0, 0);
  // old bone and skulls caught in the stone, more of them the deeper
  g.globalCompositeOperation = 'source-atop';
  const rnd = mulberry32(5209 + pw + ph);
  for (let k = 0; k < w * h / 3; k++) {
    const x = rnd() * pw, y = rnd() * ph, tx = Math.floor(x / T), ty = Math.floor(y / T); if (!rock(tx, ty) || air(tx, ty - 1) || rnd() > 0.15 + 0.6 * cold(y)) continue;
    if (rnd() < 0.18) pixelSkull(g, x, y, rnd() * 3 - 1.5, 0); else pixelBone(g, x, y, rnd() * Math.PI, 6 + rnd() * 6, 0);
  }
  g.globalCompositeOperation = 'source-over';
  if (room.graves) overhead(g, pw);
  return c;
}

// what comes down from the churchyard: coffin ends through the roof, and roots
function overhead(g, pw) {
  const rnd = mulberry32(881), R = (a, b) => a + rnd() * (b - a), put = (x, y, col, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, h); };
  const coffin = (x, y) => {          // end on, banded with iron
    const pts = [[6, 0], [18, 0], [24, 8], [18, 24], [6, 24], [0, 8]];
    g.save(); g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(x + a, y + b) : g.moveTo(x + a, y + b))); g.closePath(); g.fillStyle = '#0c0708'; g.fill(); g.clip();
    put(x + 1, y + 1, '#3f2a1c', 22, 22); for (let j = 3; j < 22; j += 4) put(x + 1, y + 1 + j, '#24170f', 22); for (let k = 0; k < 34; k++) put(x + R(1, 21), y + R(1, 22), rnd() < 0.5 ? '#563a26' : '#2e1e14', 2);
    for (const by of [6, 17]) { put(x, y + by, '#17141a', 24, 3); put(x, y + by, '#4b4652', 24); put(x + 7, y + by + 1, '#8a8494'); put(x + 16, y + by + 1, '#8a8494'); }
    g.restore(); g.strokeStyle = '#0a0608'; g.lineWidth = 1; g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(x + a + 0.5, y + b + 0.5) : g.moveTo(x + a + 0.5, y + b + 0.5))); g.closePath(); g.stroke();
  };
  const root = (x, y, len, thick, lean) => {
    let dx = lean;
    for (let s = 0; s < len; s++) {
      const w = Math.max(1, Math.round(thick * (1 - s / len))); dx = Math.max(-1, Math.min(1, dx + R(-0.35, 0.35))); x += dx * 0.6; y += 1;
      put(x - 1, y, '#120c0c', w + 2); put(x, y, '#5a4230', w); if (w > 1) put(x, y, '#7a5c40');
      if (thick > 1 && rnd() < 0.05) root(x, y, (len - s) * 0.6, thick - 1, dx + (rnd() < 0.5 ? -0.9 : 0.9));
    }
  };
  for (let x = 70; x < pw - 60; x += Math.floor(R(34, 74))) root(x, 58, R(14, 46), rnd() < 0.3 ? 3 : 2, R(-0.4, 0.4));
  for (const [x, y] of [[132, 44], [268, 50], [486, 42], [640, 48]]) coffin(x, y);
}

export function drawBarrow(g, room, camX, camY, t, backdrop) {
  backdrop(g, { theme: 'hall', interior: true, noWindows: true }, camX, camY, t);
}
