// ARX NOCTIS - THE FACES BESIDE THEIR WORDS.  While the Stranger or the Lady speaks, a small portrait stands at the left of the box, as tall as the box and the name over it together (ui.js, Dialog).
// The pictures are made from painted stills by tools/talk-portraits.mjs: assets/portraits/talk/<id>.png, each 74x92, of which 68x86 is shown at two screen dots to a pixel (the rim is room for what moves).
// The faces themselves are still - no blinking, no moving lips (the user's choice).  Only what is around them moves:
//   - by the Stranger: the wind stirs the loose ends of his hair, a warm light wavers on him and embers rise past;
//   - the Lady is not quite there: washed to the pale blue of her ghost in the game and seen through (the world shows behind her), drifting slowly and at random between nearly solid and nearly gone,
//     with smoke and pale motes rising about her.  Everything about it is smooth: no ripples, no flicker, no broken picture (the user: that read like a bad television set, not a ghost).
// Without the pictures (a failed load) the boxes are simply drawn as they are for anyone else.

const PW = 74, PH = 92, SW = 68, SH = 86, RIM = 3;          // the stored picture, the part of it that shows, and the margin between
export const faceBacking = id => (id === 'lady' ? 0.5 : 1);          // how solid the frame is behind the picture: behind her, only a dusk (thinner, and she is lost against the morning sky at the end)
export const FACE_DOTS = 1.5;          // pixels of the picture to one game pixel
const IMG = {};
export function addFace(id, img) { IMG[id] = img; }

// whose face goes with the name over a box (HER VOICE is the Lady too); nobody else has one
export function faceOf(name) {
  const u = String(name || '').trim().toUpperCase(), id = u === 'THE STRANGER' ? 'stranger' : u === 'THE LADY' || u === 'HER VOICE' ? 'lady' : null;
  return id && IMG[id] ? id : null;
}

let clock = 0;          // steps in which somebody has been speaking
const STATE = {};
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// the things that drift past: embers by him; smoke and motes about her
const ember = start => ({ x: rnd(2, SW - 2), y: start ? rnd(0, SH) : SH + rnd(0, 18), vx: rnd(-0.05, 0.09), vy: -rnd(0.16, 0.42), p: rnd(0, 6.3), age: start ? rnd(0, 120) : 0, life: rnd(140, 320) });
const puff = start => { const side = Math.random() < 0.8; return { x: side ? (Math.random() < 0.5 ? rnd(-4, 18) : rnd(48, SW + 4)) : rnd(14, 54), y: start ? rnd(10, SH + 10) : SH + rnd(4, 16), r: side ? rnd(8, 17) : rnd(6, 10), vy: -rnd(0.07, 0.17), p: rnd(0, 6.3), a: side ? rnd(0.11, 0.2) : rnd(0.05, 0.09), age: start ? rnd(60, 200) : 0, life: rnd(260, 460) }; };
const mote = start => ({ x: rnd(2, SW - 2), y: start ? rnd(4, SH) : rnd(SH * 0.5, SH + 8), vx: rnd(-0.05, 0.05), vy: -rnd(0.06, 0.18), p: rnd(0, 6.3), age: start ? rnd(0, 100) : 0, life: rnd(120, 260) });
const KINDS = { stranger: [[ember, 7]], lady: [[puff, 9], [mote, 8]] };

function stateOf(id) {
  return STATE[id] || (STATE[id] = { seen: -99, born: 0, from: 0.9, to: 0.9, t0: 0, dur: 90, bits: KINDS[id].map(([make, n]) => Array.from({ length: n }, () => make(true))) });
}

const onFace = (x, y) => x > 17 && x < 52 && y > 20 && y < 66;          // (embers cross his face faintly)

// one step while `id`'s box is up
export function tickFace(id) {
  clock++; const s = stateOf(id);
  if (clock - s.seen > 2) { s.born = clock; s.from = s.to = 0.9; s.t0 = 0; s.dur = rnd(50, 110); }          // (they have just begun, or someone else spoke in between)
  s.seen = clock;
  const t = clock - s.born;
  if (t >= s.t0 + s.dur) {          // HER COMING AND GOING: where she drifts next, and how slowly - now and then far out of the world, and always back again after
    const far = s.to > 0.6 && Math.random() < 0.4;
    s.from = s.to; s.to = far ? rnd(0.2, 0.4) : rnd(0.68, 1); s.t0 = t; s.dur = far || s.from < 0.6 ? rnd(110, 190) : rnd(90, 210);
  }
  s.bits.forEach((list, k) => list.forEach((b, i) => { b.age++; b.y += b.vy; b.x += (b.vx || 0) + Math.sin(b.age * 0.035 + b.p) * 0.09; if (b.age >= b.life || b.y < -(b.r || 2)) list[i] = KINDS[id][k][0](false); }));
}

const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

// HIS HAIR STIRS: two copies of his picture in which the pale loose ends have moved a pixel, in bands that differ between the two
let STIR = null;
function stirred(img) {
  if (STIR) return STIR;
  const src = canvasOf(PW, PH), sg = src.getContext('2d'); sg.drawImage(img, 0, 0);
  const a = sg.getImageData(0, 0, PW, PH).data, at = (x, y) => (y * PW + x) * 4, pale = (x, y) => { const i = at(x, y); return a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11 > 82; };
  const ENDS = [[0, 15, 14, 64, -1], [57, PW - 2, 8, 52, 1], [22, 66, 0, 10, 1]];          // (left of his face, right of it, the crown: x0, x1, y0, y1, which way they move)
  const moved = [0, 1].map(k => {
    const c = canvasOf(PW, PH), g = c.getContext('2d'); g.drawImage(img, 0, 0); const out = g.getImageData(0, 0, PW, PH);
    for (const [x0, x1, y0, y1, d] of ENDS) for (let y = y0; y < y1; y++) {
      if ((y + k * 6) % 12 >= 6) continue;
      for (let x = x0 + 1; x < x1; x++) if (pale(x, y) || pale(x - d, y)) { const to = at(x, y), from = at(x - d, y); for (let n = 0; n < 4; n++) out.data[to + n] = a[from + n]; }
    }
    g.putImageData(out, 0, 0); return c;
  });
  STIR = [img, moved[0], moved[1]]; return STIR;
}

function drawStranger(g, img, s) {
  const wind = Math.sin(clock * 0.019) + Math.sin(clock * 0.047 + 2), hair = stirred(img)[wind > 0.85 ? 1 : wind < -0.85 ? 2 : 0];
  g.drawImage(hair, RIM, RIM, SW, SH, 0, 0, SW, SH);
  const f = (Math.sin(clock * 0.13) + Math.sin(clock * 0.31 + 1) + Math.sin(clock * 0.053)) / 3;          // (a fire somewhere off to the right)
  const warm = g.createLinearGradient(SW, SH * 0.7, 8, 10); warm.addColorStop(0, `rgba(255,150,50,${(0.2 + 0.18 * f).toFixed(3)})`); warm.addColorStop(1, 'rgba(255,150,50,0)');
  g.globalCompositeOperation = 'soft-light'; g.fillStyle = warm; g.fillRect(0, 0, SW, SH);
  g.globalCompositeOperation = 'lighter';
  for (const b of s.bits[0]) {
    const v = Math.sin(Math.PI * Math.min(1, b.age / b.life)) * (0.75 + 0.25 * Math.sin(b.age * 0.4 + b.p)) * (onFace(b.x, b.y) ? 0.25 : 1), x = Math.round(b.x), y = Math.round(b.y);
    g.fillStyle = `rgba(255,${Math.round(120 + 70 * Math.sin(b.p) ** 2)},40,${(0.2 * v).toFixed(3)})`; g.fillRect(x - 1, y - 1, 3, 3);
    g.fillStyle = `rgba(255,190,110,${(0.85 * v).toFixed(3)})`; g.fillRect(x, y, 1, 1);
  }
}

// HER PICTURE AS A GHOST'S: washed to moonlit blue, as her figure in the game is (assets.js, buildLady), and thinned - her face the most solid, the dark about her the least, the smoke at her foot nearly gone
let GHOST = null;
function ghosted(img) {
  if (GHOST) return GHOST;
  const c = canvasOf(PW, PH), g = c.getContext('2d'); g.drawImage(img, 0, 0); const id = g.getImageData(0, 0, PW, PH), p = id.data;
  for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
    const i = (y * PW + x) * 4, L = (0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2]) / 255, k = 1.15 * L, X = x - RIM, Y = y - RIM;
    [12 + 172 * k, 24 + 204 * k, 46 + 240 * k].forEach((v, n) => { p[i + n] = Math.min(255, p[i + n] * 0.3 + v * 0.7); });
    const heart = clamp(1.3 - Math.hypot((X - 34) / 28, (Y - 44) / 42), 0, 1), side = Math.max(0, Math.min(X, SW - 1 - X));
    let a = 0.13 + 0.62 * heart + 0.5 * L; if (Y > 58) a *= 1 - 0.65 * Math.min(1, (Y - 58) / 28); if (side < 5) a *= 0.5 + 0.1 * side;
    p[i + 3] = Math.round(255 * clamp(a, 0, 0.95));
  }
  g.putImageData(id, 0, 0); GHOST = c; return c;
}
// how much of her is here, this step: eased from one random height to the next, setting off and arriving without a jolt
const ease = q => q * q * q * (q * (q * 6 - 15) + 10);
const presence = s => s.from + (s.to - s.from) * ease(clamp((clock - s.born - s.t0) / s.dur, 0, 1));

function drawLady(g, img, s) {
  const art = ghosted(img), here = presence(s);
  g.globalAlpha = here; g.drawImage(art, RIM, RIM, SW, SH, 0, 0, SW, SH);
  g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.24 * here; g.drawImage(art, RIM, RIM, SW, SH, 0, 0, SW, SH);          // (lit from within, pale as her figure is)
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-atop'; g.fillStyle = `rgba(105,180,255,${(0.05 + 0.2 * (1 - here)).toFixed(3)})`; g.fillRect(0, 0, SW, SH);          // (the further gone, the bluer)
  g.globalCompositeOperation = 'source-over';
  for (const b of s.bits[0]) {
    const v = Math.sin(Math.PI * Math.min(1, b.age / b.life)), r = b.r * (0.75 + 0.5 * b.age / b.life);
    const gr = g.createRadialGradient(b.x, b.y, 0, b.x, b.y, r); gr.addColorStop(0, `rgba(150,200,240,${(b.a * v).toFixed(3)})`); gr.addColorStop(0.55, `rgba(120,175,230,${(b.a * v * 0.5).toFixed(3)})`); gr.addColorStop(1, 'rgba(100,160,225,0)');
    g.fillStyle = gr; g.save(); g.translate(b.x, b.y); g.scale(0.7, 1.25); g.translate(-b.x, -b.y); g.beginPath(); g.arc(b.x, b.y, r, 0, Math.PI * 2); g.fill(); g.restore();          // (taller than wide: rising)
  }
  g.globalCompositeOperation = 'lighter';
  for (const b of s.bits[1]) {
    const clear = clamp((Math.hypot((b.x - 34.5) / 17.5, (b.y - 43) / 23) - 0.9) * 2.5, 0, 1);          // (they melt away as they near her face, or they sit in her eyes like glints)
    const v = Math.sin(Math.PI * Math.min(1, b.age / b.life)) * 0.75 * clear, x = Math.round(b.x), y = Math.round(b.y);          // (they swell and die away; they do not twinkle)
    g.fillStyle = `rgba(130,200,255,${(0.2 * v).toFixed(3)})`; g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3);
    g.fillStyle = `rgba(215,242,255,${(0.9 * v).toFixed(3)})`; g.fillRect(x, y, 1, 1);
  }
}

let comp = null, big = null;
// the face, filling (x, y, w, h) of ctx, in game pixels
export function drawFace(ctx, id, x, y, w, h) {
  const img = IMG[id]; if (!img) return; const s = stateOf(id);
  if (!comp) comp = canvasOf(SW, SH);
  const g = comp.getContext('2d'); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.imageSmoothingEnabled = false; g.clearRect(0, 0, SW, SH);
  const come = id === 'lady' ? ease(Math.min(1, (clock - s.born + 1) / 70)) : Math.min(1, (clock - s.born + 1) / 8);          // (she is slow to gather)
  g.save(); if (id === 'lady') drawLady(g, img, s); else drawStranger(g, img, s); g.restore();
  // onto the screen.  At the usual three dots to a game pixel each pixel of the picture is exactly two dots; at other sizes it is enlarged by a whole number first and eased down, so no pixel comes out wider than its neighbour
  const K = ctx.getTransform().a || 3, per = K / FACE_DOTS, dw = SW / FACE_DOTS, dh = SH / FACE_DOTS;
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.globalAlpha *= come;
  if (Math.abs(per - Math.round(per)) < 0.01) { ctx.imageSmoothingEnabled = false; ctx.drawImage(comp, x, y, dw, dh); }
  else {
    const n = Math.ceil(per); if (!big) big = canvasOf(1, 1); if (big.width !== SW * n) { big.width = SW * n; big.height = SH * n; }
    const bg = big.getContext('2d'); bg.imageSmoothingEnabled = false; bg.clearRect(0, 0, big.width, big.height); bg.drawImage(comp, 0, 0, big.width, big.height); ctx.imageSmoothingEnabled = true; ctx.drawImage(big, x, y, dw, dh);
  }
  ctx.restore();
}
