// THE BANNERS AND FLAGS OF PRAGUE: cloth bearing the arms of the city (praguearms.js), moved in three.js.  Banners hang from iron rods on the fronts of the houses; flags fly from poles in the Waystone Square, by the Stone
// Bridge Tower and along Karluv Bridge.  The effects canvas lies over everything, and cloth hangs BEHIND the hero: so it has a small three.js renderer of its own - one canvas the size of the screen, drawn into the picture at the
// right moment (behind the ground and the hero).
// While the city is whole the cloth stirs in the wind, and swings when the hero dashes past or a heavy blow lands (stir).  When Prague is set alight (the Cinder Warden's torches: a house's banner catches with its house) it BURNS:
// a ragged edge of embers eats up from the hem (in from the fly end of a flag) and stops short of the towers, flames lick along it, sparks and smoke rise.  Once the Warden is dead it hangs charred and torn, smoking.
// The fire never reached the river: the flags by the Bridge Tower and on the bridge stay whole.  (If the browser will not give it a renderer, the cloth is waved in strips in 2D instead.)
import * as THREE from 'three';
import { W, H, T, rand } from './util.js';
import { TILE } from './world.js';
import { drawBlaze } from './decor.js';
import { drawCharge } from './praguearms.js';

const SIZE = { hang: [23, 39], flag: [31, 20] };
const ON_HOUSE = { town_house_1: [-22, 134], town_house_2: [0, 148], town_house_3: [-86, 94] };          // where a banner hangs on each house: [from the house's middle, height of its rod above the street]
const POLES = { tv: [3], br: [0.12, 0.37, 0.63, 0.88] };          // flags on poles: room -> the columns they are wanted at (a number under 1: that far along the room); the nearest clear one is taken
const PLANTED = { vs: [7, 25] };          // (the Bridge Tower's court is one fixed picture: its two flags stand exactly where they look right)
const SPARED = new Set(['vs', 'br']);          // (by the river)
const POLE_H = 100, CATCH = 150;          // a pole's height; how long (frames) the fire takes to eat up as far as it goes
const BURNT = { hang: 0.7, flag: 0.87 }, CHARRED = { hang: 0.61, flag: 0.72 };          // how far down the cloth (along the flag) is left, burning / afterwards
const hs = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };

// ------------------------------------------------------------------------------------------------ where they are
// the cloth of a room: { kind, x, y (world: the middle of the rod / the head of the pole's hoist), foot (a pole's), key (the house whose fire it shares), spared, phase }
export function placeCloth(def, room) {
  if (def.zone !== 6 || def.indoor || def.house || def.keepLook) return [];
  const out = [], add = o => out.push({ ...o, phase: hs(o.x, o.y) * 6.28, burnT: -1, kick: null });
  for (const d of room.decos) {
    const at = d.t === 'img' && ON_HOUSE[d.img]; if (!at) continue;
    add({ kind: 'hang', x: d.x + at[0], y: d.y - at[1], key: (d.x - 8) / T });
  }
  const level = def.exits && def.exits[0] ? def.exits[0].to + 1 : def.h - 2, solid = (x, y) => room.get(x, y) === TILE.SOLID;          // (the ground at the room's ends; the bridge's deck rises and falls a little about it)
  const floorOf = tx => { for (let y = level - 4; y <= level + 1; y++) if (solid(tx, y) && !solid(tx, y - 1)) return y; return 0; };
  const clear = tx => {
    const gy = floorOf(tx); if (!gy || ![tx - 1, tx + 1].every(x => solid(x, gy))) return false;
    for (let x = tx - 1; x < tx + 3; x++) for (let y = gy - 7; y < gy - (x > tx + 1 ? 1 : 0); y++) if (![TILE.EMPTY, TILE.PLAT].includes(room.get(x, y))) return false;          // (planks may cross in front of it)
    return !(def.doors || []).some(o => Math.abs(o.x - tx - 1) < 4) && !(def.spawns || []).some(s => /altar|waystone|tablet|statue|chest/.test(s.type) && s.y === gy && Math.abs(s.x - tx) < 2)
      && !room.decos.some(d => (d.t === 'img' && /lamp|gy_st/.test(d.img) || d.t === 'brazier') && Math.abs(d.x / T - 0.5 - tx) < 2);
  };
  const plant = tx => { const foot = floorOf(tx) * T; if (foot) add({ kind: 'flag', x: tx * T + 8, y: foot - POLE_H, foot, spared: SPARED.has(def.id) }); };
  (PLANTED[def.id] || []).forEach(plant);
  for (const want of POLES[def.id] || []) {
    const c = Math.round(want < 1 ? want * def.w : want);
    for (let k = 0; k <= 12; k++) { const tx = [c + k, c - k].find(clear); if (tx !== undefined) { plant(tx); break; } }
  }
  return out;
}

// ------------------------------------------------------------------------------------------------ the cloth itself, as pixel art
const arts = {};
function art(kind) {
  if (arts[kind]) return arts[kind];
  const [w, h] = SIZE[kind], cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d');
  const rect = (x, y, a, b, col) => { g.fillStyle = col; g.fillRect(x, y, a, b); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = hs(x + 11, y + 5); rect(x, y, 1, 1, k > 0.86 ? '#b4432f' : k < 0.14 ? '#972f22' : '#a8382a'); }
  if (kind === 'hang') {
    rect(0, 0, w, 3, '#bd9140'); rect(0, 0, w, 1, '#e2bc66'); rect(0, 2, w, 1, '#6c4c1c');          // (the sleeve over its rod)
    rect(0, 3, 1, h - 3, '#b08a3c'); rect(w - 1, 3, 1, h - 3, '#8c6a2a');
    drawCharge(g, 2, 7);
    rect(1, 24, w - 2, 1, '#c9a14a'); rect(1, 26, w - 2, 1, '#8c6a2a');
    for (let y = 30; y < h; y++) { const half = Math.round((y - 29) * 0.78), m = w >> 1; g.clearRect(m - half, y, half * 2 + 1, 1); rect(m - half - 1, y, 1, 1, '#c9a14a'); rect(m + half + 1, y, 1, 1, '#c9a14a'); }          // (the swallow tail)
    rect(0, h - 1, 4, 1, '#a47c34'); rect(w - 4, h - 1, 4, 1, '#a47c34');
  } else {
    rect(0, 0, 2, h, '#bd9140'); rect(0, 0, 1, h, '#e2bc66'); rect(2, 0, w - 2, 1, '#c9a14a'); rect(2, h - 1, w - 2, 1, '#8c6a2a');
    drawCharge(g, 7, 3);
  }
  return (arts[kind] = cv);
}

// ------------------------------------------------------------------------------------------------ how it moves (the shader's arithmetic, repeated here so that flames can be put where the burning edge is)
const edgeAt = (base, s, phase, t) => base + 0.05 * Math.sin(s * 13 + phase) + 0.032 * Math.sin(s * 29 - phase * 3) + 0.022 * Math.sin(s * 7 + t * 0.045);
function where(c, u, v, ax, ay, swing, t) {          // the screen place of the point (u across, v down) of a cloth whose anchor is at (ax, ay)
  const [w, h] = SIZE[c.kind];
  if (c.kind === 'hang') {
    const k = Math.pow(v, 1.15), a = v * 6 - t * 0.062 + u * 1.9 + c.phase, b = v * 12 - t * 0.11 - u * 3 + c.phase * 2, z = k * (Math.sin(a) * 1.8 + Math.sin(b) * 0.7), sway = Math.sin(t * 0.021 + c.phase) * 1.1 + Math.sin(t * 0.047 + c.phase * 1.7) * 0.55;
    return [ax + u * w + k * sway + z * 0.45 + swing * Math.pow(v, 1.4) * 8, ay + v * h - Math.abs(swing) * v * v * 3.4 + Math.sin(a + 1.3) * k * 0.55];
  }
  const a = u * 7.5 - t * 0.13 + v * 1.6 + c.phase, b = u * 14 - t * 0.21 - v * 2 + c.phase;
  return [ax + u * w * (1 - 0.05 * Math.abs(Math.sin(a * 0.5))), ay + v * h + u * (Math.sin(a) * 2.3 + Math.sin(b) * 0.7) + u * u * (2 + 1.3 * Math.sin(t * 0.017 + c.phase)) - swing * u * 4];
}
const VERT = `
attribute vec2 aUv;
uniform vec2 uAt, uSize; uniform float uTime, uPhase, uSwing, uFlag;
varying vec2 vUv; varying float vShade;
void main() {
  float u = aUv.x, v = aUv.y; vUv = aUv; vec2 p;
  if (uFlag < 0.5) {
    float k = pow(v, 1.15), a = v * 6.0 - uTime * 0.062 + u * 1.9 + uPhase, b = v * 12.0 - uTime * 0.11 - u * 3.0 + uPhase * 2.0, z = k * (sin(a) * 1.8 + sin(b) * 0.7);
    float sway = sin(uTime * 0.021 + uPhase) * 1.1 + sin(uTime * 0.047 + uPhase * 1.7) * 0.55;
    p = vec2(uAt.x + u * uSize.x + k * sway + z * 0.45 + uSwing * pow(v, 1.4) * 8.0, uAt.y + v * uSize.y - abs(uSwing) * v * v * 3.4 + sin(a + 1.3) * k * 0.55);
    vShade = min(1.0, k * 1.7) * (cos(a) * 0.24 - cos(b) * 0.1);
  } else {
    float a = u * 7.5 - uTime * 0.13 + v * 1.6 + uPhase, b = u * 14.0 - uTime * 0.21 - v * 2.0 + uPhase;
    p = vec2(uAt.x + u * uSize.x * (1.0 - 0.05 * abs(sin(a * 0.5))), uAt.y + v * uSize.y + u * (sin(a) * 2.3 + sin(b) * 0.7) + u * u * (2.0 + 1.3 * sin(uTime * 0.017 + uPhase)) - uSwing * u * 4.0);
    vShade = min(1.0, u * 2.2) * (cos(a) * 0.3 + cos(b) * 0.1);
  }
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 0.0, 1.0);
}`;
const FRAG = `
precision highp float;
uniform sampler2D uMap; uniform vec2 uSize; uniform float uTime, uPhase, uFlag, uBurn, uChar;
varying vec2 vUv; varying float vShade;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec4 c = texture2D(uMap, vUv); if (c.a < 0.5) discard;
  vec3 col = c.rgb * (1.0 + floor(vShade * 8.0 + 0.5) / 8.0);          // (the folds, in steps: pixel art has no smooth shading)
  if (uBurn < 1.5) {
    float s = uFlag < 0.5 ? vUv.x : vUv.y, along = uFlag < 0.5 ? vUv.y : vUv.x, span = uFlag < 0.5 ? uSize.y : uSize.x, tm = uChar > 0.5 ? 0.0 : uTime;
    float e = uBurn + 0.05 * sin(s * 13.0 + uPhase) + 0.032 * sin(s * 29.0 - uPhase * 3.0) + 0.022 * sin(s * 7.0 + tm * 0.045);
    float d = (e - along) * span;          // pixels short of the burning edge
    vec2 hole = uFlag < 0.5 ? vec2(0.2 + 0.6 * step(3.14, uPhase), uBurn - 0.12) : vec2(uBurn - 0.08, 0.12 + 0.76 * step(3.14, uPhase));
    vec2 off = (vUv - hole) * uSize; float turn = atan(off.y, off.x + 0.0001);
    d = min(d, length(off) - (uChar > 0.5 ? 2.6 : 1.6) * (1.0 + 0.34 * sin(turn * 3.0 + uPhase) + 0.22 * sin(turn * 5.0 - uPhase * 2.0)));          // (and a ragged hole burnt through it)
    if (d < 0.0) discard;
    vec2 px = floor(vUv * uSize); float fl = hash(px + floor(uTime / 5.0));
    if (uChar > 0.5) {
      col = mix(col, vec3(dot(col, vec3(0.3, 0.5, 0.2))), 0.45) * (0.62 - 0.22 * step(0.72, hash(floor(px / 3.0))));          // (sooted all over, in blotches)
      if (d < 5.0) col = mix(vec3(0.05, 0.035, 0.035), col, d / 5.0);
      if (d < 1.2 && hash(px) > 0.86) col = vec3(0.75, 0.25, 0.06) * (0.5 + 0.5 * sin(uTime * 0.05 + hash(px) * 40.0));          // (a few embers not yet out)
    } else {
      col *= vec3(1.08, 0.97, 0.9);
      if (d < 1.0) col = vec3(1.0, 0.72 + 0.26 * fl, 0.28 + 0.3 * fl);
      else if (d < 2.0) col = vec3(0.94, 0.3 + 0.16 * fl, 0.06);
      else if (d < 3.2) col = vec3(0.36, 0.08, 0.04);
      else if (d < 6.6) col = mix(vec3(0.09, 0.055, 0.045), col, (d - 3.2) / 3.4);
    }
  }
  gl_FragColor = vec4(col, 1.0);
}`;

// ------------------------------------------------------------------------------------------------ the keeper of a room's cloth
export class CityCloth {
  constructor() { this.list = []; this.gl = null; this.meshes = []; }
  load(def, room) { this.list = placeCloth(def, room); const lit = room.flags && room.flags.village_fire && !room.fireOut; for (const c of this.list) c.burnT = lit && !c.spared ? CATCH : -1; }
  // how a piece of cloth is: 'burning', 'charred' or 'whole'
  state(c, room) { if (c.spared) return 'whole'; if (room.fireOut) return 'charred'; return (room.flags && room.flags.village_fire) || (c.key !== undefined && room.ignited && room.ignited.has(c.key)) ? 'burning' : 'whole'; }
  base(c, st) { return st === 'burning' ? 1.14 - (1.14 - BURNT[c.kind]) * Math.min(1, c.burnT / CATCH) : st === 'charred' ? CHARRED[c.kind] : 2; }
  // a rush of air at world x: push -1 .. 1
  stir(c, push, t) { if (c.kick && t - c.kick.t < 28 && Math.abs(c.kick.push) >= Math.abs(push)) return; c.kick = { t, push: Math.max(-1, Math.min(1, push)) }; }
  blow(x, power, t) { for (const c of this.list) { const dx = c.x - x, far = Math.abs(dx); if (far < 260 * power) this.stir(c, (dx < 0 ? -1 : 1) * Math.min(1, power * (1.15 - far / (260 * power))), t); } }
  pass(p, t) { const v = Math.abs(p.vx); if (v > 1.4) for (const c of this.list) if (Math.abs(c.x + (c.kind === 'flag' ? 14 : 0) - p.x) < 20 && p.y - 40 - (c.y + SIZE[c.kind][1]) < 90) this.stir(c, Math.sign(p.vx) * (v > 3 ? 1 : 0.35), t); }
  swingOf(c, t) { const k = c.kick, dt = k ? t - k.t : 999; return dt >= 0 && dt < 160 ? k.push * Math.exp(-dt / 44) * Math.sin(dt * 0.11) : 0; }
  anchor(c, cx, cy) { return c.kind === 'hang' ? [Math.round(c.x - cx) - (SIZE.hang[0] >> 1), Math.round(c.y - cy)] : [Math.round(c.x - cx) + 1, Math.round(c.y - cy) + 1]; }
  near(c, cx, cy) { const x = c.x - cx, y = c.y - cy; return x > -60 && x < W + 40 && y > -POLE_H - 20 && y < H + 20; }
  // the points along a burning edge: [screen x, screen y, how big a flame, its seed]
  tongues(c, ax, ay, t, base) {
    return [0.1, 0.36, 0.64, 0.9].map((s, i) => { const e = Math.min(1, edgeAt(base, s, c.phase, t)), [x, y] = c.kind === 'hang' ? where(c, s, e, ax, ay, this.swingOf(c, t), t) : where(c, e, s, ax, ay, this.swingOf(c, t), t);
      return [x, y, (0.23 + 0.14 * hs(c.x + i, 4)) * (0.82 + 0.18 * Math.sin(t * 0.07 + i * 2.1 + c.phase)), c.x + i * 37]; });
  }
  // each frame of play: the fire creeps, and sheds light, sparks and smoke
  update(g) {
    const r = g.room, fx = g.fx, cam = g.camera, t = g.frame;
    for (const c of this.list) {
      const st = this.state(c, r); c.burnT = st === 'burning' ? Math.max(0, c.burnT) + 1 : -1;
      if (st === 'whole' || !this.near(c, cam.x, cam.y)) continue;
      const base = this.base(c, st), tongues = this.tongues(c, ...this.anchor(c, 0, 0), t, base), q = tongues[Math.floor(Math.random() * tongues.length)];
      if (st === 'burning') {
        if (base > 1.02) continue;
        fx.light(q[0], q[1] - 4, 40, 0.46, [1, 0.55, 0.22]);
        if (Math.random() < 0.14) fx.emit({ x: q[0] + rand(-3, 3), y: q[1] - 4, vx: rand(-0.3, 0.3), vy: -rand(0.4, 1.1), life: rand(30, 62), s0: 2, s1: 0.5, c0: [1, 0.72, 0.3], c1: [1, 0.38, 0.1], a0: 1, a1: 0, kind: 1 });
        if (t % 11 === Math.floor(c.phase)) fx.smoke(q[0], q[1] - 9, 1, { s0: 3.5, s1: 15, c0: [0.4, 0.26, 0.19], c1: [0.11, 0.095, 0.1], a: 0.65, drift: 0.09 });
      } else if (t % 34 === Math.floor(c.phase * 4)) fx.smoke(q[0], q[1] - 2, 1, { s0: 2, s1: 9, c0: [0.3, 0.27, 0.27], c1: [0.13, 0.12, 0.13], a: 0.4, drift: 0.07 });
    }
  }
  // the three.js side: made when first wanted
  renderer() {
    if (this.gl !== null) return this.gl;
    try {
      const canvas = document.createElement('canvas'), renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, premultipliedAlpha: true });
      renderer.setPixelRatio(1); renderer.setSize(W, H, false); renderer.setClearColor(0x000000, 0);
      const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(0, W, 0, H, -10, 10), NX = 22, NY = 28, uv = [], index = [];
      for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) uv.push(i / NX, j / NY);
      for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + NX + 1; index.push(a, b, a + 1, a + 1, b, b + 1); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(uv.length / 2 * 3), 3)); geo.setAttribute('aUv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(index);
      const tex = {}; for (const kind in SIZE) { const x = new THREE.CanvasTexture(art(kind)); x.magFilter = x.minFilter = THREE.NearestFilter; x.generateMipmaps = false; x.flipY = false; tex[kind] = x; }
      canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (this.gl) this.gl.lost = true; });
      canvas.addEventListener('webglcontextrestored', () => { if (this.gl) this.gl.lost = false; });
      this.gl = { canvas, renderer, scene, camera, geo, tex, lost: false };
    } catch (e) { console.warn('city cloth: no renderer of its own, waving it in 2D', e); this.gl = false; }
    return this.gl;
  }
  mesh(i) {
    if (this.meshes[i]) return this.meshes[i];
    const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, depthTest: false, depthWrite: false,
      uniforms: { uMap: { value: null }, uAt: { value: new THREE.Vector2() }, uSize: { value: new THREE.Vector2() }, uTime: { value: 0 }, uPhase: { value: 0 }, uSwing: { value: 0 }, uFlag: { value: 0 }, uBurn: { value: 2 }, uChar: { value: 0 } } });
    const m = new THREE.Mesh(this.gl.geo, mat); m.frustumCulled = false; this.gl.scene.add(m); return (this.meshes[i] = m);
  }
  draw(ctx, cx, cy, t, room) {
    const seen = this.list.filter(c => this.near(c, cx, cy)); if (!seen.length) return;
    for (const c of seen) this.fitting(ctx, c, cx, cy);
    const gl = this.renderer();
    if (gl && !gl.lost) {
      seen.forEach((c, i) => {
        const st = this.state(c, room), m = this.mesh(i), U = m.material.uniforms, [ax, ay] = this.anchor(c, cx, cy);
        m.visible = true; U.uMap.value = gl.tex[c.kind]; U.uAt.value.set(ax, ay); U.uSize.value.set(...SIZE[c.kind]); U.uTime.value = t % 100000; U.uPhase.value = c.phase; U.uSwing.value = this.swingOf(c, t); U.uFlag.value = c.kind === 'flag' ? 1 : 0; U.uBurn.value = this.base(c, st); U.uChar.value = st === 'charred' ? 1 : 0;
      });
      for (let i = seen.length; i < this.meshes.length; i++) this.meshes[i].visible = false;
      gl.renderer.render(gl.scene, gl.camera); ctx.drawImage(gl.canvas, 0, 0, W, H);          // (copied at once, while the picture is still there to be had)
    } else for (const c of seen) this.flat(ctx, c, cx, cy, t, this.base(c, this.state(c, room)));
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const c of seen) { const st = this.state(c, room), base = this.base(c, st); if (st === 'burning' && base <= 1.02) for (const [x, y, S, seed] of this.tongues(c, ...this.anchor(c, cx, cy), t, base)) drawBlaze(ctx, x, y + 1, S, seed, t, 0); }          // (the same flames that burn the houses, small)
    ctx.restore();
  }
  // what holds it up: a pole with a gilt knob, or an iron rod on two brackets
  fitting(g, c, cx, cy) {
    const x = Math.round(c.x - cx), y = Math.round(c.y - cy), rect = (a, b, w, h, col) => { g.fillStyle = col; g.fillRect(a, b, w, h); };
    if (c.kind === 'flag') { const foot = Math.round(c.foot - cy); rect(x - 1, y - 3, 3, foot - y + 3, '#2a1d14'); rect(x - 1, y - 3, 1, foot - y + 3, '#7a5a3a'); rect(x - 3, foot - 3, 7, 3, '#3c3440'); rect(x - 3, foot - 3, 7, 1, '#7a6e82'); rect(x - 1, y - 6, 3, 3, '#c9a14a'); rect(x, y - 7, 1, 1, '#e8cc7a'); return; }
    const half = (SIZE.hang[0] >> 1) + 3; rect(x - half, y - 1, half * 2 + 1, 3, '#1d1822'); rect(x - half, y - 1, half * 2 + 1, 1, '#6a6078');
    for (const dir of [-1, 1]) { rect(x + dir * half - 1, y - 3, 3, 6, '#c9a14a'); rect(x + dir * (half - 5), y - 6, 1, 5, '#1d1822'); }
  }
  // without a renderer: the cloth in strips, each pushed along by the wave
  flat(g, c, cx, cy, t, base) {
    const im = art(c.kind), [w, h] = SIZE[c.kind], [ax, ay] = this.anchor(c, cx, cy), swing = this.swingOf(c, t);
    if (c.kind === 'hang') { const end = Math.min(h, Math.round(h * Math.min(1, base))); for (let y = 0; y < end; y += 2) { const v = y / h, [x] = where(c, 0, v, ax, ay, swing, t); g.drawImage(im, 0, y, w, Math.min(2, end - y), Math.round(x), ay + y, w, Math.min(2, end - y)); } return; }
    const end = Math.min(w, Math.round(w * Math.min(1, base))); for (let x = 0; x < end; x += 2) { const [, y] = where(c, x / w, 0, ax, ay, swing, t); g.drawImage(im, x, 0, Math.min(2, end - x), h, ax + x, Math.round(y), Math.min(2, end - x), h); }
  }
}
