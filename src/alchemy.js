// THE BRAZEN HIEROPHANT'S ALCHEMY, drawn in three.js: the transmutation circle that opens under him as he works, the black smoke of NIGREDO, the quicksilver vapour of ALBEDO, the red stone of RUBEDO, the
// column of vapour he turns into (SUBLIMATION), and the pale light about the door he hears knocking.  The clouds and circles are cut to whole world pixels and to a few flat colours (those of the smoke on
// his staff), so that they sit with the sprites; only the light is soft.  Everything is in WORLD pixels (the FX camera, y down).  Nothing here hurts anyone: see alchemyworks.js for what does.
//   const h = fx.alchemy.cloud / circle / stone / door ({ x, y, ..., owner })      -> a handle whose fields may be changed at any time; h.drop() lets it fade, and it fades by itself when owner.dead
import * as THREE from 'three';

const QVERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const NOISE = `
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return v; }`;

// kind 0: NIGREDO, a bank of black smoke that rolls out from him along the floor.  1: ALBEDO, a hanging quicksilver vapour with beads of the metal under it.  2: SUBLIMATION, a twisting column of his smoke.
const CLOUD = `
precision highp float; varying vec2 vUv; uniform vec2 uSize; uniform float uTime, uAlpha, uGrow, uDir, uSeed, uKind;
${NOISE}
void main(){
  vec2 p = floor(vUv * uSize) + 0.5;                                  // y runs DOWN: p.y = uSize.y is the floor
  float t = uTime + uSeed, up = 1.0 - p.y / uSize.y, a = 0.0; vec3 col = vec3(0.0);
  if (uKind < 0.5) {
    float x = (uDir > 0.0 ? p.x : uSize.x - p.x) / uSize.x;          // 0 at him, 1 at the far end
    float n = fbm(p * 0.085 + vec2(-uDir * t * 2.1, t * 1.1)), m = fbm(p * 0.05 + vec2(-uDir * t * 0.9, -t * 0.7) + 4.0);
    float body = smoothstep(uGrow + 0.06, uGrow - 0.2, x + (n - 0.5) * 0.4) * smoothstep(-0.03, 0.14, x);
    float top = 0.34 + 0.34 * smoothstep(0.0, 0.75, x) + (m - 0.5) * 1.15;
    float d = body * smoothstep(top + 0.1, top - 0.16, up) * (0.45 + n * 1.15) + (hash(p + floor(t * 7.0)) - 0.5) * 0.07;
    if (d < 0.2) discard;
    col = d < 0.36 ? vec3(0.37, 0.07, 0.39) : d < 0.5 ? vec3(0.302, 0.047, 0.31) : d < 0.74 ? vec3(0.161, 0.027, 0.184) : vec3(0.05, 0.01, 0.07);
    a = d < 0.36 ? 0.8 : 0.95;
    if (d > 0.55 && hash(floor(p * 0.5) + floor(t * 5.0)) > 0.993) col = vec3(0.95, 0.15, 0.15);          // the red eyes of the furnace in it
  } else if (uKind < 1.5) {
    float x = p.x / uSize.x * 2.0 - 1.0;
    float n = fbm(p * 0.06 + vec2(sin(t * 0.4) * 0.8, t * 0.55)), m = fbm(p * 0.11 + vec2(-t * 0.35, t * 0.9) + 7.0);
    float shape = 1.0 - length(vec2(x * (1.05 - 0.25 * (1.0 - up)), (up - 0.28) * 1.35));
    float d = (shape + (n - 0.5) * 0.95 + (m - 0.5) * 0.45) * smoothstep(0.0, 0.25, uGrow) + (hash(p + floor(t * 5.0)) - 0.5) * 0.06;
    if (d > 0.12) {
      col = d < 0.24 ? vec3(0.45, 0.5, 0.62) : d < 0.5 ? vec3(0.63, 0.69, 0.8) : vec3(0.86, 0.9, 0.97);
      a = d < 0.24 ? 0.34 : d < 0.5 ? 0.46 : 0.56;
      if (hash(floor(p) + floor(t * 9.0)) > 0.992) { col = vec3(1.0); a = 0.95; }
    }
    for (int k = 0; k < 11; k++) {                                     // quicksilver beads on the floor
      float fk = float(k), bx = (0.08 + 0.84 * fract(hash(vec2(fk, uSeed)) + sin(t * 0.7 + fk) * 0.012)) * uSize.x, r = 1.2 + 2.2 * hash(vec2(uSeed, fk));
      vec2 q = vec2((p.x - bx) / (r * 1.5), (p.y - (uSize.y - r * 0.7)) / r);
      if (length(q) <= 1.0) { float hi = step(length(q - vec2(-0.35, -0.45)), 0.42); col = mix(mix(vec3(0.25, 0.28, 0.36), vec3(0.72, 0.76, 0.86), step(q.y, 0.1)), vec3(1.0), hi); a = smoothstep(0.0, 0.3, uGrow); }
    }
    if (a <= 0.0) discard;
  } else {
    float x = p.x / uSize.x * 2.0 - 1.0;
    float n = fbm(vec2(p.x * 0.11, p.y * 0.05 + t * 3.4)), twist = sin(up * 9.0 - t * 9.0) * 0.22 * (0.4 + up);
    float wide = 0.52 + 0.3 * sin(up * 3.1416) + (n - 0.5) * 0.8;
    float d = (wide - abs(x - twist)) * 1.7 * smoothstep(uGrow + 0.05, uGrow - 0.3, up) + (hash(p + floor(t * 9.0)) - 0.5) * 0.09;
    if (d < 0.2) discard;
    col = d < 0.38 ? vec3(0.37, 0.07, 0.39) : d < 0.7 ? vec3(0.302, 0.047, 0.31) : vec3(0.13, 0.02, 0.16);
    a = d < 0.38 ? 0.75 : 0.94;
    if (d > 0.6 && hash(floor(p * 0.5) + floor(t * 6.0)) > 0.99) col = vec3(0.95, 0.2, 0.15);
  }
  gl_FragColor = vec4(col * a * uAlpha, a * uAlpha);
}`;

// the circle: a ring, a triangle in it, a square in that, and a circle with a point at the heart (the squaring of the circle), with little signs set round between the rings
const CIRCLE = `
precision highp float; varying vec2 vUv; uniform vec2 uSize; uniform float uTime, uAlpha, uSpin, uOpen; uniform vec3 uColor;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float poly(vec2 n, float sides, float rot, float rad){ float a = atan(n.y, n.x) + rot, s = 6.28318 / sides; return cos(floor(0.5 + a / s) * s - a) * length(n) - rad * cos(s * 0.5); }
void main(){
  vec2 p = floor(vUv * uSize) + 0.5, n = p / uSize * 2.0 - 1.0;
  float th = 1.7 / uSize.y, r = length(n), a = atan(n.y, n.x);
  if (r > 1.0) discard;
  float v = 0.0;
  v = max(v, step(abs(r - 0.96), th));
  v = max(v, step(abs(r - 0.76), th * 0.8));
  v = max(v, step(abs(poly(n, 3.0, uSpin + 1.5708, 0.76)), th * 0.8));
  v = max(v, step(abs(poly(n, 4.0, -uSpin * 0.7, 0.38)), th * 0.7) * 0.85);
  v = max(v, step(abs(r - 0.19), th * 0.7));
  v = max(v, step(r, th * 1.6));
  float b = a + uSpin * 0.5, k = floor(b / 0.3927), f = fract(b / 0.3927);                 // sixteen small signs between the two rings
  if (r > 0.8 && r < 0.92) { float h = hash(vec2(k, 3.0)), g = floor(f * 4.0), j = floor((r - 0.8) / 0.04); v = max(v, step(0.55, hash(vec2(g + k * 7.0, j + floor(h * 9.0)))) * step(0.18, f) * step(f, 0.82)); }
  float shown = step((a + 3.14159) / 6.28318, uOpen);                  // it is drawn round, as a hand would draw it
  v *= shown;
  float glow = (1.0 - smoothstep(0.55, 1.0, r)) * 0.1 * shown + step(abs(r - 0.96), th * 3.0) * 0.18 * shown;
  float out_ = (v * 0.9 + glow) * uAlpha;
  if (out_ < 0.01) discard;
  gl_FragColor = vec4(uColor * out_ + vec3(1.0) * v * uAlpha * 0.16, out_);
}`;

// the red stone: cut faces that catch the light as it turns
const STONE_V = `varying vec3 vN; void main(){ vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const STONE_F = `precision highp float; varying vec3 vN; uniform float uAlpha, uTime;
void main(){ vec3 n = normalize(vN); float d = max(dot(n, normalize(vec3(-0.45, -0.7, 0.55))), 0.0), e = abs(dot(n, vec3(0.6, 0.35, 0.7)));
  vec3 col = mix(vec3(0.2, 0.0, 0.03), vec3(0.85, 0.05, 0.07), smoothstep(0.0, 0.55, d + e * 0.35));
  col = mix(col, vec3(1.0, 0.72, 0.32), smoothstep(0.72, 0.98, d)); col += vec3(0.28, 0.02, 0.02) * (0.5 + 0.5 * sin(uTime * 7.0));
  gl_FragColor = vec4(col * uAlpha, uAlpha); }`;
const CORONA = `
precision highp float; varying vec2 vUv; uniform float uTime, uAlpha, uSeed;
${NOISE}
void main(){
  vec2 n = vUv * 2.0 - 1.0; float r = length(n), a = atan(n.y, n.x);
  float f = fbm(vec2(a * 2.6 + uSeed, r * 5.0 - uTime * 4.2)), tongues = smoothstep(0.35 + f * 0.65, 0.12, r);
  float halo = exp(-r * r * 5.0) * 0.8, v = (tongues * 0.75 + halo) * uAlpha * step(r, 1.0);
  if (v < 0.01) discard;
  gl_FragColor = vec4(mix(vec3(0.75, 0.02, 0.05), vec3(1.0, 0.6, 0.2), tongues * tongues) * v, 0.0);
}`;
// the light about the door: a pale arch of it, brighter round the edges of the oak and spilling underneath
const DOOR = `
precision highp float; varying vec2 vUv; uniform float uTime, uAlpha, uPulse;
${NOISE}
void main(){
  vec2 n = vec2(vUv.x * 2.0 - 1.0, vUv.y);                             // y: 0 top, 1 the floor
  // (the door's own outline within this quad: half as wide as 0.4, its arch springing at 0.43 down and meeting at 0.23)
  float arch = n.y < 0.43 ? max((length(vec2(n.x / 0.4, (0.43 - n.y) / 0.2)) - 1.0) * 0.4, 0.0) : max(abs(n.x) - 0.4, 0.0);
  float edge = exp(-arch * (9.0 - uPulse * 3.0)) * (arch > 0.0 ? 1.0 : 0.12);
  float under = exp(-(1.0 - n.y) * 30.0) * (1.0 - smoothstep(0.3, 0.95, abs(n.x)));
  float rim = smoothstep(1.0, 0.5, abs(n.x)) * smoothstep(0.0, 0.22, n.y);          // (nothing at all by the quad's own edges, or it shows as a square)
  float v = (edge * rim * 0.36 + under * 0.8) * (0.8 + 0.2 * noise(vec2(n.x * 4.0, n.y * 7.0 - uTime * 1.3)) + uPulse * 1.1) * uAlpha;
  if (v < 0.008) discard;
  gl_FragColor = vec4(vec3(0.5, 0.72, 1.0) * v, 0.0);
}`;

// THE SMOKE ON HIS STAFF.  The artist painted it into the sprites; tools/split-wizard-smoke.mjs lifts it out of them and keeps, frame by frame, WHERE it was (assets/sprites/hiero_smoke.png).  Here it is smoke
// again: the painted shape is stirred by noise, torn, and trailed upward in wisps - smooth, not cut to whole pixels like the rest of this file.
const STAFF = `
precision highp float; varying vec2 vUv; uniform sampler2D tAtlas; uniform vec2 uAtlas, uCell, uOrigin, uHero; uniform float uTime, uAlpha, uFlash;
${NOISE}
vec4 cell(vec2 p){ return texture2D(tAtlas, (uOrigin + clamp(p, vec2(0.5), uCell - 0.5)) / uAtlas); }          // red: smoke, green: its darker tone, blue: the eyes, alpha: less where the staff is
vec3 at(vec2 p){ return cell(p).rgb; }
void main(){
  vec2 p = vUv * uCell; float t = uTime;                                                       // y runs DOWN
  vec2 n = mat2(0.8, 0.6, -0.6, 0.8) * p, climb = mat2(0.8, 0.6, -0.6, 0.8) * vec2(0.0, 1.0);          // (the noise is laid askew, or its squares show)
  vec2 w = vec2(fbm(n * 0.09 + climb * t * 1.4), fbm(n * 0.09 + climb * (t * 1.4 + 1.3) + 5.2)) - 0.47;          // the stir, which climbs
  vec2 v = vec2(noise(n * 0.22 + climb * t * 2.8), noise(n * 0.22 + climb * t * 2.8 + 9.0)) - 0.5;          // and the fine curl
  vec2 q = p + w * 10.0 + v * 2.6;
  vec3 s = at(q);
  float torn = fbm(n * 0.13 + climb * t * 2.3);
  float lift = max(max(at(q + vec2(w.x * 8.0, 5.0)).r * 0.7, at(q + vec2(-w.y * 10.0, 11.0)).r * 0.48), at(q + vec2(w.x * 14.0, 18.0)).r * 0.28);          // what has risen off what lies below
  float d = max(s.r * (0.62 + torn * 0.78), lift * smoothstep(0.38, 0.72, torn) * 1.5);
  float halo = (at(q + vec2(5.0, 1.0)).r + at(q + vec2(-5.0, 1.0)).r + at(q + vec2(0.0, 6.0)).r + at(q + vec2(0.0, -5.0)).r) * 0.25;
  float a = max(smoothstep(0.08, 0.82, d) * 0.94, halo * 0.34 * (0.4 + torn));
  float shade = clamp(s.g * 1.15 + (0.52 - torn) * 1.3, 0.0, 1.0);
  vec3 col = mix(vec3(0.33, 0.055, 0.35), vec3(0.07, 0.008, 0.095), shade);
  col = mix(col, vec3(0.56, 0.17, 0.6), (1.0 - smoothstep(0.2, 0.62, d)) * 0.7);          // the thin edges catch the light
  a *= 1.0 - clamp((1.0 - cell(p).a) * 2.0, 0.0, 1.0) * 0.72;                            // it passes behind the staff
  vec3 c = col * a;
  float eye = at(p + v * 2.0).b * (0.82 + 0.18 * sin(t * 13.0 + p.y * 0.4));
  c = mix(c, vec3(1.0, 0.18, 0.13), eye); a = max(a, eye);
  float over = 1.0 - 0.7 * (1.0 - smoothstep(0.7, 1.25, length((p - uHero) / vec2(11.0, 22.0))));          // this layer lies over the hero: thin there, so he is not lost in it
  c *= over; a *= over;
  if (a < 0.012) discard;
  c = mix(c, vec3(a), uFlash);          // (struck, he flashes white: his smoke with him)
  gl_FragColor = vec4(c * uAlpha, a * uAlpha);
}`;
// the atlas's layout: a row per animation, a cell per frame with a margin round it (the same numbers as the tool's), and where his feet are within a frame (src/assets.js)
const ROWS = ['idle', 'run', 'jump', 'fall', 'swing', 'whirl', 'hit', 'death'], FW = 170, FH = 156, EDGE = 12, FOOT_X = 51, FOOT_Y = 143, CW = FW + 2 * EDGE, CH = FH + 2 * EDGE;

const OVER = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };
const ADD = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };

export class Alchemy {
  constructor(scene) { this.scene = scene; this.live = []; this.pool = {}; this.time = 0; }
  quad(fragmentShader, uniforms, blend, order, vertexShader = QVERT) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, ...blend }));
    m.frustumCulled = false; m.renderOrder = order; this.scene.add(m); return m;
  }
  make(kind) {
    const old = this.pool[kind] && this.pool[kind].pop(); if (old) return old;
    const f = v => ({ value: v });
    if (kind === 'cloud') return [this.quad(CLOUD, { uSize: f(new THREE.Vector2()), uTime: f(0), uAlpha: f(0), uGrow: f(0), uDir: f(1), uSeed: f(0), uKind: f(0) }, OVER, 1.25)];
    if (kind === 'circle') return [this.quad(CIRCLE, { uSize: f(new THREE.Vector2()), uTime: f(0), uAlpha: f(0), uSpin: f(0), uOpen: f(0), uColor: f(new THREE.Color()) }, ADD, 0.6)];
    if (kind === 'door') return [this.quad(DOOR, { uTime: f(0), uAlpha: f(0), uPulse: f(0) }, ADD, 0.7)];
    if (kind === 'staff') return [this.quad(STAFF, { tAtlas: f(null), uAtlas: f(new THREE.Vector2(1, 1)), uCell: f(new THREE.Vector2(CW, CH)), uOrigin: f(new THREE.Vector2()), uHero: f(new THREE.Vector2(-999, -999)), uTime: f(0), uAlpha: f(0), uFlash: f(0) }, OVER, 1.2)];
    const glow = this.quad(CORONA, { uTime: f(0), uAlpha: f(0), uSeed: f(Math.random() * 20) }, ADD, 1.5);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), new THREE.ShaderMaterial({ vertexShader: STONE_V, fragmentShader: STONE_F, uniforms: { uAlpha: f(0), uTime: f(0) }, transparent: true, depthTest: false, depthWrite: false, side: THREE.BackSide, ...OVER }));          // (BackSide: the FX camera runs y downward, which turns every face over - see salt.js)
    gem.frustumCulled = false; gem.renderOrder = 1.6; this.scene.add(gem); return [glow, gem];
  }
  add(kind, o) {
    const h = { kind, parts: this.make(kind), a: 0, t: 0, gone: false, alpha: 1, grow: 1, dir: 1, seed: Math.random() * 40, spin: 0, spinV: 0.012, open: 1, pulse: 0, scale: 1, x: 0, y: 0, w: 32, h: 32, rise: 0.12, fall: 0.06, owner: null, color: [1, 1, 1], type: 0, ...o };
    h.drop = () => { h.gone = true; };
    for (const m of h.parts) m.visible = false; this.live.push(h); return h;
  }
  // type 0 nigredo | 1 albedo | 2 column; x = its middle, y = the floor under it
  cloud(o) { return this.add('cloud', o); }
  // x, y = its middle; w, h = its width and height (flatten h to lay it on a floor)
  circle(o) { return this.add('circle', o); }
  stone(o) { return this.add('stone', o); }
  // x = the middle of the door, y = the floor; w, h = the room its light takes
  door(o) { return this.add('door', o); }
  // the smoke on his staff: img = the atlas; x, y = his feet; dir; anim and f = the frame of him that is being drawn; flash; hero = whoever should show through it
  staff(o) { return this.add('staff', { a: 1, anim: 'idle', f: 0, flash: false, img: null, hero: null, ...o }); }
  texture(img) {
    if (!this.atlas || this.atlas.image !== img) { const t = new THREE.Texture(img); t.flipY = false; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; this.atlas = t; }
    return this.atlas;
  }

  update(dt = 1) {
    if (!(dt > 0)) return;
    for (let i = this.live.length - 1; i >= 0; i--) {
      const h = this.live[i]; h.t += dt; h.spin += h.spinV * dt; h.pulse = Math.max(0, h.pulse - 0.04 * dt);
      if (h.owner && h.owner.dead) h.gone = true;
      h.a = h.gone ? h.a - h.fall * dt : Math.min(1, h.a + h.rise * dt);
      if (h.gone && h.a <= 0) { this.retire(h); this.live.splice(i, 1); }
    }
  }
  retire(h) { for (const m of h.parts) m.visible = false; (this.pool[h.kind] ||= []).push(h.parts); }
  upload(time) {
    for (const h of this.live) {
      const a = Math.max(0, h.a) * h.alpha, m = h.parts[0], u = m.material.uniforms;
      u.uTime.value = time; u.uAlpha.value = a; m.visible = a > 0.005;
      if (h.kind === 'cloud') { m.position.set(Math.round(h.x), Math.round(h.y - h.h / 2), 0); m.scale.set(h.w, h.h, 1); u.uSize.value.set(h.w, h.h); u.uGrow.value = h.grow; u.uDir.value = h.dir; u.uSeed.value = h.seed; u.uKind.value = h.type; }
      else if (h.kind === 'circle') { m.position.set(Math.round(h.x), Math.round(h.y), 0); m.scale.set(h.w, h.h, 1); u.uSize.value.set(h.w, h.h); u.uSpin.value = h.spin; u.uOpen.value = h.open; u.uColor.value.setRGB(h.color[0], h.color[1], h.color[2]); }
      else if (h.kind === 'door') { m.position.set(Math.round(h.x), Math.round(h.y - h.h / 2), 0); m.scale.set(h.w, h.h, 1); u.uPulse.value = h.pulse; }
      else if (h.kind === 'staff') {          // laid exactly over the frame of him on the pixel canvas, turned about his feet as the sprite is
        if (!h.img) { m.visible = false; continue; }
        u.tAtlas.value = this.texture(h.img); u.uAtlas.value.set(h.img.width, h.img.height); u.uOrigin.value.set(h.f * CW, Math.max(0, ROWS.indexOf(h.anim)) * CH); u.uFlash.value = h.flash ? 0.8 : 0;
        m.position.set(Math.round(h.x) + h.dir * (CW / 2 - EDGE - FOOT_X), Math.round(h.y) - FOOT_Y - EDGE + CH / 2, 0); m.scale.set(h.dir * CW, CH, 1);
        if (h.hero) u.uHero.value.set(EDGE + FOOT_X + h.dir * (h.hero.x - h.x), EDGE + FOOT_Y + h.hero.y - 18 - h.y);          // (in the cell's own pixels)
      }
      else {
        const gem = h.parts[1], gu = gem.material.uniforms; m.position.set(h.x, h.y, 0); m.scale.set(38 * h.scale, 38 * h.scale, 1);
        gem.position.set(h.x, h.y, 0); gem.scale.set(6 * h.scale, 9 * h.scale, 6 * h.scale); gem.rotation.set(0.35 + Math.sin(h.t * 0.031) * 0.3, h.t * 0.085, Math.sin(h.t * 0.047) * 0.35); gu.uAlpha.value = a; gu.uTime.value = time; gem.visible = m.visible;
      }
    }
  }
  reset() { for (const h of this.live) { h.gone = true; this.retire(h); } this.live.length = 0; }          // (gone: whoever holds the handle knows to ask for another)
}
