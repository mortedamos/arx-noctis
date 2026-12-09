// THE BRAZEN HIEROPHANT'S ALCHEMY, drawn in three.js: the transmutation circle that opens under him as he works, the black smoke of NIGREDO, the quicksilver vapour of ALBEDO, the red stone of RUBEDO, the
// column of vapour he turns into (SUBLIMATION), and the pale light about the door he hears knocking.  The smoke and vapour are soft; the circles are cut to whole world pixels, so that they sit with the
// sprites.  Everything is in WORLD pixels (the FX camera, y down).  Nothing here hurts anyone: see alchemyworks.js for what does.
//   const h = fx.alchemy.cloud / circle / stone / door ({ x, y, ..., owner })      -> a handle whose fields may be changed at any time; h.drop() lets it fade, and it fades by itself when owner.dead
import * as THREE from 'three';

const QVERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const NOISE = `
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return v; }`;

// HIS SMOKES, all soft: each is a heap of round billows that move, stirred by noise so their edges tear into wisps, and lit from above.
// kind 0: NIGREDO, a bank of black smoke that rolls out from him along the floor.  1: ALBEDO, his smoke bomb: a flask of quicksilver bursting into a pale vapour that hangs, with beads of the metal under it.
// 2: SUBLIMATION, a twisting column of his smoke.  uSize is the room the smoke is meant to take (p runs 0..uSize in it, y down, uSize.y = the floor); the quad is uPad bigger all round, so nothing is cut off straight.
const CLOUD = `
precision highp float; varying vec2 vUv; uniform vec2 uSize, uHero; uniform vec4 uPad; uniform float uTime, uAlpha, uGrow, uDir, uSeed, uKind, uSpread;
${NOISE}
float rnd(float i, float k){ return hash(vec2(i + uSeed, k)); }
float ball(vec2 p, vec2 c, float r){ vec2 d = (p - c) / r; return exp(-dot(d, d) * 2.1); }
float heap(vec2 p, float t){
  float d = 0.0, fat = 1.0 + uSpread * 0.75;          // (as it goes, its billows swell and drift apart)
  if (uKind < 0.5) {
    float len = uSize.x - 20.0, X = uDir > 0.0 ? p.x : uSize.x - p.x, fl = uSize.y;          // X = 10 at him
    for (int i = 0; i < 15; i++) {
      float k = float(i), f = k / 14.0, on = smoothstep(f - 0.14, f + 0.03, uGrow); if (on <= 0.0) continue;
      float r = (7.0 + 7.0 * f + 4.0 * rnd(k, 1.0)) * (0.65 + 0.35 * on) * fat;
      vec2 c = vec2(10.0 + len * min(f, uGrow) + sin(t * 2.3 + k * 1.9) * 3.0, fl - 5.0 - (3.0 + 11.0 * f) * (0.4 + rnd(k, 2.0)) - sin(t * 3.1 + k) * 2.0 - uSpread * 14.0 * rnd(k, 3.0));
      d += ball(vec2(X, p.y), c, r) * 0.72 * on;
    }
    for (int i = 0; i < 7; i++) {                      // curls that rise off it
      float k = float(i), f = rnd(k, 4.0), ph = fract(t * (0.45 + 0.3 * rnd(k, 5.0)) + rnd(k, 6.0));
      d += ball(vec2(X, p.y), vec2(10.0 + len * f * min(uGrow, 1.0) + ph * 8.0, fl - 14.0 - 12.0 * f - ph * 24.0), (3.5 + 6.0 * ph) * fat) * 0.5 * sin(ph * 3.1416) * smoothstep(f - 0.1, f + 0.05, uGrow);
    }
  } else if (uKind < 1.5) {
    float g = 1.0 - pow(1.0 - clamp(uGrow, 0.0, 1.0), 3.0);          // it BURSTS from where the flask broke, and slows
    vec2 o = vec2(uSize.x * 0.5, uSize.y - 5.0);
    for (int i = 0; i < 16; i++) {
      float k = float(i), q = (k + rnd(k, 1.0)) / 16.0 * 3.1416, far = 0.25 + 0.75 * rnd(k, 2.0);
      vec2 to = vec2(cos(q) * uSize.x * 0.4, -sin(q) * uSize.y * 0.6 - 3.0) * far;
      vec2 c = o + to * g + vec2(sin(t * 0.9 + k * 2.1), cos(t * 0.7 + k * 1.3)) * 2.6 * g + vec2(to.x * 0.4, -9.0) * uSpread;
      d += ball(p, c, mix(3.5, 8.0 + 6.0 * rnd(k, 3.0), g) * fat) * 0.5;
    }
    d += ball(p, o + vec2(0.0, -8.0), mix(6.0, 17.0, g)) * 0.55;
  } else {
    float W = uSize.x, H = uSize.y, cx = W * 0.5, s = W / 48.0, top = H * min(uGrow, 1.2);
    for (int i = 0; i < 20; i++) {
      float k = float(i), ph = fract(k / 20.0 + t * 0.85);
      vec2 c = vec2(cx + sin(ph * 8.0 - t * 7.0 + rnd(k, 1.0) * 2.0) * (4.0 + 9.0 * ph) * s * fat, H - 4.0 - ph * top - uSpread * 18.0 * ph);
      d += ball(p, c, (7.0 + 5.0 * sin(ph * 3.1416) + 3.0 * rnd(k, 2.0)) * s * fat) * 0.62 * smoothstep(0.0, 0.08, ph) * (1.0 - smoothstep(0.72, 1.0, ph));
    }
    for (int i = 0; i < 6; i++) { float f = float(i) / 5.0; d += ball(p, vec2(cx + sin(t * 5.0 + float(i)) * 2.0, H - 6.0 - f * top * 0.74), (12.0 - 2.0 * f) * s * fat) * 0.6 * smoothstep(0.0, 0.3, uGrow) * (1.0 - uSpread * 0.7); }          // its thick heart, which hides him
  }
  return d;
}
void main(){
  vec2 p = vUv * (uSize + uPad.xy + uPad.zw) - uPad.xy;
  float t = uTime + uSeed;
  vec2 n = mat2(0.8, 0.6, -0.6, 0.8) * p, climb = mat2(0.8, 0.6, -0.6, 0.8) * vec2(0.0, 1.0);          // (the noise is laid askew, or its squares show)
  float fast = uKind < 1.5 ? 1.0 : 2.4;
  vec2 w = vec2(fbm(n * 0.075 + climb * t * 1.2 * fast), fbm(n * 0.075 + climb * t * 1.2 * fast + 5.2)) - 0.47;
  vec2 v = vec2(noise(n * 0.19 + climb * t * 2.4), noise(n * 0.19 + climb * t * 2.4 + 9.0)) - 0.5;
  vec2 q = p + w * 15.0 + v * 4.0;
  float torn = fbm(n * 0.12 + climb * t * 1.9 * fast);
  float d = heap(q, t) * (0.35 + torn * 1.35);
  float lit = clamp((d - heap(q + vec2(-3.0, -6.0), t) * (0.35 + torn * 1.35)) * 1.3, 0.0, 1.0);          // brighter where it thins toward the lamp above
  float under = smoothstep(uSize.y + 9.0, uSize.y - 4.0, p.y);                                          // it settles on the floor without a ruled edge
  vec2 e = min(vUv, 1.0 - vUv); float rim = smoothstep(0.0, 0.09, e.x) * smoothstep(0.0, 0.07, e.y);          // (and nothing at all by the quad's own edges)
  float a = 0.0; vec3 col = vec3(0.0), c = vec3(0.0);
  if (uKind < 0.5 || uKind >= 1.5) {
    a = smoothstep(0.03, 1.05, d) * 0.93 * under * rim;
    col = mix(vec3(0.34, 0.07, 0.38), vec3(0.055, 0.006, 0.08), smoothstep(0.25, 1.35, d));
    col += vec3(0.27, 0.07, 0.31) * lit;
    c = col * a;
    for (int i = 0; i < 4; i++) {                      // the red embers of the furnace, deep in it
      float k = float(i), ph = fract(t * 0.7 + rnd(k, 8.0));
      vec2 at = uKind < 0.5 ? vec2((uDir > 0.0 ? 1.0 : -1.0) * (rnd(k, 9.0) * uGrow - 0.5) * (uSize.x - 20.0) + uSize.x * 0.5, uSize.y - 8.0 - 16.0 * ph) : vec2(uSize.x * (0.32 + 0.36 * rnd(k, 9.0)), uSize.y * (0.8 - 0.65 * ph) * min(uGrow, 1.0) + uSize.y * (1.0 - min(uGrow, 1.0)));
      float glow = ball(q, at, 2.6) * sin(ph * 3.1416) * smoothstep(0.3, 0.9, d) * rim;
      c += vec3(0.95, 0.16, 0.12) * glow; a = max(a, glow);
    }
  } else {
    a = smoothstep(0.04, 1.0, d) * 0.62 * under * rim;
    col = mix(vec3(0.44, 0.49, 0.64), vec3(0.8, 0.84, 0.93), smoothstep(0.2, 1.2, d));
    col = min(col + vec3(0.3) * lit, vec3(1.0));
    c = col * a;
    vec2 cellAt = floor(n / 7.0); float tw = hash(cellAt + 3.0), sp = pow(max(0.0, sin(uTime * (3.0 + tw * 4.0) + tw * 40.0)), 12.0) * step(0.8, tw);          // motes of the metal that catch the light
    float mote = sp * smoothstep(2.0, 0.0, length(n - (cellAt + 0.5) * 7.0)) * smoothstep(0.15, 0.6, d) * under * rim;
    c = mix(c, vec3(1.0), mote); a = max(a, mote);
    for (int k = 0; k < 11; k++) {                     // the beads on the floor
      float fk = float(k), bx = (0.08 + 0.84 * fract(hash(vec2(fk, uSeed)) + sin(t * 0.7 + fk) * 0.012)) * uSize.x, r = 1.0 + 2.0 * hash(vec2(uSeed, fk));
      vec2 b = vec2((p.x - bx) / (r * 1.5), (p.y - (uSize.y - r * 0.7)) / r);
      float in_ = smoothstep(1.15, 0.75, length(b)) * smoothstep(0.0, 0.3, uGrow);
      if (in_ > 0.0) { vec3 m = mix(vec3(0.25, 0.28, 0.36), vec3(0.74, 0.78, 0.88), smoothstep(0.4, -0.3, b.y)); m = mix(m, vec3(1.0), smoothstep(0.6, 0.2, length(b - vec2(-0.35, -0.45)))); c = mix(c, m, in_); a = max(a, in_); }
    }
  }
  float over = 1.0 - 0.35 * (1.0 - smoothstep(0.7, 1.3, length((p - uHero) / vec2(11.0, 22.0))));          // (thinner over the hero, who stands behind this layer)
  c *= over * uAlpha; a *= over * uAlpha;
  if (a < 0.008) discard;
  gl_FragColor = vec4(c, a);
}`;
// how much bigger than the smoke its quad is: left, top, right, bottom
const PADS = [30, 30, 30, 14];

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
// THE DOOR HE HEARS, a ghost of it: the painted door (hierophantart.js) shown cold and see-through, its stone melting away at the edges and its foot lost in mist, with the pale light about it that was always
// there.  It comes and goes slowly in patches - smoothly: no ripple or flicker.
const DOOR = `
precision highp float; varying vec2 vUv; uniform sampler2D tDoor; uniform vec2 uSize, uHim, uHero; uniform float uTime, uAlpha, uPulse;
${NOISE}
float someone(vec2 p, vec2 c){ return 1.0 - smoothstep(0.6, 1.35, length((p - c) / vec2(13.0, 27.0))); }
void main(){
  vec2 p = vUv * uSize; float t = uTime;                                // y runs DOWN: p.y = uSize.y is the floor
  vec2 n = vec2(vUv.x * 2.0 - 1.0, vUv.y);
  // the light about it  (the door's own outline within this quad: half as wide as 0.4, its arch springing at 0.43 down and meeting at 0.23)
  float arch = n.y < 0.43 ? max((length(vec2(n.x / 0.4, (0.43 - n.y) / 0.2)) - 1.0) * 0.4, 0.0) : max(abs(n.x) - 0.4, 0.0);
  float edge = exp(-arch * (9.0 - uPulse * 3.0)) * (arch > 0.0 ? 1.0 : 0.12);
  float under = exp(-(1.0 - n.y) * 30.0) * (1.0 - smoothstep(0.3, 0.95, abs(n.x)));
  float rim = smoothstep(1.0, 0.5, abs(n.x)) * smoothstep(0.0, 0.22, n.y);          // (nothing at all by the quad's own edges, or it shows as a square)
  float v = (edge * rim * 0.19 + under * 0.5) * (0.8 + 0.2 * noise(vec2(n.x * 4.0, n.y * 7.0 - t * 1.3)) + uPulse * 0.9);
  vec3 light = vec3(0.5, 0.72, 1.0) * v;
  // the mist at its foot
  float low = exp(-(uSize.y - p.y) / 11.0) * smoothstep(uSize.y, uSize.y - 4.0, p.y);
  float fog = low * smoothstep(0.32, 0.75, fbm(p * 0.055 + vec2(t * 0.28, t * 0.06))) * (1.0 - smoothstep(22.0, 52.0, abs(p.x - uSize.x * 0.5)));
  light += vec3(0.42, 0.58, 0.86) * fog * 0.5;
  // the door itself
  vec2 q = (p - vec2((uSize.x - 56.0) * 0.5, uSize.y - 86.0)) / vec2(56.0, 86.0);
  q += (vec2(noise(p * 0.06 + vec2(0.0, t * 0.3)), noise(p * 0.06 + vec2(9.0, -t * 0.26))) - 0.5) * 0.018;          // (it does not quite hold still)
  float a = 0.0; vec3 col = vec3(0.0);
  if (q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0) {
    vec4 s = texture2D(tDoor, q);
    float lum = dot(s.rgb, vec3(0.3, 0.55, 0.15));
    col = mix(vec3(0.1, 0.17, 0.32), vec3(0.74, 0.87, 1.0), smoothstep(0.03, 0.48, lum));
    float soft = smoothstep(0.0, 0.3, q.x) * smoothstep(1.0, 0.7, q.x) * smoothstep(0.0, 0.2, q.y) * mix(1.0, 0.1, smoothstep(0.56, 1.0, q.y));
    float patches = smoothstep(0.3, 0.68, fbm(p * 0.04 + vec2(t * 0.1, -t * 0.17)));
    a = s.a * (0.12 + 0.88 * soft) * (0.1 + 0.26 * patches) * (1.0 + uPulse * 0.7);
  }
  float thin = 1.0 - 0.65 * max(someone(p, uHim), someone(p, uHero));          // this layer lies over them: let them stand clear of it
  a *= thin * uAlpha; light *= uAlpha * (0.5 + 0.5 * thin);
  if (a < 0.004 && max(light.r, light.b) < 0.008) discard;
  gl_FragColor = vec4(col * a + light, a * 0.8);
}`;

// THE SMOKE ON HIS STAFF.  The artist painted it into the sprites; tools/split-wizard-smoke.mjs lifts it out of them and keeps, frame by frame, WHERE it was (assets/sprites/hiero_smoke.png).  Here it is smoke
// again: the painted shape is stirred by noise, torn, and trailed upward in wisps - smooth, not cut to whole pixels like the rest of this file.
const STAFF = `
precision highp float; varying vec2 vUv; uniform sampler2D tAtlas; uniform vec2 uAtlas, uCell, uOrigin, uWas, uHero; uniform float uTime, uAlpha, uFlash, uMix;
${NOISE}
// red: smoke, green: its darker tone, blue: the eyes, alpha: less where the staff is.  The shape of the frame before flows into this one (uMix).
vec4 cell(vec2 p){ vec2 c = clamp(p, vec2(0.5), uCell - 0.5); vec4 now = texture2D(tAtlas, (uOrigin + c) / uAtlas); return uMix < 1.0 ? mix(texture2D(tAtlas, (uWas + c) / uAtlas), now, uMix) : now; }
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
  float a = max(smoothstep(0.02, 0.98, d) * 0.93, halo * 0.34 * (0.4 + torn));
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
  constructor(scene) { this.scene = scene; this.live = []; this.pool = {}; this.time = 0; this.textures = new Map(); }
  quad(fragmentShader, uniforms, blend, order, vertexShader = QVERT) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, ...blend }));
    m.frustumCulled = false; m.renderOrder = order; this.scene.add(m); return m;
  }
  make(kind) {
    const old = this.pool[kind] && this.pool[kind].pop(); if (old) return old;
    const f = v => ({ value: v });
    if (kind === 'cloud') return [this.quad(CLOUD, { uSize: f(new THREE.Vector2()), uHero: f(new THREE.Vector2(-999, -999)), uPad: f(new THREE.Vector4(...PADS)), uTime: f(0), uAlpha: f(0), uGrow: f(0), uDir: f(1), uSeed: f(0), uKind: f(0), uSpread: f(0) }, OVER, 1.25)];
    if (kind === 'circle') return [this.quad(CIRCLE, { uSize: f(new THREE.Vector2()), uTime: f(0), uAlpha: f(0), uSpin: f(0), uOpen: f(0), uColor: f(new THREE.Color()) }, ADD, 0.6)];
    if (kind === 'door') return [this.quad(DOOR, { tDoor: f(null), uSize: f(new THREE.Vector2()), uHim: f(new THREE.Vector2(-999, -999)), uHero: f(new THREE.Vector2(-999, -999)), uTime: f(0), uAlpha: f(0), uPulse: f(0) }, OVER, 0.7)];
    if (kind === 'staff') return [this.quad(STAFF, { tAtlas: f(null), uAtlas: f(new THREE.Vector2(1, 1)), uCell: f(new THREE.Vector2(CW, CH)), uOrigin: f(new THREE.Vector2()), uWas: f(new THREE.Vector2()), uMix: f(1), uHero: f(new THREE.Vector2(-999, -999)), uTime: f(0), uAlpha: f(0), uFlash: f(0) }, OVER, 1.2)];
    const glow = this.quad(CORONA, { uTime: f(0), uAlpha: f(0), uSeed: f(Math.random() * 20) }, ADD, 1.5);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), new THREE.ShaderMaterial({ vertexShader: STONE_V, fragmentShader: STONE_F, uniforms: { uAlpha: f(0), uTime: f(0) }, transparent: true, depthTest: false, depthWrite: false, side: THREE.BackSide, ...OVER }));          // (BackSide: the FX camera runs y downward, which turns every face over - see salt.js)
    gem.frustumCulled = false; gem.renderOrder = 1.6; this.scene.add(gem); return [glow, gem];
  }
  add(kind, o) {
    const h = { kind, parts: this.make(kind), a: 0, t: 0, gone: false, alpha: 1, grow: 1, dir: 1, seed: Math.random() * 40, spin: 0, spinV: 0.012, open: 1, pulse: 0, scale: 1, x: 0, y: 0, w: 32, h: 32, rise: 0.12, fall: 0.06, owner: null, color: [1, 1, 1], type: 0, ...o };
    h.drop = () => { h.gone = true; };
    for (const m of h.parts) m.visible = false; this.live.push(h); return h;
  }
  // type 0 nigredo | 1 albedo | 2 column; x = its middle, y = the floor under it; hero = whoever should show through it
  cloud(o) { return this.add('cloud', { hero: null, ...o }); }
  // x, y = its middle; w, h = its width and height (flatten h to lay it on a floor)
  circle(o) { return this.add('circle', o); }
  stone(o) { return this.add('stone', o); }
  // the ghost of a door: x = its middle, y = the floor; w, h = the room it and its light take; img = its picture; him, hero = whoever should show through it
  door(o) { return this.add('door', { img: null, him: null, hero: null, ...o }); }
  // the smoke on his staff: img = the atlas; x, y = his feet; dir; anim and f = the frame of him that is being drawn; flash; hero = whoever should show through it
  staff(o) { return this.add('staff', { a: 1, anim: 'idle', f: 0, flash: false, img: null, hero: null, now: null, was: null, mix: 1, ...o }); }
  texture(img) {          // (a picture or canvas, as it stands: not flipped, and smooth)
    let t = this.textures.get(img);
    if (!t) { t = new THREE.Texture(img); t.flipY = false; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; this.textures.set(img, t); }
    return t;
  }

  update(dt = 1) {
    if (!(dt > 0)) return;
    for (let i = this.live.length - 1; i >= 0; i--) {
      const h = this.live[i]; h.t += dt; h.spin += h.spinV * dt; h.pulse = Math.max(0, h.pulse - 0.04 * dt);
      if (h.owner && h.owner.dead) h.gone = true;
      if (h.mix < 1) h.mix = Math.min(1, h.mix + 0.2 * dt);
      h.a = h.gone ? h.a - h.fall * dt : Math.min(1, h.a + h.rise * dt);
      if (h.gone && h.a <= 0) { this.retire(h); this.live.splice(i, 1); }
    }
  }
  retire(h) { for (const m of h.parts) m.visible = false; (this.pool[h.kind] ||= []).push(h.parts); }
  upload(time) {
    for (const h of this.live) {
      const a = Math.max(0, h.a) * h.alpha, m = h.parts[0], u = m.material.uniforms;
      u.uTime.value = time; u.uAlpha.value = a; m.visible = a > 0.005;
      if (h.kind === 'cloud') {
        const [l, t, r, b] = PADS, left = h.x - h.w / 2, top = h.y - h.h;
        m.position.set(h.x + (r - l) / 2, top + (h.h + b - t) / 2, 0); m.scale.set(h.w + l + r, h.h + t + b, 1);
        u.uSize.value.set(h.w, h.h); u.uGrow.value = h.grow; u.uDir.value = h.dir; u.uSeed.value = h.seed; u.uKind.value = h.type; u.uSpread.value = h.gone ? 1 - Math.max(0, h.a) : 0;
        if (h.hero) u.uHero.value.set(h.hero.x - left, h.hero.y - 18 - top); else u.uHero.value.set(-999, -999);
      }
      else if (h.kind === 'circle') { m.position.set(Math.round(h.x), Math.round(h.y), 0); m.scale.set(h.w, h.h, 1); u.uSize.value.set(h.w, h.h); u.uSpin.value = h.spin; u.uOpen.value = h.open; u.uColor.value.setRGB(h.color[0], h.color[1], h.color[2]); }
      else if (h.kind === 'door') {
        if (!h.img) { m.visible = false; continue; }
        m.position.set(Math.round(h.x), Math.round(h.y - h.h / 2), 0); m.scale.set(h.w, h.h, 1); u.uPulse.value = h.pulse; u.uSize.value.set(h.w, h.h); u.tDoor.value = this.texture(h.img);
        const left = Math.round(h.x) - h.w / 2, top = Math.round(h.y - h.h / 2) - h.h / 2;
        for (const [who, at] of [[h.him, u.uHim.value], [h.hero, u.uHero.value]]) if (who) at.set(who.x - left, who.y - 26 - top); else at.set(-999, -999);
      }
      else if (h.kind === 'staff') {          // laid exactly over the frame of him on the pixel canvas, turned about his feet as the sprite is
        if (!h.img) { m.visible = false; continue; }
        const x = h.f * CW, y = Math.max(0, ROWS.indexOf(h.anim)) * CH; if (!h.now || h.now[0] !== x || h.now[1] !== y) { h.was = h.now; h.now = [x, y]; h.mix = h.was ? 0.25 : 1; }
        u.tAtlas.value = this.texture(h.img); u.uAtlas.value.set(h.img.width, h.img.height); u.uOrigin.value.set(x, y); u.uMix.value = h.mix; if (h.was) u.uWas.value.set(h.was[0], h.was[1]); u.uFlash.value = h.flash ? 0.8 : 0;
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
