// Rooms: tile grid, collision queries, tile-art themes (auto-tiled from the Gothicvania tilesets) and parallax backgrounds.
import { W, H, T, mulberry32, hash1 } from './util.js';
import { IMG, SHEET, drawSheet } from './assets.js';
import { drawClouds } from './clouds.js';
import { drawAloftSky, drawRoofs } from './aloft.js';
import { LIBRARY_THEME, ICE_THEME, BLACK_ICE_THEME, bookTile, drawIceBlock, drawFloorBlock, drawLibrary, drawIceCave, drawForeground } from './newzones.js';
import { drawCharnelVault, dressCharnel } from './charnelvault.js';
import { masonryTile, grain } from './masonry.js';
export { drawForeground };

export const TILE = { EMPTY: 0, SOLID: 1, PLAT: 2, SPIKE: 3, CRACK: 4, BARRICADE: 5, CRYSTAL: 6, SEAL: 7, ICE: 8, GATE: 9, FLOOR: 10 };          // (FLOOR: a cracked floor block that only the Alembic Strike breaks; ICE: a barrier of ice that the Ember spell melts; GATE: a portcullis of iron bars that a LEVER, somewhere else in the room, raises - see props.js Lever)
export const isSolid = v => v === 1 || v === 4 || v === 5 || v === 6 || v === 7 || v === 8 || v === 9 || v === 10;

// A PORTCULLIS: iron bars (brass in the Clockwork Dungeon) with a crossbar every third course, hanging from a heavy housing in the ceiling.  One 16x16 cell at pixel (x, y); `top` is the first cell of its column
// (it carries the housing).  Drawn into the room's prerendered picture, and again - sliding up - while the gate is rising (Game.openGate).
export function drawGateTile(g, x, y, theme, top, row = 0) {
  const brass = theme === 'clockwork', bar = brass ? '#7c5e26' : '#2e2d34', lit = brass ? '#d9b65c' : '#76748a', dark = brass ? '#2c1d08' : '#121116', rivet = brass ? '#f1d27a' : '#a6a4b8';
  g.fillStyle = 'rgba(0,0,0,0.38)'; g.fillRect(x + 2, y, 12, T);                                         // (the dark behind the bars: the far side is dim)
  for (const bx of [x + 2, x + 10]) { g.fillStyle = bar; g.fillRect(bx, y, 4, T); g.fillStyle = lit; g.fillRect(bx, y, 1, T); g.fillStyle = dark; g.fillRect(bx + 3, y, 1, T); }
  if (row % 3 === 1) { g.fillStyle = bar; g.fillRect(x, y + 4, T, 3); g.fillStyle = lit; g.fillRect(x, y + 4, T, 1); g.fillStyle = dark; g.fillRect(x, y + 6, T, 1); g.fillStyle = rivet; g.fillRect(x + 3, y + 5, 1, 1); g.fillRect(x + 11, y + 5, 1, 1); }
  if (top) { g.fillStyle = dark; g.fillRect(x - 1, y, T + 2, 5); g.fillStyle = bar; g.fillRect(x - 1, y, T + 2, 4); g.fillStyle = lit; g.fillRect(x - 1, y, T + 2, 1); g.fillStyle = rivet; g.fillRect(x + 1, y + 2, 1, 1); g.fillRect(x + 13, y + 2, 1, 1); }
}

// ------------------------------------------------------------------ image helpers
const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function tinted(img, mul) { // multiply colour channels; returns canvas
  const c = canvasOf(img.width, img.height), g = c.getContext('2d'); g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
  for (let i = 0; i < p.length; i += 4) { p[i] = Math.min(255, p[i] * mul[0]); p[i + 1] = Math.min(255, p[i + 1] * mul[1]); p[i + 2] = Math.min(255, p[i + 2] * mul[2]); }
  g.putImageData(d, 0, 0); return c;
}
function hueTo(img, hue, sat = 1, lit = 1) { // rotate all hues to `hue` (0..1)
  const c = canvasOf(img.width, img.height), g = c.getContext('2d'); g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    if (p[i + 3] < 8) continue; const r = p[i] / 255, gg = p[i + 1] / 255, b = p[i + 2] / 255, mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), l = (mx + mn) / 2;
    let s = 0; if (mx !== mn) s = l > 0.5 ? (mx - mn) / (2 - mx - mn) : (mx - mn) / (mx + mn);
    s = Math.min(1, s * sat); const L = Math.min(1, l * lit);
    const q = L < 0.5 ? L * (1 + s) : L + s - L * s, pp = 2 * L - q, f = t => { if (t < 0) t += 1; if (t > 1) t -= 1; return t < 1 / 6 ? pp + (q - pp) * 6 * t : t < 0.5 ? q : t < 2 / 3 ? pp + (q - pp) * (2 / 3 - t) * 6 : pp; };
    if (s === 0) { p[i] = p[i + 1] = p[i + 2] = L * 255; } else { p[i] = f(hue + 1 / 3) * 255; p[i + 1] = f(hue) * 255; p[i + 2] = f(hue - 1 / 3) * 255; }
  }
  g.putImageData(d, 0, 0); return c;
}
let EXTRA = null;
export function extra() { // derived images built once
  if (EXTRA) return EXTRA;
  EXTRA = {
    throne_tiles: hueTo(IMG.church_tileset, 0.98, 1.1, 0.85), throne_bg: hueTo(IMG.church_backgrounds, 0.98, 1.0, 0.8), throne_col: hueTo(IMG.church_column, 0.98, 1.0, 0.8),
    under_tint_bg: tinted(IMG.gcastle_background, [0.75, 1.0, 0.95]),
  };
  return EXTRA;
}

// the five mud top tiles with every transparent pixel filled from the mud below it (a solid tile whose top row is its first row of moss)
let SWAMP_LIP = null;
function swampLip() {
  if (SWAMP_LIP) return SWAMP_LIP; SWAMP_LIP = [];
  for (let c = 0; c < 5; c++) {
    const cv = canvasOf(16, 16), g = cv.getContext('2d'); g.drawImage(IMG.swamp_tileset, 224 + c * 16, 0, 16, 16, 0, 0, 16, 16);
    const d = g.getImageData(0, 0, 16, 16), p = d.data;
    for (let x = 0; x < 16; x++) {
      let r = -1, gr = 0, b = 0;
      for (let y = 15; y >= 0; y--) { const i = (y * 16 + x) * 4; if (p[i + 3] >= 128) { r = p[i]; gr = p[i + 1]; b = p[i + 2]; p[i + 3] = 255; } else if (r >= 0) { p[i] = r; p[i + 1] = gr; p[i + 2] = b; p[i + 3] = 255; } }
      const i0 = x * 4; p[i0] = Math.min(255, p[i0] * 1.16); p[i0 + 1] = Math.min(255, p[i0 + 1] * 1.16); p[i0 + 2] = Math.min(255, p[i0 + 2] * 1.1);
    }
    g.putImageData(d, 0, 0); SWAMP_LIP.push(cv);
  }
  return SWAMP_LIP;
}

// ------------------------------------------------------------------ BONE (the Ossuary, def.boneWalls): HEAPS of bones, not courses of them
// Bones lie at every angle, piled over one another and spilling across the edges of the tiles; skulls roll where they will; the planks are rough lashings of long bones.  Everything is set from a hash of
// the tile, so a room looks the same every time, and drawn pixel by pixel (never as a smoothed, rotated picture).  Three depths of colour - deep in the heap, half buried, on top - are painted in three
// passes over the WHOLE room, so the bones of one tile lie across those of the next and the grid is lost.
const BONE_TONES = [['#51452f', '#2a2318', '#665841'], ['#a59372', '#4d4130', '#bfae8a'], ['#e3d7b6', '#85744f', '#fbf4dd']], SOCKET = '#130c06';          // [body, shadow, light]
const SKULL_BITS = ['..###..', '.#####.', '#######', '#oo#oo#', '#oo#oo#', '.##o##.', '..###..', '..o#o..'];
const dot = (g, x, y, c, w = 1) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, w); };
function pixelBone(g, cx, cy, a, len, tone) {          // a long bone at any angle: a shaft with its shadow under it, two knuckles at each end
  const [body, shade, light] = BONE_TONES[tone], dx = Math.cos(a), dy = Math.sin(a), h = len / 2, flip = dx < 0 ? -1 : 1, px = -dy * flip, py = dx * flip;          // (px, py): across the bone, pointing downward
  for (let t = -h; t <= h; t += 0.5) dot(g, cx + dx * t + px * 1.8, cy + dy * t + py * 1.8, 'rgba(0,0,0,0.6)');
  for (let t = -h; t <= h; t += 0.5) dot(g, cx + dx * t + px * 0.9, cy + dy * t + py * 0.9, shade);
  for (let t = -h; t <= h; t += 0.5) dot(g, cx + dx * t, cy + dy * t, body);
  for (const e of [-h, h]) for (const q of [-1.2, 1.6]) { const x = cx + dx * e + px * q - 1, y = cy + dy * e + py * q - 1; dot(g, x, y, q > 0 ? shade : body, 2); if (q < 0) { dot(g, x + 1, y, body); dot(g, x, y, light); } }
}
function pixelSkull(g, cx, cy, a, tone) {          // a skull about 7 x 8, turned any way up
  const [body, shade, light] = BONE_TONES[tone], c = Math.cos(a), sn = Math.sin(a), cells = [];
  for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) {
    const u = c * i + sn * j + 3.5, v = -sn * i + c * j + 4; if (u < 0 || u >= 7 || v < 0 || v >= 8) continue;
    const ch = SKULL_BITS[v | 0][u | 0]; if (ch !== '.') cells.push([i, j, ch === 'o' ? SOCKET : v < 1.6 ? light : v >= 6 ? shade : body]);
  }
  for (const [i, j] of cells) dot(g, cx + i + 1, cy + j + 1, 'rgba(0,0,0,0.55)');
  for (const [i, j, col] of cells) dot(g, cx + i, cy + j, col);
}
function pixelRib(g, cx, cy, r, a0, tone) { const [body, shade] = BONE_TONES[tone]; for (let a = a0; a < a0 + 2.5; a += 0.12) { dot(g, cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.8 + 1, shade); dot(g, cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.8, body); } }
const boneRand = (tx, ty) => { let k = 0; return () => hash1(tx * 12.9898 + ty * 78.233 + (++k) * 37.719); };
// one depth (0 deep, 1 half buried, 2 on top) of the heap in one solid tile.  open: which sides face the air.
function boneHeap(g, tx, ty, open, pass) {
  const x = tx * T, y = ty * T, rnd = boneRand(tx + pass * 31, ty + pass * 17), PI = Math.PI;
  const bone = (bx, by, a, len, tone = pass) => pixelBone(g, bx, by, a, len, tone), any = () => bone(x + 1 + rnd() * 14, y + 2 + rnd() * 12, rnd() * PI, 7 + rnd() * 6);
  if (pass === 0) { any(); any(); any(); return; }
  if (pass === 1) { any(); if (rnd() < 0.6) any(); if (rnd() < 0.22) pixelSkull(g, x + 4 + rnd() * 8, y + 5 + rnd() * 7, rnd() * 2 * PI, 1); if (open.d && rnd() < 0.4) bone(x + 2 + rnd() * 12, y + T, PI / 2 + (rnd() - 0.5) * 1.3, 6 + rnd() * 3); return; }
  if (rnd() < 0.45) any();
  if (rnd() < 0.16) pixelRib(g, x + 4 + rnd() * 8, y + 5 + rnd() * 7, 4 + rnd() * 2, rnd() * 2 * PI, 2);
  if (rnd() < 0.34) pixelSkull(g, x + 4 + rnd() * 8, y + 5 + rnd() * 7, (rnd() - 0.5) * 2.6 + (rnd() < 0.2 ? PI : 0), 2);
  if (open.u) {          // the top of a heap, where the hero walks: bones lying nearly flat along it (so the footing is plain to see), others tipped across them, now and then a skull perched on the edge
    bone(x + 5 + rnd() * 6, y + 1.5 + rnd(), (rnd() - 0.5) * 0.5, 11 + rnd() * 5);
    if (rnd() < 0.6) bone(x + 2 + rnd() * 12, y + 3 + rnd() * 2, (rnd() - 0.5) * 1.8, 7 + rnd() * 4);
    if (rnd() < 0.2) pixelSkull(g, x + 4 + rnd() * 8, y + rnd() * 2 - 1, (rnd() - 0.5) * 1.7, 2);
  }
  for (const [side, edge, a] of [['l', x, PI], ['r', x + T, 0]]) if (open[side] && rnd() < 0.45) bone(edge, y + 3 + rnd() * 10, a + (rnd() - 0.5) * 1.7, 6 + rnd() * 3);          // ends sticking out of the face
}
// one depth of a plank (1 under, 2 on top): long bones lashed any old how, some dangling, sometimes a skull caught among them
function boneRaft(g, tx, ty, pass) {
  const x = tx * T, y = ty * T, rnd = boneRand(tx + pass * 53, ty + pass * 29), PI = Math.PI;
  if (pass === 1) { pixelBone(g, x + 6 + rnd() * 4, y + 4.5 + rnd(), (rnd() - 0.5) * 1.0, 11 + rnd() * 4, 1); if (rnd() < 0.35) pixelBone(g, x + 2 + rnd() * 12, y + 8, PI / 2 + (rnd() - 0.5) * 1.4, 6 + rnd() * 3, 1); return; }
  pixelBone(g, x + 6 + rnd() * 4, y + 1.5 + rnd() * 0.8, (rnd() - 0.5) * 0.34, 15 + rnd() * 4, 2);
  if (rnd() < 0.55) pixelBone(g, x + 2 + rnd() * 12, y + 3.5 + rnd(), (rnd() - 0.5) * 1.3, 7 + rnd() * 5, 2);
  if (rnd() < 0.14) pixelSkull(g, x + 4 + rnd() * 8, y + 7 + rnd() * 2, (rnd() - 0.5) * 3, 2);
}
function boneShade(g, tx, ty, plank, open = {}) {          // the dark between the bones: no stone tile under them, and its edges ragged wherever it meets the air, so a heap has no straight sides
  const x = tx * T, y = ty * T, rnd = boneRand(tx + 101, ty + 211);
  if (plank) { g.fillStyle = 'rgba(18,12,8,0.7)'; for (let c = 0; c < T; c++) g.fillRect(x + c, y + 2 + (rnd() < 0.3 ? 1 : 0), 1, 2 + ((rnd() * 3) | 0)); return; }
  const lin = Array.from({ length: T }, () => (open.l ? (rnd() * 5) | 0 : 0)), rin = Array.from({ length: T }, () => (open.r ? (rnd() * 5) | 0 : 0));
  g.fillStyle = 'rgba(17,11,7,0.96)';
  for (let c = 0; c < T; c++) { const top = open.u ? 2 + ((rnd() * 2) | 0) : 0, foot = open.d ? T - ((rnd() * 7) | 0) : T; for (let j = top; j < foot; j++) if (c >= lin[j] && c < T - rin[j]) g.fillRect(x + c, y + j, 1, 1); }
}
function bonePlat(g, tx, ty) { boneShade(g, tx, ty, true); boneRaft(g, tx, ty, 1); boneRaft(g, tx, ty, 2); }          // (a single plank tile, for platforms painted over scenery)

// ------------------------------------------------------------------ OVERGROWTH (def.overgrown, the Drowned Vault): the mire come up through the bone - roots down from the roof, down the faces and along the footing, and
// strings of vine in leaf.  Pixel by pixel and set from a hash of the tile, like the bones, so a room looks the same every time.  Nothing here is solid.
const ROOT_TONES = ['#120c06', '#46301c', '#7d5c34'], LEAF_TONES = ['#0d2210', '#23511f', '#4f8a34'];
function hangingRoot(g, x, y, len, rnd, thick) {
  const lean = (rnd() - 0.5) * 0.5, ph = rnd() * 6.3, at = i => [x + lean * i + Math.sin(i * 0.17 + ph) * 2.4, y + i], wide = i => Math.max(1, Math.round(thick * (1 - i / len) + 0.3));
  for (let i = 0; i < len; i++) { const [px, py] = at(i); dot(g, px - 1, py, ROOT_TONES[0], wide(i) + 2); }
  for (let i = 0; i < len; i++) { const [px, py] = at(i); dot(g, px, py, ROOT_TONES[1], wide(i)); if (i % 3 !== 2) dot(g, px, py, ROOT_TONES[2]); }
  if (len > 26 && thick > 2) { const [bx, by] = at(Math.round(len * (0.3 + rnd() * 0.35))); hangingRoot(g, bx, by, Math.round(len * 0.4), rnd, 1.6); }          // (a rootlet branching off)
}
function hangingVine(g, x, y, len, rnd) {
  const ph = rnd() * 6.3, at = i => x + Math.sin(i * 0.13 + ph) * 1.8;
  for (let i = 0; i < len; i++) { dot(g, at(i) + 1, y + i, LEAF_TONES[0]); dot(g, at(i), y + i, LEAF_TONES[1]); }
  for (let i = 3; i < len; i += 4 + ((rnd() * 3) | 0)) { const px = at(i) + (rnd() < 0.5 ? -2 : 2); dot(g, px - 1, y + i, LEAF_TONES[0], 3); dot(g, px - 1, y + i - 1, LEAF_TONES[1], 2); dot(g, px, y + i - 1, LEAF_TONES[2]); }          // (leaves)
  dot(g, at(len) - 1, y + len, LEAF_TONES[1], 2);
}
function creepingRoot(g, x, y, len, rnd) {
  const ph = rnd() * 6.3, at = i => y + Math.round(Math.sin(i * 0.21 + ph) * 1.6) + Math.max(0, i - (len - 5));          // (its end dives into the heap)
  for (let i = 0; i < len; i++) dot(g, x + i - 1, at(i) - 1, ROOT_TONES[0], 4);
  for (let i = 0; i < len; i++) { dot(g, x + i, at(i), ROOT_TONES[1], 2); if (i % 4 !== 3) dot(g, x + i, at(i), ROOT_TONES[2]); }
}
function overgrow(g, room) {
  const { w, h, tiles } = room, solid = (x, y) => x < 0 || x >= w || y < 0 || y >= h || tiles[y * w + x] === TILE.SOLID;
  for (let ty = 0; ty < h; ty++) for (let tx = 0; tx < w; tx++) {
    const v = tiles[ty * w + tx]; if (v !== TILE.SOLID && v !== TILE.PLAT) continue;
    const rnd = boneRand(tx + 307, ty + 509), x = tx * T, y = ty * T;
    if (ty + 1 < h && !solid(tx, ty + 1) && tiles[(ty + 1) * w + tx] !== TILE.GATE) {          // under a roof or a ledge
      if (rnd() < 0.2) hangingRoot(g, x + 3 + rnd() * 8, y + T - 3, 14 + rnd() * 38, rnd, 3 + rnd() * 1.5);
      if (rnd() < 0.42) hangingVine(g, x + 2 + rnd() * 12, y + T - 2, 8 + rnd() * 32, rnd);
    }
    if (ty > 0 && !solid(tx, ty - 1) && rnd() < 0.16) creepingRoot(g, x + rnd() * 6, y + 2 + rnd() * 3, 18 + rnd() * 22, rnd);          // over the footing
    if (v === TILE.SOLID && tx > 0 && !solid(tx - 1, ty) && rnd() < 0.25) hangingRoot(g, x - 1 + rnd() * 2, y, 18 + rnd() * 24, rnd, 2.5);          // down a face
  }
}

// frost on a tile of rock (the Hoarfrost Plunge): a blue cast, white glints, and along a walking surface a ragged white edge - all of it more the deeper the room (f: 0 .. 0.75)
function frost(g, tx, ty, f, top, tall) {
  const x = tx * T, y = ty * T, k = Math.min(1, f / 0.75);
  g.fillStyle = 'rgba(92,150,196,' + (0.42 * k).toFixed(2) + ')'; g.fillRect(x, y, T, tall);
  g.fillStyle = 'rgba(226,246,255,' + (0.35 + 0.55 * k).toFixed(2) + ')';
  for (let i = 0; i < Math.round(4 * k); i++) g.fillRect(x + ((hash1(tx * 3.7 + ty * 1.3 + i * 5.1) * 14) | 0), y + ((hash1(tx * 1.9 + ty * 7.7 + i * 2.3) * (tall - 2)) | 0), 2, 1);
  if (top) for (let i = 0; i < T; i += 2) if (hash1(tx * 16 + i + ty * 5.3) < 0.35 + 0.65 * k) g.fillRect(x + i, y, 2, 1 + ((hash1(tx * 5 + i * 3 + ty) * 4 * k) | 0));
}

// ------------------------------------------------------------------ tile themes
// Each theme draws one 16x16 cell (tx,ty) onto g.  nb: {u,d,l,r} neighbour-solid flags, depth: solid tiles directly above (0 = surface)
const blit = (g, img, sx, sy, w, h, dx, dy) => g.drawImage(img, sx, sy, w, h, dx, dy, w, h);
const THEME = {
  // THE PARAPETS: the keep's outer wall - the Great Hall's stone, with a pale coping along the top where he walks
  parapet: {
    solid(g, tx, ty, nb, depth) {
      THEME.hall.solid(g, tx, ty, nb, depth); if (depth !== 0) return;
      const x = tx * T, y = ty * T; g.fillStyle = '#82808f'; g.fillRect(x, y, T, 3); g.fillStyle = '#c6c4d4'; g.fillRect(x, y, T, 1); g.fillStyle = '#43414f'; g.fillRect(x, y + 3, T, 2); if (!(tx & 1)) g.fillRect(x, y + 1, 1, 2);
    },
    plat(g, tx, ty) { THEME.hall.plat(g, tx, ty); },
  },
  graveyard: {
    solid(g, tx, ty, nb, depth) {
      const im = IMG.cemetery_tileset, dx = tx * T, dy = ty * T, v = Math.floor(hash1(tx * 7.3 + ty) * 4);
      if (depth === 0) blit(g, im, 64 + v * 16, 55, 16, 25, dx, dy - 9);          // grass top row + blades poking above the tile
      else if (depth === 1) blit(g, im, 64 + v * 16, 80, 16, 16, dx, dy);
      else blit(g, im, hash1(tx * 3.1 + ty * 1.7) < 0.18 ? 16 : 32, 96, 16, 16, dx, dy);
    },
    // the divider wall of a two-floor room: a ruined crypt wall of purple-grey stone bricks (the village's brickwork), with a course of coping stones on top - the earth tiles go black ten rows down
    wall(g, tx, ty, nb, depth, wy) { const im = IMG.crypt_tilemap; if (wy === 0) blit(g, im, 288 + (((tx % 6) + 6) % 6) * 16, 0, 16, 16, tx * T, ty * T); else blit(g, im, 224 + (tx & 1) * 16, 16 + ((wy - 1) & 1) * 16, 16, 16, tx * T, ty * T); },
    plat(g, tx, ty) { const im = IMG.cemetery_tileset, v = Math.floor(hash1(tx * 5.1) * 4); blit(g, im, 64 + v * 16, 55, 16, 25, tx * T, ty * T - 9); g.fillStyle = 'rgba(0,0,10,0.55)'; g.fillRect(tx * T, ty * T + 8, 16, 2); },
  },
  // Gothicvania Swamp: mossy mud blocks (the third block, 5 tiles wide, is used) - top lip, mid, dark underside
  // The lip tiles are solid() from their first opaque row down, but the art starts 3-8px below the tile's top and ragged: the visible ground sat lower than the ground you walk on, with
  // dark gaps between.  swampLip() fills every transparent pixel from the mud below it (and lightens the top row a little for an edge), so the ground you see IS the ground you stand on.
  swamp: {
    solid(g, tx, ty, nb, depth) { const c = ((tx % 5) + 5) % 5; if (depth === 0) g.drawImage(swampLip()[c], tx * T, ty * T); else blit(g, IMG.swamp_tileset, 224 + c * 16, depth === 1 ? 16 : 32, 16, 16, tx * T, ty * T); },       // the mud block is 5 tiles wide (x=224..303); the 6th column of the sheet is empty and used to leave a hole in the ground
    plat(g, tx, ty) { const c = ((tx % 5) + 5) % 5; g.drawImage(swampLip()[c], 0, 0, 16, 10, tx * T, ty * T, 16, 10); g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(tx * T, ty * T + 10, 16, 2); },
  },
  // the burning village: cobbles and brickwork from the Castlevania-esque stone-and-bricks tilemap (Chloe Wolfe, CC-BY 4.0)
  // The wall in that tilemap repeats every 32px both ways.  The surface course is the six fully-opaque tiles x=288..383 (their wrap-around seam is as good as the
  // natural ones) and the body is the 32x32 block at (224,16), which lines up with it - so the street reads as ONE brick surface (the block's border tiles have
  // transparent corners, which showed up as gaps between tiles).
  village: {
    solid(g, tx, ty, nb, depth) { const im = IMG.crypt_tilemap, m = ((tx % 6) + 6) % 6; if (depth === 0) blit(g, im, 288 + m * 16, 0, 16, 16, tx * T, ty * T); else blit(g, im, 224 + (m & 1) * 16, 16 + ((depth - 1) & 1) * 16, 16, 16, tx * T, ty * T); },
    plat(g, tx, ty) { const im = IMG.crypt_tilemap, m = ((tx % 6) + 6) % 6; blit(g, im, 288 + m * 16, 0, 16, 9, tx * T, ty * T); g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(tx * T, ty * T + 9, 16, 2); },
  },
  hall: {
    solid(g, tx, ty, nb, depth) { const im = IMG.gcastle_tileset, c = tx & 1; blit(g, im, 32 + c * 16, depth === 0 ? 32 : 48, 16, 16, tx * T, ty * T); },
    plat(g, tx, ty) { const im = IMG.gcastle_tileset; blit(g, im, 240 + (tx & 1) * 16, 96, 16, 10, tx * T, ty * T); g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(tx * T, ty * T + 10, 16, 2); },
  },
  chapel: {
    solid(g, tx, ty, nb, depth, im = IMG.church_tileset) {
      const x0 = [0, 64, 128][Math.floor(tx / 3 + ty * 0.0) % 3], col = ((tx % 3) + 3) % 3;
      if (depth === 0) blit(g, im, x0 + col * 16, 168, 16, 16, tx * T, ty * T);
      else if (depth === 1) blit(g, im, x0 + col * 16, 184, 16, 16, tx * T, ty * T);
      else { blit(g, im, 16, 80, 16, 16, tx * T, ty * T); if (hash1(tx * 9.1 + ty * 3.3) < 0.25) blit(g, im, 24, 124, 16, 16, tx * T, ty * T); }
    },
    // the divider wall of a two-floor room (two tiles wide, twelve rows tall): great slabs of the chapel's own purple masonry - the church tileset's two 32x32 stone blocks, one on top of the other,
    // the two cuts taking turns.  Each slab has a pale top edge and a dark foot, so the wall's top and bottom are finished.  The deep fill (a flat dark tile with purple patches thrown on it at
    // random) turned a wall twelve rows tall into a column of random dark spots and blocks.
    wall(g, tx, ty, nb, depth, wy, wx, im = IMG.church_tileset) {
      const k = wy >> 1, cut = (k + (k >> 1)) & 1;          // (the slab, counted from the top; the cuts take turns, with a repeat every third slab so it is not a plain stripe)
      blit(g, im, (cut ? 64 : 16) + wx * 16, 112 + (wy & 1) * 16, 16, 16, tx * T, ty * T);
    },
    // The even platform tile's art leaves its top 6 rows EMPTY (the stone starts half way down the tile), so those platforms looked 6px lower than the ones you stand on, next to the full
    // slab of the odd tile: the surface was unclear.  It is set upside down, so the empty part faces DOWN and the stone starts at the walking surface.
    plat(g, tx, ty, im = IMG.church_tileset) {
      if ((tx & 1) === 0) { g.save(); g.translate(tx * T, ty * T + 12); g.scale(1, -1); g.drawImage(im, 192, 160, 16, 12, 0, 0, 16, 12); g.restore(); g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(tx * T, ty * T + 6, 16, 2); }
      else { blit(g, im, 208, 160, 16, 12, tx * T, ty * T); g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(tx * T, ty * T + 12, 16, 2); }
    },
  },
  underworks: {
    solid(g, tx, ty, nb, depth) {
      const im = IMG.oldcastle_tileset, c = tx & 1;
      if (depth === 0) blit(g, im, 416 + c * 16, 154, 16, 16, tx * T, ty * T);
      else if (depth === 1) blit(g, im, 416 + c * 16, 170, 16, 16, tx * T, ty * T);
      else blit(g, im, 512 + c * 16, 190 + ((ty & 1) * 16 % 32 > 0 ? 0 : 0), 16, 16, tx * T, ty * T);
    },
    plat(g, tx, ty) { const im = IMG.oldcastle_tileset; blit(g, im, 464 + (tx & 1) * 16, 154, 16, 16, tx * T, ty * T); g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(tx * T, ty * T + 12, 16, 2); },
  },
  // the Cistern: wet, dark teal stonework, a film of moss on the walking surface
  cistern: {
    solid(g, tx, ty, nb, depth) {
      const x = tx * T, y = ty * T, h = hash1(tx * 5.7 + ty * 2.3);
      g.fillStyle = depth === 0 ? '#2b3d42' : (h < 0.5 ? '#1e2d33' : '#1a272c'); g.fillRect(x, y, T, T);
      if (depth === 0) { g.fillStyle = '#4f7f7c'; g.fillRect(x, y, T, 2); g.fillStyle = '#7fb5ae'; g.fillRect(x, y, T, 1); if (h > 0.55) { g.fillStyle = '#3f8a5a'; g.fillRect(x + ((h * 10) | 0), y + 2, 3, 2); } }
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x, y + 7, T, 1); g.fillRect(x + ((ty & 1) ? 4 : 11), y, 1, 8); g.fillRect(x + ((ty & 1) ? 11 : 4), y + 8, 1, 8);
      if (h < 0.3) { g.fillStyle = 'rgba(140,210,220,0.10)'; g.fillRect(x + 3, y + 1, 1, 14); }
    },
    plat(g, tx, ty) { const x = tx * T, y = ty * T; g.fillStyle = '#35575a'; g.fillRect(x, y, T, 5); g.fillStyle = '#7fb5ae'; g.fillRect(x, y, T, 1); g.fillStyle = '#12201f'; for (let i = 2; i < T; i += 5) g.fillRect(x + i, y + 2, 2, 2); g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(x, y + 5, T, 2); },
  },
  // A natural CAVE (Letosnik Abyss): rough brown-grey rock, uneven and wet, no mortar and no courses.  The walking surface is a crust of paler rubble with a few pebbles; a mineral glints here and there in the dark rock.
  cave: {
    solid(g, tx, ty, nb, depth) {
      const x = tx * T, y = ty * T, h = hash1(tx * 6.1 + ty * 3.7), h2 = hash1(tx * 2.9 + ty * 8.3), h3 = hash1(tx * 11.3 + ty * 1.7);
      g.fillStyle = depth === 0 ? '#4b4137' : (h < 0.33 ? '#2f2822' : h < 0.66 ? '#362e27' : '#2a2420'); g.fillRect(x, y, T, T);
      g.fillStyle = 'rgba(0,0,0,0.26)'; g.beginPath(); g.ellipse(x + 4 + h * 8, y + 4 + h2 * 8, 3 + h3 * 4, 2 + h * 3, h2 * 3, 0, 6.3); g.fill();                      // darker hollows in the rock
      g.fillStyle = 'rgba(205,180,145,0.08)'; g.beginPath(); g.ellipse(x + 4 + h3 * 8, y + 5 + h * 6, 2 + h2 * 4, 1.5 + h3 * 2.5, h * 3, 0, 6.3); g.fill();              // paler outcrops
      if (h3 < 0.36) { g.fillStyle = 'rgba(0,0,0,0.42)'; const x0 = (h * 7) | 0; for (let i = 0; i < 7; i++) g.fillRect(x + x0 + ((i * 0.9) | 0) + (i % 2), y + 2 + i * 2, 1, 2); }          // a crack running down
      if (depth === 0) {                                                                                                                        // the crust: pale rubble along the top, ragged underneath
        g.fillStyle = '#7b6b55'; g.fillRect(x, y, T, 2); g.fillStyle = '#a89679'; g.fillRect(x, y, T, 1);
        g.fillStyle = '#5d5041'; for (let i = 0; i < T; i += 3) g.fillRect(x + i, y + 2, 2 + (i % 2), 1 + ((hash1(tx * 3.1 + i) * 2) | 0));
        if (h > 0.55) { g.fillStyle = '#8f7f66'; g.fillRect(x + 2 + ((h * 9) | 0), y, 2, 1); }
      }
      if (h2 > 0.9) { g.fillStyle = '#5fc4b4'; g.fillRect(x + 2 + ((h * 11) | 0), y + 4 + ((h3 * 8) | 0), 1, 1); g.fillStyle = 'rgba(95,196,180,0.25)'; g.fillRect(x + 1 + ((h * 11) | 0), y + 4 + ((h3 * 8) | 0), 3, 1); }          // a glint of mineral
    },
    plat(g, tx, ty) { const x = tx * T, y = ty * T; g.fillStyle = '#5b4228'; g.fillRect(x, y, T, 5); g.fillStyle = '#8c6b3f'; g.fillRect(x, y, T, 1); g.fillStyle = '#3a2916'; g.fillRect(x + 7, y + 1, 1, 4); g.fillStyle = '#b9a07a'; g.fillRect(x + 2, y + 2, 1, 1); g.fillRect(x + 12, y + 2, 1, 1); g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(x, y + 5, T, 2); },          // (a plank laid across the rocks)
  },
  // the Clockwork Dungeon: iron plates riveted together, with a brass lip on the walking surface
  clockwork: {
    solid(g, tx, ty, nb, depth) {
      const x = tx * T, y = ty * T, h = hash1(tx * 7.3 + ty * 3.1);
      g.fillStyle = depth === 0 ? '#3e3629' : (h < 0.5 ? '#2c2822' : '#26231e'); g.fillRect(x, y, T, T);
      if (depth === 0) { g.fillStyle = '#9a7a34'; g.fillRect(x, y, T, 3); g.fillStyle = '#d4b258'; g.fillRect(x, y, T, 1); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x, y + 3, T, 1); }
      g.fillStyle = 'rgba(0,0,0,0.38)'; g.fillRect(x, y + T - 1, T, 1); g.fillRect(x + T - 1, y, 1, T); g.fillStyle = 'rgba(255,230,160,0.10)'; g.fillRect(x, y + 1, 1, T - 2);
      g.fillStyle = '#76683f'; for (const [rx, ry] of [[3, 5], [11, 5], [3, 12], [11, 12]]) if (depth > 0 || ry > 8) g.fillRect(x + rx, y + ry, 2, 2);
      if (depth > 0 && h < 0.14) { g.fillStyle = '#16130f'; g.fillRect(x + 4, y + 7, 8, 2); }
    },
    plat(g, tx, ty) { const x = tx * T, y = ty * T; g.fillStyle = '#8a6a2a'; g.fillRect(x, y, T, 5); g.fillStyle = '#c8a24a'; g.fillRect(x, y, T, 1); g.fillStyle = '#2a1c0a'; for (let i = 2; i < T; i += 5) g.fillRect(x + i, y + 2, 2, 2); g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(x, y + 5, T, 2); },
  },
  library: LIBRARY_THEME,
  ice: ICE_THEME,
  throne: {
    solid(g, tx, ty, nb, depth) { THEME.chapel.solid(g, tx, ty, nb, depth, extra().throne_tiles); },
    plat(g, tx, ty) { THEME.chapel.plat(g, tx, ty, extra().throne_tiles); },
  },
};

// ------------------------------------------------------------------ backgrounds
// panel strips from the kit-piece backgrounds, repeated horizontally with parallax
const PANELS = {
  hall: { img: () => IMG.gcastle_background, rects: [[192, 0, 80, 160], [288, 0, 80, 160], [16, 0, 160, 160], [192, 0, 80, 160], [384, 0, 80, 160], [288, 0, 80, 160], [192, 0, 80, 160], [16, 0, 160, 160]], base: '#05080a' },
  chapel: { img: () => IMG.church_backgrounds, rects: [[0, 0, 160, 192], [176, 0, 128, 192], [0, 0, 160, 192], [464, 0, 80, 192], [176, 0, 128, 192], [560, 0, 64, 192]], base: '#0f0d1c' },
  throne: { img: () => extra().throne_bg, rects: [[320, 0, 128, 192], [176, 0, 128, 192], [0, 0, 160, 192], [176, 0, 128, 192], [320, 0, 128, 192], [464, 0, 80, 192]], base: '#150a14', gap: 0, fill: true },          // (the Shadow Throne's panels meet edge to edge, and run up to the top of a tall room)
  underworks: { img: () => extra().under_tint_bg, rects: [[16, 176, 128, 128], [160, 176, 64, 128], [304, 176, 64, 128], [16, 176, 128, 128], [384, 176, 64, 128], [16, 176, 128, 128]], base: '#040708' },
};

// The inside of a tower: a shaft of dark brickwork with wooden beams and narrow lit windows, in the colours of the zone (so a tower is never open sky).
const INTERIOR_TINT = { village: ['#2c1d19', '#3c2820', '#150d0b', [255, 150, 70]], hall: ['#232a2c', '#323c3f', '#0e1214', [140, 170, 200]], chapel: ['#262234', '#34304a', '#100e18', [150, 140, 230]], underworks: ['#1e2628', '#2a3639', '#0b1112', [120, 190, 180]], throne: ['#2a1a28', '#3a2638', '#120a14', [220, 120, 200]], graveyard: ['#222a28', '#303b38', '#0e1211', [140, 190, 170]], swamp: ['#1b2a22', '#26382d', '#0a120e', [120, 200, 120]] };
const INTERIOR_CACHE = {}, IB_W = 256, IB_H = 196;
function interiorBrick(th) {
  if (INTERIOR_CACHE[th]) return INTERIOR_CACHE[th]; const P = INTERIOR_TINT[th] || INTERIOR_TINT.hall;
  const c = masonryTile(IB_W, IB_H, { tones: [[P[0], 10], [P[1], 9], [P[2], 1]], mortar: P[2], seed: 40 + th.length, course: 14, block: 18, wear: 1.2, vary: 0.075, hi: 'rgba(255,255,255,0.065)', lo: 'rgba(0,0,0,0.26)', pit: 'rgba(0,0,0,0.22)', fleck: 'rgba(255,255,255,0.04)' }), q = c.getContext('2d');
  for (let k = 0; k < 11; k++) { const rx = 10 + hash1(k * 5.3 + th.length) * 16, ry = 6 + hash1(k * 2.9) * 14, mx = rx + hash1(k * 7.7 + 1) * (IB_W - rx * 2), my = ry + hash1(k * 4.1 + 2) * (IB_H - ry * 2), lit = k % 4 === 0; for (let n = 0; n < rx * ry; n++) { const u = hash1(k * 91 + n * 1.37) * 2 - 1, v = hash1(k * 53 + n * 2.11) * 2 - 1; if (u * u + v * v > 1) continue; q.fillStyle = lit ? 'rgba(255,255,255,0.022)' : 'rgba(0,0,0,0.13)'; q.fillRect(Math.round(mx + u * rx), Math.round(my + v * ry), 2, 1); } }          // (damp patches and bare ones, all inside the tile so that it still joins itself)
  return INTERIOR_CACHE[th] = c;
}
// ---------------------------------------------------------------- the inside of a house: wooden walls
// Vertical planks (a 64 px tile, repeated), a dark wainscot under a chair rail, a skirting board, and a small shuttered window in every bay, with the night outside it and a faint warm spill of light on the boards.
let HOUSE_TILE = null;
function houseWall() {
  if (HOUSE_TILE) return HOUSE_TILE; const c = canvasOf(64, 64), g = c.getContext('2d'), cols = ['#4a2f1c', '#43291a', '#4f3421', '#3f271a'];
  for (let i = 0; i < 4; i++) {
    const x0 = i * 16; g.fillStyle = cols[i]; g.fillRect(x0, 0, 16, 64); g.fillStyle = '#25150c'; g.fillRect(x0, 0, 1, 64); g.fillStyle = 'rgba(255,205,150,0.08)'; g.fillRect(x0 + 1, 0, 2, 64);
    for (let k = 0; k < 6; k++) { const h = hash1(i * 7.3 + k * 3.1), y = Math.floor(hash1(i * 2.2 + k * 5.7) * 58); g.fillStyle = 'rgba(20,10,4,0.32)'; g.fillRect(x0 + 3 + Math.floor(h * 10), y, 1, 3 + Math.floor(h * 7)); }          // grain
    g.fillStyle = '#1a0f08'; g.fillRect(x0 + 8, 5, 1, 1); g.fillRect(x0 + 8, 37, 1, 1);          // nail heads
  }
  return (HOUSE_TILE = c);
}
function drawHouse(g, room, camX, camY, t) {
  const tile = houseWall(), ox = -(Math.floor(camX) % 64), fy = Math.round(room.horizon - camY);          // fy: the floor line
  g.fillStyle = '#3a2416'; g.fillRect(0, 0, W, H); for (let x = ox - 64; x < W + 64; x += 64) for (let y = 0; y < H + 64; y += 64) g.drawImage(tile, x, y - 64 + (Math.floor(-camY) % 64));
  g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(0, fy - 56, W, 56);                                                  // the wainscot: darker boards below the rail
  g.fillStyle = '#2a190d'; g.fillRect(0, fy - 60, W, 5); g.fillStyle = '#5a3c24'; g.fillRect(0, fy - 60, W, 1); g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(0, fy - 55, W, 2);          // the chair rail
  g.fillStyle = '#21130a'; g.fillRect(0, fy - 11, W, 11); g.fillStyle = '#4a3220'; g.fillRect(0, fy - 11, W, 1);       // the skirting board
  const wx = Math.floor(camX);
  for (let bx = Math.floor((wx - 60) / 150) * 150; bx < wx + W + 60; bx += 150) {                                    // a window in each bay
    const x = bx + 58 + Math.floor(hash1(bx * 0.07) * 40) - wx, y = fy - 132, fl = 0.85 + 0.15 * Math.sin(t * 0.05 + bx);
    if (x < -30 || x > W + 30) continue;
    const spill = g.createRadialGradient(x, y + 20, 4, x, y + 20, 56); spill.addColorStop(0, 'rgba(120,150,210,' + (0.16 * fl).toFixed(3) + ')'); spill.addColorStop(1, 'rgba(120,150,210,0)'); g.fillStyle = spill; g.fillRect(x - 56, y - 36, 112, 112);
    g.fillStyle = '#1a0f08'; g.fillRect(x - 15, y - 3, 30, 44);                                                       // the frame
    const sky = g.createLinearGradient(0, y, 0, y + 38); sky.addColorStop(0, '#1b2845'); sky.addColorStop(1, '#34476e'); g.fillStyle = sky; g.fillRect(x - 12, y, 24, 38);
    g.fillStyle = 'rgba(235,240,255,0.7)'; g.fillRect(x + 4, y + 6, 2, 2); g.fillRect(x - 7, y + 12, 1, 1);               // a star or two
    g.fillStyle = '#1a0f08'; g.fillRect(x - 1, y, 2, 38); g.fillRect(x - 12, y + 18, 24, 2);                           // the mullions
    g.fillStyle = '#3a2414'; g.fillRect(x - 12, y - 6, 3, 50); g.fillRect(x + 9, y - 6, 3, 50);                        // open shutters either side
    g.fillStyle = '#4a3220'; g.fillRect(x - 17, y + 40, 34, 4); g.fillStyle = '#21130a'; g.fillRect(x - 17, y + 44, 34, 1);                 // the sill
  }
  const vg = g.createLinearGradient(0, 0, 0, H); vg.addColorStop(0, 'rgba(0,0,0,0.38)'); vg.addColorStop(1, 'rgba(0,0,0,0.12)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
}

function drawInterior(g, room, camX, camY, t) {
  const th = room.theme, P = INTERIOR_TINT[th] || INTERIOR_TINT.hall, tile = interiorBrick(th), ox = -(((Math.floor(camX) % IB_W) + IB_W) % IB_W), oy = -(((Math.floor(camY) % IB_H) + IB_H) % IB_H);
  for (let y = oy; y < H; y += IB_H) for (let x = ox; x < W; x += IB_W) g.drawImage(tile, x, y);
  const wx = Math.floor(camX), wy = Math.floor(camY);
  for (let bx = Math.floor((wx - 40) / 160) * 160 + 24; bx < wx + W + 40; bx += 160) { g.fillStyle = '#1d140f'; g.fillRect(bx - wx, 0, 10, H); g.fillStyle = '#2e2018'; g.fillRect(bx - wx + 1, 0, 3, H); g.fillStyle = '#120b08'; g.fillRect(bx - wx + 8, 0, 2, H); }          // upright beams
  for (let by = Math.floor((wy - 20) / 128) * 128 + 40; by < wy + H + 20; by += 128) {
    g.fillStyle = '#1d140f'; g.fillRect(0, by - wy, W, 8); g.fillStyle = '#2e2018'; g.fillRect(0, by - wy, W, 2); g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, by - wy + 8, W, 5);                                   // cross beams
    const row = Math.round(by / 128), wxx = ((Math.floor(hash1(row * 5.1) * 3) * 53 + 70) % 160);
    for (let bx = Math.floor((wx - 90) / 160) * 160; bx < wx + W + 90; bx += 160) {                                                                                                                          // a narrow arched window in each bay
      const x = bx + wxx - wx, y = by - wy + 22; if (x < -30 || x > W + 30) continue; const fl = 0.8 + 0.2 * Math.sin(t * 0.07 + row);
      g.fillStyle = '#0b0807'; g.fillRect(x - 8, y - 2, 16, 52); g.beginPath(); g.arc(x, y - 2, 8, Math.PI, 0); g.fill();
      const gr = g.createLinearGradient(0, y - 8, 0, y + 48); gr.addColorStop(0, 'rgba(' + P[3] + ',' + (0.55 * fl) + ')'); gr.addColorStop(1, 'rgba(' + P[3] + ',' + (0.18 * fl) + ')'); g.fillStyle = gr; g.fillRect(x - 5, y, 10, 46); g.beginPath(); g.arc(x, y, 5, Math.PI, 0); g.fill();
      g.fillStyle = '#0b0807'; g.fillRect(x - 5, y + 18, 10, 2); g.fillRect(x - 1, y - 6, 2, 52);
    }
  }
  const vg = g.createLinearGradient(0, 0, 0, H); vg.addColorStop(0, 'rgba(0,0,0,0.35)'); vg.addColorStop(1, 'rgba(0,0,0,0.15)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
}

// ---------------------------------------------------------------- the Clockwork Dungeon: gears
// A gear is painted once (a toothed wheel with spokes you can see through) and then simply turned, so any number of them are cheap.  Tooth k stands at angle 2*PI*k/n when the wheel is not
// turned: the playable gears (gears.js) rely on that to put each tooth's platform where the picture's tooth is.
const GEAR_CACHE = new Map(), GEAR_PAL = [['#6a4c1c', '#a8822e', '#e0be66', '#2a1c0a'], ['#26242c', '#403d4a', '#6a6678', '#100e14'], ['#3e2c14', '#6e5220', '#a07c34', '#160e06']];   // [shade, body, highlight, dark]
export function gearSprite(R, n, style = 0) {
  const key = R + '_' + n + '_' + style, hit = GEAR_CACHE.get(key); if (hit) return hit;
  const S = Math.ceil(R * 2 + 6), c = canvasOf(S, S), g = c.getContext('2d'), mid = S / 2, pal = GEAR_PAL[style % 3], TAU = Math.PI * 2;
  const root = R - Math.max(4, R * 0.13), hw = Math.PI / n;
  g.beginPath();
  for (let k = 0; k < n; k++) {
    const a = k * TAU / n, pts = [[a - hw * 0.9, root], [a - hw * 0.4, R], [a + hw * 0.4, R], [a + hw * 0.9, root]];
    for (const [aa, rr] of pts) { const x = mid + Math.cos(aa) * rr, y = mid + Math.sin(aa) * rr; if (k === 0 && aa === pts[0][0]) g.moveTo(x, y); else g.lineTo(x, y); }
  }
  g.closePath();
  const gr = g.createRadialGradient(mid - R * 0.3, mid - R * 0.3, R * 0.1, mid, mid, R); gr.addColorStop(0, pal[2]); gr.addColorStop(0.45, pal[1]); gr.addColorStop(1, pal[0]);
  g.fillStyle = gr; g.fill(); g.lineWidth = 1; g.strokeStyle = pal[3]; g.stroke();
  const spokes = R > 40 ? 6 : R > 16 ? 5 : 0;
  if (spokes) {                                                                                                     // see-through windows between the spokes
    g.save(); g.globalCompositeOperation = 'destination-out'; const rin = R * 0.3, rout = root - Math.max(4, R * 0.16), sw = Math.max(0.12, 3 / R);
    for (let i = 0; i < spokes; i++) { const a0 = i * TAU / spokes + sw + 0.2, a1 = (i + 1) * TAU / spokes - sw + 0.2; g.beginPath(); g.arc(mid, mid, rout, a0, a1); g.arc(mid, mid, rin, a1, a0, true); g.closePath(); g.fill(); }
    g.restore();
  }
  g.fillStyle = pal[3]; g.beginPath(); g.arc(mid, mid, Math.max(2, R * 0.12), 0, TAU); g.fill();                    // the axle
  g.fillStyle = pal[2]; g.beginPath(); g.arc(mid - 0.5, mid - 0.5, Math.max(1, R * 0.07), 0, TAU); g.fill();
  g.strokeStyle = 'rgba(255,240,190,0.35)'; g.beginPath(); g.arc(mid, mid, root - 1, Math.PI * 1.1, Math.PI * 1.55); g.stroke();      // a glint along the rim
  GEAR_CACHE.set(key, c); return c;
}
// the background of the Clockwork Dungeon: gears behind gears, from ones barely half a hero tall to ones the size of the room, each layer turning at its own pace and sliding by at its own depth
const GEAR_LAYERS = [
  { par: 0.1, style: 2, dim: 0.5, n: 4, r: [110, 200], strip: 1500 },          // massive: the works of the whole dungeon
  { par: 0.22, style: 1, dim: 0.62, n: 6, r: [60, 110], strip: 1500 },
  { par: 0.38, style: 2, dim: 0.78, n: 8, r: [28, 56], strip: 1400 },
  { par: 0.6, style: 0, dim: 0.95, n: 10, r: [9, 26], strip: 1300 },           // the smallest are half the hero's height across
];
function drawGears(g, room, camX, camY, t) {
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#171008'); bg.addColorStop(1, '#0a0705'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const seed = (room.w * 7 + (room.id ? room.id.charCodeAt(0) * 3 + room.id.charCodeAt(room.id.length - 1) : 0));
  GEAR_LAYERS.forEach((L, li) => {
    for (let i = 0; i < L.n; i++) {
      const hs = k => hash1(seed + li * 101.3 + i * 17.7 + k * 3.9), R = Math.round(L.r[0] + (L.r[1] - L.r[0]) * hs(1)), n = Math.max(8, Math.round(R / 3.4)), spin = (i % 2 ? 1 : -1) * 0.55 / R;
      const wx = hs(2) * L.strip, wy = (hs(3) * 1.15 - 0.1) * Math.max(H, room.ph * L.par + H * 0.9), sy = wy - camY * L.par, ang = hs(4) * 6.28 + spin * t;
      const spr = gearSprite(R, n, L.style); let sx = (((wx - camX * L.par) % L.strip) + L.strip) % L.strip;
      for (const ox of [-L.strip, 0, L.strip]) {
        const x = sx + ox; if (x < -R - 6 || x > W + R + 6 || sy < -R - 6 || sy > H + R + 6) continue;
        g.save(); g.globalAlpha = L.dim; g.translate(Math.round(x), Math.round(sy)); g.rotate(ang); g.drawImage(spr, -spr.width / 2, -spr.height / 2); g.restore();
      }
    }
  });
  g.fillStyle = 'rgba(8,5,2,0.28)'; g.fillRect(0, 0, W, H);
  const fl = g.createLinearGradient(0, H * 0.6, 0, H); fl.addColorStop(0, 'rgba(0,0,0,0)'); fl.addColorStop(1, 'rgba(0,0,0,0.45)'); g.fillStyle = fl; g.fillRect(0, H * 0.6, W, H * 0.4);
}

// ---------------------------------------------------------------- the Cistern: a flooded waterworks
// Great stone vaults and arches in teal darkness, shafts of pale light from grilles far above, a thin white veil of falling water here and there, and a cold shimmer low down where the
// flood laps the pillars.  Everything slides by at its own depth.
function drawCistern(g, room, camX, camY, t) {
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#05100f'); bg.addColorStop(0.7, '#0b1c20'); bg.addColorStop(1, '#10282c'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const seed = room.w * 5 + (room.id ? room.id.charCodeAt(0) * 7 + room.id.charCodeAt(room.id.length - 1) : 0);
  const floorY = room.horizon - camY * 0.5;
  // far arches
  for (let layer = 0; layer < 2; layer++) {
    const par = 0.18 + layer * 0.22, span = 120 + layer * 56, col = layer ? '#0c1c20' : '#081416', hi = layer ? 'rgba(120,190,200,0.10)' : 'rgba(120,190,200,0.05)';
    const off = -(((camX * par) % span) + span) % span, base = floorY + (layer ? 8 : -6), top = base - (layer ? 150 : 120);
    for (let x = off - span; x < W + span; x += span) {
      const k = Math.round((x + camX * par) / span), px = x + span / 2;
      g.fillStyle = col; g.fillRect(px - 9, top + 28, 18, base - top);                                              // a pillar
      g.beginPath(); g.moveTo(px - 9, top + 30); g.quadraticCurveTo(px - span / 2, top - 16, px - span + 9, top + 30); g.lineTo(px - span + 9, top - 4); g.lineTo(px - 9, top - 4); g.closePath(); g.fill();          // the arch springing to the left
      g.fillStyle = hi; g.fillRect(px - 9, top + 28, 2, base - top);
      if (hash1(seed + k * 3.1 + layer) < 0.4) { const wx = px - span / 2, wh = 70 + hash1(seed + k) * 60; g.fillStyle = 'rgba(150,215,225,0.07)'; g.fillRect(wx - 5, top + 18, 10, base - top); g.fillStyle = 'rgba(190,235,240,0.10)'; for (let yy = 0; yy < wh; yy += 5) g.fillRect(wx - 3 + ((yy + t * 2) % 6 < 3 ? 0 : 5), top + 18 + ((yy + t * 3) % (base - top)), 1, 4); }          // a thin fall of water down the back wall
    }
  }
  // shafts of light from the grilles above
  g.save(); g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) { const x = ((hash1(seed + i * 9.7) * 900 - camX * 0.3) % 600 + 600) % 600 - 100, w = 20 + hash1(seed + i) * 26, a = 0.04 + 0.025 * Math.sin(t * 0.02 + i * 2); g.fillStyle = 'rgba(170,230,235,' + a.toFixed(3) + ')'; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + w, 0); g.lineTo(x + w + 70, H); g.lineTo(x + 30, H); g.closePath(); g.fill(); }
  g.restore();
  // the flood's cold shimmer along the foot of the walls
  const shy = Math.min(H - 6, floorY + 2), sg = g.createLinearGradient(0, shy - 30, 0, shy + 8); sg.addColorStop(0, 'rgba(60,140,160,0)'); sg.addColorStop(1, 'rgba(60,140,160,0.22)'); g.fillStyle = sg; g.fillRect(0, shy - 30, W, 38);
  g.fillStyle = 'rgba(190,235,240,0.18)'; for (let i = 0; i < 14; i++) { const x = (((i * 61 + t * (0.3 + (i % 3) * 0.15)) % (W + 40)) - 20); g.fillRect(x | 0, (shy - 3 - (i % 4) * 4) | 0, 6 + (i % 3) * 4, 1); }
  g.fillStyle = 'rgba(0,6,8,0.3)'; g.fillRect(0, 0, W, H);
}

// CHARLES BRIDGE, seen from high up and nearly end-on: it leaves the Old Town's bridge tower on the far bank and comes toward the keep, a little aslant, growing as it comes, until the near hills hide its
// end.  Its moonlit roadway is on top, one flank shows beneath it with its round arches and cutwaters, and the saints stand along both sides.  (x: where the near end is; ry: the far bank)
function charlesBridge(g, x, ry, t) {
  const far = { x: x + 84, y: ry + 1 }, near = { x: x + 10, y: ry + 44 };
  const at = u => { const s = u * 0.55 + u * u * 0.45; return { x: far.x + (near.x - far.x) * s, y: far.y + (near.y - far.y) * s, w: 2 + 7 * s, h: 3 + 9 * s, k: 0.3 + 0.7 * s }; };          // (u: 0 at the far end .. 1; farther things smaller and closer together)
  const poly = (pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py))); g.closePath(); g.fill(); };
  const line = (pts, col, lw) => { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); pts.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py))); g.stroke(); };
  const U = Array.from({ length: 25 }, (_, i) => i / 24).map(at), SPANS = 7;
  // its shadow on the water, then the flank under the downstream side
  poly([...U.map(p => [p.x + p.w, p.y + p.h]), ...U.slice().reverse().map(p => [p.x + p.w + 5 * p.k, p.y + p.h + 6 * p.k])], 'rgba(10,18,36,0.45)');
  poly([...U.map(p => [p.x + p.w, p.y]), ...U.slice().reverse().map(p => [p.x + p.w, p.y + p.h])], '#232c46');
  for (let i = 0; i < SPANS; i++) {
    const a = at((i + 0.14) / SPANS), m = at((i + 0.5) / SPANS), b = at((i + 0.86) / SPANS);
    g.fillStyle = '#4c6896'; g.beginPath(); g.moveTo(a.x + a.w, a.y + a.h); g.quadraticCurveTo(m.x + m.w, m.y - m.h * 0.35, b.x + b.w, b.y + b.h); g.closePath(); g.fill();          // an arch, the water seen through it
    g.strokeStyle = '#8f9cc0'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(a.x + a.w, a.y + a.h); g.quadraticCurveTo(m.x + m.w, m.y - m.h * 0.35, b.x + b.w, b.y + b.h); g.stroke();
  }
  for (let i = 1; i < SPANS; i++) { const p = at(i / SPANS), X = p.x + p.w, Y = p.y + p.h; poly([[X - 1, Y - p.h * 0.55], [X + 4.5 * p.k, Y], [X - 1, Y + 1.5 * p.k]], '#151d31'); line([[X - 1, Y - p.h * 0.55], [X + 4.5 * p.k, Y]], '#6d7a9e', 0.6); }          // the cutwaters
  // the roadway and its two low walls
  poly([...U.map(p => [p.x - p.w, p.y]), ...U.slice().reverse().map(p => [p.x + p.w, p.y])], '#7a84a6');
  poly([...U.map(p => [p.x - p.w * 0.35, p.y]), ...U.slice().reverse().map(p => [p.x + p.w * 0.35, p.y])], '#8b95b6');
  for (const side of [-1, 1]) { const top = U.map(p => [p.x + side * p.w, p.y - 2.4 * p.k]); poly([...top, ...U.slice().reverse().map(p => [p.x + side * p.w, p.y])], '#2c3552'); line(top, '#aab4d4', 0.8); }
  // the saints along both walls, and a lamp here and there
  for (let i = 1; i < SPANS * 2; i += 2) for (const side of [-1, 1]) { const p = at(i / (SPANS * 2) + (side > 0 ? 0.03 : -0.02)), X = Math.round(p.x + side * p.w), H0 = Math.round(2 + 6 * p.k), top = Math.round(p.y - 2.4 * p.k) - H0, wd = p.k > 0.6 ? 2 : 1; g.fillStyle = '#121a2e'; g.fillRect(X - (wd >> 1), top, wd, H0); g.fillRect(X - 1, top + 1, 3, 1); g.fillStyle = '#7f8bb0'; g.fillRect(X - (wd >> 1), top, 1, 1); }
  for (const u of [0.3, 0.64]) { const p = at(u), f = 0.75 + 0.25 * Math.sin(t * 0.11 + u * 30); g.fillStyle = 'rgba(255,170,70,' + (0.28 * f).toFixed(3) + ')'; g.fillRect(Math.round(p.x - p.w) - 2, Math.round(p.y - 6 * p.k) - 2, 5, 5); g.fillStyle = 'rgba(255,220,140,' + (0.95 * f).toFixed(3) + ')'; g.fillRect(Math.round(p.x - p.w), Math.round(p.y - 6 * p.k), 1, 1); }
  bridgeTower(g, Math.round(far.x), Math.round(far.y) + 1);
}
// THE BRIDGE TOWER at the far end, its gate open onto the roadway.  It is built in the colours of the town behind it (town_mid as the view tints it): warm brick and tan on the face the light catches, wine and
// violet in its shadow, slate-violet roofs.  (fx: its middle; fy: its foot)
const TOWN = { tan: '#71505a', warm: '#65404e', brick: '#5a3246', wine: '#42234a', violet: '#301e51', deep: '#231e51', slate: '#262157', slateLit: '#3c2f60' };
const TOWER_SIZE = 0.65;          // (it is painted a pixel to a unit, 20 x 42, and set down this much smaller)
let TOWER = null;
function bridgeTower(g, fx, fy) {
  if (!TOWER) { TOWER = canvasOf(20, 42); paintBridgeTower(TOWER.getContext('2d'), 10, 41); }
  const s = TOWER_SIZE, sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false; g.drawImage(TOWER, fx - 10 * s, fy - 41 * s, 20 * s, 42 * s); g.imageSmoothingEnabled = sm;
}
function paintBridgeTower(g, fx, fy) {
  const box = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(fx + x, fy + y, w, h); };
  // the shaft: the lit face, and the side in shadow
  box(-7, -23, 9, 23, TOWN.warm); box(2, -23, 5, 23, TOWN.wine); box(6, -23, 1, 23, TOWN.violet); box(-7, -23, 1, 23, TOWN.tan);
  for (let y = -20, k = 0; y < -1; y += 3, k++) { for (let x = -6 + (k % 2) * 2; x < 1; x += 4) box(x, y, 2, 1, k % 3 ? TOWN.tan : TOWN.brick); box(3 + (k % 2), y + 1, 2, 1, TOWN.violet); }          // (its courses of stone)
  box(-8, -12, 10, 1, '#8a6468'); box(2, -12, 6, 1, TOWN.brick); box(-7, -11, 14, 1, TOWN.violet);          // the string course over the gate
  // the gallery windows, two of them lit
  for (const [x, lit] of [[-5, true], [-2, false], [3, true]]) { box(x, -19, 2, 4, TOWN.deep); box(x, -20, 1, 1, TOWN.deep); if (lit) box(x, -18, 1, 2, '#e0a064'); }
  // the gate, ringed with dressed stone
  box(-5, -8, 8, 8, '#8a6468'); box(-4, -9, 6, 1, '#8a6468'); box(-4, -7, 6, 7, '#150f33'); box(-3, -8, 4, 1, '#150f33');
  // the cornice, the steep roof and its finial, and the little spires at the corners
  box(-8, -24, 16, 1, '#8a6468'); box(-8, -23, 16, 1, TOWN.violet);
  for (let i = 0; i < 12; i++) { const half = Math.max(1, Math.round(7 * (1 - i / 12))); box(-half, -25 - i, half + 1, 1, TOWN.slateLit); box(1, -25 - i, half - 1, 1, TOWN.slate); if (i % 3 === 2) box(-half, -25 - i, half * 2, 1, TOWN.slate); box(-half, -25 - i, 1, 1, '#80607e'); box(half, -25 - i, 1, 1, '#100c2c'); }          // (rows of slates; its edges - one catching the light, one dark - keep its outline against the roofs behind)
  box(0, -39, 1, 3, TOWN.deep); box(0, -40, 1, 1, '#d8a860');
  for (const [x, face] of [[-9, TOWN.tan], [7, TOWN.wine]]) { box(x, -29, 2, 8, face); box(x, -22, 2, 1, TOWN.violet); box(x, -31, 2, 2, TOWN.slateLit); box(x, -33, 1, 2, TOWN.slateLit); box(x, -31, 1, 2, '#80607e'); box(x, -34, 1, 1, '#d8a860'); }
  box(-4, -29, 2, 2, TOWN.deep); box(-4, -30, 2, 1, TOWN.slateLit);          // (a dormer in the roof)
}

// THE VIEW FROM THE PARAPETS: a storm sky and its moon, far peaks, and under the keep the lands he came through - Prague alight on the river with its bridge, the graveyard, the mire.  Layers of the game's own pictures, tinted to
// the night, drawn small and slow-scrolling so that they lie far below; the river, the bridge, the fires and the mist are drawn here.  The horizon stands high: this is a view DOWN.
let VISTA = null;
const vistaArt = () => VISTA || (VISTA = { peaks: tinted(IMG.cemetery_mountains, [1.1, 1.5, 1.85]), town: tinted(IMG.town_mid, [0.62, 0.66, 0.95]), graves: tinted(IMG.cemetery_graveyard, [1.3, 1.6, 1.9]), mire: tinted(IMG.swamp_trees, [0.75, 1.15, 1.0]) });
// (room.aloft - the Pinnacle, on top of the High Tower: a taller sky with a greater moon, and as he climbs the land sinks away below him (up: 0 at the foot of the room .. 1 at its top), the roofs of the castle drop
// out of sight and a bank of cloud passes UNDER him: aloft.js.  `up` only ever MOVES things: nothing grows, shrinks or brightens with it, or the whole view pulses each time he jumps.  Cloud drifts across him too: skyclouds.js)
function drawVista(g, room, camX, camY, t) {
  const aloft = !!room.aloft, up = aloft ? Math.max(0, Math.min(1, 1 - camY / Math.max(1, room.ph - H))) : 0;
  const A = vistaArt(), hz = aloft ? Math.round(110 + 64 * up) : Math.round(104 - camY * 0.4), wrap = (v, n) => ((v % n) + n) % n;
  if (aloft) { drawAloftSky(g, camX, t); drawClouds(g, 'storm', camX, hz - 90, t, 0.55, 2); }
  else {
    g.fillStyle = '#0b1020'; g.fillRect(0, 0, W, H);
    layerScaled(g, IMG.moon_sky, 0.5, camX * 0.012 + 40, hz - 150);
    drawClouds(g, 'storm', camX, hz - 92, t);
  }
  layerScaled(g, A.peaks, 0.45, camX * 0.035, hz - 36);
  const land = g.createLinearGradient(0, hz + 8, 0, H); land.addColorStop(0, '#34405e'); land.addColorStop(0.45, '#233248'); land.addColorStop(1, '#162230'); g.fillStyle = land; g.fillRect(0, hz + 12, W, H - hz - 12);
  // Prague, small on its bank - and still alight, once the Warden's torches have been thrown
  layerScaled(g, A.town, 0.25, camX * 0.07, hz - 24);
  const fires = !room.flags || room.flags.village_fire;
  g.save(); g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 26; i++) {
    const x = wrap(hash1(i * 7.31) * 640 - camX * 0.07, 640) - 60, y = hz + 12 + hash1(i * 3.17) * 24; if (x < -8 || x > W + 8) continue;
    if (fires && i % 2 === 0) { const f = 0.7 + 0.3 * Math.sin(t * 0.17 + i * 2.1) * Math.sin(t * 0.07 + i), big = i % 6 === 0 ? 2 : 1;
      g.fillStyle = 'rgba(255,100,20,' + (0.2 * f).toFixed(3) + ')'; g.fillRect(Math.round(x) - 5 * big, Math.round(y) - 4 * big, 11 * big, 8 * big); g.fillStyle = 'rgba(255,140,40,' + (0.7 * f).toFixed(3) + ')'; g.fillRect(Math.round(x) - big, Math.round(y - 2 * big * f), 2 * big + 1, 2 * big + 1); g.fillStyle = 'rgba(255,225,140,' + (0.95 * f).toFixed(3) + ')'; g.fillRect(Math.round(x), Math.round(y - 3 * big * f), big, 2 * big); }
    else { g.fillStyle = 'rgba(255,200,120,0.5)'; g.fillRect(Math.round(x), Math.round(y), 1, 1); }          // (a lit window)
  }
  g.restore();
  // the Vltava, broad below, with the moon on it
  const ry = Math.round(hz + 34), water = g.createLinearGradient(0, ry, 0, ry + 36); water.addColorStop(0, '#5877a8'); water.addColorStop(1, '#314a75'); g.fillStyle = water;
  for (let x = 0; x < W; x += 4) { const w = x + camX * 0.1, top = Math.round(ry + Math.sin(w * 0.021) * 2); g.fillRect(x, top, 4, ry + 38 - top); }
  g.fillStyle = 'rgba(170,200,235,0.55)'; for (let i = 0; i < 34; i++) { const x = wrap(hash1(i * 5.7) * 520 - camX * 0.1 + t * 0.03, 520) - 60, d = hash1(i * 9.1); if (Math.sin(t * 0.04 + i * 1.9) > 0.1) g.fillRect(Math.round(x), Math.round(ry + 3 + d * 28), 2 + Math.round(d * 3), 1); }
  const bx = wrap(150 - camX * 0.1, 640) - 130;
  charlesBridge(g, bx, ry, t);
  // the graveyard on its hills, and the mire nearer in
  layerScaled(g, A.graves, 0.4, camX * 0.15, hz + 60);
  for (let i = -1; i < 5; i++) {          // (the mire: clumps of its great gnarled trees, small and far below, with the water between)
    const span = 150, x = i * span + 40 - wrap(camX * 0.24, span), n = Math.round((x + camX * 0.24) / span), sc = 0.24 + 0.08 * hash1(n * 3.3), w = A.mire.width * sc, h = A.mire.height * sc;
    if (hash1(n * 7.7) < 0.75) g.drawImage(A.mire, Math.round(x + hash1(n) * 40), Math.round((aloft ? hz + 112 : H + 6) - h), Math.round(w), Math.round(h));
  }
  // the depth of air between: mist lying in the valleys, thickest at the foot
  for (const [y, a] of [[hz + 6, 0.2], [hz + 40, 0.12], [hz + 66, 0.14]]) { const m = g.createLinearGradient(0, y - 10, 0, y + 16); m.addColorStop(0, 'rgba(110,130,175,0)'); m.addColorStop(0.5, 'rgba(110,130,175,' + a + ')'); m.addColorStop(1, 'rgba(110,130,175,0)'); g.fillStyle = m; g.fillRect(0, y - 10, W, 26); }
  const deep = g.createLinearGradient(0, H - 40, 0, H); deep.addColorStop(0, 'rgba(4,6,12,0)'); deep.addColorStop(1, 'rgba(4,6,12,0.75)'); g.fillStyle = deep; g.fillRect(0, H - 40, W, 40);
  if (aloft) {
    drawRoofs(g, camX, H - 104 + 170 * up);          // (the castle itself, right under the tower)
    drawClouds(g, 'moon', camX * 3, hz + 14, t * 2.4, 0.6, 1); drawClouds(g, 'storm', camX * 5 + 300, H - 58, t * 3.6, 0.4, 1);          // (cloud drifting past BELOW him)
  }
}

// (a cave that turns to ice lower down - def.iceFrom, the Hoarfrost Plunge: the ice cave is painted over the rock, thinning out upward over the same rows as the tiles)
let FREEZE = null;
function drawFreezing(g, room, camX, camY, t) {
  const y0 = room.iceFrom * T - camY, y1 = (room.iceFrom + room.iceSpan) * T - camY; if (y0 >= H) return;
  if (!FREEZE) FREEZE = canvasOf(W, H);
  const q = FREEZE.getContext('2d'); q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, W, H); drawIceCave(q, room, camX, camY, t);
  const fade = q.createLinearGradient(0, y0, 0, y1); fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, 'rgba(0,0,0,1)');
  q.globalCompositeOperation = 'destination-in'; q.fillStyle = fade; q.fillRect(0, 0, W, H); q.globalCompositeOperation = 'source-over';
  const sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false; g.drawImage(FREEZE, 0, 0, W, H); g.imageSmoothingEnabled = sm;
}

// A CAVE (Letosnik Abyss): dark rock walls in layers of wavy strata, stalactites hanging from the ledges and stalagmites rising from them, a few flecks of mineral glittering far off, a drip now and then, and a low haze
// over the floor.  Everything is laid out in world coordinates and scrolls at its own pace, so the shaft keeps going whichever way the hero falls.
function drawCave(g, room, camX, camY, t) {
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#100c09'); bg.addColorStop(0.5, '#1a130d'); bg.addColorStop(1, '#271b11'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const seed = room.w * 3 + 11, floorY = room.horizon - camY * 0.5;
  for (let layer = 0; layer < 3; layer++) {
    const par = 0.14 + layer * 0.14, step = 58 + layer * 26, col = ['#17120e', '#211a13', '#2d231a'][layer], lip = ['rgba(170,140,105,0.07)', 'rgba(170,140,105,0.11)', 'rgba(190,155,115,0.16)'][layer];
    const i0 = Math.floor((camY * par - step) / step), i1 = Math.ceil((camY * par + H + step) / step);
    for (let i = i0; i <= i1; i++) {                                                                                  // a band of strata: a wavy edge on top, and the rock below it
      const wy = i * step + hash1(seed + i * 3.7 + layer) * 20 - camY * par, thick = 16 + hash1(seed + i * 1.9 + layer * 7) * 26;
      if (wy > H + 40 || wy + thick < -40) continue;
      g.fillStyle = col; g.beginPath(); g.moveTo(0, wy + thick); for (let x = 0; x <= W + 24; x += 24) g.lineTo(x, wy + Math.sin((x + camX * par) * 0.021 + i * 1.7 + layer) * 6 + Math.sin((x + camX * par) * 0.057 + i) * 2.5); g.lineTo(W, wy + thick); g.closePath(); g.fill();
      g.fillStyle = lip; for (let x = 0; x < W; x += 24) g.fillRect(x, (wy + Math.sin((x + camX * par) * 0.021 + i * 1.7 + layer) * 6) | 0, 24, 1);
      for (let k = 0; k < 9; k++) {                                                                                   // stalactites hang from the underside of the band, stalagmites stand on the next one
        const wx = ((hash1(seed + i * 5.3 + k * 2.1 + layer * 9) * (W + 200) - camX * par) % (W + 200) + (W + 200)) % (W + 200) - 100, len = 8 + hash1(seed + k * 4.4 + i) * 26 * (1 + layer * 0.35), w = 3 + hash1(seed + k * 1.3 + i * 2.2) * 5;
        if (hash1(seed + i * 7.7 + k * 3.3) < 0.45) { g.fillStyle = col; g.beginPath(); g.moveTo(wx - w, wy + thick - 1); g.lineTo(wx + w, wy + thick - 1); g.lineTo(wx + 0.5, wy + thick + len); g.closePath(); g.fill(); }
        else if (hash1(seed + i * 2.2 + k * 8.8) < 0.35) { g.fillStyle = col; g.beginPath(); g.moveTo(wx - w, wy + 1); g.lineTo(wx + w, wy + 1); g.lineTo(wx + 0.5, wy - len * 0.8); g.closePath(); g.fill(); }
      }
    }
  }
  g.save(); g.globalCompositeOperation = 'lighter';                                                                    // minerals glittering in the far rock
  for (let i = 0; i < 46; i++) { const sx = ((hash1(seed + i * 6.1) * 1100 - camX * 0.3) % 1100 + 1100) % 1100 - 350, sy = (hash1(seed + i * 3.3 + 40) * 1700 - camY * 0.3) % 1700, y = sy < 0 ? sy + 1700 : sy, tw = 0.25 + 0.75 * Math.abs(Math.sin(t * 0.025 + i * 2.3));
    if (sx < -2 || sx > W + 2 || y < -2 || y > H + 2) continue; g.fillStyle = (i % 3 ? 'rgba(110,210,190,' : 'rgba(235,185,110,') + (0.10 + 0.32 * tw).toFixed(3) + ')'; g.fillRect(sx | 0, y | 0, 1 + (i % 4 === 0), 1); }
  g.restore();
  g.fillStyle = 'rgba(210,200,185,0.20)'; for (let i = 0; i < 6; i++) { const dx = ((hash1(seed + i * 8.2) * 700 - camX * 0.45) % 700 + 700) % 700 - 100, dy = (t * (1.2 + (i % 3) * 0.5) + hash1(seed + i * 2.2) * 600) % 700 - 100; if (dx > 0 && dx < W) g.fillRect(dx | 0, dy | 0, 1, 3); }          // a drip falls
  const hy = Math.min(H - 4, floorY + 2), hg = g.createLinearGradient(0, hy - 38, 0, hy + 6); hg.addColorStop(0, 'rgba(120,100,80,0)'); hg.addColorStop(1, 'rgba(120,100,80,0.18)'); g.fillStyle = hg; g.fillRect(0, hy - 38, W, 44);          // the haze at the foot of the walls
  g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(0, 0, W, H);
}

// ---------------------------------------------------------------- the disco room
// Skeletons dance in the background on a floor that runs back into the dark: three rows, small and dim far away, big and bright up close.  Coloured beams sweep from the ceiling.  When the
// hero reaches the middle of the floor (see Game.discoStop) the music dies, every skeleton stops and turns to look at them, and all the beams swing round to find them.  Once the party is
// over (flag disco_done) the room is dark and empty.
const BPM_FRAMES = 30.5;                                                                                    // one beat of a 118 bpm song, in frames
export function discoBeams(room, t) {
  const st = room.discoState || { mode: 'party' }, out = [];
  if (st.mode === 'gone') return out;
  if (st.mode === 'stopped') { const hx = room.playerX || room.pw / 2; for (const f of [0.3, 0.5, 0.7]) out.push({ fx: room.pw * f, tx: hx, hue: 0, white: true }); return out; }
  for (let i = 0; i < 5; i++) { const fx = room.pw * (0.1 + 0.2 * i); out.push({ fx, tx: fx + Math.sin(t * 0.025 + i * 1.7) * 90 + Math.sin(t * 0.011 + i) * 40, hue: (t * 1.2 + i * 70) % 360 }); }
  return out;
}
function discoCrowd(room) {
  if (room._crowd) return room._crowd;
  const rows = [{ y: -26, sc: 0.5, n: 15, dim: 0.55 }, { y: -13, sc: 0.75, n: 11, dim: 0.8 }, { y: -2, sc: 1.0, n: 8, dim: 1 }], out = [];          // y: how far up the screen (behind the floor line) the row stands
  rows.forEach((rw, ri) => { for (let i = 0; i < rw.n; i++) out.push({ x: (i + 0.5 + (hash1(ri * 9.1 + i * 3.3 + room.w) - 0.5) * 0.7) * room.pw / rw.n, row: ri, y: rw.y, sc: rw.sc, dim: rw.dim, green: hash1(i * 5.7 + ri * 11.9) < 0.4, ph: hash1(i * 2.3 + ri * 17.7), move: Math.floor(hash1(i * 7.1 + ri * 3.1) * 3) }); });
  return room._crowd = out;
}
function drawDisco(g, room, camX, camY, t) {
  const st = room.discoState || { mode: 'party' }, mode = st.mode, gone = mode === 'gone', stopped = mode === 'stopped', floorY = room.horizon - camY, ceilY = 32 - camY, pw = room.pw;
  const wall = g.createLinearGradient(0, 0, 0, H); wall.addColorStop(0, '#120a1c'); wall.addColorStop(1, '#241236'); g.fillStyle = wall; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(255,255,255,0.025)'; for (let x = -((camX | 0) % 48); x < W; x += 48) g.fillRect(x, 0, 2, H);                       // wall panels
  const bt = (stopped ? st.t0 : t) / BPM_FRAMES;                                                                  // (time stands still for the dancers once the music stops)
  // the dance floor runs back from the floor line: a chequered band, each square pulsing in colour with the beat
  const depth = 30, fy = floorY - depth; g.fillStyle = gone ? '#1a1224' : '#1c1028'; g.fillRect(0, fy, W, depth + 2);
  if (!gone) for (let row = 0; row < 3; row++) {
    const y0 = fy + row * 10, sq = 12 + row * 4, ox = -(((camX * (0.9 + row * 0.05)) | 0) % (sq * 2));
    for (let x = ox - sq * 2; x < W + sq; x += sq) {
      const k = Math.round((x + camX * (0.9 + row * 0.05)) / sq), on = (k + row) & 1; if (!on) continue;
      const hue = (k * 47 + row * 90 + bt * 40) % 360, a = stopped ? 0.07 : 0.16 + 0.12 * Math.sin(bt * Math.PI * 2 + k + row);
      g.fillStyle = `hsla(${hue},80%,55%,${a})`; g.fillRect(x, y0, sq, 10);
    }
  }
  // the dancers, back row first
  if (!gone) for (const d of discoCrowd(room)) {
    const x = d.x - camX; if (x < -30 || x > W + 30) continue;
    const beat = bt + d.ph * 4, hop = stopped ? 0 : Math.abs(Math.sin(beat * Math.PI)) * (d.move === 1 ? 7 : 3) * d.sc;
    const flip = stopped ? ((room.playerX || pw / 2) >= d.x ? 1 : -1) : (Math.floor(beat / 2) % 2 ? 1 : -1) * (d.move === 2 ? Math.sign(Math.sin(bt * 0.7 + d.ph * 9) || 1) : 1);
    const f = stopped ? 0 : Math.floor((bt * 4 + d.ph * 8) % 8);
    g.save(); g.globalAlpha = 0.35 + 0.65 * d.dim * (stopped ? 0.75 : 1);
    drawSheet(g, d.green ? 'skeleton_g' : 'skeleton_w', f, x, floorY + d.y - hop, { dir: flip, scale: d.sc * 1.1, rot: stopped ? 0 : Math.sin(beat * Math.PI) * 0.1 });
    g.restore();
  }
  // the ceiling rail, the mirror ball, the beams
  g.fillStyle = '#0c0614'; g.fillRect(0, ceilY - 4, W, 6);
  const bx = pw / 2 - camX, by = ceilY + 26 + (gone ? 0 : Math.sin(t * 0.04) * 1.2);
  g.fillStyle = '#2a2236'; g.fillRect(bx - 1, ceilY, 2, by - ceilY - 12);
  g.fillStyle = gone ? '#3a3448' : '#aab4c8'; g.beginPath(); g.arc(bx, by, 12, 0, Math.PI * 2); g.fill();
  if (!gone) {
    g.fillStyle = 'rgba(255,255,255,0.8)'; for (let i = 0; i < 9; i++) { const a = t * 0.04 + i * 0.7, px = bx + Math.cos(a) * 10 * Math.sin(i * 1.3), py = by + Math.sin(i * 2.1 + t * 0.03) * 9; g.fillRect(px | 0, py | 0, 2, 2); }
    g.save(); g.globalCompositeOperation = 'lighter';
    for (const b of discoBeams(room, t)) {
      const fx = b.fx - camX, tx = b.tx - camX, col = b.white ? '255,255,255' : null, c = col || (() => { const h = b.hue / 60, c1 = Math.floor(h) % 6, f2 = h - Math.floor(h), q = Math.round(255 * (1 - f2)), u = Math.round(255 * f2); return [[255, u, 0], [q, 255, 0], [0, 255, u], [0, q, 255], [u, 0, 255], [255, 0, q]][c1].join(','); })();
      const gr = g.createLinearGradient(fx, ceilY, tx, floorY); gr.addColorStop(0, `rgba(${c},${stopped ? 0.34 : 0.3})`); gr.addColorStop(1, `rgba(${c},0.04)`);
      g.fillStyle = gr; g.beginPath(); g.moveTo(fx - 3, ceilY); g.lineTo(fx + 3, ceilY); g.lineTo(tx + 26, floorY); g.lineTo(tx - 26, floorY); g.closePath(); g.fill();
      g.fillStyle = `rgba(${c},0.22)`; g.beginPath(); g.ellipse(tx, floorY + 1, 28, 5, 0, 0, Math.PI * 2); g.fill();           // the pool of light where it lands
    }
    if (!stopped) for (let i = 0; i < 16; i++) {                                                                      // the ball's sparkles, wheeling round the walls
      const a = t * 0.012 + i * 0.39, px = bx + Math.cos(a * 2 + i) * (60 + (i % 5) * 38), py = ceilY + 20 + ((Math.sin(a * 3 + i * 1.7) + 1) * 0.5) * (floorY - ceilY - 30);
      g.fillStyle = `hsla(${(t * 3 + i * 40) % 360},90%,70%,0.55)`; g.fillRect(px | 0, py | 0, 3, 3);
    }
    g.restore();
  }
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 0, W, H);
}

// THE BALLROOM (def.ballroom): a wall of plum-coloured stone in bays a pilaster apart, and storey above storey of tall arched windows with red velvet drawn back from them, gilded mouldings between the storeys, and dark
// panelling along the dance floor.  One bay of one storey (BAY x TIER) is painted once and laid over the whole wall; it stands still in the world (no parallax): it is the room's own wall.
const BAY = 160, TIER = 208, WIN = { x: 80, w: 44, top: 44, h: 118 };          // (the glass: its middle in the bay, width, top and height within a storey)
let BALL = null;
function ballTile() {
  if (BALL) return BALL; const c = masonryTile(BAY, TIER, { tones: [['#2b1b31', 5], ['#33203a', 4], ['#241629', 3], ['#3a2438', 1]], mortar: '#170d1d', seed: 77, course: 11, block: 19, vary: 0.07, hi: 'rgba(255,220,255,0.06)', lo: 'rgba(0,0,0,0.28)', pit: 'rgba(0,0,0,0.22)', fleck: 'rgba(255,220,255,0.04)' }), g = c.getContext('2d');
  const rect = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  const arch = (cx, top, hw, bottom, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(cx - hw, bottom); g.lineTo(cx - hw, top + hw); g.quadraticCurveTo(cx - hw, top + 3, cx, top - 5); g.quadraticCurveTo(cx + hw, top + 3, cx + hw, top + hw); g.lineTo(cx + hw, bottom); g.closePath(); g.fill(); };
  const X = WIN.x, T0 = WIN.top, B = T0 + WIN.h, hw = WIN.w / 2;
  arch(X, T0 - 6, hw + 6, B + 3, '#6a5566'); arch(X, T0 - 3, hw + 3, B + 2, '#3a2a3c');
  const sky = g.createLinearGradient(0, T0, 0, B); sky.addColorStop(0, '#16213f'); sky.addColorStop(0.6, '#2c3d68'); sky.addColorStop(1, '#46557f'); arch(X, T0, hw, B, sky);
  for (const [x, y, a] of [[-14, 22, 0.8], [9, 38, 0.5], [-5, 60, 0.35], [15, 74, 0.6], [-17, 88, 0.4]]) rect(X + x, T0 + y, 1, 1, 'rgba(235,240,255,' + a + ')');
  for (const x of [-8, 8]) rect(X + x, T0 + 12, 1, WIN.h - 12, '#1b1220'); rect(X - 1, T0 + 2, 2, WIN.h - 2, '#241829'); for (let y = T0 + 30; y < B; y += 26) rect(X - hw, y, WIN.w, 2, '#1b1220');          // (the leading)
  rect(X - hw - 8, B + 3, WIN.w + 16, 4, '#7a6272'); rect(X - hw - 8, B + 3, WIN.w + 16, 1, '#b59aa6'); rect(X - hw - 6, B + 7, WIN.w + 12, 2, '#170d1d');          // (the sill)
  for (const d of [-1, 1]) {          // the velvet, drawn back and tied
    const out = X + d * (hw + 7), ys = T0 - 6;
    g.fillStyle = '#5e1226'; g.beginPath(); g.moveTo(X + d * 3, ys - 2); g.quadraticCurveTo(X + d * (hw - 6), ys + 30, out - d * 5, ys + 74); g.quadraticCurveTo(out - d * 12, ys + 104, out - d * 8, B + 12); g.lineTo(out + d * 3, B + 12); g.lineTo(out + d * 3, ys - 2); g.closePath(); g.fill();
    for (let k = 0; k < 3; k++) { g.strokeStyle = k === 1 ? '#8c2440' : '#3a0a18'; g.lineWidth = 1; g.beginPath(); g.moveTo(X + d * (8 + k * 8), ys); g.quadraticCurveTo(out - d * (10 - k * 4), ys + 34 + k * 6, out - d * (5 - k * 3), ys + 74); g.stroke(); rect(out - d * (6 - k * 3) - (d > 0 ? 0 : 1), ys + 80, 1, B + 10 - ys - 80, k === 1 ? '#8c2440' : '#3a0a18'); }
    rect(out - (d > 0 ? 8 : 0), ys + 73, 8, 3, '#c9a14a'); rect(out - (d > 0 ? 8 : -6), ys + 76, 2, 7, '#a47c34');
  }
  rect(X - hw - 14, T0 - 12, WIN.w + 28, 3, '#a47c34'); rect(X - hw - 14, T0 - 12, WIN.w + 28, 1, '#e2bc66'); for (let x = X - hw - 10; x < X + hw + 12; x += 7) rect(x, T0 - 9, 3, 2 + ((x * 7) % 3), '#6a1830');          // (the pelmet and its fringe)
  // a pilaster at the bay's edge (half on each side, so the tile joins itself)
  for (const x0 of [-9, BAY - 9]) { rect(x0, 0, 18, TIER, '#4a3650'); rect(x0, 0, 3, TIER, '#6f5874'); rect(x0 + 15, 0, 3, TIER, '#241829'); for (const k of [6, 10]) rect(x0 + k, 22, 1, TIER - 44, '#2c1d33'); rect(x0 - 2, 14, 22, 5, '#b8913f'); rect(x0 - 2, 14, 22, 1, '#ecd08a'); rect(x0, 19, 18, 3, '#6c4c1c'); rect(x0 - 2, TIER - 20, 22, 6, '#7a6272'); rect(x0 - 2, TIER - 20, 22, 1, '#b59aa6'); }
  // the moulding between this storey and the one above
  rect(0, 0, BAY, 9, '#3a2740'); rect(0, 0, BAY, 2, '#9a8096'); rect(0, 7, BAY, 1, '#c9a14a'); rect(0, 9, BAY, 3, 'rgba(0,0,0,0.4)'); for (let x = 3; x < BAY; x += 9) { rect(x, 3, 5, 3, '#8c6a2a'); rect(x + 1, 3, 3, 1, '#e2bc66'); }
  grain(g, BAY, TIER, 9, 0.5);
  return (BALL = c);
}
function drawBallroom(g, room, camX, camY, t) {
  const tile = ballTile(), wx = Math.floor(camX), wy = Math.floor(camY), fy = room.horizon;
  for (let ty = fy - TIER * Math.ceil((fy - wy) / TIER); ty < wy + H; ty += TIER) for (let tx = Math.floor((wx - BAY) / BAY) * BAY; tx < wx + W + BAY; tx += BAY) g.drawImage(tile, tx - wx, ty - wy);
  const f = fy - wy;          // the panelling along the floor
  g.fillStyle = '#2a1712'; g.fillRect(0, f - 34, W, 34); g.fillStyle = '#c9a14a'; g.fillRect(0, f - 35, W, 1); g.fillStyle = '#6a4326'; g.fillRect(0, f - 34, W, 3);
  for (let x = Math.floor(wx / 32) * 32; x < wx + W + 32; x += 32) { g.fillStyle = '#3c241a'; g.fillRect(x - wx + 4, f - 26, 24, 20); g.fillStyle = '#1a0d0a'; g.fillRect(x - wx + 4, f - 7, 24, 1); g.fillStyle = 'rgba(255,220,170,0.14)'; g.fillRect(x - wx + 4, f - 26, 24, 1); }
  const vg = g.createLinearGradient(0, 0, 0, H); vg.addColorStop(0, 'rgba(0,0,0,0.3)'); vg.addColorStop(1, 'rgba(0,0,0,0.08)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
}
// (the moon through those windows: for the shafts of light)
function ballWindows(room, camX, camY) {
  const out = [], wx = Math.floor(camX), wy = Math.floor(camY), fy = room.horizon;
  for (let ty = fy - TIER * Math.ceil((fy - wy) / TIER) - TIER; ty < wy + H; ty += TIER) for (let tx = Math.floor((wx - BAY * 2) / BAY) * BAY; tx < wx + W + BAY; tx += BAY) {
    const x = tx + WIN.x - 14 - wx, y = ty + WIN.top + 18 - wy; if (x > -170 && x < W && y > -150 && y < H) out.push({ x, y, w: 28, h: 84, len: 118, floor: false, color: [140, 160, 255], a: 0.2 });
  }
  return out;
}

// THE WINDOWS THE MOON SHINES THROUGH that are in view, in screen px, for the shafts of light (shafts.js): the lancets in the chapel's and the throne's wall panels, and the narrow lights of a tower.
// (The same arithmetic, and the same order of tests, as the drawing below and in drawInterior.)
export function moonWindows(room, camX, camY) {
  const th = room.theme, out = [];
  if (room.ballroom) return ballWindows(room, camX, camY);
  if (room.disco || room.dark || room.house || ['library', 'ice', 'clockwork', 'parapet', 'cave', 'cistern'].includes(th)) return out;
  if (room.interior) {
    if (th === 'village') return out;          // (the light outside those windows is the town burning)
    const color = (INTERIOR_TINT[th] || INTERIOR_TINT.hall)[3], wx = Math.floor(camX), wy = Math.floor(camY);
    for (let by = Math.floor((wy - 20) / 128) * 128 + 40; by < wy + H + 20; by += 128) {
      const wxx = ((Math.floor(hash1(Math.round(by / 128) * 5.1) * 3) * 53 + 70) % 160);
      for (let bx = Math.floor((wx - 90) / 160) * 160; bx < wx + W + 90; bx += 160) { const x = bx + wxx - wx - 5, y = by - wy + 18; if (x > -80 && x < W && y > -100 && y < H) out.push({ x, y, w: 10, h: 34, len: 96, floor: false, color, a: 0.2 }); }
    }
    return out;
  }
  if (th !== 'chapel' && th !== 'throne') return out;
  const P = PANELS[th], GAP = P.gap === undefined ? 6 : P.gap, total = P.rects.reduce((a, r) => a + r[2] + GAP, 0), off = ((-camX * 0.5) % total + total) % total - total, bottom = room.horizon - camY * 0.5 + 4;
  for (let rep = 0; rep < 4; rep++) {
    let xx = off + rep * total;
    for (const r of P.rects) {
      if (r[0] === 0 && r[2] === 160) {          // (the panel with the window: its glass stands 57 px in and 66 px down)
        const x = Math.round(xx) + 57, y = Math.round(bottom - r[3]) + 66, fall = room.horizon - camY - y;
        if (x > -170 && x < W && fall > 30) out.push({ x, y, w: 28, h: 65, len: Math.min(fall, 200), floor: fall <= 200, color: th === 'throne' ? [235, 130, 165] : [135, 165, 255], a: 0.27 });
      }
      xx += r[2] + GAP;
    }
  }
  return out;
}

export function drawBackground(g, room, camX, camY, t) {
  const th = room.theme;
  if (room.disco) { drawDisco(g, room, camX, camY, t); return; }
  if (room.ballroom) { drawBallroom(g, room, camX, camY, t); return; }
  if (room.charnel) { drawCharnelVault(g, room, camX, camY, t); return; }          // (the vault under the Library, that turns into a crypt: charnelvault.js)
  if (th === 'library') { drawLibrary(g, room, camX, camY, t); return; }          // (towers too: the shelves run up the shaft)
  if (th === 'ice') { drawIceCave(g, room, camX, camY, t); if (room.blackIce) { g.fillStyle = 'rgba(1,2,8,0.72)'; g.fillRect(0, 0, W, H); } return; }          // (the same caverns, all but lost in the dark)
  if (th === 'clockwork') { drawGears(g, room, camX, camY, t); return; }
  if (th === 'parapet') { drawVista(g, room, camX, camY, t); return; }
  if (th === 'cave') { drawCave(g, room, camX, camY, t); if (room.iceFrom !== undefined) drawFreezing(g, room, camX, camY, t); return; }
  if (th === 'cistern') { drawCistern(g, room, camX, camY, t); return; }          // (a gear shaft too: the tower's brickwork gives way to the wheels)
  if (room.house) { drawHouse(g, room, camX, camY, t); return; }          // (the inside of a cottage: wooden walls)
  if (room.interior) { drawInterior(g, room, camX, camY, t); return; }
  if (th === 'village') {            // dusk sky over a town in flames: pink cloud bank, building silhouettes, an orange glow rising from the street
    // (before the Cinder Warden's torches the sky is a calm violet dusk; each house that catches turns it a little more towards the burning one)
    const burn = room.fireOut ? 0.2 : Math.max(room.flags && room.flags.village_fire ? 1 : Math.min(1, (room.ignited ? room.ignited.size : 0) / 3), room.glow || 0);          // (room.glow: the opening scene, on the hill - the city far off begins to burn)
    const hz = room.horizon - camY, grd = g.createLinearGradient(0, 0, 0, H); grd.addColorStop(0, '#2a1f42'); grd.addColorStop(0.6, '#6a5078'); grd.addColorStop(1, '#a8708a'); g.fillStyle = grd; g.fillRect(0, 0, W, H);
    if (burn > 0) { const fg = g.createLinearGradient(0, 0, 0, H); fg.addColorStop(0, '#3a1f3a'); fg.addColorStop(0.6, '#8a4a52'); fg.addColorStop(1, '#c0683a'); g.globalAlpha = burn; g.fillStyle = fg; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
    layerRepeat(g, IMG.town_sky, camX * 0.03, hz - IMG.town_sky.height + 70, 0);
    drawClouds(g, 'dusk', camX, hz - 178, t, 1 - burn); drawClouds(g, 'burning', camX, hz - 178, t, burn);          // (smoke-dark, and red from underneath, as the town catches)
    layerRepeat(g, IMG.dusk_far, camX * 0.05, hz - IMG.dusk_far.height + 36, 0);                  // Mountain at Dusk (ansimuz, CC0): ranges behind the town
    layerRepeat(g, IMG.dusk_mountains, camX * 0.1, hz - IMG.dusk_mountains.height + 40, 0);
    layerRepeat(g, IMG.town_mid, camX * 0.22, hz - IMG.town_mid.height + 18, 0);
    if (room.glow > 0.04) for (let i = 0; i < 10; i++) {                                            // fires, far off among the roofs, one by one
      const wx = i * 187 + 70 + hash1(i * 3.3) * 60, sx = (((wx - camX * 0.22) % 1900) + 1900) % 1900 - 160; if (sx < -30 || sx > W + 30) continue;
      const k = room.glow * (0.45 + 0.55 * hash1(i * 7.1)), base = hz + 14 - (i % 3) * 4, fh = (7 + 12 * hash1(i * 1.9)) * k * (0.85 + 0.15 * Math.sin(t * 0.3 + i * 2.1));
      const fg = g.createRadialGradient(sx, base - fh * 0.5, 1, sx, base - fh * 0.5, 14 + fh); fg.addColorStop(0, 'rgba(255,150,50,' + (0.5 * k).toFixed(3) + ')'); fg.addColorStop(1, 'rgba(255,90,20,0)'); g.fillStyle = fg; g.fillRect(sx - 34, base - fh - 34, 68, fh + 46);
      g.fillStyle = 'rgba(255,205,95,' + Math.min(1, 1.1 * k).toFixed(3) + ')'; g.beginPath(); g.moveTo(sx - 2.5, base); g.lineTo(sx, base - fh); g.lineTo(sx + 2.5, base); g.closePath(); g.fill();
    }
    const fl = (0.22 + 0.05 * Math.sin(t * 0.13) + 0.03 * Math.sin(t * 0.41)) * burn, gr = g.createLinearGradient(0, H * 0.35, 0, H); gr.addColorStop(0, 'rgba(255,90,20,0)'); gr.addColorStop(1, `rgba(255,110,30,${fl})`); g.fillStyle = gr; g.fillRect(0, H * 0.35, W, H * 0.65);
    return;
  }
  if (th === 'swamp') {              // Gothicvania Swamp: murky green layers
    const hz = room.horizon - camY, grd = g.createLinearGradient(0, 0, 0, H); grd.addColorStop(0, '#0a1a14'); grd.addColorStop(1, '#16301f'); g.fillStyle = grd; g.fillRect(0, 0, W, H);
    layerRepeat(g, IMG.swamp_background, camX * 0.05, hz - IMG.swamp_background.height + 44, 0);
    layerRepeat(g, IMG.swamp_mid01, camX * 0.2, hz - IMG.swamp_mid01.height + 40, 0);
    layerRepeat(g, IMG.swamp_mid02, camX * 0.38, hz - IMG.swamp_mid02.height + 44, 0);
    return;
  }
  if (th === 'graveyard') {
    if (room.bg === 'dusk') {        // Mountain at Dusk (ansimuz, CC0): five parallax layers behind the headstones
      const hz = room.horizon - camY, grd = g.createLinearGradient(0, 0, 0, hz); grd.addColorStop(0, '#2a1a3a'); grd.addColorStop(1, '#8a5a82'); g.fillStyle = grd; g.fillRect(0, 0, W, H);
      layerRepeat(g, IMG.dusk_sky, camX * 0.02, hz - IMG.dusk_sky.height + 24, 0);
      drawClouds(g, 'dusk', camX, hz - 180, t);
      layerRepeat(g, IMG.dusk_far, camX * 0.06, hz - IMG.dusk_far.height + 24, 0);
      layerRepeat(g, IMG.dusk_mountains, camX * 0.14, hz - IMG.dusk_mountains.height + 24, 0);
      layerRepeat(g, IMG.dusk_trees, camX * 0.3, hz - IMG.dusk_trees.height + 28, 0);
      return;
    }
    // the moonlit graveyard (Anokolisa 'Final', 32px art drawn at half size so the 768px sky exactly fills the 384px screen): moon and clouds, a mausoleum + chapel with lit windows, ivy and headstones nearer
    const hz = room.horizon - camY; g.fillStyle = '#0b1020'; g.fillRect(0, 0, W, H);
    layerScaled(g, IMG.moon_sky, 0.5, camX * 0.02, hz - 208 - 8);
    drawClouds(g, 'moon', camX, hz - 186, t);
    layerScaled(g, IMG.moon_tombs, 0.5, camX * 0.12, hz - 208 + 44);
    layerScaled(g, [IMG.moon_foliage1, IMG.moon_foliage2, IMG.moon_foliage1, IMG.moon_foliage1, IMG.moon_foliage2], 0.5, camX * 0.3, hz - 208 + 62);
    return;
  }
  const P = PANELS[th]; g.fillStyle = P.base; g.fillRect(0, 0, W, H);
  const img = P.img(), par = th === 'underworks' ? 0.4 : 0.5; let x = -(camX * par) % 2000, i = 0;
  const bottom = room.horizon - camY * par + (th === 'underworks' ? 40 : 4), base = P.rects;
  // total strip width for seamless wrap
  const GAP = P.gap === undefined ? 6 : P.gap, total = base.reduce((a, r) => a + r[2] + GAP, 0), off = ((-camX * par) % total + total) % total - total;
  for (let rep = 0; rep < 4; rep++) {
    let xx = off + rep * total;
    for (const r of base) { if (xx > W) break; if (xx + r[2] > 0) { const px = Math.round(xx), py = Math.round(bottom - r[3]); g.drawImage(img, r[0], r[1], r[2], r[3], px, py, r[2], r[3]); if (py > 0) g.drawImage(img, r[0], r[1], r[2], 2, px, 0, r[2], py); } xx += r[2] + GAP; }          // (fill: where the panel stops short of the top of the picture, its top edge is stretched up to meet it)
  }
  // soft fog at the floor line
  const gr = g.createLinearGradient(0, bottom - 70, 0, bottom + 20); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.5)'); g.fillStyle = gr; g.fillRect(0, bottom - 70, W, 90);
}
// like layerRepeat, drawn at `sc` of its size; `img` may be a list of images that follow one another
function layerScaled(g, img, sc, scroll, y) {
  const list = Array.isArray(img) ? img : [img], ws = list.map(m => Math.round(m.width * sc)), total = ws.reduce((a, b) => a + b, 0); let x = -(((scroll % total) + total) % total), i = 0;
  while (x < W) { const m = list[i % list.length], w = ws[i % list.length]; if (x + w > 0) { if (y > 0 && topOpaque(m)) fadeUp(g, m, Math.round(x), w, Math.round(y)); g.drawImage(m, Math.round(x), Math.round(y), w, Math.round(m.height * sc)); } x += w; i++; }
}
// the top row of a picture, stretched up from its top edge and fading away over FADE pixels: the sky above a layer blends in instead of ending in a straight line (tall rooms show a lot of it).  The row is SOFTENED first
// (softTop): the raw row of a cloudy sky has a few lighter pixels, and stretched upward each became a hard, banded column - "a tower" - standing in the sky of the Graveyard's upper levels.
function fadeUp(g, img, x, w, y) {
  const FADE = 80, y0 = Math.max(0, y - FADE), n = 10, h = (y - y0) / n, a0 = g.globalAlpha, strip = softTop(img); if (y <= 0) return;
  for (let i = 0; i < n; i++) { g.globalAlpha = a0 * Math.pow((i + 1) / n, 1.6); g.drawImage(strip, 0, 0, img.width, 1, x, Math.round(y0 + i * h), w, Math.ceil(h) + 1); }
  g.globalAlpha = a0;
}
const SOFTTOP = new WeakMap();
function softTop(img) {          // the picture's top row with every pixel averaged with the ones round it (SOFT_R either side): the same colours, but no narrow features left to be stretched into streaks
  let s = SOFTTOP.get(img); if (s) return s;
  const w = img.width, R = 64, src = canvasOf(w, 1), sg = src.getContext('2d'); sg.drawImage(img, 0, 0, w, 1, 0, 0, w, 1); const p = sg.getImageData(0, 0, w, 1).data;
  s = canvasOf(w, 1); const og = s.getContext('2d'), o = og.createImageData(w, 1), pre = new Float64Array((w + 1) * 3);
  for (let i = 0; i < w; i++) for (let k = 0; k < 3; k++) pre[(i + 1) * 3 + k] = pre[i * 3 + k] + p[i * 4 + k];          // (running sums, so each average costs three subtractions)
  for (let i = 0; i < w; i++) { const a = Math.max(0, i - R), b = Math.min(w, i + R + 1), n = b - a; for (let k = 0; k < 3; k++) o.data[i * 4 + k] = (pre[b * 3 + k] - pre[a * 3 + k]) / n; o.data[i * 4 + 3] = 255; }
  og.putImageData(o, 0, 0); SOFTTOP.set(img, s); return s;
}
function layerRepeat(g, img, scroll, y, gap) {
  const w = img.width + gap, off = -(((scroll % w) + w) % w), ext = y > 0 && topOpaque(img);
  for (let x = off; x < W; x += w) { if (ext) fadeUp(g, img, Math.round(x), img.width, Math.round(y)); g.drawImage(img, Math.round(x), Math.round(y)); }          // (above the picture: its own top row, stretched upward and fading out - so the top edge of a layer never shows as a hard line when the camera climbs)
}
const TOPOP = new WeakMap();
function topOpaque(img) {                                   // is the picture's top row solid (a layer that fills the sky above it), as opposed to a silhouette?
  let v = TOPOP.get(img); if (v === undefined) { const c = canvasOf(img.width, 1), g = c.getContext('2d'); g.drawImage(img, 0, 0, img.width, 1, 0, 0, img.width, 1); const p = g.getImageData(0, 0, img.width, 1).data; v = true; for (let i = 3; i < p.length; i += 4) if (p[i] < 250) { v = false; break; } TOPOP.set(img, v); }
  return v;
}

// ------------------------------------------------------------------ Room
export class Room {
  constructor(def) {
    Object.assign(this, def);
    this.pw = this.w * T; this.ph = this.h * T;
    this.exitRows = { L: {}, R: {} }; this.exitCols = { U: {}, D: {} };
    for (const e of this.exits) { if (e.side === 'L' || e.side === 'R') for (let y = e.from; y <= e.to; y++) this.exitRows[e.side][y] = e; else for (let x = e.from; x <= e.to; x++) this.exitCols[e.side][x] = e; }
    this.anim = []; this.canvas = null; this.dirty = true;
  }
  get(tx, ty) {
    if (tx >= 0 && tx < this.w && ty >= 0 && ty < this.h) return this.tiles[ty * this.w + tx];
    if (ty >= this.h) return 0;
    if (ty < 0) return this.exitCols.U[tx] ? 0 : (tx >= 0 && tx < this.w ? 1 : 1);
    return this.exitRows[tx < 0 ? 'L' : 'R'][ty] ? 0 : 1;
  }
  set(tx, ty, v) { if (tx < 0 || ty < 0 || tx >= this.w || ty >= this.h) return; this.tiles[ty * this.w + tx] = v; this.dirty = true; this.maskDirty = true; }
  // is this tile heaped with bone?  (def.boneWalls; with def.boneEnd the bone thins out toward that column, and past it the room's own ground shows)
  // the ground of one tile (kind: 'solid' or 'plat'), in the room's theme.  With def.iceFrom the cold takes over from there down: frost on the rock, thicker row by row, and past three quarters of def.iceSpan the ice itself
  ground(g, kind, tx, ty, nbs, depth) {
    const f = this.iceFrom === undefined ? 0 : (ty - this.iceFrom) / this.iceSpan, icy = f >= 0.75;          // (the ice starts on a clean row: single tiles of one among the other look like holes)
    const crypt = this.cryptFrom !== undefined && tx >= this.cryptFrom + Math.round((hash1(ty * 7.77 + 3) - 0.5) * 4);          // (def.cryptFrom, the Charnel Stacks: from that column on - the join a little ragged - the ground is the Crypts' own stone)
    if (crypt && kind === 'solid') for (const [x, w, y1, lintel] of this.cryptWalls || []) if (tx >= x && tx < x + w && ty < y1) depth = lintel && ty === y1 - 1 ? 0 : 1;          // (a tall wall shows its courses all the way up - in the deep fill it was a flat dark bar - with a mossy slab over the way through)
    (this.blackIce ? BLACK_ICE_THEME : icy ? THEME.ice : crypt ? THEME.underworks : THEME[this.theme])[kind](g, tx, ty, nbs, depth);
    if (f > 0 && !icy) frost(g, tx, ty, Math.max(0.05, f + (hash1(tx * 4.13 + ty * 9.57) - 0.5) * 0.2), kind === 'plat' || depth === 0, kind === 'plat' ? 10 : T);
  }
  isBony(tx, ty) { return !!this.boneWalls && (this.boneEnd === undefined || hash1(tx * 3.17 + ty * 7.77) < (this.boneEnd + 6 - tx) / 12); }
  solid(tx, ty) { return isSolid(this.get(tx, ty)); }

  isHollow(tx, ty) { if (!this.hollow) return false; if (!this.hollowSet) this.hollowSet = new Set(this.hollow); return this.hollowSet.has(tx + ',' + ty); }
  prerender() {
    this.canvas = this.canvas || canvasOf(this.pw, this.ph); const g = this.canvas.getContext('2d'); g.imageSmoothingEnabled = false; g.clearRect(0, 0, this.pw, this.ph);
    const th = THEME[this.theme]; this.anim.length = 0; this.spikes = []; this.brk = [];          // (spikes are also drawn again on the clear layer above fog and darkness: a hazard must always be seen)
    const heaps = [], rafts = [];          // (bone rooms: the tiles to heap with bones once everything else is painted)
    // depth: contiguous solid tiles above
    for (let ty = 0; ty < this.h; ty++) for (let tx = 0; tx < this.w; tx++) {
      const v = this.tiles[ty * this.w + tx]; if (!v) continue;
      if (v === TILE.SOLID || (v === TILE.CRACK && this.isHollow(tx, ty))) {          // (a hollow wall is drawn as plain wall: nothing shows that it will give)
        let depth = 0; while (depth < 3 && this.solid(tx, ty - 1 - depth) && ty - 1 - depth >= 0) depth++;
        // ceilings/overhangs: tile with air below and solid above shouldn't look like grass-top
        const nbs = { u: this.solid(tx, ty - 1), d: this.solid(tx, ty + 1), l: this.solid(tx - 1, ty), r: this.solid(tx + 1, ty) }, dr = this.dividerRows;
        if (th.wall && dr && this.divider !== undefined && tx >= this.divider && tx <= this.divider + 1 && ty >= dr[0] && ty <= dr[1]) th.wall(g, tx, ty, nbs, depth, ty - dr[0], tx - this.divider);          // (a divider wall - a tall free-standing wall in a two-floor room - gets the theme's wall tiles: an earth tile ten rows deep is just a black bar)
        else if (!this.isBony(tx, ty)) this.ground(g, 'solid', tx, ty, nbs, depth);
        if (this.isBony(tx, ty)) { const above = ty > 0 ? this.tiles[(ty - 1) * this.w + tx] : TILE.SOLID, open = { u: !nbs.u && above !== TILE.SPIKE, d: !nbs.d, l: !nbs.l, r: !nbs.r }; boneShade(g, tx, ty, false, open); heaps.push([tx, ty, open]); }
      } else if (v === TILE.PLAT) { if (!(this.platSet && this.platSet.has(tx + ',' + ty))) { if (this.isBony(tx, ty)) { boneShade(g, tx, ty, true); rafts.push([tx, ty]); } else this.ground(g, 'plat', tx, ty); } }          // (a platform that some scenery overlaps is not painted into the room's picture: drawPlatsOver paints it over the scenery)
      else if (v === TILE.SPIKE && this.theme === 'parapet') { /* (a gap in the wall is a drop to the lands below: the spikes that catch him are not to be seen) */ }
      else if (v === TILE.SPIKE) { if (!(this.rivers && this.rivers.some(c => ty * T >= c.y))) drawSheet(g, 'spikes', 0, tx * T, ty * T, { ax: 0, ay: 0 }); this.spikes.push([tx, ty]); }          // (under a river the spikes are unseen)
      else if (v === TILE.CRACK) { if (this.bookWall && this.bookWall.has(tx + ',' + ty)) bookTile(g, tx, ty); else drawSheet(g, 't_crack', 0, tx * T, ty * T, { ax: 0, ay: 0 }); this.brk.push([tx, ty, v]); }
      else if (v === TILE.BARRICADE) { drawSheet(g, 't_barricade', 0, tx * T, ty * T, { ax: 0, ay: 0 }); this.brk.push([tx, ty, v]); }
      else if (v === TILE.ICE) { drawIceBlock(g, tx, ty); this.brk.push([tx, ty, v]); }
      else if (v === TILE.FLOOR) { drawFloorBlock(g, tx, ty); this.brk.push([tx, ty, v]); }
      else if (v === TILE.CRYSTAL || v === TILE.SEAL) this.anim.push([tx, ty, v]);
      else if (v === TILE.GATE) { if (!(this.gateRising && this.gateRising.has(tx + ',' + ty))) drawGateTile(g, tx * T, ty * T, this.theme, this.tiles[(ty - 1) * this.w + tx] !== TILE.GATE, ty); }          // (a gate that is rising is drawn by Game.draw, sliding up)
    }
    for (const pass of [0, 1, 2]) { for (const [tx, ty, open] of heaps) boneHeap(g, tx, ty, open, pass); if (pass) for (const [tx, ty] of rafts) boneRaft(g, tx, ty, pass); }
    if (this.overgrown) overgrow(g, this);
    if (this.charnel) dressCharnel(g, this);
    this.dirty = false;
  }
  // The platforms that crates, carts or lamps stand across (see decor.js platesOver): the room's picture leaves them out, and they are drawn here, after the scenery, so a platform is never hidden behind it.
  setPlatOver(list) { this.platOver = list; this.platSet = new Set(list.map(([x, y]) => x + ',' + y)); this.dirty = true; }
  drawPlatsOver(g, camX, camY) {
    const L = this.platOver; if (!L || !L.length) return; const th = THEME[this.theme], cx = Math.floor(camX), cy = Math.floor(camY);
    g.save(); g.translate(-cx, -cy);
    for (const [tx, ty] of L) { const x = tx * T, y = ty * T; if (x < cx - T || x > cx + W || y < cy - 2 * T || y > cy + H) continue; if (this.tiles[ty * this.w + tx] === TILE.PLAT) if (this.isBony(tx, ty)) bonePlat(g, tx, ty); else this.ground(g, 'plat', tx, ty); }
    g.restore();
  }
  drawTiles(g, camX, camY, t) {
    if (this.dirty) this.prerender();
    const sx = Math.max(0, Math.floor(camX)), sy = Math.max(0, Math.floor(camY)), sw = Math.min(W + 1, this.pw - sx), sh = Math.min(H + 1, this.ph - sy);
    if (sw > 0 && sh > 0) g.drawImage(this.canvas, sx, sy, sw, sh, sx - Math.floor(camX), sy - Math.floor(camY), sw, sh);
    // grass blades / ledges that poke above the room's top edge are clipped; animated tiles:
    for (const [tx, ty, v] of this.anim) {
      const x = tx * T - Math.floor(camX), y = ty * T - Math.floor(camY); if (x < -16 || x > W || y < -16 || y > H) continue;
      if (v === TILE.CRYSTAL) drawSheet(g, 't_crystal', Math.floor(t / 20 + tx) % 2, x, y, { ax: 0, ay: 0 });
      else { const k = 0.2 + 0.08 * Math.sin(t * 0.21 + tx * 1.7 + ty * 0.9); g.fillStyle = 'rgba(40,90,255,' + k + ')'; g.fillRect(x, y, 16, 16); g.fillStyle = 'rgba(170,215,255,' + (k * 0.9) + ')'; g.fillRect(x + 5 + Math.round(Math.sin(t * 0.17 + ty) * 1.5), y, 6, 16); }          // (the blue flames themselves are drawn by Game.sealFlames)
    }
  }
}
