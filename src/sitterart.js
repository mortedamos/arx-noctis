// THE SITTERS: five people of the old house, painted dot by dot (facing right) in the dress of their day.  Tall, dark, their faces long and shadowed - and all of it under old varnish, cracked.
// sitter(n, pose): pose -1 = as they were painted; 0..SIT_FRAMES-1 = come out of the frame, reaching, a step of a slow walk.  (sitters.js moves them.)
import { drawFrameRect } from './portraitart.js';
export const SIT_W = 34, SIT_H = 54, SIT_AX = 15, SIT_FEET = 52, SIT_FRAMES = 4;
const AX = SIT_AX, F = SIT_FEET;
const hs = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const BAYER = [[0.12, 0.62], [0.87, 0.37]];
const ramp = (R, v, x, y) => { v = Math.max(0, Math.min(R.length - 1.001, v)); const k = Math.floor(v); return R[v - k > BAYER[y & 1][x & 1] ? k + 1 : k]; };
const WINE = ['#0f0508', '#230a11', '#3b121b', '#561b27', '#742a34'], INK = ['#050507', '#0c0c11', '#16161f', '#22222d', '#343442'], LINEN = ['#4a4650', '#706c74', '#9a959a', '#bdb7b2', '#dcd5c6'];
const GREEN = ['#041009', '#0a2015', '#123322', '#1c4831', '#2a6042'], OCHRE = ['#150c04', '#2e1c08', '#4c3010', '#6c481a', '#8e6628'], BLUE = ['#05070f', '#0b1020', '#141c34', '#1f2b4a', '#2e3e64'];
const FUR = ['#160e08', '#2e1e12', '#4a3320', '#684a30', '#86654a'], SKIN = ['#1e1612', '#4a3a32', '#7a6454', '#a68e76', '#c6b096'], GOLDR = ['#4a3410', '#8a641c', '#c49a38', '#e8c868'];

class Pic {
  constructor(walk) { this.c = new Array(SIT_W * SIT_H).fill(null); this.walk = walk; this.bob = walk === null ? 0 : walk % 2; this.sway = walk === null ? 0 : [0, 1, 0, -1][walk]; this.face = new Set(); }
  put(x, y, col) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= SIT_W || y >= SIT_H) return; this.c[y * SIT_W + x] = typeof col === 'string' ? rgb(col) : col; }
  has(x, y) { return x >= 0 && y >= 0 && x < SIT_W && y < SIT_H && !!this.c[y * SIT_W + x]; }
  poly(pts, shade) {
    const ys = pts.map(p => p[1]), top = Math.floor(Math.min(...ys)), bot = Math.ceil(Math.max(...ys));
    for (let y = top; y <= bot; y++) {
      const xs = []; for (let i = 0; i < pts.length; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length]; if ((y0 <= y + 0.5) !== (y1 <= y + 0.5)) xs.push(x0 + (x1 - x0) * (y + 0.5 - y0) / (y1 - y0)); }
      xs.sort((a, c) => a - c);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.ceil(xs[k] - 0.5); x <= Math.floor(xs[k + 1] - 0.5); x++) { const col = typeof shade === 'string' ? shade : shade(x, y, (x - xs[k]) / Math.max(1, xs[k + 1] - xs[k]), (y - top) / Math.max(1, bot - top)); if (col) this.put(x, y, col); }
    }
  }
  line(pts, col, th = 1) {
    for (let i = 0; i < pts.length - 1; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); for (let k = 0; k <= n; k++) { const x = Math.round(x0 + (x1 - x0) * k / n), y = Math.round(y0 + (y1 - y0) * k / n); for (let a = 0; a < th; a++) for (let c = 0; c < th; c++) this.put(x + a, y + c, col); } }
  }
}
// cloth in folds: lit from the front (the right)
const cloth = (R, base = 1.8, f = 12) => (x, y, u, v) => ramp(R, base + Math.sin(u * f + v * 1.7) * 0.85 + (u - 0.6) * 1.4 + (hs(x, y) - 0.5) * 0.7, x, y);
const fur = (x, y) => ramp(FUR, 1.4 + hs(x * 3.1, y * 1.7) * 2.6, x, y);
// a gown from the shoulders to the floor: sh = half the shoulders, waist, hem = half the hem; the hem drags and sways as it walks
function gown(b, R, sh, waist, hem, top = 20) {
  const s = b.sway, y = top - b.bob;
  b.poly([[AX - 2, y], [AX + 3, y], [AX + sh, y + 3], [AX + waist, y + 13], [AX + hem + s, F], [AX + 2, F + 1], [AX - hem - 1 + s, F], [AX - waist, y + 13], [AX - sh, y + 3]], cloth(R));
  for (const dx of [-hem + 3, -1, hem - 3]) b.line([[AX + dx * 0.4, y + 17], [AX + dx + s, F - 1]], R[0]);          // the deep folds
}
// the head: long, ashen, the back half of it in shadow, the eyes two hollows
function head(b, x, y, o = {}) {
  const dy = -b.bob;
  b.poly([[x - 3, y + dy], [x + 3, y + dy], [x + 4, y + 3 + dy], [x + 4, y + 7 + dy], [x + 2, y + 10 + dy], [x - 1, y + 10 + dy], [x - 3, y + 6 + dy]], (px, py, u, v) => ramp(SKIN, 0.4 + u * 3 - Math.max(0, v - 0.65) * 2.2, px, py));
  for (const ex of [x, x + 3]) { b.put(ex, y + 4 + dy, SKIN[0]); b.put(ex - 1, y + 4 + dy, SKIN[0]); b.put(ex, y + 5 + dy, SKIN[1]); b.face.add(ex + ',' + (y + 4 + dy)); }
  b.put(x + 2, y + 6 + dy, SKIN[3]); b.line([[x + 1, y + 8 + dy], [x + 3, y + 8 + dy]], o.lips || SKIN[0]);
  b.line([[x, y + 11 + dy], [x + 1, y + 11 + dy]], SKIN[1], 2);          // the neck
}
const hand = (b, x, y, spread) => { b.line([[x, y], [x + 2, y]], SKIN[3]); b.line([[x, y + 1], [x + 2, y + 1]], SKIN[2]); if (spread) { b.put(x + 3, y - 1, SKIN[3]); b.put(x + 4, y, SKIN[3]); b.put(x + 3, y + 2, SKIN[2]); b.put(x + 4, y + 3, SKIN[2]); } };
// the near arm: at rest (the pose of the picture) or stretched out toward him
function arm(b, R, rest, y = 23) {
  const dy = -b.bob;
  if (b.walk === null) { b.line(rest.map(([x, ry]) => [x, ry + dy]), R[1], 3); b.line(rest.map(([x, ry]) => [x, ry + dy]), R[3]); const [hx, hy] = rest[rest.length - 1]; hand(b, hx + 1, hy + dy, false); return; }
  const lift = [0, 1, 0, -1][b.walk];
  b.line([[AX + 2, y + dy], [AX + 8, y + 2 + dy], [AX + 13, y + lift + dy]], R[1], 3); b.line([[AX + 2, y + dy], [AX + 8, y + 2 + dy], [AX + 13, y + lift + dy]], R[3]); hand(b, AX + 14, y + lift + dy, true);
}

const PEOPLE = [
  // the master of the house: a broad gown with a fur collar, a flat black cap, a chain of office, a grey beard
  b => { gown(b, WINE, 9, 7, 9); const dy = -b.bob;
    b.poly([[AX - 3, 20 + dy], [AX - 8, 24 + dy], [AX - 3, 34 + dy], [AX - 2, 46], [AX, 46], [AX - 1, 24 + dy]], fur); b.poly([[AX + 4, 20 + dy], [AX + 9, 24 + dy], [AX + 4, 35 + dy], [AX + 3, 46], [AX + 1, 46], [AX + 2, 24 + dy]], fur);
    for (let i = 0; i <= 10; i++) { const u = i / 10; b.put(AX - 4 + u * 10, 25 + Math.sin(u * Math.PI) * 6 + dy, i % 2 ? GOLDR[3] : GOLDR[1]); }
    head(b, AX + 1, 8); b.poly([[AX - 2, 15 + dy], [AX + 6, 15 + dy], [AX + 4, 23 + dy], [AX + 1, 24 + dy], [AX - 1, 19 + dy]], (x, y) => ramp(LINEN, 0.6 + hs(x * 5, y) * 2, x, y)); b.line([[AX + 1, 16 + dy], [AX + 4, 16 + dy]], SKIN[0]);
    b.poly([[AX - 7, 9 + dy], [AX - 5, 5 + dy], [AX + 4, 4 + dy], [AX + 9, 7 + dy], [AX + 7, 9 + dy]], cloth(INK, 1.6, 8)); b.put(AX + 5, 7 + dy, GOLDR[3]);
    arm(b, WINE, [[AX + 3, 24], [AX + 6, 32], [AX + 2, 35]]); b.line([[AX - 5, F], [AX - 2, F]], INK[1], 2); b.line([[AX + 3, F], [AX + 7, F]], INK[2], 2); },
  // the widow: black to the floor, white linen about the face, a white cloth in her hands
  b => { gown(b, INK, 6, 4, 10, 19); const dy = -b.bob;
    head(b, AX + 1, 8);
    b.poly([[AX - 4, 7 + dy], [AX - 1, 4 + dy], [AX + 4, 5 + dy], [AX + 6, 8 + dy], [AX + 3, 8 + dy], [AX, 9 + dy], [AX - 1, 18 + dy], [AX + 6, 19 + dy], [AX + 7, 24 + dy], [AX - 4, 26 + dy], [AX - 6, 15 + dy]], (x, y, u, v) => ramp(LINEN, 1.2 + u * 2.6 + Math.sin(y * 1.3) * 0.5 - v * 0.4, x, y));
    b.poly([[AX - 6, 12 + dy], [AX - 4, 8 + dy], [AX - 7, 30 + dy], [AX - 9, 28 + dy]], cloth(INK, 2, 6));
    b.line([[AX - 3, 33 + dy], [AX + 5, 33 + dy]], INK[4]);
    arm(b, INK, [[AX + 2, 23], [AX + 6, 30], [AX + 2, 31]], 24); if (b.walk === null) b.poly([[AX + 3, 31], [AX + 6, 31], [AX + 5, 38], [AX + 3, 36]], LINEN[4]); },
  // the daughter of the house: a deep green gown with a square neck edged in gold, her hair in a golden net, white slashes at the sleeve
  b => { gown(b, GREEN, 6, 3, 11, 20); const dy = -b.bob;
    b.poly([[AX - 3, 19 + dy], [AX + 5, 19 + dy], [AX + 4, 24 + dy], [AX - 2, 24 + dy]], (x, y, u) => ramp(SKIN, 1.2 + u * 2.4, x, y)); b.line([[AX - 3, 19 + dy], [AX - 2, 25 + dy], [AX + 4, 25 + dy], [AX + 5, 19 + dy]], GOLDR[2]);
    b.line([[AX - 3, 33 + dy], [AX + 4, 34 + dy]], GOLDR[1]); b.line([[AX + 1, 34 + dy], [AX + 3, 45]], GOLDR[2]);
    head(b, AX + 1, 8, { lips: '#5a1c22' });
    b.poly([[AX - 4, 12 + dy], [AX - 3, 6 + dy], [AX + 2, 5 + dy], [AX + 5, 8 + dy], [AX, 9 + dy], [AX - 1, 14 + dy], [AX - 3, 16 + dy]], (x, y) => ((x + y) % 3 === 0 ? GOLDR[2] : '#2a1208'));
    arm(b, GREEN, [[AX + 4, 23], [AX + 7, 31], [AX + 3, 34]]); for (const [x, y] of b.walk === null ? [[AX + 5, 25], [AX + 6, 28]] : [[AX + 5, 24], [AX + 9, 25]]) { b.put(x, y + dy, LINEN[4]); b.put(x, y + 1 + dy, LINEN[2]); } },
  // the scholar: a long black robe, a white band at the throat, a skull cap, a white beard to the breast, a red book
  b => { gown(b, INK, 7, 5, 8, 21); const dy = -b.bob;
    b.line([[AX - 3, 21 + dy], [AX + 5, 21 + dy]], LINEN[3], 2);
    head(b, AX + 2, 10); b.poly([[AX - 1, 17 + dy], [AX + 7, 17 + dy], [AX + 5, 27 + dy], [AX + 3, 31 + dy], [AX + 1, 24 + dy]], (x, y) => ramp(LINEN, 1.6 + hs(x * 7, y * 0.4) * 2.4, x, y));
    b.poly([[AX - 2, 11 + dy], [AX - 1, 8 + dy], [AX + 3, 7 + dy], [AX + 6, 9 + dy], [AX + 6, 11 + dy], [AX + 2, 10 + dy]], INK[3]); b.line([[AX - 2, 12 + dy], [AX - 2, 17 + dy]], LINEN[1]);
    for (const dx of [-5, 6]) b.line([[AX + dx, 24 + dy], [AX + dx, 40 + dy]], INK[4]);
    if (b.walk === null) { arm(b, INK, [[AX + 3, 25], [AX + 7, 33], [AX + 5, 34]]); b.poly([[AX + 6, 29], [AX + 11, 30], [AX + 10, 38], [AX + 5, 37]], cloth(WINE, 2.8, 4)); b.line([[AX + 7, 30], [AX + 10, 31]], LINEN[3]); b.line([[AX + 6, 33], [AX + 10, 34]], GOLDR[2]); }
    else arm(b, INK, [[AX + 3, 25]], 25); b.line([[AX - 4, F], [AX - 1, F]], INK[0], 2); b.line([[AX + 3, F], [AX + 6, F]], INK[1], 2); },
  // the son: a slashed doublet, a short cloak, hose, a cap with a feather, his hand at his dagger
  b => { const dy = -b.bob, step = b.walk === null ? [0, 0] : [[3, -3], [1, -1], [-3, 3], [-1, 1]][b.walk];
    b.poly([[AX - 2, 20 + dy], [AX - 8, 24 + dy], [AX - 11 + b.sway, 40], [AX - 4 + b.sway, 37], [AX - 2, 26 + dy]], cloth(BLUE, 2, 10));
    for (const [hip, k, base] of [[AX - 3, 0, 0.9], [AX + 1, 1, 2]]) { const fx = hip + step[k] + (k ? 2 : -2); b.poly([[hip, 35 + dy], [hip + 4, 35 + dy], [fx + 3, F - 1], [fx, F - 1]], cloth(WINE, base, 4)); b.line([[fx, F], [fx + 4, F]], INK[1], 2); }
    b.poly([[AX - 2, 20 + dy], [AX + 3, 20 + dy], [AX + 8, 23 + dy], [AX + 5, 30 + dy], [AX + 6, 38 + dy], [AX - 5, 38 + dy], [AX - 4, 29 + dy], [AX - 6, 23 + dy]], cloth(OCHRE, 2, 9));
    for (let x = -3; x <= 3; x += 3) for (let y = 24; y < 32; y += 4) { b.put(AX + x, y + dy, '#14080a'); b.put(AX + x, y + 1 + dy, WINE[4]); }
    b.line([[AX - 5, 33 + dy], [AX + 5, 33 + dy]], INK[1]); b.line([[AX + 4, 32 + dy], [AX + 7, 43 + dy]], '#9aa0ac'); b.line([[AX + 3, 31 + dy], [AX + 5, 31 + dy]], GOLDR[2]);
    head(b, AX + 1, 8); b.line([[AX - 3, 10 + dy], [AX - 3, 16 + dy], [AX - 2, 18 + dy]], '#241208', 2);
    b.poly([[AX - 6, 9 + dy], [AX - 3, 5 + dy], [AX + 5, 5 + dy], [AX + 8, 8 + dy], [AX + 1, 8 + dy]], cloth(BLUE, 2.4, 7)); b.line([[AX - 3, 6 + dy], [AX - 8, 2 + dy], [AX - 11, 4 + dy]], LINEN[3]); b.line([[AX - 6, 3 + dy], [AX - 10, 6 + dy]], LINEN[1]);
    arm(b, OCHRE, [[AX + 4, 23], [AX + 8, 29], [AX + 3, 31]]); },
];
export const SIT_COUNT = PEOPLE.length;

const mix = (a, c, k) => [a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k, a[2] + (c[2] - a[2]) * k];
function paint(n, walk) {
  const b = new Pic(walk); PEOPLE[n](b);
  const c = document.createElement('canvas'); c.width = SIT_W; c.height = SIT_H; const g = c.getContext('2d'), img = g.createImageData(SIT_W, SIT_H), p = img.data;
  const put = (x, y, col, a) => { const i = (y * SIT_W + x) * 4; p[i] = col[0]; p[i + 1] = col[1]; p[i + 2] = col[2]; p[i + 3] = a * 255; };
  for (let y = 0; y < SIT_H; y++) for (let x = 0; x < SIT_W; x++) {
    if (!b.has(x, y)) { if (b.has(x - 1, y) || b.has(x + 1, y) || b.has(x, y - 1) || b.has(x, y + 1)) put(x, y, [4, 2, 3], 0.75); continue; }
    let col = mix(b.c[y * SIT_W + x], [96, 66, 30], 0.12);          // old varnish
    if (!b.has(x - 1, y)) col = mix(col, [2, 1, 2], 0.45); else if (!b.has(x + 1, y)) col = mix(col, [220, 176, 110], 0.28);          // (the lamps catch the front of them)
    const crack = hs(Math.floor((x + hs(y, 7) * 3) / 3), Math.floor(y / 5)); if (crack < 0.16 && (x + Math.floor(y * 0.6)) % 5 === 0) col = mix(col, [8, 5, 4], 0.45);          // the cracks in the paint
    put(x, y, col, 1);
  }
  g.putImageData(img, 0, 0); c.eyes = [...b.face].map(s => s.split(',').map(Number)); return c;
}
const kept = new Map();
export function sitter(n, pose = -1) { const key = n * 16 + pose + 1; let c = kept.get(key); if (!c) { c = paint(n, pose < 0 ? null : pose); kept.set(key, c); } return c; }

export const SIT_PIC_FW = 42, SIT_PIC_FH = 60, LIFT = 6;          // a frame, and how far its foot hangs over the floor
export const faceOf = n => (n >= 3 ? -1 : 1);          // (which way each was painted looking)
// a figure with its feet at (x, y) on screen, facing dir
export function stand(ctx, pic, x, y, dir) { ctx.save(); ctx.translate(Math.round(x), Math.round(y)); if (dir < 0) ctx.scale(-1, 1); ctx.drawImage(pic, -SIT_AX, -SIT_FEET); ctx.restore(); }
// the points of light in the eyes
export function glints(ctx, pic, x, y, dir, shift, a) {
  ctx.fillStyle = `rgba(232,222,180,${a})`;
  for (const [ex, ey] of pic.eyes) ctx.fillRect(Math.round(x) + (dir < 0 ? SIT_AX - ex - 1 : ex - SIT_AX) + shift, Math.round(y) + ey - SIT_FEET, 1, 1);
}
// A GREAT FRAME and the canvas in it (a brown dark and a curtain), its middle at x and its foot at `foot` on screen; paint(ix, iy, iw, ih) draws whoever is in it
export function greatFrame(ctx, x, foot, n, paint) {
  const FW = SIT_PIC_FW, FH = SIT_PIC_FH, left = x - FW / 2, top = foot - FH, ix = left + 4, iy = top + 4, iw = FW - 8, ih = FH - 8;
  drawFrameRect(ctx, left, top, FW, FH, n % 2 ? 4 : 0, 4);
  const bg = ctx.createLinearGradient(ix, iy, ix, iy + ih); bg.addColorStop(0, '#1c120e'); bg.addColorStop(1, '#0a0607'); ctx.fillStyle = bg; ctx.fillRect(ix, iy, iw, ih);
  ctx.fillStyle = '#2c0d12'; ctx.fillRect(n % 2 ? ix + iw - 8 : ix, iy, 8, ih); ctx.fillStyle = '#44141b'; for (const k of [2, 5]) ctx.fillRect(n % 2 ? ix + iw - 8 + k : ix + k, iy, 1, ih);          // the curtain
  ctx.fillStyle = '#251812'; ctx.fillRect(ix, iy + ih - 9, iw, 1);          // the floor in the picture
  if (!paint) return;
  ctx.save(); ctx.beginPath(); ctx.rect(ix, iy, iw, ih); ctx.clip(); paint(ix, iy, iw, ih); ctx.fillStyle = 'rgba(120,80,30,0.14)'; ctx.fillRect(ix, iy, iw, ih); ctx.restore();
}
// The frame and, while its sitter is at home (room.away[n] is not set), the picture in it.  Drawn with the room's back scenery (decor.js 'sitframe').
export function drawSitFrame(ctx, d, cx, cy, room) {
  const x = Math.round(d.x - cx), foot = Math.round(d.y - cy) - LIFT; if (x < -30 || x > 420) return;
  const away = room && room.away && room.away[d.n];
  greatFrame(ctx, x, foot, d.n, away ? null : () => {
    const pic = sitter(d.n % SIT_COUNT), dir = faceOf(d.n), feet = foot - LIFT + 7;
    stand(ctx, pic, x, feet, dir);
    const look = room && room.playerX !== undefined ? Math.max(-1, Math.min(1, Math.round((room.playerX - d.x) / 40))) : 0; glints(ctx, pic, x, feet, dir, look, 0.75);          // (the eyes of a picture follow you)
  });
}
