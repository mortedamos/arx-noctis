// HIGH ABOVE THE WORLD: the paintings of the Pinnacle, the room on top of the High Tower (levelgen genPinnacle).  The spire he climbs, the pennants streaming from it in the wind, the moon grown large, and far under his
// feet the roofs of Arx Noctis.  (The land beyond them is the Parapets' own view, drawn by world.js drawVista, which sinks it as he climbs.  The cloud that drifts across him is skyclouds.js.)  Everything is painted once, one dot to a game pixel.
import { W, H, hash1 } from './util.js';
import { masonry, grain, chipEdges } from './masonry.js';
import { sigilArt } from './sigil.js';

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const poly = (g, pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
const STONE = { tones: [['#3f3a52', 5], ['#37334a', 3], ['#46405a', 2]], mortar: '#201c2e', course: 8, block: 13, seed: 41 };

// ------------------------------------------------------------------------------------------------ THE SPIRE
// A gothic pinnacle: a square shaft in stages, each narrower than the one below, with a sloped coping and little gabled turrets at the shoulders, slit windows with a light in some of them, a needle of slate crocketed up
// both edges, and the sign of the castle at its tip.  SW wide; `tall` dots from the floor it stands on to the tip.
const SW = 128;
const spires = new Map();
export function spireArt(tall) {
  let c = spires.get(tall); if (c) return c;
  c = canvas(SW, tall); const g = c.getContext('2d'), mid = SW / 2, rect = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const NEEDLE = 132, stages = [[0.34, 60], [0.30, 76], [0.36, 96]];          // [share of the shaft's height, its width], from the top down
  let y = NEEDLE;
  stages.forEach(([share, wide], i) => {
    const h = i === stages.length - 1 ? tall - y : Math.round((tall - NEEDLE) * share), x = mid - wide / 2;
    masonry(g, x, y, wide, h, { ...STONE, seed: 41 + i * 7 });
    rect(x, y, 3, h, 'rgba(180,196,240,0.22)'); rect(x + wide - 12, y, 12, h, 'rgba(6,4,14,0.4)'); rect(x + wide - 4, y, 4, h, 'rgba(6,4,14,0.4)');          // (the moon from the left; the far side in shadow)
    for (const px of [x + wide * 0.28, x + wide * 0.64]) { rect(px - 2, y + 6, 4, h - 6, 'rgba(10,8,20,0.3)'); rect(px - 3, y + 6, 1, h - 6, 'rgba(180,170,215,0.16)'); }          // (pilaster strips)
    // lancet windows up the middle, some with a light behind them
    for (let wy = y + 22, k = 0; wy + 40 < y + h; wy += 62, k++) {
      const lit = hash1(i * 9.3 + k * 4.1) < 0.35, wx = mid - 5;
      poly(g, [[wx - 2, wy + 30], [wx - 2, wy + 7], [mid, wy - 3], [wx + 12, wy + 7], [wx + 12, wy + 30]], '#5c556f');
      poly(g, [[wx, wy + 28], [wx, wy + 8], [mid, wy + 1], [wx + 10, wy + 8], [wx + 10, wy + 28]], lit ? '#8a4a22' : '#0c0916');
      if (lit) { rect(wx + 2, wy + 12, 6, 14, '#d8904a'); rect(wx + 3, wy + 16, 4, 8, '#ffd28a'); }
      rect(mid - 1, wy + 4, 2, 24, '#2a2536'); rect(wx - 4, wy + 30, 18, 3, '#6c6582'); rect(wx - 4, wy + 33, 18, 2, '#17131f');
    }
    // the coping at its head, and a gabled turret on each shoulder
    rect(x - 5, y, wide + 10, 5, '#6c6582'); rect(x - 5, y, wide + 10, 1, '#a39cc0'); rect(x - 3, y + 5, wide + 6, 3, '#17131f');
    for (const sx of [x - 5, x + wide - 7]) { masonry(g, sx, y - 20, 12, 20, { ...STONE, seed: 77 + i, block: 7 }); poly(g, [[sx - 2, y - 20], [sx + 6, y - 38], [sx + 14, y - 20]], '#2b2b4e'); poly(g, [[sx - 2, y - 20], [sx + 6, y - 38], [sx + 6, y - 20]], '#42427a'); rect(sx + 5, y - 43, 2, 5, '#8c86a8'); rect(sx + 4, y - 15, 4, 9, '#0c0916'); }
    y += h;
  });
  // the needle: slate, narrowing to a point, with crockets curling out of both edges
  const top = 22;
  poly(g, [[mid - 27, NEEDLE], [mid - 2, top], [mid + 2, top], [mid + 27, NEEDLE]], '#26264a');
  poly(g, [[mid - 27, NEEDLE], [mid - 2, top], [mid, top], [mid - 4, NEEDLE]], '#3a3a68');
  for (let sy = top + 14; sy < NEEDLE - 4; sy += 7) { const half = 2 + (sy - top) / (NEEDLE - top) * 25; rect(mid - half, sy, half * 2, 1, 'rgba(8,6,20,0.42)'); }          // (courses of slate)
  for (let sy = top + 18; sy < NEEDLE - 8; sy += 15) { const half = 2 + (sy - top) / (NEEDLE - top) * 25; for (const s of [-1, 1]) { const ex = mid + s * half; rect(ex + (s < 0 ? -4 : 0), sy - 2, 4, 3, '#4c4872'); rect(ex + (s < 0 ? -5 : 3), sy - 4, 2, 3, '#8c86b4'); } }
  rect(mid - 1, 8, 2, top - 6, '#8c86a8'); rect(mid - 3, top - 2, 6, 3, '#a39cc0');
  grain(g, SW, tall, 5, 0.8); chipEdges(g, SW, tall, 5, 0.1);
  const sign = sigilArt(); g.drawImage(sign, mid - 10, 0);
  spires.set(tall, c); return c;
}
export const drawSpire = (g, x, y, d) => { const c = spireArt(d.tall); g.drawImage(c, Math.round(x - SW / 2), Math.round(y - c.height)); };

// ------------------------------------------------------------------------------------------------ THE PENNANTS
// A long, forked tail of dark red cloth on an iron pole, thrown out by the wind and never still.  x, y: the foot of the pole; d.pole its height, d.len the cloth's, d.dir the way it streams
export function drawPennant(g, x, y, t, d) {
  const pole = d.pole || 40, len = d.len || 34, dir = d.dir || 1, top = y - pole, seed = d.x * 0.013;
  g.fillStyle = '#15121e'; g.fillRect(x - 1, top, 3, pole); g.fillStyle = '#5c5672'; g.fillRect(x - 1, top, 1, pole); g.fillStyle = '#b8b0d0'; g.fillRect(x - 1, top - 3, 3, 3);
  for (let i = 0; i < len; i++) {
    const k = i / len, wave = Math.sin(t * 0.19 - i * 0.34 + seed) * (1 + 4.2 * k) + Math.sin(t * 0.071 + seed * 3) * 3 * k, droop = k * k * 6, h = Math.round(13 - 7 * k), px = x + dir * (i + 2), py = Math.round(top + 1 + wave + droop);
    const fold = Math.cos(t * 0.19 - i * 0.34 + seed), col = fold > 0.35 ? '#8e2434' : fold < -0.35 ? '#3e0d1a' : '#661624';
    if (k > 0.78) { const gap = Math.round((k - 0.78) * 30); g.fillStyle = col; g.fillRect(px, py, 1, Math.max(1, (h - gap) >> 1)); g.fillRect(px, py + ((h + gap) >> 1), 1, Math.max(1, (h - gap) >> 1)); }          // (the tail is forked)
    else { g.fillStyle = col; g.fillRect(px, py, 1, h); g.fillStyle = '#b8903c'; g.fillRect(px, py, 1, 1); g.fillRect(px, py + h - 1, 1, 1); }
  }
}

// ------------------------------------------------------------------------------------------------ THE MOON, grown large (he is that much nearer)
const MOON_SIZE = 52;
let MOON = null;
function moonArt() {
  if (MOON) return MOON;
  const S = MOON_SIZE; MOON = canvas(S, S); const g = MOON.getContext('2d'), img = g.createImageData(S, S), a = img.data;
  const TONES = [[232, 244, 240], [206, 228, 226], [170, 200, 206], [134, 168, 182]];
  const seas = [[22, 22, 11], [38, 30, 9], [27, 43, 7], [44, 45, 5], [17, 36, 5], [40, 15, 4]];
  for (const sea of seas) for (let j = 0; j < 3; j++) sea[j] *= S / 64;          // (the seas were laid out for a disc 64 across)
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = x + 0.5 - S / 2, dy = y + 0.5 - S / 2, r = Math.hypot(dx, dy); if (r > S / 2 - 1) continue;
    let tone = (dx + dy) / S > 0.28 ? 1 : 0;          // (a little darker down and to the right)
    for (const [cx, cy, cr] of seas) { const q = Math.hypot(x - cx, y - cy) + (hash1(x * 3.1 + y * 7.7) - 0.5) * 3; if (q < cr) tone += 1; else if (q < cr + 1.4 && (x + y) % 2) tone += 1; }
    if (hash1(x * 12.7 + y * 3.9) < 0.07) tone += 1;
    if (r > S / 2 - 3) tone += 1;
    const col = TONES[Math.min(3, tone)], i = (y * S + x) * 4; a[i] = col[0]; a[i + 1] = col[1]; a[i + 2] = col[2]; a[i + 3] = 255;
  }
  g.putImageData(img, 0, 0); return MOON;
}
// the sky itself: night blue, stars and the moon.  None of it changes with his height: it is all too far off for that
export function drawAloftSky(g, camX, t) {
  const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#060917'); sky.addColorStop(0.62, '#131c38'); sky.addColorStop(1, '#26345a'); g.fillStyle = sky; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 90; i++) {
    const x = Math.round((((hash1(i * 7.13) * (W + 80) - camX * 0.006) % (W + 80)) + W + 80) % (W + 80) - 40), y = Math.round(hash1(i * 3.71 + 5) * 150), tw = 0.55 + 0.45 * Math.sin(t * 0.03 + i * 2.7);
    g.fillStyle = 'rgba(220,230,255,' + (0.55 * tw * (i % 7 ? 0.7 : 1)).toFixed(3) + ')'; g.fillRect(x, y, 1, 1); if (i % 17 === 0) { g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3); }
  }
  const size = MOON_SIZE, mx = Math.round(W - 92 - camX * 0.01), my = 42;
  const halo = g.createRadialGradient(mx, my, size * 0.4, mx, my, size * 1.7); halo.addColorStop(0, 'rgba(170,210,235,0.34)'); halo.addColorStop(1, 'rgba(170,210,235,0)'); g.fillStyle = halo; g.fillRect(mx - size * 2, my - size * 2, size * 4, size * 4);
  const sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false; g.drawImage(moonArt(), Math.round(mx - size / 2), Math.round(my - size / 2)); g.imageSmoothingEnabled = sm;
}

// ------------------------------------------------------------------------------------------------ THE ROOFS OF THE CASTLE, far under his feet
// A strip that joins onto itself: steep slate roofs, turrets with conical caps, a crenellated wall, here and there a lit window.  (Near things: they sink out of sight sooner than the land does.)
const RW = 640, RH = 110;
let ROOFS = null;
function roofsArt() {
  if (ROOFS) return ROOFS;
  ROOFS = canvas(RW, RH); const g = ROOFS.getContext('2d'), rect = (x, y, w, h, col) => { g.fillStyle = col; for (const off of [0, -RW, RW]) g.fillRect(Math.round(x + off), Math.round(y), Math.round(w), Math.round(h)); };
  const tri = (pts, col) => { for (const off of [0, -RW, RW]) poly(g, pts.map(([x, y]) => [x + off, y]), col); };
  const window_ = (x, y, lit) => { rect(x, y, 2, 5, lit ? '#c07a3a' : '#080a16'); if (lit) rect(x, y + 1, 2, 2, '#ffd08a'); };
  const roof = (x, w, eave, peak, k) => {          // a steep gabled roof on its wall
    rect(x, eave, w, RH - eave, '#141a30'); tri([[x - 3, eave], [x + w * 0.3, peak], [x + w * 0.7, peak], [x + w + 3, eave]], '#1c2442'); tri([[x - 3, eave], [x + w * 0.3, peak], [x + w * 0.34, peak], [x + 3, eave]], '#4c608e'); rect(x + w * 0.3, peak, w * 0.4, 1, '#5a70a0');
    for (let yy = peak + 5; yy < eave; yy += 5) rect(x + 1, yy, w - 2, 1, 'rgba(6,8,18,0.35)');
    for (let wx = x + 6, i = 0; wx < x + w - 6; wx += 11, i++) window_(wx, eave + 7 + (i % 2), hash1(k * 5.3 + i * 2.9) < 0.2);
  };
  const turret = (cx, w, top, cap, k) => {          // a round turret with a conical cap and an iron spike
    rect(cx - w / 2, top, w, RH - top, '#1a2038'); rect(cx - w / 2, top, 2, RH - top, '#3a4a74'); rect(cx + w / 2 - 4, top, 4, RH - top, '#0e1224'); rect(cx - w / 2 - 2, top - 2, w + 4, 3, '#2c365a');
    tri([[cx - w / 2 - 3, top - 2], [cx, top - cap], [cx + w / 2 + 3, top - 2]], '#1e2648'); tri([[cx - w / 2 - 3, top - 2], [cx, top - cap], [cx, top - 2]], '#33427a'); rect(cx, top - cap - 7, 1, 8, '#6878a8');
    window_(cx - 1, top + 6, hash1(k * 11.1) < 0.4); window_(cx - 1, top + 20, hash1(k * 6.7) < 0.2);
  };
  for (let x = 0; x < RW; x += 8) { rect(x, RH - 24, 8, 24, '#0f1428'); if ((x / 8) % 2 === 0) rect(x, RH - 29, 8, 5, '#0f1428'); rect(x, (x / 8) % 2 === 0 ? RH - 29 : RH - 24, 8, 1, '#34436c'); }          // (the curtain wall)
  let k = 0; for (let x = 10; x < RW - 10; k++) { const kind = hash1(k * 3.37 + 1); if (kind < 0.42) { const w = 12 + Math.round(hash1(k * 9.1) * 12), top = 34 + Math.round(hash1(k * 4.3) * 34); turret(x + w / 2, w, top, 18 + Math.round(hash1(k * 2.1) * 20), k); x += w + 8 + Math.round(hash1(k * 8.8) * 18); } else { const w = 34 + Math.round(hash1(k * 7.7) * 36), eave = 62 + Math.round(hash1(k * 5.5) * 18); roof(x, w, eave, eave - 16 - Math.round(hash1(k * 1.7) * 18), k); x += w + 4 + Math.round(hash1(k * 6.6) * 20); } }
  return ROOFS;
}
// y: where the top of the strip stands on the screen
export function drawRoofs(g, camX, y) {
  if (y >= H) return; const off = Math.round((((camX * 0.28) % RW) + RW) % RW);
  for (let x = -off; x < W; x += RW) g.drawImage(roofsArt(), x, Math.round(y));
  if (y + RH < H) { g.fillStyle = '#0f1428'; g.fillRect(0, Math.round(y) + RH, W, H - Math.round(y) - RH); }
}
