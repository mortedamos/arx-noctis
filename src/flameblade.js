// A FLAMING BLADE, drawn in three.js.  The Black Knight's pictures had his burning sword painted on in flat orange; assets.js (liftFire) takes those pixels out of every frame and remembers them, and this
// draws them back, in exactly the same place and shape, as living fire: the blade itself burns white-gold and wavers, tongues of flame rise off its upper side, and a red-orange glow hangs round it.
// Everything is in WORLD pixels (the FX camera).  Whoever wields it says where it is on every step (fx.blade) and takes it away when done (fx.dropBlade).
import * as THREE from 'three';
import { SHEET } from './assets.js';

const MARGIN = 12;          // px of room round the cell, for the flames that rise off the blade and the glow
const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FRAG = `
precision highp float; varying vec2 vUv;
uniform sampler2D uMask; uniform vec2 uSize; uniform float uTime, uAlpha, uSeed;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
vec4 tex(vec2 p){ return texture2D(uMask, p / uSize); }          // r: the blade, g: how hot that pixel was painted, b: the same blurred (the glow)
void main(){
  vec2 p = vUv * uSize;                                          // cell pixels, y running down as in the art
  float t = uTime + uSeed;
  vec2 d = vec2(noise(p * 0.45 + vec2(3.1, t * 7.0)) - 0.5, noise(p * 0.40 + vec2(9.7, t * 8.5)) - 0.5) * 1.5;          // the blade wavers
  vec4 m = tex(p + d);
  float core = m.r, heat = m.g;
  // tongues of flame: what lies a few pixels BELOW this one reaches up to it, torn by noise that streams upward
  float lick = 0.0;
  for (int k = 1; k <= 9; k++) {
    float fk = float(k);
    float s = tex(p + vec2(sin(p.y * 0.55 + t * 10.0 + fk * 1.3) * fk * 0.22, fk)).r;
    float w = (1.0 - fk / 10.0) * smoothstep(0.38, 0.72, noise(p * vec2(0.75, 0.42) + vec2(fk * 0.37, t * 11.0)));
    lick = max(lick, s * w);
  }
  float flick = noise(p * 0.8 + vec2(0.0, t * 14.0));
  vec3 hot = mix(vec3(1.0, 0.46, 0.05), vec3(1.0, 0.93, 0.66), clamp(heat * 0.55 + flick * 0.65 - 0.2, 0.0, 1.0));
  vec3 flame = mix(vec3(0.62, 0.05, 0.02), vec3(1.0, 0.55, 0.06), smoothstep(0.1, 0.75, lick));
  float a = clamp(core * 0.96 + lick * 0.85 * (1.0 - core), 0.0, 1.0);
  vec3 col = hot * core * 0.96 + flame * lick * 0.85 * (1.0 - core);
  vec3 glow = vec3(1.0, 0.36, 0.07) * tex(p).b * (0.42 + 0.16 * flick);
  gl_FragColor = vec4((col + glow) * uAlpha, a * uAlpha);          // premultiplied: the fire covers, the glow only adds
}`;

export class FlameBlades {
  constructor(scene) { this.scene = scene; this.live = new Map(); this.pool = []; this.tex = new Map(); }
  // the lifted pixels of one frame as a texture, with a margin round the cell (null: no fire in that frame)
  texture(sheet, f) {
    const key = sheet + ':' + f; let t = this.tex.get(key); if (t !== undefined) return t;
    const s = SHEET[sheet], list = s && s.fire && s.fire[f]; if (!list || !list.length) { this.tex.set(key, null); return null; }
    const w = s.w + MARGIN * 2, h = s.h + MARGIN * 2, data = new Uint8Array(w * h * 4), body = new Float32Array(w * h), heat = new Float32Array(w * h);
    for (const [x, y, hot] of list) { const i = (y + MARGIN) * w + x + MARGIN; body[i] = 1; heat[i] = hot; }
    let glow = body;
    for (let pass = 0; pass < 2; pass++) {          // (two box blurs make a soft halo)
      const out = new Float32Array(w * h), R = 3;
      for (let y = 0; y < h; y++) { let sum = 0; for (let x = -R; x < w; x++) { if (x + R < w) sum += glow[y * w + x + R]; if (x - R - 1 >= 0) sum -= glow[y * w + x - R - 1]; if (x >= 0) out[y * w + x] = sum / (2 * R + 1); } }
      const col = new Float32Array(w * h);
      for (let x = 0; x < w; x++) { let sum = 0; for (let y = -R; y < h; y++) { if (y + R < h) sum += out[(y + R) * w + x]; if (y - R - 1 >= 0) sum -= out[(y - R - 1) * w + x]; if (y >= 0) col[y * w + x] = sum / (2 * R + 1); } }
      glow = col;
    }
    for (let i = 0; i < w * h; i++) { data[i * 4] = body[i] * 255; data[i * 4 + 1] = heat[i] * 255; data[i * 4 + 2] = Math.min(255, glow[i] * 640); data[i * 4 + 3] = 255; }
    const map = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.UnsignedByteType); map.magFilter = map.minFilter = THREE.LinearFilter; map.needsUpdate = true;          // (data row 0 is the picture's top row: the FX camera runs y downward)
    t = { map, w, h }; this.tex.set(key, t); return t;
  }
  // where `key`'s blade is now: o = { sheet, f, x, y (the figure's anchor, as drawSheet's), dir, scale, alpha }
  set(key, o) {
    let q = this.live.get(key); const t = this.texture(o.sheet, o.f);
    if (!t) { if (q) q.m.visible = false; return; }
    if (!q) {
      let m = this.pool.pop();
      if (!m) {
        const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
          blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
          uniforms: { uMask: { value: null }, uSize: { value: new THREE.Vector2() }, uTime: { value: 0 }, uAlpha: { value: 1 }, uSeed: { value: Math.random() * 20 } } });
        m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat); m.frustumCulled = false; m.renderOrder = 1.4; this.scene.add(m);          // (above the darkness, under the sword swipes and the sparks)
      }
      q = { m }; this.live.set(key, q);
    }
    const s = SHEET[o.sheet], flip = (o.dir === undefined ? 1 : o.dir) !== s.face, sc = o.scale || 1, X0 = Math.round(-s.w * s.ax), Y0 = Math.round(-s.h * s.ay);
    q.m.position.set(Math.round(o.x) + (flip ? -1 : 1) * sc * (X0 + s.w / 2), Math.round(o.y) + sc * (Y0 + s.h / 2), 0);
    q.m.scale.set((flip ? -1 : 1) * sc * t.w, sc * t.h, 1);
    const u = q.m.material.uniforms; u.uMask.value = t.map; u.uSize.value.set(t.w, t.h); u.uAlpha.value = o.alpha === undefined ? 1 : o.alpha;
    q.m.visible = u.uAlpha.value > 0.01;
  }
  drop(key) { const q = this.live.get(key); if (!q) return; q.m.visible = false; this.pool.push(q.m); this.live.delete(key); }
  tick(time) { for (const q of this.live.values()) q.m.material.uniforms.uTime.value = time; }
  reset() { for (const key of [...this.live.keys()]) this.drop(key); }
}
