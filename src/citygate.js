// THE CITY GATE on the Hill Above Prague (room v0; rooms.js B.cityGate), and again, from the road's side, at the near end of the Cart Road (vt): the gate in the town wall that the road goes down through.  On the Hill its way is
// choked with loose stones that only the sword will clear; behind them (and open on the Cart Road) are the gate's doors, which are the way between the two rooms (UP).  Painted in code, once, in two layers:
// the BACK one (behind the tiles) is the town wall running off to either side, and the passage with its raised portcullis and the shut doors under it; the FRONT one (over the tiles, behind
// the hero) is the dressed face of the gatehouse over the solid stones, the pointed arch above the passage and over it the city's arms (praguearms.js), the jambs, and a tower with a steep slate roof on each side, a
// stone knight in a niche and a torch on it.  Both canvases are CG_W x CG_H; their foot is the ground and their middle the middle of the passage.  The collision is the room's own tiles: nothing here changes it.
import { IMG } from './assets.js';
import { stoneOf } from './bridgetower.js';
import { pragueArms } from './praguearms.js';
import { masonry, grain, chipEdges } from './masonry.js';

export const CG_W = 272, CG_H = 192;
export const CG_TORCH = [59, 88];          // where the two torches burn: [distance either side of the middle, height above the ground] (decor.js roomFlames)
const FLAG = [59, 183];                    // the head of each roof's finial, where its pennant flies
const hs = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };
const STONES = [['#7e7287', 28], ['#635971', 40], ['#4b4259', 22], ['#776a72', 6], ['#55556a', 5]];          // (mostly the grey-violet, with a warmer and a colder stone among them)
const P = { H: '#a99db0', L: '#7e7287', S: '#635971', D: '#4b4259', DD: '#231e2e', N: '#0b0910', IRON: '#221e28', IRONL: '#5a5466', GOLD: '#d6aa48', GOLDD: '#8c6a28', RED: '#8e242d', REDD: '#531520',
  WIN: '#ffb95a', WIND: '#a4602a', RF: '#3d3b54', RL: '#5a587a', RD: '#1f1e30', LIT: 'rgba(235,225,250,0.16)' };

// a canvas to paint on, with the helpers: x is measured from the middle of the passage, heights from the ground
function sheet() {
  const cv = document.createElement('canvas'); cv.width = CG_W; cv.height = CG_H; const c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
  const X = x => CG_W / 2 + x, Y = h => CG_H - h;
  const rect = (x, h0, w, h1, col) => { c.fillStyle = col; c.fillRect(Math.round(X(x)), Math.round(Y(h1)), Math.round(w), Math.round(h1 - h0)); };          // (from height h0 up to height h1)
  const poly = (pts, col) => { c.fillStyle = col; c.beginPath(); pts.forEach(([x, h], i) => (i ? c.lineTo(X(x), Y(h)) : c.moveTo(X(x), Y(h)))); c.closePath(); c.fill(); };
  // uneven courses of stone in dark mortar (masonry.js)
  const wall = (x0, x1, h0, h1, seed, o) => masonry(c, Math.round(X(x0)), Math.round(Y(h1)), Math.round(x1 - x0), Math.round(h1 - h0), { tones: STONES, mortar: P.DD, seed: Math.round(seed) + 300, course: 8, block: 14, ...o });
  // a band of dressed stones of differing lengths: string-courses, lintels, copings
  const band = (x0, x1, h0, h1, seed) => { wall(x0, x1, h0, h1, seed, { tones: [['#8a7f92', 3], ['#7e7287', 4], ['#6d6278', 2]], course: h1 - h0 + 2, block: 12, wear: 1.4 }); for (let x = x0; x < x1; x++) if (hs(x, seed) < 0.62) rect(x, h1 - 1, 1, h1, P.H); };
  // a pointed arch standing on height h0: half-width hw, apex ha, its curves leaving the springing at h0
  const arch = (cx, h0, hw, ha, col, spring = h0) => { c.fillStyle = col; c.beginPath(); c.moveTo(X(cx - hw), Y(h0)); c.lineTo(X(cx - hw), Y(spring)); c.quadraticCurveTo(X(cx - hw), Y(ha - 6), X(cx), Y(ha)); c.quadraticCurveTo(X(cx + hw), Y(ha - 6), X(cx + hw), Y(spring)); c.lineTo(X(cx + hw), Y(h0)); c.closePath(); c.fill(); };
  // a battlement tooth with its coping and an arrow loop
  const merlon = (x, h0, w, h1) => { wall(x, x + w, h0, h1 - 3, x); band(x - 1, x + w + 1, h1 - 3, h1, x * 7); if (h1 - h0 > 11 && w > 11) rect(x + w / 2 - 1, h0 + 3, 2, h1 - 6, P.N); };
  // a ledge carried on little corbels
  const ledge = (x0, x1, h0, h1) => { for (let x = x0 + 3, k = 0; x < x1 - 4; x += 8, k++) { const low = hs(x, h0) < 0.2 ? 1 : 0; rect(x, h0 - 4 + low, 5, h0, hs(x, 3) < 0.5 ? P.D : P.S); rect(x + 1, h0 - 6 + low, 3, h0 - 4 + low, P.DD); } band(x0, x1, h0, h1, x0 * 3 + h0); rect(x0, h0, x1 - x0, h0 + 1, P.DD); };          // (a corbel here and there sits a pixel high)
  // a narrow window with a light behind it
  const win = (cx, h0, w, h1) => { arch(cx, h0, w / 2 + 2, h1 + 3, P.H, h1 - w); arch(cx, h0 + 1, w / 2, h1, P.WIND, h1 - w); rect(cx - w / 2 + 1, h0 + 2, w - 2, h1 - w + 1, P.WIN); rect(cx - 0.5, h0 + 1, 1, h1 - 1, P.DD); rect(cx - w / 2, h0 + (h1 - h0) * 0.45, w, h0 + (h1 - h0) * 0.45 + 1, P.DD); rect(cx - w / 2 - 2, h0 - 2, w + 4, h0, P.L); };
  return { cv, c, X, Y, rect, poly, wall, band, arch, merlon, ledge, win };
}

let back = null, front = null;

// the two leaves of the gate, filling the passage under the raised portcullis (x from the middle of the passage, heights from the ground)
function gateLeaves({ c, X, Y, rect, poly }) {
  const OAK = ['#6b4630', '#5c3b29', '#774f35', '#503224'];
  for (const dir of [-1, 1]) {
    const bx = (a, w) => (dir > 0 ? a : -a - w);          // (a: how far out from the seam in the middle)
    for (let a = 1, k = 0; a < 22; k++) {          // upright planks, none quite as wide or as brown as the next, each with its grain
      const w = Math.min(22 - a, 4 + Math.floor(hs(k, 31 + dir) * 3)), x = bx(a, w);
      rect(x, 3, w, 60, OAK[Math.floor(hs(k * 3, 47 + dir) * OAK.length)]); rect(x, 3, 1, 60, 'rgba(255,214,170,0.13)'); rect(x + w - 1, 3, 1, 60, '#241512');
      for (let i = 0; i < 7; i++) { const gx = x + 1 + Math.floor(hs(k + i, 5) * Math.max(1, w - 2)), h = 4 + Math.floor(hs(i, k * 7 + dir) * 48); rect(gx, h, 1, h + 3 + Math.floor(hs(h, k) * 7), i % 2 ? 'rgba(20,8,6,0.42)' : 'rgba(210,150,100,0.16)'); }
      a += w;
    }
    for (const h of [9, 28, 45]) {          // iron straps, hung from the outer edge and ending in a point, studded
      rect(bx(5, 17), h, 17, h + 4, P.IRON); rect(bx(5, 17), h + 3, 17, h + 4, P.IRONL); rect(bx(5, 17), h - 1, 17, h, 'rgba(0,0,0,0.45)');
      poly([[dir * 5, h], [dir * 2, h + 2], [dir * 5, h + 4]], P.IRON);
      for (let a = 7; a < 21; a += 5) rect(bx(a, 1), h + 1, 1, h + 2, '#a49cb2');
    }
    { const x = bx(3, 5); rect(x + 1, 24, 3, 25, P.IRONL); rect(x, 20, 1, 24, P.IRONL); rect(x + 4, 20, 1, 24, P.IRON); rect(x + 1, 19, 3, 20, P.IRON); rect(x + 2, 24, 1, 26, '#a49cb2'); }          // (a ring to pull it by)
    for (let a = 9; a < 21; a += 6) for (const h of [18, 37]) rect(bx(a, 1), h, 1, h + 1, '#2a1a14');          // (and nail heads in the boards)
  }
  const dark = c.createLinearGradient(0, Y(60), 0, Y(30)); dark.addColorStop(0, 'rgba(4,2,8,0.72)'); dark.addColorStop(1, 'rgba(4,2,8,0)'); c.fillStyle = dark; c.fillRect(X(-22), Y(60), 44, 30);          // (in the shadow of the arch)
  rect(-1, 0, 2, 60, '#0c0608'); rect(0, 3, 1, 34, 'rgba(255,170,84,0.8)'); rect(0, 37, 1, 46, 'rgba(255,150,70,0.4)');          // (they do not quite meet: light shows between them ...)
  rect(-24, 0, 48, 3, '#241a22'); for (let x = -23; x < 22; x += 6) rect(x, 1, 4, 2, '#4a3338');          // (the threshold)
  rect(-19, 2, 38, 3, 'rgba(255,160,76,0.34)'); const spill = c.createRadialGradient(X(0), Y(0), 0, X(0), Y(0), 18); spill.addColorStop(0, 'rgba(255,170,84,0.45)'); spill.addColorStop(1, 'rgba(255,140,60,0)'); c.fillStyle = spill; c.fillRect(X(-18), Y(16), 36, 16);          // (... and under them)
}

function paintBack() {
  const S = sheet(), { c, rect, poly, wall, band, merlon } = S;
  // ---- the town wall, running off to either side: highest against the towers, broken and lower the further it goes
  for (const dir of [-1, 1]) {
    const at = (a, b) => (dir > 0 ? [a, b] : [-b, -a]);
    for (const [a, b, h, teeth] of [[80, 106, 74, 1], [106, 120, 58, 1], [120, 129, 38, 0], [129, 136, 21, 0]]) {
      const [x0, x1] = at(a, b); wall(x0, x1, 0, h, a * dir); band(x0, x1, h - 3, h, a * dir + 9);
      if (teeth) for (let x = a + 3; x + 7 <= b; x += 12) merlon(at(x, x + 7)[0], h, 7, h + 9);
      else for (let i = 0; i < 3; i++) { const bx = at(a + i * 3, a + i * 3 + 3)[0]; rect(bx, h, 3, h + 1 + Math.round(hs(a + i, dir) * 4), i % 2 ? P.D : P.S); }          // (the ragged end)
    }
    { const [x0, x1] = at(88, 94); rect(x0 + 2, 38, 2, 54, P.N); rect(x0 + 1, 54, 4, 55, P.L); }          // (a loop in the wall)
  }
  c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(16,10,30,0.42)'; c.fillRect(0, 0, CG_W, CG_H); c.globalCompositeOperation = 'source-over';          // (it stands further off: darker)
  grain(c, CG_W, CG_H, 5, 1.1); chipEdges(c, CG_W, CG_H, 6, 0.16);          // (and is the worse kept)
  // ---- the passage, shut by the city's gate: two leaves of oak bound in iron (the door: UP), with the lamplight of the road beyond showing between them and under them
  rect(-24, 0, 48, 64, P.N);
  gateLeaves(S);
  rect(-24, 0, 5, 64, 'rgba(0,0,0,0.5)'); rect(19, 0, 5, 64, 'rgba(0,0,0,0.5)');          // (the depth of the wall)
  for (let x = -21; x <= 21; x += 6) { rect(x, 52, 2, 64, P.IRON); rect(x, 52, 1, 64, P.IRONL); poly([[x - 1, 52], [x + 3, 52], [x + 1, 47]], P.IRONL); }          // (the portcullis, drawn up: its teeth hang in the head of the passage)
  rect(-24, 57, 48, 59, P.IRON);
  return S.cv;
}

function paintFront() {
  const S = sheet(), { c, rect, poly, wall, band, arch, merlon, ledge, win } = S;
  // ---- the face of the gatehouse, over the solid stones above the passage
  wall(-40, 40, 64, 136, 5);
  arch(0, 64, 31, 96, P.H); arch(0, 64, 29, 94, P.S); arch(0, 64, 26, 90, P.D); arch(0, 64, 23, 87, P.DD);          // (the arch: moulding inside moulding)
  for (const [x, h] of [[-28, 69], [-27, 75], [-24, 80], [-19, 85], [-12, 89], [-6, 91], [1, 92], [9, 90], [15, 87], [22, 82], [26, 76], [29, 71]]) { rect(x - 1, h - 1, hs(x, h) < 0.4 ? 1 : 2, h + 1 + (hs(h, x) < 0.5 ? 1 : 0), P.DD); if (hs(x + 3, h) < 0.4) rect(x + 1, h, 2, h + 1, P.S); }          // (the joints of its stones, none quite like another)
  for (const [x, top] of [[-12, 79], [0, 83], [12, 79]]) { arch(x, 68, 5, top, P.D); arch(x, 68, 3, top - 3, P.N); }          // (three blind lights carved in the head of the arch)
  band(-27, 27, 64, 68, 41); rect(-27, 64, 54, 65, P.DD);          // (the lintel over the loose stones)
  // ---- a string-course, three lit windows, and the corbelled ledge under the battlements
  band(-40, 40, 112, 116, 52); rect(-40, 112, 80, 113, P.DD);
  win(-29, 119, 6, 130); win(29, 119, 6, 130);
  ledge(-40, 40, 138, 144);
  for (const x of [-40, -8, 24]) merlon(x, 144, 16, 160);          // (over the three teeth of the room's own stone)
  // ---- the jambs of the passage
  for (const dir of [-1, 1]) {
    const bx = (a, w) => (dir > 0 ? a : -a - w);
    wall(bx(24, 12), bx(24, 12) + 12, 0, 64, 71 + dir, { block: 11, course: 9 });
    for (let h = 1; h < 62; h++) if (hs(h, dir * 5) < 0.68) rect(bx(24, 1), h, 1, h + 1, P.H);
    band(bx(23, 15), bx(23, 15) + 15, 60, 65, 80 + dir); band(bx(23, 14), bx(23, 14) + 14, 0, 6, 90 + dir);
  }
  // ---- the two towers
  for (const dir of [-1, 1]) {
    const bx = (a, w) => (dir > 0 ? a : -a - w), x0 = bx(36, 46), mid = dir * 59;
    wall(x0, x0 + 46, 0, 134, 40 + dir);
    rect(x0, 0, 4, 134, 'rgba(235,225,250,0.14)'); rect(x0 + 40, 0, 6, 134, 'rgba(0,0,0,0.3)'); rect(x0, 0, 1, 134, P.H); rect(x0 + 45, 0, 1, 134, P.N);          // (rounded off by the light: bright on its left, dark on its right)
    wall(x0 - 2, x0 + 48, 0, 9, 60 + dir, { tones: [['#6a5f74', 2], ['#4b4259', 3], ['#575064', 2]], course: 11, block: 13, wear: 1.5 }); for (let x = x0 - 2; x < x0 + 48; x++) if (hs(x, 8) < 0.6) rect(x, 8, 1, 9, P.H);          // (the plinth)
    arch(mid, 12, 16, 77, P.H, 56); arch(mid, 13, 14, 74, P.D, 56); arch(mid, 14, 12, 71, P.N, 56);          // (the niche the knight stands in)
    band(mid - 17, mid + 17, 10, 14, 100 + dir);
    band(x0 - 1, x0 + 47, 78, 81, 110 + dir);
    rect(mid - 1, 81, 2, 87, P.IRON); poly([[mid - 4, 90], [mid + 4, 90], [mid + 2, 85], [mid - 2, 85]], P.IRON); rect(mid - 4, 89, 8, 90, P.IRONL);          // (the torch's bracket; its flame is decor.js's)
    band(x0 - 1, x0 + 47, 108, 111, 120 + dir);
    rect(mid - 2, 115, 4, 129, P.N); rect(mid - 4, 123, 8, 125, P.N); rect(mid - 3, 129, 6, 130, P.H);          // (an arrow loop)
    ledge(x0 - 3, x0 + 49, 134, 141);
    // the steep slate roof, with a little spike at each of its corners
    poly([[mid - 24, 141], [mid + 24, 141], [mid + 2, 175], [mid - 2, 175]], P.RF); poly([[mid - 24, 141], [mid - 2, 141], [mid - 2, 175]], P.RL); poly([[mid + 9, 141], [mid + 24, 141], [mid + 2, 175]], P.RD);
    for (let h = 141; h < 173; h += 4) { const half = 2 + 22 * (175 - h) / 34; rect(mid - half + 1, h, half * 2 - 2, h + 1, 'rgba(14,12,24,0.5)');          // (the courses of slates ...)
      for (let x = mid - half + 1 + Math.floor(hs(h, dir) * 3), k = 0; x < mid + half - 3; k++) { const w = 2 + Math.floor(hs(h + k, 17 + dir) * 3), q = hs(k, h * dir + 5); if (q < 0.22) rect(x, h + 1, w, h + 4, 'rgba(10,8,20,0.34)'); else if (q > 0.84) rect(x, h + 1, w, h + 4, 'rgba(170,166,205,0.2)'); else if (q > 0.78) rect(x, h - 1, w, h + 1, P.RD); rect(x + w, h + 1, 1, h + 4, 'rgba(10,8,20,0.45)'); x += w + 1; } }          // (... each slate its own width and shade, one slipped here, one gone there)
    rect(mid - 3, 174, 6, 176, P.GOLDD); rect(mid - 1, 176, 2, FLAG[1], P.IRONL); rect(mid - 1, FLAG[1], 2, FLAG[1] + 2, P.GOLD);          // (the finial)
    for (const sx of [mid - 23, mid + 23]) { rect(sx - 2, 141, 4, 151, P.S); rect(sx - 2, 141, 1, 151, P.H); poly([[sx - 3, 151], [sx + 3, 151], [sx, 163]], P.RF); poly([[sx - 3, 151], [sx, 151], [sx, 163]], P.RL); rect(sx - 0.5, 162, 1, 166, P.GOLD); }
  }
  // ---- the stone panel for the city's arms
  band(-20, 20, 96, 133, 130); rect(-19, 96, 38, 132, P.DD);
  // ---- the weather: soot, heavier at the foot, and rain-streaks under the ledges
  c.globalCompositeOperation = 'source-atop';
  const gv = c.createLinearGradient(0, 0, 0, CG_H); gv.addColorStop(0, 'rgba(10,6,18,0.18)'); gv.addColorStop(0.55, 'rgba(0,0,0,0)'); gv.addColorStop(1, 'rgba(10,6,4,0.36)'); c.fillStyle = gv; c.fillRect(0, 0, CG_W, CG_H);
  for (let i = 0; i < 26; i++) { const x = Math.round(hs(i, 3) * 156 - 78); if (Math.abs(x) < 31) continue; const h = [134, 108, 78][i % 3], len = 6 + Math.round(hs(i, 7) * 18); rect(x, h - len, 1, h, 'rgba(0,0,0,0.17)'); }
  c.globalCompositeOperation = 'source-over';
  grain(c, CG_W, CG_H, 2, 1); chipEdges(c, CG_W, CG_H, 3, 0.11);
  // ---- the arms of the city over the arch (put on after the weather, as the knights are: their colour is cared for)
  { const arms = pragueArms('large', 'paint'); c.drawImage(arms, Math.round(S.X(0) - arms.width / 2), S.Y(132)); }
  // ---- the knights in their niches (put on last too, so that they stay pale against the stone)
  [-1, 1].forEach(dir => { const im = stoneOf(IMG.gy_st3, [62, 52, 68], [208, 198, 204], dir > 0); c.drawImage(im, Math.round(S.X(dir * 59) - im.width / 2), S.Y(14) - im.height); });
  return S.cv;
}

export const cityGateBack = () => back || (back = paintBack());
export const cityGateFront = () => front || (IMG.gy_st3 ? (front = paintFront()) : null);          // (not until the statue is loaded: it is tried again next frame)

// the red pennants on the two roofs, stirring in the wind (x, y: the foot of the gate's middle on the screen)
export function drawPennants(g, x, y, t) {
  for (const dir of [-1, 1]) {
    const fx = Math.round(x + dir * FLAG[0]), fy = Math.round(y - FLAG[1]);
    for (let i = 0; i < 15; i++) {
      const wave = Math.round(Math.sin(t * 0.11 - i * 0.55 + dir * 1.3) * (i / 15) * 2.4), h = Math.max(1, Math.round(7 - i * 0.4));
      g.fillStyle = i % 5 === 3 ? P.REDD : P.RED; g.fillRect(fx + 1 + i, fy + wave + Math.round(i * 0.18), 1, h);
      g.fillStyle = '#c4545a'; g.fillRect(fx + 1 + i, fy + wave + Math.round(i * 0.18), 1, 1);
    }
  }
}
