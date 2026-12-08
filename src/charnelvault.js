// THE CHARNEL STACKS: the vault under the Library, full of forgotten, dusty books, that turns into a crypt on the way down to the Catacombs.
// Two layers, each ONE long painting the length of the room (not a tile that repeats), so that what stands behind the hero changes as the room is crossed:
//   the vault's wall (far): arched bays - full shelves, then shelves sagging, broken and spilling, then niches that hold books and the dead alike, then niches of the dead alone;
//   the drifts (nearer): fallen books heaped up out of the pit, standing in leaning towers, giving way to bone.
// Both only MOVE with the camera.  The piles of books and the dust on the two banks are painted into the room's own picture (dressCharnel; where they lie: def.charnel, set by levelgen).
import { W, H, T, hash1, mulberry32 } from './util.js';
import { masonry, grain } from './masonry.js';
import { viaBuffer } from './newzones.js';

const FAR = 0.35, NEAR = 0.65;          // how far each layer moves for one pixel of the camera
const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const rect = (g, x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const wave = x => { const i = Math.floor(x), f = x - i, a = hash1(i * 1.17 + 3), b = hash1((i + 1) * 1.17 + 3); return a + (b - a) * f * f * (3 - 2 * f); };

const SPINES = ['#5e2723', '#273a52', '#2f4b33', '#4a2f53', '#63491d', '#3d3b44', '#6d3a23', '#25434b', '#6e5a3c', '#4f2f1f'];          // (the Library's bindings, faded)
const spineOf = rnd => SPINES[(rnd() * SPINES.length) | 0];
const dust = a => 'rgba(190,176,150,' + a + ')';

// ------------------------------------------------------------------------------------------ small things: books, skulls, bones, webs
function spine(g, x, base, w, h, col, rnd, d = 0.4) {          // a book standing on a shelf
  rect(g, x, base - h, w, h, col); rect(g, x, base - h, 1, h, 'rgba(255,238,214,0.11)'); rect(g, x + w - 1, base - h, 1, h, 'rgba(0,0,0,0.42)');
  if (rnd() < 0.5) rect(g, x, base - h + 3 + ((rnd() * 4) | 0), w, 1, 'rgba(204,170,106,0.42)');
  rect(g, x, base - h, w, 1, dust(d));
}
function flatBook(g, x, base, w, h, col, rnd, d = 0.45) {          // a book lying on its side: its boards, the leaves between them on one end, dust on top
  rect(g, x, base - h, w, h, col); rect(g, x, base - 1, w, 1, 'rgba(0,0,0,0.45)');
  if (h > 2 && rnd() < 0.55) { rect(g, x + 2, base - h + 1, w - 3, h - 2, '#85765a'); if (rnd() < 0.6) rect(g, x + 2, base - h + 1, w - 3, 1, '#a2906e'); }
  else if (rnd() < 0.5) rect(g, x + 2 + ((rnd() * 3) | 0), base - h + 1, 4, 1, 'rgba(204,170,106,0.4)');
  rect(g, x, base - h, w, 1, dust(d));
}
function openBook(g, x, base, rnd) {          // fallen open, face up
  const w = 6 + ((rnd() * 3) | 0), col = spineOf(rnd);
  rect(g, x - w - 1, base - 2, w * 2 + 3, 2, col);
  for (let i = 0; i < w; i++) { const lift = Math.round(Math.sin((i / w) * Math.PI) * 2); rect(g, x - 1 - i, base - 3 - lift, 1, lift + 1, '#b3a27e'); rect(g, x + 1 + i, base - 3 - lift, 1, lift + 1, '#9c8c6c'); if (i % 2) { rect(g, x - 1 - i, base - 3 - lift, 1, 1, '#d0c09a'); rect(g, x + 1 + i, base - 3 - lift, 1, 1, '#bcac88'); } }
}
const SKULL = ['.###.', '#####', '#o#o#', '##o##', '.###.', '.o#o.'];
function skull(g, x, y, body = '#b4a684', shade = '#6b5f45') {
  for (let j = 0; j < 6; j++) for (let i = 0; i < 5; i++) if (SKULL[j][i] !== '.') rect(g, x + i, y + j, 1, 1, SKULL[j][i] === 'o' ? '#100b09' : j > 3 ? shade : body);
}
function bone(g, x, y, len, slope, body = '#9f9170', shade = '#564b36') {          // a long bone lying nearly flat: a shaft and a knuckle at each end
  for (let i = 0; i <= len; i++) { const yy = y + Math.round(i * slope); rect(g, x + i, yy, 1, 1, body); rect(g, x + i, yy + 1, 1, 1, shade); }
  for (const i of [0, len]) { const yy = y + Math.round(i * slope); rect(g, x + i - 1, yy - 1, 2, 2, body); rect(g, x + i - 1, yy + 1, 2, 1, shade); }
}
function webCorner(g, x, y, s, r, rnd) {          // an old web in a corner (s: 1 spreads right, -1 left)
  g.fillStyle = 'rgba(196,190,206,0.2)';
  const spokes = [0.08, 0.5, 0.95, 1.45];
  for (const a of spokes) for (let d = 0; d < r; d++) g.fillRect(Math.round(x + s * Math.cos(a) * d), Math.round(y + Math.sin(a) * d), 1, 1);
  for (let ring = r * 0.35; ring < r; ring += r * 0.22) for (let a = 0.08; a < 1.45; a += 1.4 / ring) if (rnd() < 0.85) g.fillRect(Math.round(x + s * Math.cos(a) * ring * (1 - 0.08 * Math.abs(Math.sin(a * 6.6)))), Math.round(y + Math.sin(a) * ring), 1, 1);
}

// ------------------------------------------------------------------------------------------ the vault's wall
const APEX = 24, SPRING = 80, BAY = 112, MOUTH = 90;
const archTop = (dx, w, apex, spring) => Math.round(apex + (spring - apex) * Math.pow(Math.abs((dx + 0.5) / w * 2 - 1), 2.1));

// the shelves of one bay.  decay: 0 = the Library's, still in their rows; 1 = long forsaken
function shelves(g, x0, w, PH, rnd, decay, lamps) {
  for (let by = 62; by < PH + 30; by += 29) {
    const sag = decay ? 1 + rnd() * 4 : 0.7, broken = decay && rnd() < 0.34, side = rnd() < 0.5;
    const board = dx => { const k = dx / w; return Math.round(by + sag * Math.sin(Math.PI * k) + (broken ? Math.max(0, (side ? k : 1 - k) - 0.4) * 28 : 0)); };
    for (let dx = 3; dx < w - 6;) {
      const bw = 3 + ((rnd() * 4) | 0), bh = 13 + ((rnd() * 11) | 0), base = board(dx + (bw >> 1)), col = spineOf(rnd);
      if (rnd() < (decay ? 0.24 : 0.07)) {          // a gap - or, in the forsaken ones, a few left lying
        if (decay && rnd() < 0.65) { const fw = 9 + ((rnd() * 6) | 0), n = 1 + ((rnd() * 3) | 0); for (let k = 0; k < n; k++) flatBook(g, x0 + dx + ((rnd() * 3) | 0), base - k * 3, fw - ((rnd() * 3) | 0), 3, spineOf(rnd), rnd); dx += fw + 3; }
        else dx += 4 + ((rnd() * 6) | 0);
        continue;
      }
      if (decay && rnd() < 0.18) {          // one slumped against its neighbour
        const lean = 0.25 + rnd() * 0.35, run = Math.round(lean * bh);
        for (let j = 0; j < bh; j++) { const x = x0 + dx + run - Math.round(j * lean); rect(g, x, base - j - 1, bw, 1, col); rect(g, x, base - j - 1, 1, 1, 'rgba(255,238,214,0.12)'); }
        rect(g, x0 + dx, base - bh, bw, 1, dust(0.45)); dx += bw + run; continue;
      }
      spine(g, x0 + dx, base, bw, bh, col, rnd, decay ? 0.55 : 0.34); dx += bw;
    }
    for (let dx = 0; dx < w; dx++) { const y = board(dx); rect(g, x0 + dx, y, 1, 3, '#3b291a'); rect(g, x0 + dx, y, 1, 1, '#5d452d'); rect(g, x0 + dx, y + 3, 1, 2, 'rgba(0,0,0,0.5)'); if (hash1(x0 + dx + by * 3.3) < (decay ? 0.4 : 0.18)) rect(g, x0 + dx, y - 1, 1, 1, dust(0.42)); }
    if (!decay && lamps.length < 40 && rnd() < 0.2) lamps.push({ x: x0 + 8 + ((rnd() * (w - 16)) | 0), y: by - 9, r: 30, rgb: '255,170,80', cold: false, p: rnd() * 6 });
  }
  for (const [dx, col] of [[0, '#332318'], [w - 3, '#2a1c13'], [(w >> 1) - 1, '#2d1e14']]) { rect(g, x0 + dx, APEX, 3, PH, col); rect(g, x0 + dx, APEX, 1, PH, 'rgba(255,220,180,0.09)'); }
  if (decay) { for (const [x, s] of [[x0 + 1, 1], [x0 + w - 1, -1]]) if (rnd() < 0.8) webCorner(g, x, SPRING - 8 + ((rnd() * 60) | 0), s, 16 + rnd() * 14, rnd);
    for (let i = 0; i < 46; i++) { const x = x0 + 4 + rnd() * (w - 18), y = 205 + rnd() * rnd() * 80 + Math.abs(x - x0 - w / 2) * 0.35; flatBook(g, x, y, 8 + ((rnd() * 7) | 0), 3, spineOf(rnd), rnd); } }          // (what has slid down and lies where it fell)
}

// the niches of one bay.  books: how many of them hold books rather than the dead (0..1)
function niches(g, x0, w, PH, rnd, books, lamps) {
  const across = 3, nw = Math.floor((w - 6) / across);
  for (let y = 54, row = 0; y < PH; y += 27, row++) for (let i = 0; i < across; i++) {
    const x = x0 + 4 + i * nw + ((rnd() * 2) | 0), width = nw - 5 - ((rnd() * 2) | 0), h = 17 + ((rnd() * 3) | 0), sill = y + h;
    for (let dx = 0; dx < width; dx++) { const top = y + Math.round(6 * Math.pow(Math.abs((dx + 0.5) / width * 2 - 1), 2)); rect(g, x + dx, top, 1, sill - top, '#06080a'); rect(g, x + dx, top - 1, 1, 1, '#47504f'); rect(g, x + dx, top, 1, 2, 'rgba(0,0,0,0.55)'); }
    rect(g, x - 2, sill, width + 4, 2, '#4d5654'); rect(g, x - 2, sill, width + 4, 1, '#667170'); rect(g, x - 1, sill + 2, width + 2, 1, 'rgba(0,0,0,0.55)');
    if (rnd() < 0.14) rect(g, x + 2 + ((rnd() * (width - 4)) | 0), sill, 1, 2, '#12161a');          // (a break in the sill)
    const k = rnd();
    if (k < books) {          // someone ran out of shelves
      if (rnd() < 0.5) { let yy = sill; for (let n = 2 + ((rnd() * 3) | 0); n > 0; n--) { flatBook(g, x + 3 + ((rnd() * 4) | 0), yy, 10 + ((rnd() * 5) | 0), 3, spineOf(rnd), rnd); yy -= 3; } }
      else for (let dx = 2; dx < width - 5;) { const bw = 3 + ((rnd() * 3) | 0); spine(g, x + dx, sill, bw, 8 + ((rnd() * 6) | 0), spineOf(rnd), rnd, 0.55); dx += bw + (rnd() < 0.2 ? 2 : 0); }
    } else if (k < books + 0.42) { bone(g, x + 3, sill - 3, width - 8, (rnd() - 0.5) * 0.12); skull(g, x + 3 + ((rnd() * (width - 10)) | 0), sill - 8); }
    else if (k < books + 0.62) { for (let n = 2 + ((rnd() * 3) | 0), j = 0; j < n; j++) bone(g, x + 3 + ((rnd() * 3) | 0), sill - 3 - j * 3, width - 8 - ((rnd() * 4) | 0), (rnd() - 0.5) * 0.1); }          // (laid side by side, never across one another)
    else if (rnd() < 0.55) webCorner(g, x + 1, y + 3, 1, 9 + rnd() * 5, rnd);
    if (books === 0 && lamps.length < 60 && rnd() < 0.07) lamps.push({ x: x + (width >> 1), y: sill - 6, r: 26, rgb: '90,190,190', cold: true, p: rnd() * 6 });
  }
}

function paintWall(room) {
  const PW = Math.ceil(W + (room.pw - W) * FAR) + 12, PH = Math.ceil(H + (room.ph - H) * FAR) + 12;
  const c = canvasOf(PW, PH), g = c.getContext('2d'), rnd = mulberry32(977), lamps = [];
  masonry(g, 0, 0, PW, PH, { tones: [['#322a27', 5], ['#3a312d', 3], ['#2b2424', 2]], mortar: '#1a1413', seed: 41, course: 9, block: 17, wear: 1.5, hi: 'rgba(222,204,184,0.11)', fleck: 'rgba(222,204,184,0.08)' });
  const bays = []; for (let x = -34; x < PW; x += BAY) bays.push(x + (BAY - MOUTH) / 2);
  for (const ox of bays) {
    const u = (ox + MOUTH / 2) / PW;          // how far along the way from the Library (0) to the Crypts (1)
    const stone = u < 0.5 ? '#4a3e37' : '#434a49';
    for (let dx = -7; dx < MOUTH + 7; dx++) { const top = archTop(dx + 7, MOUTH + 14, APEX - 9, SPRING); rect(g, ox + dx, top, 1, SPRING - top + 4, stone); rect(g, ox + dx, top, 1, 1, 'rgba(255,235,210,0.2)'); }          // the arch's own stones
    for (let dx = 4; dx < MOUTH - 3; dx += 9) { const top = archTop(dx, MOUTH, APEX, SPRING), lean = (dx / MOUTH - 0.5) * 8; for (let j = 1; j < 9; j++) rect(g, ox + dx + Math.round(lean * j / 8), top - j, 1, 1, 'rgba(0,0,0,0.5)'); }
    g.save(); g.beginPath(); for (let dx = 0; dx < MOUTH; dx++) { const top = archTop(dx, MOUTH, APEX, SPRING); g.rect(ox + dx, top, 1, PH - top); } g.clip();
    rect(g, ox, 0, MOUTH, PH, u < 0.52 ? '#140e0b' : '#101416');
    if (u < 0.29) shelves(g, ox, MOUTH, PH, rnd, 0, lamps);
    else if (u < 0.53) shelves(g, ox, MOUTH, PH, rnd, 1, lamps);
    else {
      masonry(g, ox, APEX, MOUTH, PH - APEX, { tones: [['#222827', 4], ['#272e2d', 3], ['#1d2222', 2]], mortar: '#0f1313', seed: 77, course: 8, block: 15, wear: 1.7, hi: 'rgba(190,215,210,0.09)', fleck: 'rgba(190,215,210,0.07)' });
      niches(g, ox, MOUTH, PH, rnd, u < 0.7 ? 0.5 : 0, lamps);
    }
    for (let dx = 0; dx < MOUTH; dx++) { const top = archTop(dx, MOUTH, APEX, SPRING); rect(g, ox + dx, top, 1, 3, 'rgba(0,0,0,0.65)'); rect(g, ox + dx, top + 3, 1, 4, 'rgba(0,0,0,0.3)'); }          // (the shadow under the arch)
    g.restore();
  }
  for (const ox of bays) {          // the piers between the bays, with a worn capital where the arch springs
    const x = ox + MOUTH + 1, w = BAY - MOUTH - 2, cold = (x + w / 2) / PW > 0.5;
    masonry(g, x, SPRING, w, PH - SPRING, { tones: cold ? [['#394140', 4], ['#414a49', 3]] : [['#42362f', 4], ['#4b3e35', 3]], mortar: '#181314', seed: 13, course: 11, block: 22, wear: 1.8 });
    rect(g, x, SPRING, 2, PH - SPRING, 'rgba(255,232,205,0.12)'); rect(g, x + w - 4, SPRING, 4, PH - SPRING, 'rgba(0,0,0,0.38)');
    for (const [dy, grow, col] of [[-3, 5, cold ? '#566160' : '#655246'], [0, 3, cold ? '#3d4645' : '#493b32'], [3, 1, cold ? '#2c3333' : '#352b25']]) rect(g, x - grow, SPRING + dy, w + grow * 2, 3, col);
    rect(g, x - 5, SPRING - 3, w + 10, 1, 'rgba(255,235,210,0.24)'); rect(g, x - 1, SPRING + 6, w + 2, 2, 'rgba(0,0,0,0.45)');
  }
  const tone = g.createLinearGradient(0, 0, PW, 0); tone.addColorStop(0, 'rgba(130,66,12,0.17)'); tone.addColorStop(0.45, 'rgba(80,62,48,0.12)'); tone.addColorStop(0.62, 'rgba(34,62,66,0.14)'); tone.addColorStop(1, 'rgba(8,74,92,0.24)'); g.fillStyle = tone; g.fillRect(0, 0, PW, PH);
  const shade = g.createLinearGradient(0, 0, 0, PH); shade.addColorStop(0, 'rgba(0,0,0,0.6)'); shade.addColorStop(0.28, 'rgba(0,0,0,0.05)'); shade.addColorStop(0.68, 'rgba(0,0,0,0.12)'); shade.addColorStop(1, 'rgba(0,0,0,0.72)'); g.fillStyle = shade; g.fillRect(0, 0, PW, PH);
  grain(g, PW, PH, 5, 0.8);
  return { c, lamps };
}

// ------------------------------------------------------------------------------------------ the drifts of fallen books, and of bone
function paintDrifts(room) {
  const PW = Math.ceil(W + (room.pw - W) * NEAR) + 12, PH = Math.ceil(H + (room.ph - H) * NEAR) + 12;
  const c = canvasOf(PW, PH), g = c.getContext('2d'), rnd = mulberry32(313);
  const crest = x => 228 + 74 * ss(0.12, 0.9, x / PW) + (wave(x / 41) - 0.5) * 38 + (wave(x / 13 + 9) - 0.5) * 9;          // (lower toward the Crypts' end, as the banks are)
  for (let x = 0; x < PW; x++) rect(g, x, crest(x) + 4, 1, PH, x / PW < 0.6 ? '#150f0c' : '#121110');
  // leaning towers of books standing up out of the heap, and the ribs of fallen bookcases
  for (let x = 46; x < PW * 0.66; x += 48 + rnd() * 66) {
    if (rnd() < 0.32) {          // a bookcase gone over on its side, its boards still in it
      const h = 40 + rnd() * 34, lean = (rnd() - 0.5) * 0.7, base = crest(x) + 14;
      for (let j = 0; j < h; j++) for (const dx of [0, 22]) rect(g, x + dx + j * lean, base - j, 3, 1, '#35251a');
      for (let j = 12; j < h; j += 15) { for (let dx = 0; dx < 25; dx++) rect(g, x + dx + j * lean, base - j + Math.round(dx * 0.12), 1, 2, '#3f2d1f'); for (let dx = 3; dx < 18; dx += 4) if (rnd() < 0.5) spine(g, x + dx + j * lean, base - j + Math.round(dx * 0.12), 3, 7 + ((rnd() * 5) | 0), spineOf(rnd), rnd); }
      continue;
    }
    let y = crest(x) + 8, off = 0; const lean = (rnd() - 0.5) * 1.1;
    for (let n = 6 + ((rnd() * 11) | 0), k = 0; k < n; k++) { const w = 10 + ((rnd() * 8) | 0), h = 3 + (rnd() < 0.35 ? 1 : 0); off += lean + (rnd() - 0.5) * 2.2; flatBook(g, x + off - w / 2, y, w, h, spineOf(rnd), rnd, 0.4); y -= h; }
  }
  // coffin lids and broken stone, further on
  for (let x = PW * 0.66; x < PW - 20; x += 52 + rnd() * 60) {
    const h = 30 + rnd() * 30, lean = (rnd() - 0.5) * 0.9, base = crest(x) + 16, w = 12 + ((rnd() * 4) | 0);
    for (let j = 0; j < h; j++) { const in_ = j > h - 5 ? j - (h - 5) : 0; rect(g, x + j * lean + in_, base - j, w - in_ * 2, 1, '#394140'); rect(g, x + j * lean + in_, base - j, 2, 1, '#566160'); rect(g, x + j * lean + w - 3 - in_, base - j, 3, 1, '#232929'); }
  }
  // the heap itself: laid from the bottom up, so that what lies higher lies over what lies under it
  for (let y = PH + 2; y > 160; y -= 3) for (let x = -12 + rnd() * 6; x < PW; x += 7 + rnd() * 7) {
    if (y < crest(x + 6) + rnd() * 5) continue;
    if (rnd() < ss(0.48, 0.74, x / PW)) { if (rnd() < 0.12) skull(g, x, y - 5); else bone(g, x, y - 2, 6 + ((rnd() * 9) | 0), (rnd() - 0.5) * 0.7); }
    else if (rnd() < 0.05) openBook(g, x + 6, y, rnd);
    else flatBook(g, x, y + ((rnd() * 2) | 0), 8 + ((rnd() * 9) | 0), 3 + (rnd() < 0.25 ? 1 : 0), spineOf(rnd), rnd, 0.35);
  }
  // sunk into the shadow of the pit: it is far below, and nothing to stand on
  g.globalCompositeOperation = 'source-atop';
  const deep = g.createLinearGradient(0, 160, 0, PH); deep.addColorStop(0, 'rgba(12,9,18,0.46)'); deep.addColorStop(0.45, 'rgba(9,7,14,0.64)'); deep.addColorStop(1, 'rgba(3,2,6,0.92)'); g.fillStyle = deep; g.fillRect(0, 0, PW, PH);
  g.globalCompositeOperation = 'source-over';
  return c;
}

let KEPT = null;
function strips(room) {
  const key = room.pw + 'x' + room.ph;
  if (!KEPT || KEPT.key !== key) { const wall = paintWall(room); KEPT = { key, wall: wall.c, lamps: wall.lamps, drifts: paintDrifts(room) }; }
  return KEPT;
}

const mod = (v, m) => ((v % m) + m) % m;
function paint(g, room, camX, camY, t) {
  const S = strips(room), at = (layer, k) => [clamp(Math.round(camX * k), 0, layer.width - W), clamp(Math.round(camY * k), 0, layer.height - H)];
  const [fx, fy] = at(S.wall, FAR);
  g.drawImage(S.wall, fx, fy, W, H, 0, 0, W, H);
  g.fillStyle = 'rgba(8,5,9,0.2)'; g.fillRect(0, 0, W, H);          // (the dead air between)
  g.save(); g.globalCompositeOperation = 'lighter';          // candles left burning among the shelves; further on, a cold light in some of the niches
  for (const L of S.lamps) {
    const x = L.x - fx, y = L.y - fy; if (x < -L.r || x > W + L.r || y < -L.r || y > H + L.r) continue;
    const a = L.cold ? 0.13 + 0.05 * Math.sin(t * 0.019 + L.p) : 0.15 + 0.022 * Math.sin(t * 0.13 + L.p) + 0.014 * Math.sin(t * 0.37 + L.p * 2);
    const gr = g.createRadialGradient(x, y, 1, x, y, L.r); gr.addColorStop(0, 'rgba(' + L.rgb + ',' + a.toFixed(3) + ')'); gr.addColorStop(1, 'rgba(' + L.rgb + ',0)'); g.fillStyle = gr; g.fillRect(x - L.r, y - L.r, L.r * 2, L.r * 2);
  }
  g.restore();
  for (const L of S.lamps) { if (L.cold) continue; const x = L.x - fx, y = L.y - fy; if (x < -2 || x > W + 2 || y < -2 || y > H + 8) continue; rect(g, x - 1, y + 3, 3, 6, '#8d7f66'); rect(g, x - 1, y + 3, 1, 6, '#b3a384'); rect(g, x, y + (Math.sin(t * 0.21 + L.p) > 0.2 ? 0 : 1), 1, 3, '#e8a24c'); rect(g, x, y + 2, 1, 1, '#ffe3a0'); }
  const [nx, ny] = at(S.drifts, NEAR);
  g.drawImage(S.drifts, nx, ny, W, H, 0, 0, W, H);
  const far = clamp(camX / Math.max(1, room.pw - W), 0, 1), r = Math.round(204 - 70 * far), gg = Math.round(188 - 6 * far), b = Math.round(152 + 34 * far);          // dust hanging in the air, greyer-blue toward the Crypts
  for (let i = 0; i < 34; i++) {
    const x = mod(hash1(i * 5.7) * 900 - camX * 0.55 + Math.sin(t * 0.006 + i) * 14, W + 20) - 10, y = mod(hash1(i * 3.1 + 7) * 600 + t * (0.04 + hash1(i) * 0.09) - camY * 0.55, H + 20) - 10;
    rect(g, x, y, 1, 1, 'rgba(' + r + ',' + gg + ',' + b + ',' + (0.18 + 0.2 * Math.abs(Math.sin(t * 0.013 + i * 2.1))).toFixed(3) + ')');
  }
}
export const drawCharnelVault = (g, room, camX, camY, t) => viaBuffer(g, paint, room, camX, camY, t);

// ------------------------------------------------------------------------------------------ on the banks (painted into the room's own picture, behind the hero)
// def.charnel = { dust: [[first column, last + 1, floor row]], piles: [[column, floor row, books high]] }
export function dressCharnel(g, room) {
  const set = room.charnel;
  for (const [a, z, gy] of set.dust || []) for (let x = a * T; x < z * T; x++) {          // dust lies thick on the Library's floor
    const h = hash1(x * 3.7 + gy), y = gy * T;
    if (h < 0.62) rect(g, x, y, 1, 1, dust((0.2 + h * 0.6).toFixed(2))); if (h > 0.86) rect(g, x, y + 1, 2, 1, dust(0.28)); if (h > 0.965) rect(g, x, y - 1, 3, 1, dust(0.5));
  }
  (set.piles || []).forEach(([col, gy, n], i) => {
    const rnd = mulberry32(131 + i * 977), cx = Math.round(col * T), base = gy * T;
    rect(g, cx - 10, base - 1, n > 5 ? 30 : 20, 1, 'rgba(0,0,0,0.45)');
    for (let s = 0; s < (n > 5 ? 2 : 1); s++) {
      let y = base, x = cx + (s ? 13 : 0); const high = s ? Math.ceil(n * 0.5) : n;
      for (let k = 0; k < high; k++) { const w = 14 - (k >> 2) - ((rnd() * 4) | 0), h = 3 + (rnd() < 0.3 ? 1 : 0); flatBook(g, x - (w >> 1) + ((rnd() * 5) | 0) - 2, y, w, h, spineOf(rnd), rnd, 0.6); y -= h; }
      if (rnd() < 0.45) openBook(g, x + ((rnd() * 3) | 0), y, rnd);
    }
    openBook(g, cx + (rnd() < 0.5 ? -17 : n > 5 ? 28 : 16), base, rnd);          // (one fallen from it)
    rect(g, cx - 13 + ((rnd() * 8) | 0), base - 1, 6, 1, '#a2906e');          // (and a loose leaf)
  });
}
