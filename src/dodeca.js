// THE TWELVE-FACED PRISON of the Ballroom (ballroom.js): a dodecahedron of dark glass edged in pale light, a sign of the alchemists in gold on each of its twelve faces, turning in three-time.  Rendered in three.js.
// What it holds must be seen inside it, and the effects canvas lies over the whole picture: so it has a small renderer of its own (like the cloth of Prague, cityflags.js), drawn into the picture in two halves - the far faces,
// then (by the caller) whatever is inside, then the near ones.  Each blow of the sword cracks it further; when it breaks, its twelve faces fly apart, tumbling.
// (If the browser will not give it a renderer, it is drawn flat, in 2D.)
// The signs: fire, water, air, earth, salt, nitre, sulphur, tin, the sun, the moon, the hourglass and the ouroboros.  (Never the signs of Mars or Venus, nor anything that looks like them.)
import * as THREE from 'three';
import { TAU } from './util.js';

export const RADIUS = 27;          // from its middle to a corner, in game pixels
const BOX = 128, SHARP = 2, CELL = 64;          // the picture it is rendered into (game pixels across: room for the pieces to fly), rendered at twice that; a face's cell in the sheet of signs
const PHI = (1 + Math.sqrt(5)) / 2;

// ------------------------------------------------------------------------------------------------ its shape
// the twelve faces: each the five corners nearest one of the twelve directions, in order round it (anticlockwise, seen from outside)
function shape() {
  const V = [], N = [], add = (a, x, y, z) => a.push(new THREE.Vector3(x, y, z));
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) add(V, x, y, z);
  for (const a of [-1, 1]) for (const b of [-1, 1]) { add(V, 0, a / PHI, b * PHI); add(V, a / PHI, b * PHI, 0); add(V, a * PHI, 0, b / PHI); add(N, 0, a * PHI, b); add(N, b, 0, a * PHI); add(N, a * PHI, b, 0); }
  for (const v of V) v.multiplyScalar(RADIUS / Math.sqrt(3));
  return N.map(n => {
    n.normalize(); const near = [...V].sort((a, b) => b.dot(n) - a.dot(n)).slice(0, 5), c = near.reduce((s, v) => s.add(v), new THREE.Vector3()).multiplyScalar(1 / 5);
    const e = near[0].clone().sub(c).normalize(), f = n.clone().cross(e), turn = v => { const d = v.clone().sub(c); return (Math.atan2(d.dot(f), d.dot(e)) + TAU) % TAU; };
    return { n, c, v: near.sort((a, b) => turn(a) - turn(b)) };
  });
}
const FACES = shape();

// ------------------------------------------------------------------------------------------------ the sheet of signs: red = the sign, green = the edge of the face, blue = cracks (the brighter, the sooner)
const line = (g, pts, close) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (close) g.closePath(); g.stroke(); };
const ring = (g, x, y, r, a = 0, b = TAU) => { g.beginPath(); g.arc(x, y, r, a, b); g.stroke(); };
const up = [[32, 19], [45, 42], [19, 42]], down = [[19, 22], [45, 22], [32, 45]];
const SIGNS = [
  g => line(g, up, true),                                                                             // fire
  g => line(g, down, true),                                                                           // water
  g => { line(g, up, true); line(g, [[18, 33], [46, 33]]); },                                         // air
  g => { line(g, down, true); line(g, [[18, 31], [46, 31]]); },                                       // earth
  g => { ring(g, 32, 32, 12); line(g, [[20, 32], [44, 32]]); },                                       // salt
  g => { ring(g, 32, 32, 12); line(g, [[32, 20], [32, 44]]); },                                       // nitre
  g => { line(g, [[32, 15], [43, 33], [21, 33]], true); line(g, [[32, 33], [32, 49]]); line(g, [[24, 41], [40, 41]]); },          // sulphur
  g => { g.beginPath(); g.moveTo(21, 24); g.bezierCurveTo(24, 15, 37, 17, 34, 27); g.bezierCurveTo(32, 33, 26, 36, 20, 39); g.lineTo(46, 39); g.stroke(); line(g, [[39, 18], [39, 49]]); },          // tin
  g => { ring(g, 32, 32, 12); g.beginPath(); g.arc(32, 32, 3.5, 0, TAU); g.fill(); },                 // the sun
  g => { g.beginPath(); g.arc(32, 32, 13, Math.PI * 0.35, Math.PI * 1.65); g.bezierCurveTo(29, 25, 29, 39, 38, 43.6); g.closePath(); g.fill(); },          // the moon
  g => line(g, [[22, 19], [42, 19], [22, 45], [42, 45]], true),                                       // the hourglass
  g => { ring(g, 32, 32, 12, -0.25, TAU - 1.05); g.beginPath(); g.arc(43.6, 29, 4.2, 0, TAU); g.fill(); line(g, [[42, 26], [37, 20]]); },          // the ouroboros
];
function sheet() {
  const cv = document.createElement('canvas'); cv.width = CELL * 4; cv.height = CELL * 3; const g = cv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, cv.width, cv.height); g.globalCompositeOperation = 'lighter';
  const one = document.createElement('canvas'); one.width = one.height = CELL; const s = one.getContext('2d');
  const stamp = (i, colour, draw) => { s.globalCompositeOperation = 'source-over'; s.clearRect(0, 0, CELL, CELL); s.strokeStyle = s.fillStyle = '#fff'; s.lineCap = s.lineJoin = 'round'; draw(s); s.globalCompositeOperation = 'source-in'; s.fillStyle = colour; s.fillRect(0, 0, CELL, CELL); g.drawImage(one, (i % 4) * CELL, Math.floor(i / 4) * CELL); };
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 12; i++) {
    stamp(i, '#f00', c => { c.lineWidth = 4.4; SIGNS[i](c); });
    stamp(i, '#0f0', c => { c.lineWidth = 4; line(c, corners(), true); });
    for (const [stage, level] of [[0, '#00f'], [1, '#00b'], [2, '#007']]) if ((i + stage) % 3 !== 2) stamp(i, level, c => {          // a crack from one edge, wandering in
      c.lineWidth = 2.2; const a = rnd() * TAU; let x = 32 + Math.cos(a) * 28, y = 32 + Math.sin(a) * 28; const pts = [[x, y]];
      for (let k = 0; k < 4; k++) { x += (32 - x) * 0.28 + (rnd() - 0.5) * 17; y += (32 - y) * 0.28 + (rnd() - 0.5) * 17; pts.push([x, y]); }
      line(c, pts); line(c, [pts[2], [pts[2][0] + (rnd() - 0.5) * 22, pts[2][1] + (rnd() - 0.5) * 22]]);
    });
  }
  return cv;
}
// the corners of a face in its cell (the first at the top, then round as they go in space)
function corners(r = 0.49 * CELL) { return [0, 1, 2, 3, 4].map(k => { const a = -Math.PI / 2 - k * TAU / 5; return [CELL / 2 + Math.cos(a) * r, CELL / 2 + Math.sin(a) * r]; }); }

const VERT = `
attribute vec3 aMid, aOut; attribute float aFace;
uniform float uBreak;
varying vec2 vUv; varying vec3 vN, vEye;
float hash(float n) { return fract(sin(n * 91.7) * 43758.5453); }
vec3 spin(vec3 q, vec3 k, float a) { return q * cos(a) + cross(k, q) * sin(a) + k * dot(k, q) * (1.0 - cos(a)); }
void main() {
  vec3 p = position, n = aOut;
  if (uBreak > 0.0) {          // each face tumbles about its own middle, flies out, and begins to fall
    vec3 k = normalize(vec3(hash(aFace + 1.0), hash(aFace + 4.0), hash(aFace + 9.0)) - 0.5); float a = uBreak * (3.0 + 6.0 * hash(aFace + 13.0)), out_ = 1.0 - (1.0 - uBreak) * (1.0 - uBreak);
    p = aMid + spin(p - aMid, k, a) + aOut * out_ * (22.0 + 16.0 * hash(aFace + 5.0)); p.y -= uBreak * uBreak * 22.0; n = spin(n, k, a);
  }
  vec4 mv = modelViewMatrix * vec4(p, 1.0); vUv = uv; vN = normalize(mat3(modelViewMatrix) * n); vEye = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = `
precision highp float;
uniform sampler2D uMap; uniform float uFar, uPulse, uHurt, uFlash, uFade;
varying vec2 vUv; varying vec3 vN, vEye;
void main() {
  vec3 t = texture2D(uMap, vUv).rgb, n = normalize(vN), e = normalize(vEye); if (dot(n, e) < 0.0) n = -n;
  float lam = max(0.0, dot(n, normalize(vec3(-0.45, 0.7, 0.6)))), rim = 1.0 - abs(dot(n, e));
  vec3 col = mix(vec3(0.05, 0.015, 0.13), vec3(0.27, 0.13, 0.52), lam) + vec3(0.22, 0.34, 0.8) * rim * rim * 0.7;          // dark glass
  if (uFar > 0.5) col *= 0.62;
  float a = uFar > 0.5 ? 0.88 : 0.1 + 0.42 * rim * rim + 0.08 * lam;          // (the near faces are thin: she must be seen behind them)
  col += vec3(0.5, 0.45, 0.7) * pow(lam, 14.0) * 0.4;          // (a glint)
  vec3 gold = mix(vec3(0.95, 0.66, 0.22), vec3(1.0, 0.9, 0.6), uPulse) * (uFar > 0.5 ? 0.45 : 0.8 + 0.22 * lam);
  float sign_ = smoothstep(0.25, 0.7, t.r) * (uFar > 0.5 ? 0.5 : 1.0 - 0.45 * smoothstep(0.8, 0.98, abs(dot(n, e)))); col = mix(col, gold, sign_); a = max(a, sign_ * (uFar > 0.5 ? 0.7 : 0.94));          // (the face turned full to him lets its sign grow faint: she is behind it)
  float edge = smoothstep(0.2, 0.65, t.g); col = mix(col, mix(vec3(0.52, 0.42, 0.9), vec3(0.88, 0.84, 1.0), max(lam, uPulse * 0.7)) * (uFar > 0.5 ? 0.55 : 1.0), edge); a = max(a, edge * (uFar > 0.5 ? 0.7 : 0.96));
  if (uHurt > 0.0) { float crack = step(1.04 - uHurt, t.b) * step(0.25, t.b); col = mix(col, vec3(0.9, 1.0, 1.0), crack); a = max(a, crack); }
  col = mix(col, vec3(1.0), uFlash);
  gl_FragColor = vec4(col, a * uFade);
}`;

export class Dodecahedron {
  constructor() { this.gl = null; }
  renderer() {
    if (this.gl !== null) return this.gl;
    try {
      const canvas = document.createElement('canvas'), renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, premultipliedAlpha: true });
      renderer.setPixelRatio(1); renderer.setSize(BOX * SHARP, BOX * SHARP, false); renderer.setClearColor(0x000000, 0);
      const dist = 300, camera = new THREE.PerspectiveCamera(2 * Math.atan(BOX / 2 / dist) * 180 / Math.PI, 1, 10, 600); camera.position.z = dist;
      const pos = [], uv = [], mid = [], out = [], face = [], spot = corners();
      FACES.forEach((f, i) => {
        const cell = ([x, y]) => [((i % 4) * CELL + x) / (CELL * 4), (Math.floor(i / 4) * CELL + y) / (CELL * 3)];
        for (let k = 0; k < 5; k++) for (const [p, t] of [[f.c, [CELL / 2, CELL / 2]], [f.v[k], spot[k]], [f.v[(k + 1) % 5], spot[(k + 1) % 5]]]) { pos.push(p.x, p.y, p.z); uv.push(...cell(t)); mid.push(f.c.x, f.c.y, f.c.z); out.push(f.n.x, f.n.y, f.n.z); face.push(i); }
      });
      const geo = new THREE.BufferGeometry();
      for (const [name, data, size] of [['position', pos, 3], ['uv', uv, 2], ['aMid', mid, 3], ['aOut', out, 3], ['aFace', face, 1]]) geo.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
      const tex = new THREE.CanvasTexture(sheet()); tex.flipY = false; tex.generateMipmaps = false; tex.minFilter = tex.magFilter = THREE.LinearFilter;
      const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false,
        uniforms: { uMap: { value: tex }, uFar: { value: 0 }, uPulse: { value: 0 }, uHurt: { value: 0 }, uFlash: { value: 0 }, uFade: { value: 1 }, uBreak: { value: 0 } } });
      const scene = new THREE.Scene(), mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; scene.add(mesh);
      canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (this.gl) this.gl.lost = true; });
      canvas.addEventListener('webglcontextrestored', () => { if (this.gl) this.gl.lost = false; });
      this.gl = { canvas, renderer, scene, camera, mesh, mat, lost: false };
    } catch (e) { console.warn('the twelve-faced solid: no renderer of its own, drawing it flat', e); this.gl = false; }
    return this.gl;
  }
  // one half of it (far: the faces turned away; else the near ones), its middle at (x, y) on ctx.  o: { t (how far it has turned: any number), size, pulse, hurt (0 .. 1: cracked), flash, brk (0 .. 1: flying apart), fade }
  draw(ctx, x, y, far, o = {}) {
    const t = o.t || 0, size = o.size === undefined ? 1 : o.size, rx = t * 0.61 + Math.sin(t * 0.37) * 0.5, ry = t, rz = Math.sin(t * 0.23) * 0.6;
    if (size <= 0.02) return;
    const gl = this.renderer();
    if (!gl || gl.lost) { this.flat(ctx, x, y, far, rx, ry, rz, size, o); return; }
    const U = gl.mat.uniforms; gl.mesh.rotation.set(rx, ry, rz); gl.mat.side = far && !(o.brk > 0) ? THREE.BackSide : o.brk > 0 ? THREE.DoubleSide : THREE.FrontSide;
    U.uFar.value = far ? 1 : 0; U.uPulse.value = o.pulse || 0; U.uHurt.value = o.hurt || 0; U.uFlash.value = o.flash || 0; U.uFade.value = o.fade === undefined ? 1 : o.fade; U.uBreak.value = o.brk || 0;
    gl.renderer.render(gl.scene, gl.camera);
    const w = BOX * size; ctx.drawImage(gl.canvas, Math.round(x - w / 2), Math.round(y - w / 2), Math.round(w), Math.round(w));          // (copied at once, while the picture is still there to be had)
  }
  flat(ctx, x, y, far, rx, ry, rz, size, o) {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)), brk = o.brk || 0;
    ctx.save(); ctx.globalAlpha *= (o.fade === undefined ? 1 : o.fade); ctx.lineWidth = 1;
    for (const f of FACES) {
      const n = f.n.clone().applyMatrix4(m); if (brk <= 0 && (n.z < 0) !== !!far) continue; if (brk > 0 && far) continue;
      ctx.beginPath(); f.v.forEach((v, i) => { const p = v.clone().applyMatrix4(m); const px = x + (p.x + n.x * brk * 30) * size, py = y - (p.y + n.y * brk * 30) * size; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }); ctx.closePath();
      ctx.fillStyle = far ? 'rgba(30,14,64,0.8)' : 'rgba(' + (60 + Math.round(70 * Math.max(0, n.y))) + ',40,150,0.35)'; ctx.fill(); ctx.strokeStyle = far ? '#7a6ac0' : '#e6dcff'; ctx.stroke();
      if (!far) { const c = f.c.clone().applyMatrix4(m); ctx.fillStyle = '#ffd36a'; ctx.fillRect(Math.round(x + c.x * size) - 1, Math.round(y - c.y * size) - 1, 3, 3); }
    }
    ctx.restore();
  }
}
