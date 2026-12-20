// THE GEARS OF THE CLOCKWORK, painted pixel by pixel like the sprites around them: hard edges (no anti-aliasing), a one-pixel dark outline, a short ramp of colour lit from above and to the left,
// a bevel on every edge of the rim that faces the light, and no gradients.  Nothing is ever rotated as a bitmap (that smears the pixels): a turning wheel is painted again a little further round, and it
// steps from one drawing to the next the way a sprite does - a pixel or two at a time at the tips of its teeth.  On the rim and the hub the light stays where it is.  THE SPOKES DO NOT TAKE THEIR SHADING
// FROM THE LIGHT: each is the same on both sides and carries it round with it, because a lit side and a dark side on a turning spoke swapped over at a stroke, and patches of shade slid across it.
// A wheel is two pieces, because its parts do not repeat at the same turn:
//   THE RIM (the teeth and the band they stand on) looks the same again after one tooth's turn, so it is painted in a handful of frames that are kept and used over and over (the great wheels' on
//   a worker thread, gearworker.js);
//   THE WEB (the hub, its rivets and the spokes) repeats only after a whole spoke's turn - tens of frames on a great wheel, far too many to keep - so it is painted for the step the wheel is at,
//   and kept only a moment: on the spot for the small wheels, on the worker for the great ones (the step before stands in until it comes back).
// (The first version made one picture of both and cycled a tooth's worth of frames: the spokes jumped back one tooth every tooth.)  Wheels of radius 11 or less have no web: one piece.
// Tooth k stands at the angle 2*PI*k/n when the wheel is not turned, and spoke 0 points the same way.
const TAU = Math.PI * 2;
const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const hex = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };

// dark to light: the outline, two shadows, the plain face, a lit face, a highlight, a glint
const RAMPS = [
  ['#120a06', '#2b1b09', '#4d3512', '#7b5a1f', '#a8822e', '#d8b258', '#f6e4a0'],          // 0  brass, as the slabs and the hands are
  ['#0b0a10', '#18161f', '#2a2835', '#403d4f', '#5d5974', '#8884a2', '#bcb8d0'],          // 1  iron
  ['#0c0804', '#1d1209', '#36240f', '#5c4119', '#85602a', '#b48a40', '#e0b868'],          // 2  dark bronze
].map(r => r.map(hex));
const LX = -0.62, LY = -0.78;          // the way to the light (up and to the left)

// the steps a wheel turns in: a frame of the rim for about every so many pixels the tip of a tooth travels - the small wheels, which are near and bright and cost little to keep, in the finest steps
const frames = (R, n) => Math.max(4, Math.min(24, Math.ceil(TAU * R / n / (R < 56 ? 1.25 : R < 110 ? 1.8 : 2.5))));
const clamp6 = v => (v < 1 ? 1 : v > 6 ? 6 : v);

// the proportions of a wheel of radius R
const DIMS = new Map();
function dims(R) {
  let d = DIMS.get(R); if (d) return d;
  const th = Math.max(2, Math.round(R * 0.16)), root = R - th, rimW = Math.max(3, Math.round(R * 0.17));
  d = { th, root, rimIn: root - rimW, hubR: Math.max(2.3, R * 0.22), axleR: Math.max(0.9, R * 0.065), sp: R > 40 ? 6 : R > 21 ? 5 : R > 11 ? 4 : 0, spHalf: Math.max(1.6, R * 0.085 + 1.1), fillet: R * 0.16, bw: R > 90 ? 3 : R > 14 ? 2 : 1, whole: R <= 11 };
  DIMS.set(R, d); return d;
}

// ---------------------------------------------------------------- THE RIM (and, for the smallest wheels, the whole)
// what each pixel of a wheel of radius R is, as a distance and a direction from its middle: the same for every wheel of that size, so it is worked out once
const POLAR = new Map();
function polar(R) {
  let p = POLAR.get(R); if (p) return p;
  const S = Math.ceil(R * 2) + 4, C = S / 2, r = new Float32Array(S * S), a = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const px = x + 0.5 - C, py = y + 0.5 - C; r[y * S + x] = Math.sqrt(px * px + py * py); a[y * S + x] = Math.atan2(py, px); }
  p = { S, r, a }; POLAR.set(R, p); if (POLAR.size > 16) POLAR.delete(POLAR.keys().next().value);
  return p;
}
let SC = null;          // (scratch space, kept between wheels so that none has to be made again)
function scratch(N) {
  if (!SC || SC.N < N) SC = { N, solid: new Uint8Array(N), part: new Uint8Array(N), e: new Float32Array(N), v: new Int8Array(N) };
  return SC;
}

export function paintPixels(R, n, style, phi) {          // (pure arithmetic: it runs on the main thread for small wheels and on a worker for big ones)
  const { S, r: pr, a: pa } = polar(R), C = S / 2, N = S * S, ramp = RAMPS[style];
  const { solid, part, e, v: idx } = scratch(N); solid.fill(0, 0, N); part.fill(0, 0, N); idx.fill(-1, 0, N);
  const { root, th, rimIn, hubR, axleR, bw, whole } = dims(R), pitch = TAU / n, hw = pitch / 2, tip = hw * 0.34, base = hw * 0.86;
  // ---- the shape: which pixels are metal, and which part of the wheel each belongs to (1 rim and teeth, 2 the plate of a tiny wheel, 3 its hub)
  for (let i = 0; i < N; i++) {
    const r = pr[i]; if (r > R + 0.6 || (r < rimIn && !whole)) continue;
    const th0 = pa[i] - phi, t = th0 - Math.floor(th0 / pitch) * pitch;
    const dd = t > hw ? pitch - t : t, edge = dd <= tip ? R : dd >= base ? root : root + th * (base - dd) / (base - tip);
    if (r > edge) continue;
    solid[i] = 1; part[i] = r >= rimIn ? 1 : r <= hubR ? 3 : 2;
  }
  // ---- how far each metal pixel is from the nearest gap (or the outside)
  for (let i = 0; i < N; i++) e[i] = solid[i] ? 1e3 : 0;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x; if (!solid[i]) continue; let m = e[i];
    m = Math.min(m, (x > 0 ? e[i - 1] : 0) + 1, (y > 0 ? e[i - S] : 0) + 1, (x > 0 && y > 0 ? e[i - S - 1] : 0) + 1.414, (x < S - 1 && y > 0 ? e[i - S + 1] : 0) + 1.414); e[i] = m;
  }
  for (let y = S - 1; y >= 0; y--) for (let x = S - 1; x >= 0; x--) {
    const i = y * S + x; if (!solid[i]) continue; let m = e[i];
    m = Math.min(m, (x < S - 1 ? e[i + 1] : 0) + 1, (y < S - 1 ? e[i + S] : 0) + 1, (x < S - 1 && y < S - 1 ? e[i + S + 1] : 0) + 1.414, (x > 0 && y < S - 1 ? e[i + S - 1] : 0) + 1.414); e[i] = m;
  }
  // ---- the colour of each: the outline, then a bevel (lit on the edges that face up and to the left, dark on the others), then the face
  const E = (x, y) => (x < 0 || y < 0 || x >= S || y >= S ? 0 : e[y * S + x]);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x; if (!solid[i]) continue;
    const d = e[i], kind = part[i], r = pr[i], px = x + 0.5 - C, py = y + 0.5 - C; let v;
    if (d <= 1.01) v = 0;                                                                                         // the outline
    else if (d <= 1 + bw) {                                                                                       // the bevel
      const gx = E(x + 1, y) - E(x - 1, y), gy = E(x, y + 1) - E(x, y - 1), m = Math.sqrt(gx * gx + gy * gy), lit = m < 0.5 ? 0 : -(gx * LX + gy * LY) / m;          // (the edge faces away from where the distance grows)
      v = lit > 0.25 ? (d <= 2.01 ? 6 : 5) : lit < -0.25 ? (d <= 2.01 ? 1 : 2) : 3;
    } else if (kind === 3) v = r <= axleR ? 0 : clamp6(Math.round(3 + (px * LX + py * LY) / hubR * 1.7));          // (a tiny wheel's hub: a raised dome with the axle hole)
    else {
      const k = (px * LX + py * LY) / R;                                                                          // (a slow shading across a face, in bands: lighter up and to the left)
      v = k > 0.3 ? 4 : k < -0.55 ? 2 : 3;
      if (R >= 18 && kind === 1 && Math.abs(r - (root - 1.6)) < 0.55) v = 1;                                      // (a groove running round the rim, where the teeth meet it)
    }
    idx[i] = v;
  }
  const out = new Uint8ClampedArray(N * 4);
  for (let i = 0; i < N; i++) { const v = idx[i]; if (v < 0) continue; const col = ramp[v], o = i * 4; out[o] = col[0]; out[o + 1] = col[1]; out[o + 2] = col[2]; out[o + 3] = 255; }
  return { S, data: out };
}
const toCanvas = (S, data) => { const c = canvasOf(S, S); c.getContext('2d').putImageData(new ImageData(data, S, S), 0, 0); return c; };

// the rim pictures are kept, up to a limit (a room's great gears add up), the longest unused going first
const CACHE = new Map(), COMPLETE = new Set(), CAP = 8e6; let held = 0;
const keep = (key, c) => {
  CACHE.set(key, c); held += c.width * c.height;
  while (held > CAP && CACHE.size > 1) { const old = CACHE.keys().next().value, oc = CACHE.get(old); CACHE.delete(old); held -= oc.width * oc.height; COMPLETE.delete(old.slice(0, old.lastIndexOf('_'))); }
};
// A wheel of radius 56 or more takes a good few thousandths of a second to paint (a great one, a good many, and far more on a phone), which would stop the game for a moment: those are painted on a
// worker thread (gearworker.js).  A wheel that cannot be shown at all goes first, then the rim frame wanted now, and the rest waits its turn; the jobs are not all sent at once, and one nobody has
// asked for in a moment (the hero has left the room) is dropped.  Until a picture comes back the last one the wheel had stands in - so only the first time a room is entered is nothing drawn for a
// moment (they are far-off and dim).  Without workers they are painted on the spot, but never more than one in a while.
const PENDING = new Map(), WANT = new Map(); let worker = null, workerOk = typeof Worker !== 'undefined', nextBig = 0, inflight = 0;
function ensureWorker() {
  if (!worker && workerOk) {
    try {
      worker = new Worker(new URL('./gearworker.js', import.meta.url), { type: 'module' });
      worker.onmessage = e => { const m = e.data, job = PENDING.get(m.key); PENDING.delete(m.key); inflight = Math.max(0, inflight - 1); if (m.web) storeSpokes(m.key, job ? job.k : NaN, m.W, m.data); else keep(m.key, toCanvas(m.S, m.data)); pump(); };
      worker.onerror = () => { workerOk = false; worker = null; PENDING.clear(); WANT.clear(); inflight = 0; };
    } catch (err) { workerOk = false; worker = null; }
  }
  return !!worker;
}
function want(key, R, n, style, phi, urgent, k) {          // (urgent: 3 a picture without which the wheel cannot be shown at all, 2 the rim frame wanted now, 1 newer spokes and the rest of a rim's turn)
  const w = WANT.get(key), now = performance.now();
  if (w) { w.stamp = now; w.phi = phi; w.k = k; if (urgent > w.urgent) w.urgent = urgent; }          // (a newer step takes the older one's place, and keeps its turn in the queue)
  else WANT.set(key, { R, n, style, phi, k, urgent, since: now, stamp: now });
}
function pump() {
  if (!worker) return;
  const now = performance.now();
  while (inflight < 3) {
    let best = null, bk = null;
    for (const [k, w] of WANT) { if (now - w.stamp > 600) { WANT.delete(k); continue; } if (!PENDING.has(k) && (!best || w.urgent > best.urgent || (w.urgent === best.urgent && w.since < best.since))) { best = w; bk = k; } }
    if (!best) break;
    WANT.delete(bk); PENDING.set(bk, best); inflight++; worker.postMessage({ key: bk, web: bk.charCodeAt(0) === 119, R: best.R, n: best.n, style: best.style, phi: best.phi });          // (a web's key starts with w)
  }
}
const nearest = (gk, f, F) => { for (let d = 1; d <= F >> 1; d++) for (const k of [f - d, f + d]) { const near = CACHE.get(gk + '_' + ((k + F) % F)); if (near) return near; } return null; };

// the rim of the wheel at frame f of F (null if a great wheel is still being painted for the first time)
function rimImage(R, n, style, f, F) {
  const gk = R + '_' + n + '_' + style, key = gk + '_' + f, hit = CACHE.get(key), big = R >= 56, pitch = TAU / n;
  const topUp = () => {          // (ask for what is missing of the wheel's turn, the frame wanted first)
    let all = true; const none = !CACHE.has(key) && !nearest(gk, f, F);
    for (let j = 0; j < F; j++) { const g = (f + j) % F, k = gk + '_' + g; if (CACHE.has(k)) continue; all = false; if (!PENDING.has(k)) want(k, R, n, style, g / F * pitch, j === 0 ? (none ? 3 : 2) : 1); }
    if (all) COMPLETE.add(gk); else pump();
  };
  if (hit) { CACHE.delete(key); CACHE.set(key, hit); if (big && workerOk && !COMPLETE.has(gk)) topUp(); return hit; }
  if (big && ensureWorker()) { topUp(); return nearest(gk, f, F); }
  const t0 = big ? performance.now() : 0;
  if (big && t0 < nextBig) { const near = nearest(gk, f, F); if (near) return near; }
  const r = paintPixels(R, n, style, f / F * pitch), c = toCanvas(r.S, r.data); keep(key, c);
  if (big) { const t1 = performance.now(); nextBig = t1 + Math.max(14, 3 * (t1 - t0)); }
  return c;
}

// ---------------------------------------------------------------- THE WEB: the hub, its rivets and the spokes, painted for the step the wheel is at
// (the pixels of the web only: where each lies, as a distance and a direction from the middle)
const WPOLAR = new Map();
function wpolar(R) {
  let p = WPOLAR.get(R); if (p) return p;
  const { S, r: pr, a: pa } = polar(R), W = 2 * (Math.ceil(dims(R).rimIn) + 2), off = (S - W) / 2, r = new Float32Array(W * W), a = new Float32Array(W * W);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { r[y * W + x] = pr[(y + off) * S + x + off]; a[y * W + x] = pa[(y + off) * S + x + off]; }
  p = { W, r, a }; WPOLAR.set(R, p); if (WPOLAR.size > 48) WPOLAR.delete(WPOLAR.keys().next().value);
  return p;
}
const RIVET = [[0, 0, 4], [-1, -1, 6], [1, 1, 1], [1, 0, 2], [0, 1, 2], [-1, 0, 5], [0, -1, 5]];
function paintWeb(R, style, phi, buf) {
  const { W, r: pr, a: pa } = wpolar(R), C = W / 2, ramp = RAMPS[style], { hubR, axleR, sp, spHalf, fillet, rimIn } = dims(R), spPitch = TAU / sp, inv = 1 / spPitch, ph = phi * inv, ifil = 1 / fillet, flank = R > 90 ? 3 : R > 40 ? 2 : 1;
  buf.fill(0, 0, W * W * 4);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, r = pr[i]; if (r >= rimIn) continue;          // (from the rim outwards the rim's own picture covers it)
    const px = x + 0.5 - C, py = y + 0.5 - C; let v;
    if (r <= hubR) {                                                                                               // the hub: a raised boss, its dome lit from the light
      const dome = (px * LX + py * LY) / hubR;
      if (r <= axleR) v = 0;                                                                                       // (the axle hole)
      else if (hubR >= 3 && r > hubR - 1) v = 0;                                                                   // (its outline)
      else if (hubR >= 4.5 && r > hubR - 2) v = dome > 0.2 ? 5 : 1;                                                // (the edge of the boss against the spokes)
      else if (hubR >= 4.5 && r <= axleR + 1) v = dome < 0 ? 5 : 2;                                                // (the collar round the axle: the lit lip is on the far side)
      else v = clamp6(Math.round(3 + dome * 1.7));
    } else {
      const u = pa[i] * inv - ph, sn = u - Math.floor(u), left = sn < 0.5, du = (left ? sn : 1 - sn) * spPitch, f = 1 - (r - hubR) * ifil, hwid = spHalf + (f > 0 ? 1.1 * f : 0);          // (the spokes widen where they meet the hub)
      if (r * du * 0.9 > hwid) continue;                                                                           // (well clear of every spoke: no need to work it out)
      const lat = r * Math.sin(du); if (lat > hwid) continue;
      // a spoke's colour goes by where the pixel lies across it and by nothing else, the same on both sides: nothing on it can change as it turns.  (One side lit from the light and the other
      // dark was right for a still wheel, but on a turning one a whole edge switched from one to the other at a stroke.)
      const d = hwid - lat;                                                                                        // (how far in from the edge, in pixels)
      if (d < 1) v = 0;                                                                                            // the outline
      else if (d < 1 + flank) v = 2;                                                                               // the flanks of a rounded bar, falling away
      else if (R >= 50 && lat < 0.9 && r > hubR + 2 && r < rimIn - 2) v = 2;                                       // (a flute down the middle of each broad spoke)
      else v = lat < hwid * 0.4 ? 4 : 3;                                                                           // and its crown
    }
    const c = ramp[v], o = i * 4; buf[o] = c[0]; buf[o + 1] = c[1]; buf[o + 2] = c[2]; buf[o + 3] = 255;
  }
  if (hubR >= 9) {                                                                                                 // rivets round the hub of a big wheel
    const rr = hubR * 0.62;
    for (let k = 0; k < 6; k++) {
      const a = phi + (k + 0.5) * TAU / 6, cx = Math.floor(C + Math.cos(a) * rr), cy = Math.floor(C + Math.sin(a) * rr);
      for (const [dx, dy, v] of RIVET) { const x = cx + dx, y = cy + dy; if (x >= 0 && y >= 0 && x < W && y < W) { const c = ramp[v], o = (y * W + x) * 4; buf[o] = c[0]; buf[o + 1] = c[1]; buf[o + 2] = c[2]; buf[o + 3] = 255; } }
    }
  }
  return W;
}
export function paintWebPixels(R, style, phi) { const W = wpolar(R).W, data = new Uint8ClampedArray(W * W * 4); paintWeb(R, style, phi, data); return { W, data }; }          // (for the worker)
// the web of a wheel painted on the spot, at step k: kept a moment (the wheel is at one step for a few frames), its canvases used again when it is let go
const WEBS = new Map(), POOL = new Map(), WCAP = 3e6; let wheld = 0, WBUF = null;
function putWeb(key, c) {
  WEBS.set(key, c); wheld += c.width * c.height;
  while (wheld > WCAP && WEBS.size > 1) {
    const old = WEBS.keys().next().value, oc = WEBS.get(old); WEBS.delete(old); wheld -= oc.width * oc.height;
    const pool = POOL.get(oc.width) || []; if (pool.length < 24) { pool.push(oc); POOL.set(oc.width, pool); }
  }
}
const webCanvas = W => { const free = POOL.get(W); return free && free.length ? free.pop() : canvasOf(W, W); };

// A great wheel's spokes, painted on the worker, have a canvas of their own that is painted over as each newer picture comes back, so there is always something to show however far behind the
// worker is.  (They must not share a store that lets old pictures go: the one standing in was soon pushed out by others, and the whole wheel went missing until the next came.)
const SPOKES = new Map();          // (one for each wheel on the go, the longest unseen let go)
function greatWeb(R, n, style, k, dl, who) {
  const key = 'w' + R + '_' + n + '_' + style + '_' + who, s = SPOKES.get(key), sent = PENDING.get(key);
  if (s) { SPOKES.delete(key); SPOKES.set(key, s); }
  if ((!s || s.k !== k) && !(sent && sent.k === k)) { want(key, R, n, style, (k * dl) % TAU, s ? 1 : 3, k); pump(); }
  return s ? s.c : null;
}
function storeSpokes(key, k, W, data) {
  let s = SPOKES.get(key);
  if (!s) { s = { c: canvasOf(W, W), k }; SPOKES.set(key, s); while (SPOKES.size > 24) SPOKES.delete(SPOKES.keys().next().value); }
  s.c.getContext('2d').putImageData(new ImageData(data, W, W), 0, 0); s.k = k;
}
function webImage(R, n, style, k, dl, who) {
  if (R >= 56 && ensureWorker()) return greatWeb(R, n, style, k, dl, who);
  const key = R + '_' + n + '_' + style + '_' + k, hit = WEBS.get(key);
  if (hit) { WEBS.delete(key); WEBS.set(key, hit); return hit; }
  const W = wpolar(R).W, c = webCanvas(W);
  if (!WBUF || WBUF.length < W * W * 4) WBUF = new Uint8ClampedArray(W * W * 4);
  paintWeb(R, style, (k * dl) % TAU, WBUF);
  c.getContext('2d').putImageData(new ImageData(WBUF.subarray(0, W * W * 4), W, W), 0, 0); putWeb(key, c);
  return c;
}

// the wheel of radius R pixels and n teeth, in style 0 brass, 1 iron, 2 dark bronze, turned by ang radians (clockwise on screen), with its middle at (x, y) of ctx.  Never rotate it.  (who: tells one great wheel from another of the same size.)
export function drawGear(ctx, x, y, R, n, style = 0, ang = 0, who = 0) {
  R = Math.max(4, Math.round(R)); n = Math.max(5, Math.round(n)); style = ((Math.round(style) % 3) + 3) % 3; if (!Number.isFinite(ang)) ang = 0;
  const F = frames(R, n), dl = TAU / n / F, k = Math.floor(ang / dl + 1e-9), f = ((k % F) + F) % F;          // (the step it is at: whole steps all the way round; the rim repeats every F of them)
  const rim = rimImage(R, n, style, f, F), whole = dims(R).whole, web = whole ? null : webImage(R, n, style, k, dl, who);          // (both asked for at once)
  if (!rim || (!whole && !web)) return;
  const cx = Math.round(x), cy = Math.round(y);
  if (web) ctx.drawImage(web, cx - web.width / 2, cy - web.height / 2);
  ctx.drawImage(rim, cx - rim.width / 2, cy - rim.height / 2);
}
