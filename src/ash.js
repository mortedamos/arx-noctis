// DEATH BY ASH, in three.js.  A slain monster comes apart into flakes cut out of its own picture: it is drawn once more, off screen, and its pixels (every other one, of a big one) become flakes that stand where they stood.
// Then it crumbles - from the side the blow came from, head first - and the flakes greying as they go, drift off, flutter down and lie a moment on the floor.  Here and there one is an ember, and climbs.
// A swing or a dash through the cloud blows it about (fx.gust).  Flakes are drawn under the darkness, like everything else in the room; embers over it, as flames are.  WORLD pixels, y down.
//   take(e, dir, solid)   e: the monster, about to die; dir: the way the blow travelled (+1 / -1); solid(x, y): the room's stone
import * as THREE from 'three';

const MAX = 2600, EMBERS = 400;          // flakes and embers in the air at once
const PER = 620;          // flakes from one monster, at most
const CW = 256, CH = 200, AX = 128, AY = 150;          // the off-screen picture, and where in it the monster's feet go
const ASH = [0.3, 0.28, 0.31];

const VERT = /* glsl */`
attribute float aSize; attribute vec4 aColor; uniform float uScale; varying vec4 vCol;
void main(){ vCol = aColor; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = aSize * uScale; }`;
const frag = glow => /* glsl */`
precision highp float; varying vec4 vCol;
void main(){ gl_FragColor = vec4(vCol.rgb * vCol.a, ${glow ? '0.0' : 'vCol.a'}); }`;          // (premultiplied: an ember only adds light)

const rnd = (a, b) => a + Math.random() * (b - a);

class Cloud {
  constructor(max, glow, scene, order, scale) {
    this.max = max; this.list = [];
    const g = this.geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(max * 3); this.size = new Float32Array(max); this.col = new Float32Array(max * 4);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aColor', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag(glow), uniforms: { uScale: { value: scale } }, transparent: true, depthTest: false, depthWrite: false,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
    this.points = new THREE.Points(g, mat); this.points.frustumCulled = false; this.points.renderOrder = order; this.points.visible = false; scene.add(this.points);
  }
  add(p) { if (this.list.length >= this.max) this.list.shift(); this.list.push(p); }
  clear() { this.list.length = 0; this.points.visible = false; this.geo.setDrawRange(0, 0); }
  flush(n) { this.geo.setDrawRange(0, n); this.points.visible = n > 0; if (n) for (const k of ['position', 'aSize', 'aColor']) this.geo.attributes[k].needsUpdate = true; }
}

export class Ash {
  constructor(scene, scale) {
    this.flakes = new Cloud(MAX, false, scene, -0.5, scale); this.embers = new Cloud(EMBERS, true, scene, 2.5, scale);
    this.canvas = null; this.solid = null;
  }
  reset() { this.flakes.clear(); this.embers.clear(); }
  setScale(s) { this.flakes.points.material.uniforms.uScale.value = s; this.embers.points.material.uniforms.uScale.value = s; }          // (the effects canvas changed size: see FX.setLite)

  take(e, dir, solid) {
    if (typeof document === 'undefined') return;
    if (!this.canvas) { this.canvas = document.createElement('canvas'); this.canvas.width = CW; this.canvas.height = CH; this.ctx = this.canvas.getContext('2d', { willReadFrequently: true }); this.ctx.imageSmoothingEnabled = false; }
    const c = this.ctx, cx = Math.round(e.x) - AX, cy = Math.round(e.y) - AY, flash = e.flashT;
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.clearRect(0, 0, CW, CH);
    let data;
    try { e.flashT = 0; c.save(); e.draw(c, cx, cy); c.restore(); data = c.getImageData(0, 0, CW, CH).data; }          // (its true colours, not the white of the blow)
    catch (err) { console.warn('no ash:', err && err.message); return; }
    finally { e.flashT = flash; }
    let solidN = 0, x0 = CW, x1 = 0, y0 = CH, y1 = 0;
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) if (data[(y * CW + x) * 4 + 3] > 90) { solidN++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (!solidN) return;
    const step = Math.max(1, Math.ceil(Math.sqrt(solidN / PER))), w = Math.max(1, x1 - x0), h = Math.max(1, y1 - y0);
    this.solid = solid;
    for (let y = y0; y <= y1; y += step) for (let x = x0; x <= x1; x += step) {
      const i = (Math.min(CH - 1, y + (step >> 1)) * CW + Math.min(CW - 1, x + (step >> 1))) * 4; if (data[i + 3] <= 90) continue;
      const across = dir > 0 ? (x - x0) / w : (x1 - x) / w, down = (y - y0) / h;
      const out = (x - (x0 + x1) / 2) / w, p = { x: cx + x + step / 2, y: cy + y + step / 2, vx: dir * rnd(0.15, 1.25) + out * rnd(0.2, 0.9) + rnd(-0.2, 0.2), vy: -rnd(0.1, 1.15), wait: across * 8 + down * 11 + rnd(0, 4), age: 0, life: rnd(44, 118),
        r: data[i] / 255, g: data[i + 1] / 255, b: data[i + 2] / 255, a: data[i + 3] / 255, s: step, seed: rnd(0, 6.28), down: false };
      this.flakes.add(p);
      if (Math.random() < 0.05 * step) this.embers.add({ x: p.x, y: p.y, vx: p.vx * 0.5, vy: -rnd(0.25, 0.85), wait: p.wait, age: 0, life: rnd(30, 74), s: rnd(1, 1.8), seed: rnd(0, 6.28) });
    }
  }

  // a gust of air (see fx.gust): what is loose goes with it
  push(g) {
    const r = g.r * 1.2, r2 = r * r;
    for (const cloud of [this.flakes, this.embers]) for (const p of cloud.list) {
      if (p.wait > 0) continue; const dx = p.x - g.x, dy = p.y - g.y, d2 = dx * dx + dy * dy; if (d2 >= r2) continue;
      const f = 1 - Math.sqrt(d2) / r, m = f * f * g.k * 0.2; p.vx += g.vx * m; p.vy += g.vy * m - f * g.k * 0.04; p.down = false;
    }
  }

  update(dt) {
    if (!(dt > 0)) return;
    const drag = Math.pow(0.965, dt);
    const run = (cloud, ember) => {
      const L = cloud.list; let n = 0;
      for (let i = 0; i < L.length; i++) {
        const p = L[i];
        if (p.wait > 0) p.wait -= dt;
        else {
          p.age += dt; if (p.age >= p.life) continue;
          if (!p.down) {
            p.vx = p.vx * drag + Math.sin(p.seed + p.age * 0.14) * 0.018 * dt; p.vy = p.vy * drag + (ember ? -0.014 : 0.016) * dt;          // (flakes flutter down; embers climb)
            const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt;
            if (!ember && this.solid && this.solid(nx, ny)) { if (this.solid(nx, p.y)) { p.vx = -p.vx * 0.2; } else { p.down = true; p.vx = 0; p.vy = 0; p.life = Math.min(p.life, p.age + rnd(14, 44)); } }          // (off a wall; or it comes to lie)
            else { p.x = nx; p.y = ny; }
          }
        }
        L[n++] = p;
      }
      L.length = n;
    };
    run(this.flakes, false); run(this.embers, true);
  }

  upload() {
    let C = this.flakes, n = 0;
    for (const p of C.list) {
      const t = p.age / p.life, grey = Math.min(1, t * 1.9), glow = p.wait <= 0 ? Math.max(0, 1 - p.age / 9) : 0;          // (a lick of fire along the edge where it is coming apart)
      C.pos[n * 3] = Math.round(p.x * 2) / 2; C.pos[n * 3 + 1] = Math.round(p.y * 2) / 2; C.pos[n * 3 + 2] = 0;
      C.size[n] = p.wait > 0 ? p.s + 0.2 : Math.max(0.75, p.s * (1 - 0.35 * t));
      C.col[n * 4] = Math.min(1, p.r + (ASH[0] - p.r) * grey + glow * 0.55); C.col[n * 4 + 1] = p.g + (ASH[1] - p.g) * grey + glow * 0.22; C.col[n * 4 + 2] = p.b + (ASH[2] - p.b) * grey;
      C.col[n * 4 + 3] = p.a * (t < 0.55 ? 1 : 1 - (t - 0.55) / 0.45); n++;
    }
    C.flush(n);
    C = this.embers; n = 0;
    for (const p of C.list) {
      if (p.wait > 0) continue; const t = p.age / p.life;
      C.pos[n * 3] = p.x; C.pos[n * 3 + 1] = p.y; C.pos[n * 3 + 2] = 0; C.size[n] = p.s;
      C.col[n * 4] = 1; C.col[n * 4 + 1] = 0.72 - 0.5 * t; C.col[n * 4 + 2] = 0.28 - 0.24 * t; C.col[n * 4 + 3] = (1 - t) * (0.75 + 0.25 * Math.sin(p.seed + p.age * 0.5)); n++;
    }
    C.flush(n);
  }
}
