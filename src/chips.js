// WHAT FLIES OUT OF A BROKEN BLOCK, in three.js.  When a cracked wall or floor, a barricade, a barrier of ice or a crystal gives way, it throws real pieces: little solid bits in the colours of the block that
// was there (taken off the room's own painted picture), which tumble, take the light on their faces from above, bounce, skid, come to lie, and after a few seconds are gone.  They fall where there is nothing to
// hold them - through the hole a broken floor leaves - and a dash or a swing through the rubble kicks it about (fx.gust).  Stone breaks in lumps, wood in splinters, ice and crystal in shards that glint.
// WORLD pixels, y down.  Like the salt, they are drawn UNDER the darkness, lit like everything else in the room.
//   shatter(world, room, tx, ty, v, from)   call BEFORE the tile is taken out of the room (world: items.js saltWorld; from: { x, y }, where the blow came from)
import * as THREE from 'three';
import { TILE } from './world.js';

const MAX = 600;          // pieces lying and flying at once (the oldest go first)
const T = 16, GRAV = 0.17;

const VERT = /* glsl */`
attribute vec4 aColor; attribute vec2 aGlint; uniform float uTime; varying vec4 vCol;
void main(){
  vec3 n = normalize(mat3(instanceMatrix) * normal);
  float d = max(dot(n, normalize(vec3(-0.4, -0.85, 0.34))), 0.0);          // light from above and a little to the left (y runs down)
  float glint = aGlint.x * pow(max(0.0, sin(uTime * 2.6 + aGlint.y)), 40.0) * step(0.2, d);
  vec3 col = aColor.rgb * (0.62 + 0.58 * d) + glint * 0.75;
  vCol = vec4(min(col, vec3(1.0)), aColor.a);
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
}`;
const FRAG = `precision highp float; varying vec4 vCol; void main(){ gl_FragColor = vec4(vCol.rgb * vCol.a, vCol.a); }`;

const rnd = (a, b) => a + Math.random() * (b - a);
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
const on = (m, x) => m.active && Math.abs(x - m.x) <= m.w / 2;          // (over a moving platform that is there)
const held = (w, x, fy) => w.solid(x, fy + 0.5) || (w.plank(x, fy + 0.5) && Math.abs(fy - Math.round(fy / T) * T) < 0.01);

const hex = h => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
// colours to fall back on, where the block has no picture to take them from (a crystal is painted afresh every frame)
const PALE = {
  [TILE.CRACK]: [0x50486a, 0x625a80, 0x7a7298, 0x2a2440].map(hex), [TILE.FLOOR]: [0x625b72, 0x9c94ae, 0x413b4e, 0x7a728c].map(hex), [TILE.BARRICADE]: [0x7a4a22, 0x4e2d12, 0xa06a3a, 0x5a3a1a].map(hex),
  [TILE.ICE]: [0x5ab0d8, 0x8ad4ee, 0xd8f4ff, 0x2e6a96].map(hex), [TILE.CRYSTAL]: [0x9fe8ff, 0x4aa8d8, 0xe8fbff, 0x2a78a8].map(hex),
};
// how each sort breaks: lumps = a few big pieces; bits = the small ones; bounce = how lively; shine = glints; clear = see-through
const KIND = {
  [TILE.CRACK]: { lumps: 4, bits: 13, bounce: 0.36, shine: 0, clear: 1, shape: 'stone' },
  [TILE.FLOOR]: { lumps: 4, bits: 11, bounce: 0.34, shine: 0, clear: 1, shape: 'stone' },
  [TILE.BARRICADE]: { lumps: 3, bits: 9, bounce: 0.28, shine: 0, clear: 1, shape: 'wood' },
  [TILE.ICE]: { lumps: 3, bits: 12, bounce: 0.42, shine: 1, clear: 0.82, shape: 'shard' },
  [TILE.CRYSTAL]: { lumps: 2, bits: 12, bounce: 0.46, shine: 1, clear: 0.88, shape: 'shard' },
};

export class Chips {
  constructor(scene) {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    this.col = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.glint = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 2), 2).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aColor', this.col); geo.setAttribute('aGlint', this.glint);
    this.u = { uTime: { value: 0 } };
    const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.u, transparent: true, depthTest: false, depthWrite: false,
      side: THREE.BackSide,          // (the FX camera runs y downward, which turns every face over: these are the ones toward the eye)
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
    this.mesh = new THREE.InstancedMesh(geo, mat, MAX); this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.count = 0; this.mesh.visible = false; this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1; scene.add(this.mesh);
    this.list = []; this.world = null; this.canvas = null; this.tick = 0; this.m = new THREE.Matrix4(); this.p = new THREE.Vector3(); this.s = new THREE.Vector3();
  }
  reset() { this.list.length = 0; this.world = null; this.mesh.count = 0; this.mesh.visible = false; }

  // the block's own pixels, off the room's painted picture (null where there are none to be had)
  look(room, tx, ty) {
    if (typeof document === 'undefined' || !room.canvas) return null;
    if (!this.canvas) { this.canvas = document.createElement('canvas'); this.canvas.width = this.canvas.height = T; this.ctx = this.canvas.getContext('2d', { willReadFrequently: true }); }
    try { this.ctx.clearRect(0, 0, T, T); this.ctx.drawImage(room.canvas, tx * T, ty * T, T, T, 0, 0, T, T); return this.ctx.getImageData(0, 0, T, T).data; }
    catch (err) { console.warn('no colours for the chips:', err && err.message); return null; }
  }

  shatter(world, room, tx, ty, v, from) {
    const K = KIND[v]; if (!K) return;
    const data = v === TILE.CRYSTAL ? null : this.look(room, tx, ty), pale = PALE[v], x0 = tx * T, y0 = ty * T;
    const colour = (lx, ly) => {
      if (data) for (let k = 0; k < 4; k++) { const i = (Math.min(T - 1, Math.max(0, ly | 0)) * T + Math.min(T - 1, Math.max(0, lx | 0))) * 4; if (data[i + 3] > 200 && data[i] + data[i + 1] + data[i + 2] > 70) return [data[i] / 255, data[i + 1] / 255, data[i + 2] / 255]; lx = rnd(1, T - 1); ly = rnd(1, T - 1); }          // (not the black of the cracks)
      return pale[Math.floor(Math.random() * pale.length)];
    };
    this.world = world;
    const dir = from && Math.abs(from.x - (x0 + 8)) > 9 ? Math.sign(x0 + 8 - from.x) : 0;          // away from the blow; from straight above or below, both ways
    const above = from && from.y <= y0 + 4;
    for (let i = 0; i < K.lumps + K.bits; i++) {
      const big = i < K.lumps, lx = rnd(2, T - 2), ly = rnd(2, T - 2), c = colour(lx, ly), shade = K.shape === 'wood' && Math.random() < 0.4 ? rnd(0.35, 0.6) : rnd(0.92, 1.18);          // (a barricade is burnt down: some of it is char)
      let sx, sy, sz;
      if (K.shape === 'wood') { sx = big ? rnd(6, 9) : rnd(2.5, 5.5); sy = big ? rnd(1.6, 2.4) : rnd(0.8, 1.4); sz = sy; }
      else if (K.shape === 'shard') { sx = big ? rnd(2.4, 3.6) : rnd(0.9, 1.9); sy = big ? rnd(4, 6) : rnd(1.6, 3.8); sz = big ? 1.6 : 1; }
      else { const s = big ? rnd(3.4, 5.4) : rnd(1.2, 2.5); sx = s * rnd(0.85, 1.25); sy = s * rnd(0.7, 1); sz = s * rnd(0.7, 1.1); }
      const heavy = big ? 0.7 : 1;
      const p = { x: x0 + lx, fy: y0 + ly + sy / 2, vx: (dir ? dir * rnd(0.15, 2.1) + rnd(-0.5, 0.5) : rnd(-1.5, 1.5)) * heavy, vy: (above ? rnd(-1.7, 0.9) : rnd(-2.7, 0.2)) * heavy, sx, sy, sz,
        q: new THREE.Quaternion().random(), axis: new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(), spin: rnd(0.12, 0.42) * (big ? 0.6 : 1), bounce: K.bounce, wood: K.shape === 'wood',
        r: Math.min(1, c[0] * shade), g: Math.min(1, c[1] * shade), b: Math.min(1, c[2] * shade), a: K.clear, clear: K.clear, shine: K.shine, seed: rnd(0, 628), age: 0, life: rnd(230, 430) + (big ? 70 : 0), ride: null, state: 'fall' };
      if (this.list.length >= MAX) this.list.shift();
      this.list.push(p);
    }
  }

  // a gust of air (see fx.gust): loose rubble is kicked up by a hard one
  push(g) {
    const r = g.r, r2 = r * r;
    for (const p of this.list) {
      const dx = p.x - g.x, dy = p.fy - g.y, d2 = dx * dx + dy * dy; if (d2 >= r2) continue;
      const f = 1 - Math.sqrt(d2) / r, k = f * g.k, small = 3 / (2 + p.sx);
      if (p.state === 'fall') { p.vx += g.vx * k * 0.03 * small; p.vy += g.vy * k * 0.02 * small; continue; }
      if (k * small < 0.15 || Math.random() < 0.8) continue;
      p.state = 'fall'; p.ride = null; p.vx = g.vx * (0.15 + k) * rnd(0.2, 0.55) * small; p.vy = -rnd(0.7, 1.9) * Math.min(1, 0.35 + k * small); p.spin = rnd(0.2, 0.4);
    }
  }

  settle(p) {
    p.state = 'rest'; p.vx = 0;
    if (p.sy > p.sx) { const s = p.sx; p.sx = p.sy; p.sy = s; }          // (a shard lies on its long side)
    p.q.setFromAxisAngle(X, -0.45).multiply(qa.setFromAxisAngle(Y, p.wood || p.shine ? rnd(-0.5, 0.5) : rnd(0, Math.PI / 2)));
  }

  // one piece, one step.  Returns false once it has dropped out of the room.
  move(w, p, dt) {
    if (p.state === 'fall') {
      p.vy = Math.min(6, p.vy + GRAV * dt);
      let nx = p.x + p.vx * dt, ny = p.fy + p.vy * dt;
      if (w.solid(nx, p.fy - 0.5)) { p.vx *= -0.4; nx = p.x; }          // off a wall
      if (p.vy > 0) {
        const top = Math.floor(ny / T) * T, slab = w.slabs().find(m => on(m, nx) && p.fy <= m.y - m.dy + 1.5 && ny >= m.y);
        if (slab || (p.fy <= top + 0.5 && (w.solid(nx, ny) || w.plank(nx, ny)))) {
          ny = slab ? slab.y : top;
          if (p.vy > 0.85) { p.vy *= -p.bounce * rnd(0.8, 1.15); p.vx = p.vx * 0.72 + rnd(-0.3, 0.3); p.spin *= 0.72; }          // it bounces...
          else { p.vy = 0; p.state = 'roll'; p.ride = slab || null; }          // ...and at last skids to a stop
        } else if (w.solid(nx, ny)) { nx = p.x; ny = p.fy; p.vx = 0; p.vy = 0; p.state = 'roll'; }
      } else if (w.solid(nx, ny - p.sy)) { p.vy *= -0.2; ny = p.fy; }
      p.x = nx; p.fy = ny; p.q.premultiply(qb.setFromAxisAngle(p.axis, p.spin * dt));
      return p.fy < w.bottom + 24;
    }
    let nx = p.x + p.vx * dt;
    if (w.solid(nx, p.fy - 0.5)) { p.vx *= -0.25; nx = p.x; }
    p.x = nx;
    if (p.ride ? !on(p.ride, p.x) : !held(w, p.x, p.fy)) { p.state = 'fall'; p.ride = null; p.vy = 0.15; if (Math.abs(p.vx) < 0.25) p.vx = p.vx < 0 ? -0.25 : 0.25; return true; }          // over the edge
    p.vx *= Math.pow(0.86, dt); p.q.premultiply(qb.setFromAxisAngle(Z, p.vx * dt * 0.45));
    if (Math.abs(p.vx) < 0.07) this.settle(p);
    return true;
  }

  update(dt) {
    this.u.uTime.value += dt / 60;
    if (!(dt > 0) || !this.list.length || !this.world) return;
    this.tick += dt; const feel = this.tick >= 10; if (feel) this.tick = 0;
    const L = this.list, w = this.world; let n = 0;
    for (let i = 0; i < L.length; i++) {
      const p = L[i]; p.age += dt; if (p.age >= p.life) continue;
      p.a = p.clear * Math.min(1, (p.life - p.age) / 55);
      if (p.ride) { p.x += p.ride.dx; p.fy = p.ride.y; if (!p.ride.active) { p.ride = null; p.state = 'fall'; p.vy = 0.15; } }
      if (p.state === 'rest') { if (feel && !p.ride && !held(w, p.x, p.fy)) { p.state = 'fall'; p.vy = 0.15; } }          // (the floor under it may be broken away)
      else if (!this.move(w, p, dt)) continue;
      L[n++] = p;
    }
    L.length = n;
  }

  upload() {
    let n = 0; const C = this.col.array, G = this.glint.array;
    for (const p of this.list) {
      if (n >= MAX) break;
      this.p.set(Math.round(p.x * 2) / 2, Math.round((p.fy - p.sy / 2) * 2) / 2, 0); this.s.set(p.sx, p.sy, p.sz);
      this.mesh.setMatrixAt(n, this.m.compose(this.p, p.q, this.s));
      C[n * 4] = p.r; C[n * 4 + 1] = p.g; C[n * 4 + 2] = p.b; C[n * 4 + 3] = p.a; G[n * 2] = p.shine; G[n * 2 + 1] = p.seed; n++;
    }
    this.mesh.count = n; this.mesh.visible = n > 0;
    if (n) { this.mesh.instanceMatrix.needsUpdate = true; this.col.needsUpdate = true; this.glint.needsUpdate = true; }
  }
}
