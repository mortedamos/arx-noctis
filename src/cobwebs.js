// COBWEBS AND HANGING CHAINS, up under the ceilings of the castle's rooms.  A web is spun in a corner where ceiling meets wall, or slung in loose swags along a flat stretch; a chain hangs from the open ceiling.  Both stir: the draught breathes on
// them, a dash or the swish of the sword (fx.gust) sets them trembling and swinging, a heavy blow shakes the whole room's worth, and a hero who brushes a low chain takes it with them a little way.
// Pixel art at the game's own scale, in 2D like the banners: they hang BEHIND the hero (the effects layer lies over everything).  Where they are is settled by the room and the tile, so a room always has
// the same ones, and nothing here draws on the generator's random numbers: the castle is not changed.
import { T, W, H, mulberry32 } from './util.js';
import { TILE } from './world.js';

// how thickly, by the room's theme: the chance for each corner to hold a web, and for each fair stretch of ceiling to hang a chain.  (Out of doors there is neither.)
const THICK = {
  hall: { web: 0.5, chain: 0.12 }, chapel: { web: 0.5, chain: 0.06 }, underworks: { web: 0.75, chain: 0.3 }, clockwork: { web: 0.2, chain: 0.26 },
  cistern: { web: 0.25, chain: 0.2 }, library: { web: 0.7, chain: 0.04 }, throne: { web: 0.35, chain: 0.22 },
};
const HUNG = new Set(['banner', 'hang', 'chandelier', 'cog', 'animgear', 'pendulum', 'waterfall']);
const PLAIN = new Set(['bl', 'dc', 'mr']);          // the Ballroom is dressed as its dancers left it; the Disco is the Disco; the Mirror Room would have to show them twice
const OUTSIDE = new Set([1, 6, 7]);          // zones that are not the castle (the graveyard, Prague, the mire): their sheds, houses and vaults borrow its look, but get neither
const UNCHAINED = new Set([2, 10]);          // zones with webs but never a chain: the whole of the Great Hall, down to the Ossuary, and the whole of the Library of Ages
const SILK = [196, 190, 210];

// ------------------------------------------------------------------------------------------ the webs
// A web in its own corner coordinates: u along the ceiling into the room, v down the wall.  lines: [points, strength]
function spin(rand, R) {
  const n = 4 + (rand() < 0.5 ? 1 : 0) + (R > 26 ? 1 : 0), spokes = [], lines = [], motes = [];
  for (let i = 0; i < n; i++) {
    const edge = i === 0 || i === n - 1, a = Math.max(0.03, Math.min(1.54, (i / (n - 1)) * 1.5708 + (edge ? 0 : (rand() - 0.5) * 0.22))), len = R * (0.82 + rand() * 0.3);
    spokes.push([Math.cos(a) * len, Math.sin(a) * len]); lines.push([[[0, 0], [Math.cos(a) * len * 0.5, Math.sin(a) * len * 0.5], spokes[i]], edge ? 86 : 128]);
  }
  const rings = 2 + Math.floor(R / 11);
  for (let j = 0; j < rings; j++) {
    const f = (j + 1) / (rings + 0.6) + (rand() - 0.5) * 0.06;
    for (let i = 0; i < n - 1; i++) {
      if (rand() < (j === rings - 1 ? 0.34 : 0.1)) continue;          // (torn, most of all at the outer edge)
      const a = [spokes[i][0] * f, spokes[i][1] * f], b = [spokes[i + 1][0] * f, spokes[i + 1][1] * f], sag = 0.8 + rand() * 0.1, mid = [(a[0] + b[0]) / 2 * sag, (a[1] + b[1]) / 2 * sag + 1], pts = [];
      for (let k = 0; k <= 6; k++) { const s = k / 6, q = 1 - s; pts.push([q * q * a[0] + 2 * q * s * mid[0] + s * s * b[0], q * q * a[1] + 2 * q * s * mid[1] + s * s * b[1]]); }
      lines.push([pts, 96]);
      if (rand() < 0.1) motes.push(pts[2 + Math.floor(rand() * 3)]);
      if (rand() < 0.07) { const p = pts[3], l = 4 + rand() * R * 0.35; lines.push([[p, [p[0] + (rand() - 0.5) * 2, p[1] + l * 0.6], [p[0] + (rand() - 0.5) * 3, p[1] + l]], 80]); motes.push([p[0], p[1] + l]); }          // (a loose thread, with a speck of something on its end)
    }
  }
  return { lines, motes };
}

// An old web slung between two points of a flat ceiling, u from 0 to L: slack threads one under another, a few rotten ties between them, and ends trailing.
function swag(rand, L) {
  const lines = [], motes = [], deep = 9 + rand() * 8, rows = 3 + (rand() < 0.5 ? 1 : 0), sags = [];
  for (let j = 0; j < rows; j++) {
    const a = j === rows - 1 ? 0 : rand() * L * 0.18, b = L - (j === rows - 1 ? 0 : rand() * L * 0.18), D = deep * (j + 0.9) / (rows - 0.1) * (0.85 + rand() * 0.3), lean = (rand() - 0.5) * 0.35, pts = [];
    for (let k = 0; k <= 14; k++) { const s = k / 14; pts.push([a + (b - a) * s, 4 * s * (1 - s) * D * (1 + lean * (s - 0.5) * 2)]); }
    sags.push(pts);
    if (j && rand() < 0.35) { const cut = 5 + Math.floor(rand() * 5); lines.push([pts.slice(0, cut), 92], [pts.slice(cut + 2), 92]); const e = pts[cut - 1]; lines.push([[e, [e[0] + 1, e[1] + 3 + rand() * 6]], 80]); }          // (one parted)
    else lines.push([pts, j === rows - 1 ? 120 : 92]);
  }
  for (let j = 1; j < rows; j++) for (let k = 2; k <= 12; k += 2 + Math.floor(rand() * 3)) { const p = sags[j - 1][k], q = sags[j][Math.max(0, Math.min(14, k + Math.floor(rand() * 3) - 1))]; if (rand() < 0.7) lines.push([[p, q], 74]); }
  for (let i = 0; i < 2 + rand() * 2; i++) { const p = sags[rows - 1][2 + Math.floor(rand() * 11)], l = 3 + rand() * 9; lines.push([[p, [p[0] + (rand() - 0.5) * 2, p[1] + l * 0.5], [p[0] + (rand() - 0.5) * 3, p[1] + l]], 78]); motes.push([p[0], p[1] + l]); }
  for (let i = 0; i < 3; i++) motes.push(sags[Math.floor(rand() * rows)][3 + Math.floor(rand() * 9)]);
  return { lines, motes, L, deep };
}

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const PAD = 6;

// the web's picture with its slack parts pushed by (su, sv); what lies along the ceiling and the wall stays fast
function weave(web, su, sv) {
  const S = web.size, V = web.tall || S, c = web.canvas || (web.canvas = canvas(S, V)), g = c.getContext('2d'), img = g.createImageData(S, V), d = img.data, R = web.R;
  const put = (x, y, a) => { if (x < 0 || y < 0 || x >= S || y >= V) return; const i = (y * S + x) * 4; if (d[i + 3] >= a) return; d[i] = SILK[0]; d[i + 1] = SILK[1]; d[i + 2] = SILK[2]; d[i + 3] = a; };
  const bent = p => {
    let w;
    if (web.L) w = Math.min(1.2, Math.max(0, p[1]) / web.deep);          // (a swag: the lower, the looser)
    else { const far = Math.min(1.25, Math.hypot(p[0], p[1]) / R), slack = Math.max(0, Math.min(1, Math.min(p[0], p[1]) / (R * 0.3))); w = Math.pow(far, 1.4) * slack; }
    return [Math.round(PAD + p[0] + su * w), Math.round(PAD + p[1] + sv * w)];
  };
  for (const [pts, a] of web.lines) {
    let from = bent(pts[0]);
    for (let k = 1; k < pts.length; k++) {
      const to = bent(pts[k]); let [x, y] = from; const dx = Math.abs(to[0] - x), dy = -Math.abs(to[1] - y), sx = x < to[0] ? 1 : -1, sy = y < to[1] ? 1 : -1; let err = dx + dy;
      for (let guard = 0; guard < 200; guard++) { put(x, y, a); if (x === to[0] && y === to[1]) break; const e2 = 2 * err; if (e2 >= dy) { err += dy; x += sx; } if (e2 <= dx) { err += dx; y += sy; } }
      from = to;
    }
  }
  for (const m of web.motes) { const [x, y] = bent(m); put(x, y, 190); }
  g.putImageData(img, 0, 0);
}

// ------------------------------------------------------------------------------------------ the chains
let LINKS = null;
function links() {
  if (LINKS) return LINKS;
  const art = (rows, pal) => { const c = canvas(rows[0].length, rows.length), g = c.getContext('2d'); rows.forEach((r, y) => [...r].forEach((ch, x) => { if (pal[ch]) { g.fillStyle = pal[ch]; g.fillRect(x, y, 1, 1); } })); return c; };
  const set = pal => ({
    face: art(['.h.', 'h.d', 'a.d', 'a.d', '.d.'], pal), edge: art(['h', 'a', 'a', 'a', 'd'], pal), plate: art(['hhhhh', 'ddddd'], pal),
    hook: art(['..a..', '..h..', '..a..', 'h.a..', 'a..d.', '.dd..'], pal), ring: art(['.hha.', 'h...d', 'a...d', 'a...d', '.add.'], pal),
  });
  LINKS = [set({ h: '#938ca4', a: '#625c72', d: '#37323f' }), set({ h: '#97654a', a: '#674234', d: '#38251f' })];          // iron, and rusted iron
  return LINKS;
}

// ------------------------------------------------------------------------------------------
export class Cobwebs {
  constructor() { this.webs = []; this.chains = []; }

  load(def, room) {
    this.webs = []; this.chains = [];
    const thick = THICK[room.theme]; if (!thick || PLAIN.has(def.id) || OUTSIDE.has(def.zone)) return;
    const w = def.w, h = def.h, at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? TILE.SOLID : def.tiles[y * w + x]), stone = (x, y) => at(x, y) === TILE.SOLID, air = (x, y) => at(x, y) === TILE.EMPTY;
    let seed = 2166136261; for (const ch of def.id) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619);
    const dice = (x, y, salt) => mulberry32((seed ^ Math.imul(x + 1, 73856093) ^ Math.imul(y + 7, 19349663) ^ salt) >>> 0);
    const clash = (x, top, bottom, reach) => (def.decos || []).some(d => HUNG.has(d.t) && Math.abs(d.x - x) < reach + (d.t === 'banner' || d.t === 'hang' ? 0 : 14) && d.y > top - 80 && d.y < bottom + 24);          // (not through a banner, a chandelier or the works)
    const near = (tx, ty) => this.webs.some(o => Math.abs(o.tx - tx) < 6 && Math.abs(o.ty - ty) < 4);
    for (let ty = 1; ty < h - 1; ty++) for (let tx = 0; tx < w; tx++) {          // (the room's own sides count as walls: a web may be spun where the picture ends)
      if (!air(tx, ty) || !stone(tx, ty - 1)) continue;
      const left = stone(tx - 1, ty), right = stone(tx + 1, ty);
      if (left !== right) {          // a corner
        const s = left ? 1 : -1; if (!air(tx + s, ty) || !air(tx, ty + 1) || !air(tx + s, ty + 1) || !stone(tx + s, ty - 1) || !stone(tx - s, ty + 1)) continue;
        const rand = dice(tx, ty, 11); rand(); if (rand() > Math.min(0.92, thick.web * 1.3) || near(tx, ty)) continue;
        let along = 1; while (along < 3 && stone(tx + s * along, ty - 1) && air(tx + s * along, ty)) along++;
        let down = 1; while (down < 3 && stone(tx - s, ty + down) && air(tx, ty + down)) down++;
        const R = Math.round(Math.min(Math.min(along, down) * T + 3, 17 + rand() * 20)), x = left ? tx * T : (tx + 1) * T, y = ty * T;
        if (clash(x + s * R / 2, y, y + R, R / 2 + 6)) continue;
        this.webs.push({ tx, ty, x, y, s, R, size: Math.ceil(R * 1.6) + PAD * 2, ...spin(rand, R), canvas: null, key: '', dx: 0, dy: 0, vx: 0, vy: 0, phase: rand() * 6.28 });
      } else if (!left && tx > 0 && tx < w - 1 && stone(tx - 1, ty - 1) && stone(tx + 1, ty - 1)) {          // open ceiling
        let clear = 0; while (clear < 9 && air(tx, ty + clear) && air(tx - 1, ty + clear) && air(tx + 1, ty + clear)) clear++;
        const loose = dice(tx, ty, 47); loose();
        if (clear >= 2 && loose() < thick.web * 0.11 && !near(tx, ty) && !this.chains.some(o => Math.abs(o.tx - tx) < 4 && o.ty === ty)) {          // a swag along it
          const L = Math.round(22 + loose() * 22), x = tx * T + Math.floor(loose() * 8), y = ty * T;
          if (stone(Math.floor((x + L) / T), ty - 1) && air(Math.floor((x + L) / T), ty) && air(Math.floor((x + L) / T), ty + 1) && !clash(x + L / 2, y, y + 18, L / 2 + 10)) {
            this.webs.push({ tx: tx + 1, ty, x, y, s: 1, R: L, size: L + PAD * 2 + 2, tall: 44, ...swag(loose, L), canvas: null, key: '', dx: 0, dy: 0, vx: 0, vy: 0, phase: loose() * 6.28 });
            continue;
          }
        }
        if (clear < 5 || UNCHAINED.has(def.zone)) continue;
        const rand = dice(tx, ty, 29); rand(); if (rand() > thick.chain || this.chains.some(o => Math.abs(o.tx - tx) < 8 && Math.abs(o.ty - ty) < 6)) continue;
        const x = tx * T + 4 + Math.floor(rand() * 8), y = ty * T, len = Math.round(26 + rand() * Math.min(58, clear * T - 56));
        if (clash(x, y, y + len, 24)) continue;
        const rust = rand() < 0.3 ? 1 : 0, end = Math.floor(rand() * 3), add = (cx, l, e) => this.chains.push({ tx, ty, x: cx, y, len: l, end: e, rust, th: 0, om: 0, hist: new Float32Array(12), phase: rand() * 6.28 });
        add(x, len, end);
        if (rand() < 0.3) add(x + (rand() < 0.5 ? -5 : 5), Math.round(len * (0.4 + rand() * 0.3)), (end + 1) % 3);          // (now and then two hang together)
      }
    }
  }

  // a heavy blow somewhere along the room (Game.blow)
  blow(x, power) {
    for (const o of this.chains) { const dx = o.x - x, far = Math.abs(dx); if (far < 260 * power) o.om += (dx < 0 ? -1 : 1) * 0.05 * power * (1.15 - far / (260 * power)); }
    for (const o of this.webs) { const dx = o.x - x, far = Math.abs(dx); if (far < 260 * power) { const k = power * (1.15 - far / (260 * power)); o.vx += (dx < 0 ? -1 : 1) * 1.6 * k; o.vy += 1.1 * k; } }
  }

  update(g) {
    const cam = g.camera, p = g.player, gusts = g.fx.gusts, t = g.frame;
    for (const o of this.chains) {
      if (o.x < cam.x - 90 || o.x > cam.x + W + 90) continue;
      const mx = o.x + Math.sin(o.th) * o.len * 0.7, my = o.y + Math.cos(o.th) * o.len * 0.7;
      for (const u of gusts) { const d = Math.hypot(mx - u.x, my - u.y), R = u.r * 1.45; if (d < R) { const q = 1 - d / R; o.om += u.vx * q * q * u.k * 0.0055; } }
      if (p && !p.dead && Math.abs(p.vx) > 0.4) { const down = Math.min(o.len, p.y - 22 - o.y); if (p.y - 34 < o.y + o.len && p.y > o.y && down > 4 && Math.abs(p.x - (o.x + Math.sin(o.th) * down)) < 8) o.om += p.vx * 0.0027; }
      o.om = o.om * 0.986 - o.th * (0.9 / o.len) + Math.sin(t * 0.017 + o.phase) * Math.sin(t * 0.0047 + o.phase * 3) * 0.00007;          // (a pendulum, and the draught)
      o.th += o.om; if (Math.abs(o.th) > 0.75) { o.th = Math.sign(o.th) * 0.75; o.om *= 0.5; }
      o.hist.copyWithin(1, 0, 11); o.hist[0] = o.th;
    }
    for (const o of this.webs) {
      if (o.x < cam.x - 90 || o.x > cam.x + W + 90) continue;
      const mx = o.x + o.s * o.R * (o.L ? 0.5 : 0.45), my = o.y + (o.L ? o.deep * 0.8 : o.R * 0.45); let fx = 0, fy = 0;
      for (const u of gusts) { const d = Math.hypot(mx - u.x, my - u.y), R = u.r * 1.4; if (d < R) { const q = 1 - d / R; fx += u.vx * q * q * u.k; fy += u.vy * q * q * u.k; } }
      if (p && !p.dead && Math.abs(p.x - mx) < o.R * 0.55 && p.y - 34 < o.y + (o.L ? o.deep + 4 : o.R * 0.8) && p.y > o.y) { fx += p.vx * 0.22; fy += p.vy * 0.12; }
      o.vx = (o.vx + fx * 0.55) * 0.88 - o.dx * 0.13; o.vy = (o.vy + fy * 0.55) * 0.88 - o.dy * 0.13;
      o.dx = Math.max(-5, Math.min(5, o.dx + o.vx)); o.dy = Math.max(-5, Math.min(5, o.dy + o.vy));
    }
  }

  draw(ctx, cx, cy, t) {
    for (const o of this.webs) {
      const X = Math.round(o.x - cx), Y = Math.round(o.y - cy); if (X < -o.size || X > W + o.size || Y < -o.size || Y > H + 8) continue;
      const su = o.dx * o.s + Math.sin(t * 0.019 + o.phase) * 0.55, sv = Math.max(o.L ? -o.deep * 0.5 : -9, o.dy) + Math.sin(t * 0.027 + o.phase * 2.3) * 0.55, key = Math.round(su * 2) + ',' + Math.round(sv * 2);
      if (key !== o.key) { o.key = key; weave(o, su, sv); }          // (woven afresh only when it has moved)
      ctx.save(); ctx.translate(X, Y); ctx.scale(o.s, 1); ctx.drawImage(o.canvas, -PAD, -PAD); ctx.restore();
    }
    if (!this.chains.length) return;
    const L = links();
    for (const o of this.chains) {
      const X = o.x - cx, Y = o.y - cy; if (X < -70 || X > W + 70 || Y > H + 8 || Y + o.len < -12) continue;
      const art = L[o.rust], n = Math.floor(o.len / 3); let x = X, y = Y;
      for (let i = 0; i < n; i++) {
        const a = o.hist[Math.min(11, Math.floor((i / n) * 9))];          // (the swing runs down it: the lower links are a little behind)
        const nx = x + Math.sin(a) * 3, ny = y + Math.cos(a) * 3, mx = (x + nx) / 2, my = (y + ny) / 2;
        if (i % 2) ctx.drawImage(art.edge, Math.round(mx), Math.round(my) - 2); else ctx.drawImage(art.face, Math.round(mx) - 1, Math.round(my) - 2);
        x = nx; y = ny;
      }
      if (o.end === 1) ctx.drawImage(art.hook, Math.round(x) - 2, Math.round(y)); else if (o.end === 2) ctx.drawImage(art.ring, Math.round(x) - 2, Math.round(y));
      ctx.drawImage(art.plate, Math.round(X) - 2, Math.round(Y));
    }
  }
}
