// MOONLIGHT through the tall windows, with the dust turning in it.  The windows are part of the wall behind (world.js: moonWindows says where they are on the screen this frame); the light that falls from
// them is drawn here, in the effects layer, so that it lies over everything, the hero too, as light in the air should.  Each shaft leaves the glass, leans away as it falls, widens, and fades; where it
// reaches the floor it pools there.
import * as THREE from 'three';

const MAX = 12;
const VERT = `varying vec2 vWorld; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vWorld = w.xy; gl_Position = projectionMatrix*viewMatrix*w; }`;
const FRAG = `precision highp float; varying vec2 vWorld;
uniform vec4 uWin; uniform float uLen; uniform float uFloor; uniform vec3 uColor; uniform float uAlpha; uniform float uTime;          // uWin: the glass (x, y, width, height), world px
float h21(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); }
void main(){
  vec2 p = floor(vWorld) + 0.5;          // (one value to a game pixel)
  float s = p.y - uWin.y;                 // how far below the top of the glass
  if (s < 0.0 || s > uLen) discard;
  float x0 = uWin.x + s*0.46, x1 = uWin.x + uWin.z + s*0.70;
  float edge = smoothstep(x0 - 3.0, x0 + 5.0, p.x) * (1.0 - smoothstep(x1 - 5.0, x1 + 3.0, p.x));
  if (edge <= 0.0) discard;
  float u = (p.x - x0)/(x1 - x0), far = clamp(s/uLen, 0.0, 1.0);
  float bars = 0.66 + 0.34*pow(abs(sin(u*9.4248)), 0.6);          // (the three lights of the window, running together as they fall)
  float along = smoothstep(4.0, uWin.w*0.9, s) * (1.0 - 0.72*smoothstep(0.4, 1.0, far));
  float breathe = 0.87 + 0.13*sin(uTime*0.7 + uWin.z + u*4.0 + s*0.02);
  float a = edge * along * mix(bars, 1.0, far) * breathe * uAlpha;
  vec2 q = p + vec2(sin(uTime*0.55 + p.y*0.045)*3.0 - uTime*1.6, -uTime*3.2);          // the dust: motes sinking slowly and swaying, bright for a moment as they turn
  vec2 cell = floor(q/8.0); float h = h21(cell);
  if (h > 0.84) {
    vec2 at = floor((cell + 0.15 + 0.7*vec2(h21(cell + 3.1), h21(cell + 7.7)))*8.0) + 0.5, d = abs(floor(q) + 0.5 - at);
    if (max(d.x, d.y) < 0.6) a += edge * along * uAlpha * (1.2 + 3.0*pow(0.5 + 0.5*sin(uTime*2.1 + h*80.0), 3.0));
  }
  if (uFloor > 0.5 && uLen - s < 3.0) a += edge * uAlpha * 0.9;          // the pool on the floor
  gl_FragColor = vec4(uColor*a, a);
}`;

export class Shafts {
  constructor(scene) {
    this.list = []; const geo = new THREE.PlaneGeometry(1, 1);
    for (let i = 0; i < MAX; i++) {
      const u = { uWin: { value: new THREE.Vector4() }, uLen: { value: 1 }, uFloor: { value: 0 }, uColor: { value: new THREE.Vector3(1, 1, 1) }, uAlpha: { value: 0 }, uTime: { value: 0 } };
      const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: u, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
        blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));
      m.frustumCulled = false; m.renderOrder = 1; m.visible = false; scene.add(m); this.list.push({ m, u });
    }
  }
  // wins: [{ x, y, w, h (the glass, world px), len, floor, color [0-255 x3], a }]
  set(wins, time) {
    for (let i = 0; i < MAX; i++) {
      const o = this.list[i], v = wins[i]; if (!v) { o.m.visible = false; continue; }
      const width = v.w + v.len * 0.70 + 10;
      o.m.visible = true; o.m.position.set(v.x - 5 + width / 2, v.y + v.len / 2, 0); o.m.scale.set(width, v.len, 1);
      o.u.uWin.value.set(v.x, v.y, v.w, v.h); o.u.uLen.value = v.len; o.u.uFloor.value = v.floor ? 1 : 0; o.u.uColor.value.set(v.color[0] / 255, v.color[1] / 255, v.color[2] / 255); o.u.uAlpha.value = v.a; o.u.uTime.value = time;
    }
  }
  reset() { for (const o of this.list) o.m.visible = false; }
}
