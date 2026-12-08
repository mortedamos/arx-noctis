// CLOUD IN THE OPEN AIR, high up (the Pinnacle: def.aloft): a few ragged wisps that the wind carries across, right through the place where the hero stands, hiding him a little as they pass.  They are drawn here,
// in the effects layer, which lies over the whole game picture (and under the HUD).  Each is one quad with noise inside it, one value to a game pixel, moved in whole pixels so that its edge does not crawl, thick in
// the middle and dithered away at the fringe, its top caught by the moon.  They belong to the room, not to the screen: they hang at their own heights, and he climbs up through them.
import * as THREE from 'three';

const MAX = 12;
const VERT = `varying vec2 vWorld; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vWorld = w.xy; gl_Position = projectionMatrix*viewMatrix*w; }`;
const FRAG = `precision highp float; varying vec2 vWorld;
uniform vec2 uAt; uniform vec2 uHalf; uniform float uSeed; uniform float uTime; uniform float uAlpha;          // uAt: its middle, world px (whole numbers)
float h21(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p), u = f*f*(3.0 - 2.0*f); return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), u.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), u.x), u.y); }
// how thick the cloud is, q px from its middle: noise drawn out long and low, thinning to nothing at the rim; its insides turn over slowly
float thick(vec2 q){
  vec2 e = q/uHalf; float r = dot(e, e); if (r >= 1.0) return 0.0;
  vec2 s = q*vec2(1.0/38.0, 1.0/13.0) + uSeed;
  float n = 0.56*vn(s - vec2(uTime*0.045, 0.0)) + 0.29*vn(s*2.1 + vec2(uTime*0.065, 0.0)) + 0.15*vn(s*4.3 - vec2(0.0, uTime*0.08));
  return clamp((n - 0.27 - 0.34*r) / 0.24, 0.0, 1.0) * (1.0 - r*r);
}
void main(){
  vec2 p = floor(vWorld) + 0.5, q = p - uAt;
  float k = thick(q); if (k <= 0.0) discard;
  float dither = mod(2.0*mod(floor(p.x), 2.0) + 3.0*mod(floor(p.y), 2.0), 4.0)/4.0;
  float step_ = min(6.0, floor(k*6.0 + dither)); if (step_ < 0.5) discard;
  float lit = clamp((k - thick(q - vec2(1.0, 4.0))) * 2.2, 0.0, 1.0);          // (thinner just above: the moon is on it)
  vec3 col = mix(mix(vec3(0.30, 0.36, 0.52), vec3(0.19, 0.23, 0.37), smoothstep(0.3, 1.0, k)), vec3(0.50, 0.58, 0.76), lit);
  float a = step_/6.0 * uAlpha;
  gl_FragColor = vec4(col*a, a);
}`;

export class SkyClouds {
  constructor(scene) {
    this.on = null; this.list = []; const geo = new THREE.PlaneGeometry(1, 1);
    for (let i = 0; i < MAX; i++) {
      const u = { uAt: { value: new THREE.Vector2() }, uHalf: { value: new THREE.Vector2(1, 1) }, uSeed: { value: 0 }, uTime: { value: 0 }, uAlpha: { value: 0 } };
      const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: u, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
        blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor }));
      m.frustumCulled = false; m.renderOrder = 1.5; m.visible = false; scene.add(m); this.list.push({ m, u });
    }
  }
  // a room's cloud: width and height of the room in px (null = none here).  One to every 64 px of height or so, each at its own pace and its own place across
  set(room) {
    this.reset(); if (!room) return;
    const n = Math.min(MAX, Math.max(3, Math.round(room.h / 66))), gap = (room.h - 90) / n;
    this.on = { w: room.w, clouds: [] };
    for (let i = 0; i < n; i++) {
      const r = k => { const v = Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
      const hw = Math.round(100 + 70 * r(1)), hh = Math.round(30 + 16 * r(2));
      this.on.clouds.push({ hw, hh, y: Math.round(70 + gap * (i + 0.5) + (r(3) - 0.5) * 26), phase: (i * 0.618 + 0.1) % 1, v: 11 + 13 * r(4), a: 0.45 + 0.13 * r(5), seed: 3 + i * 7.31 });
    }
  }
  // each frame: time in seconds, camX the left of the view (those out of sight are not drawn)
  tick(time, camX, camY, viewW, viewH) {
    const R = this.on; if (!R) return;
    R.clouds.forEach((c, i) => {
      const o = this.list[i], span = R.w + c.hw * 2, x = Math.round(((c.phase * span + c.v * time) % span) - c.hw), y = c.y;          // (they come in from the left and go out on the right, the way the pennants stream)
      o.m.visible = x + c.hw > camX - 8 && x - c.hw < camX + viewW + 8 && y + c.hh > camY - 8 && y - c.hh < camY + viewH + 8;
      if (!o.m.visible) return;
      o.m.position.set(x, y, 0); o.m.scale.set(c.hw * 2, c.hh * 2, 1);
      o.u.uAt.value.set(x, y); o.u.uHalf.value.set(c.hw, c.hh); o.u.uSeed.value = c.seed; o.u.uTime.value = time; o.u.uAlpha.value = c.a;
    });
  }
  reset() { this.on = null; for (const o of this.list) o.m.visible = false; }
}
