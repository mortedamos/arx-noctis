// Post-processing for the whole picture.  The sprite canvas is uploaded as a texture every frame, the effects scene (fire, light, darkness, fog, particles) is drawn over it into a render target, and
// that finished image goes through three passes before it reaches the screen:
//   * BLOOM: whatever is bright (flames, magic, lightning, lit windows) is blurred and added back, so fire and spells glow instead of just being orange;
//   * CHROMATIC FLASH: the red, green and blue pull apart for a moment when the hero is hurt or the sky flashes;
//   * SHOCKWAVE: a heavy blow bends the picture in a ring that races outward from where it landed (fx.ripple);
//   * WATER: streams, pools and rivers mirror what stands above them (the room's water: fx.water);
//   * FAILING SIGHT: with little life left, the colour drains and the dark closes in with a slow heartbeat (fx.sight).
// It is skipped (the plain two-canvas picture is used) when the GLOW option is off.
import * as THREE from 'three';

const PV = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }`;
const BASE = `precision highp float; varying vec2 vUv; uniform sampler2D uTex; void main(){ gl_FragColor=vec4(texture2D(uTex,vUv).rgb,1.0); }`;
const BRIGHT = `precision highp float; varying vec2 vUv; uniform sampler2D uTex; void main(){ vec3 c=texture2D(uTex,vUv).rgb; float l=dot(c,vec3(0.299,0.587,0.114)); float k=smoothstep(0.62,1.0,l); gl_FragColor=vec4(c*k,1.0); }`;
const BLUR = `precision highp float; varying vec2 vUv; uniform sampler2D uTex; uniform vec2 uDir;
void main(){ vec3 s=texture2D(uTex,vUv).rgb*0.2270; s+=(texture2D(uTex,vUv+uDir*1.3846).rgb+texture2D(uTex,vUv-uDir*1.3846).rgb)*0.3162; s+=(texture2D(uTex,vUv+uDir*3.2308).rgb+texture2D(uTex,vUv-uDir*3.2308).rgb)*0.0703; gl_FragColor=vec4(s,1.0); }`;
const FINAL = `precision highp float; varying vec2 vUv; uniform sampler2D uTex; uniform sampler2D uBloom; uniform float uTime; uniform float uAb; uniform float uBloomK; uniform float uAspect;
uniform sampler2D uRefl; uniform vec2 uReflSize; uniform vec2 uCam; uniform float uReflOn;
uniform vec4 uRip[4];          // a shockwave: x, y (screen px, y downward), radius (px), strength (px)
uniform float uFail; uniform float uBeat;          // how far the hero's sight has failed (0..1), and the beat (fx.sight)
uniform vec4 uWat[8]; uniform int uWatN; uniform sampler2D uSolid; uniform vec2 uSolidSize;          // the streams, pools and rivers in view: x0, surface y, x1, bed y (screen px); the room's stone, so that none of it mirrors
float h21(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1.0,0.0)),f.x),mix(h21(i+vec2(0.0,1.0)),h21(i+vec2(1.0,1.0)),f.x),f.y); }
void main(){
  vec2 uv=vUv; float crest=0.0;
  for(int i=0;i<4;i++){ vec4 q=uRip[i]; if(q.w<=0.0) continue;
    vec2 away=vec2(vUv.x*384.0,(1.0-vUv.y)*216.0)-q.xy; float d=length(away), off=(d-q.z)/18.0; if(abs(off)>=1.0 || d<0.5) continue;
    float k=1.0-abs(off), push=sin(off*3.14159)*k*q.w; vec2 n=away/d; uv-=vec2(n.x*push/384.0, -n.y*push/216.0); crest+=k*k*q.w*0.011; }
  vec2 dir=(vUv-0.5)*uAb;
  vec3 c=vec3(texture2D(uTex,uv+dir).r,texture2D(uTex,uv).g,texture2D(uTex,uv-dir).b);
  if(uReflOn>0.5){                       // ICE: a glassy surface mirrors what stands above it, and glints
    vec2 sp=vec2(vUv.x*384.0,(1.0-vUv.y)*216.0), wp=sp+uCam, tc=floor(wp/16.0), tuv=(tc+0.5)/uReflSize;
    if(tuv.x>0.0&&tuv.y>0.0&&tuv.x<1.0&&tuv.y<1.0){
      vec4 m=texture2D(uRefl,tuv);
      if(m.r>0.0){                         // the reflection: the picture flipped about the top of the ice, blurred a little, wobbling, cooler, fading with depth
        float d=wp.y-tc.y*16.0, fade=pow(clamp(1.0-d/15.0,0.0,1.0),1.1)*m.r;       // (the picture is squashed as it is mirrored, so the whole of a flame or a figure shows in the thin slab of ice)
        float wob=sin(d*1.3+uTime*1.1+wp.x*0.05)*0.0011*(0.4+d/14.0), ry=1.0-(sp.y-d-d*2.4-0.4)/216.0;
        vec3 r=(texture2D(uTex,vec2(vUv.x+wob-0.0016,ry)).rgb+texture2D(uTex,vec2(vUv.x+wob,ry)).rgb*2.0+texture2D(uTex,vec2(vUv.x+wob+0.0016,ry)).rgb)*0.25;
        c=mix(c,r*vec3(0.95,1.15,1.35)+vec3(0.0,0.03,0.06),fade*0.95);
      }
      if(m.g>0.0){                         // the sheen: a slow pale band drifts across the ice, and a few facets twinkle
        float s=fract((wp.x*0.7+wp.y*0.45)/170.0-uTime*0.045), band=smoothstep(0.0,0.05,s)*smoothstep(0.17,0.07,s);
        vec2 cell=floor(wp/2.0); float hh=h21(cell), tw=step(0.982,hh)*pow(0.5+0.5*sin(uTime*2.2+hh*500.0),10.0);
        float lit=smoothstep(0.03,0.30,dot(c,vec3(0.299,0.587,0.114)));          // (ice only glints where light falls on it: in a dark cavern the lit patches shine and the rest stays black)
        c+=(vec3(0.45,0.75,1.0)*band*0.22+vec3(0.85,0.95,1.0)*tw*0.9)*m.g*(0.15+0.85*lit);
      }
    }
  }
  if(uWatN>0){                           // WATER: what stands above a sheet of water shows in it, upside down, broken by the ripples.  A shallow stream holds little but the lights; deep water holds the whole picture
    vec2 sp=vec2(vUv.x*384.0,(1.0-vUv.y)*216.0), wp=sp+uCam;
    for(int i=0;i<8;i++){ if(i>=uWatN) break; vec4 r=uWat[i];
      if(sp.x<=r.x || sp.x>=r.z || sp.y<=r.y+1.0 || sp.y>=r.w) continue;
      float deep=r.w-r.y, d=sp.y-r.y, reach=min(deep,58.0); if(d>=reach) continue;
      if(texture2D(uSolid,(floor(wp/16.0)+0.5)/uSolidSize).r>0.5) continue;          // (a stepping stone or a pier standing in it)
      float shallow=step(deep,24.0), squash=mix(1.3,3.8,shallow);          // (a shallow sheet shows a squashed picture, so a whole torch fits in it)
      float wob=(vn(vec2(wp.x*0.075-uTime*0.7, d*0.34-uTime*1.5))-0.5)*(2.0+d*0.2) + sin(d*0.8-uTime*2.6+wp.x*0.05)*(0.25+d*0.035);          // (an uneven swell: no two lines of it alike)
      vec2 s=vec2(sp.x+wob, r.y-1.0-d*squash-wob*0.4); if(s.y<0.0) continue;
      vec2 su=vec2(s.x/384.0,1.0-s.y/216.0);
      vec3 m=(texture2D(uTex,su+vec2(-1.2/384.0,0.0)).rgb+texture2D(uTex,su).rgb*2.0+texture2D(uTex,su+vec2(1.2/384.0,0.0)).rgb)*0.25;
      float fade=pow(1.0-d/reach,0.9)*smoothstep(1.0,3.5,d)*smoothstep(0.0,3.0,sp.x-r.x)*smoothstep(0.0,3.0,r.z-sp.x)*smoothstep(0.0,10.0,s.y);
      float broken=0.45+0.75*smoothstep(0.2,0.8,vn(vec2(wp.x*0.045+uTime*0.55, d*0.6+uTime*0.35)));          // (here clear, there broken up)
      float k=clamp(fade*broken,0.0,1.0);
      c=mix(c, m*vec3(0.82,1.0,1.14)+c*0.34, k*mix(0.55,0.42,shallow));
      float lamp=smoothstep(0.3,0.8,dot(m,vec3(0.299,0.587,0.114))); c+=m*lamp*k*mix(0.6,0.75,shallow);          // (flames, lit windows and pale figures glitter on it)
      break;
    }
  }
  c+=texture2D(uBloom,uv).rgb*uBloomK + vec3(crest);
  if(uFail>0.002){                       // FAILING SIGHT: life running out, the colour goes from the world and the dark comes in from the edges, closer at each beat of the heart
    vec2 v=vUv*2.0-1.0; float d=length(v*vec2(0.94,1.04));
    float lum=dot(c,vec3(0.299,0.587,0.114)); c=mix(c, vec3(lum)*vec3(1.04,0.97,0.98), uFail*0.76);
    float edge=smoothstep(0.86-uFail*0.34-uBeat*0.14, 1.34-uBeat*0.06, d);
    c=mix(c, vec3(0.055,0.0,0.012), edge*uFail*(0.74+0.24*uBeat));
  }
  gl_FragColor=vec4(c,1.0);
}`;

export class Post {
  constructor(renderer, fx, gameCanvas, FXS, W, H) {
    this.r = renderer; this.fx = fx; this.on = true; this.W = W * FXS; this.H = H * FXS; this.aspect = W / H;
    const mk = (w, h, nearest) => new THREE.WebGLRenderTarget(w, h, { minFilter: nearest ? THREE.NearestFilter : THREE.LinearFilter, magFilter: nearest ? THREE.NearestFilter : THREE.LinearFilter, format: THREE.RGBAFormat, depthBuffer: true, generateMipmaps: false });
    this.rtA = mk(this.W, this.H, true); this.rtB = mk(this.W >> 1, this.H >> 1); this.rtC = mk(this.W >> 1, this.H >> 1);
    this.canvas = gameCanvas; this.makeTex = () => { this.cw = gameCanvas.width; this.ch = gameCanvas.height; this.tex = new THREE.CanvasTexture(gameCanvas); this.tex.minFilter = this.tex.magFilter = THREE.NearestFilter; this.tex.generateMipmaps = false; if (this.pBase) this.pBase.u.uTex.value = this.tex; }; this.makeTex();
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const pass = (frag, uniforms) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: PV, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false })); m.frustumCulled = false; const s = new THREE.Scene(); s.add(m); return { s, u: uniforms }; };
    this.pBase = pass(BASE, { uTex: { value: this.tex } });
    this.pBright = pass(BRIGHT, { uTex: { value: this.rtA.texture } });
    this.pBlur = pass(BLUR, { uTex: { value: null }, uDir: { value: new THREE.Vector2() } });
    this.pFinal = pass(FINAL, { uTex: { value: this.rtA.texture }, uBloom: { value: this.rtB.texture }, uTime: { value: 0 }, uAb: { value: 0 }, uBloomK: { value: 0.6 }, uAspect: { value: this.aspect }, uRip: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] }, uRefl: { value: new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RGBAFormat, THREE.UnsignedByteType) }, uReflSize: { value: new THREE.Vector2(1, 1) }, uCam: { value: new THREE.Vector2() }, uReflOn: { value: 0 }, uWat: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, uWatN: { value: 0 }, uSolid: { value: null }, uSolidSize: { value: new THREE.Vector2(1, 1) }, uFail: { value: 0 }, uBeat: { value: 0 } });
    this.ab = 0; this.reflTex = null;
  }
  // which tiles are glassy (call whenever the room is loaded or a tile changes): R = how well it mirrors (a floor of ice with open air above it), G = how much it glints (ice itself)
  setReflMask(room) {
    const w = room.w, h = room.h, t = room.tiles, iceRoom = room.theme === 'ice', d = new Uint8Array(w * h * 4); let any = false;
    const solid = v => v === 1 || v === 4 || v === 5 || v === 6 || v === 7 || v === 8;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const v = t[y * w + x], i = (y * w + x) * 4;
      if (v === 8) { d[i + 1] = 255; if (y > 0 && !solid(t[(y - 1) * w + x])) d[i] = 235; any = true; }
      else if (v === 1 && iceRoom) { d[i + 1] = room.blackIce ? 150 : 110; if (y > 0 && !solid(t[(y - 1) * w + x])) d[i] = room.blackIce ? 245 : 190; any = true; }          // (black ice mirrors more)
    }
    this.pFinal.u.uReflOn.value = any ? 1 : 0; if (!any) return;
    let tx = this.reflTex;
    if (!tx || tx.image.width !== w || tx.image.height !== h) { tx = new THREE.DataTexture(d, w, h, THREE.RGBAFormat, THREE.UnsignedByteType); tx.minFilter = tx.magFilter = THREE.NearestFilter; tx.generateMipmaps = false; tx.needsUpdate = true; this.reflTex = tx; this.pFinal.u.uRefl.value = tx; }
    else { tx.image.data.set(d); tx.needsUpdate = true; }
    this.pFinal.u.uReflSize.value.set(w, h);
  }
  render() {
    const r = this.r, fx = this.fx, U = this.pFinal.u;
    const cv = this.canvas; if (cv.width !== this.cw || cv.height !== this.ch) {                    // the picture's canvas changed size (the window was resized): a texture cannot change size once uploaded, so make a new one
      if (this.tex) this.tex.dispose(); this.makeTex();
    }
    r.autoClear = false; this.tex.needsUpdate = true;
    r.setRenderTarget(this.rtA); r.clear(); r.render(this.pBase.s, this.cam); r.render(fx.scene, fx.cam);          // the sprites, then the effects over them
    r.setRenderTarget(this.rtB); r.clear(); r.render(this.pBright.s, this.cam);                                      // the bright parts, blurred twice over (at half size)
    const hx = 1 / (this.W >> 1), hy = 1 / (this.H >> 1);
    for (let i = 0; i < 2; i++) {
      this.pBlur.u.uTex.value = this.rtB.texture; this.pBlur.u.uDir.value.set(hx * (1 + i), 0); r.setRenderTarget(this.rtC); r.clear(); r.render(this.pBlur.s, this.cam);
      this.pBlur.u.uTex.value = this.rtC.texture; this.pBlur.u.uDir.value.set(0, hy * (1 + i)); r.setRenderTarget(this.rtB); r.clear(); r.render(this.pBlur.s, this.cam);
    }
    const camX = fx.camX, camY = fx.camY; U.uTime.value = fx.time; U.uCam.value.set(camX, camY);
    { let n = 0; if (fx.maskTex && fx.waterMesh.visible) for (const o of fx.water) {          // the sheets of water in view, for their reflections (falling water mirrors nothing)
        if (n >= 8) break; if (o.type >= 0.5) continue; const x0 = o.x0 - camX, x1 = o.x1 - camX, y0 = o.y0 - camY, y1 = o.y1 - camY; if (x1 < 0 || x0 > 384 || y0 > 216 || y1 < 0) continue; U.uWat.value[n++].set(x0, y0, x1, y1); }
      U.uWatN.value = n; if (n) { U.uSolid.value = fx.maskTex; U.uSolidSize.value.copy(fx.darkU.uMaskSize.value); } }
    for (let i = 0; i < 4; i++) {          // the shockwaves: each races out, quickly at first, and dies away
      const v = fx.ripples[i], q = U.uRip.value[i]; if (!v) { q.set(0, 0, 0, 0); continue; }
      const t = Math.min(1, v.life / v.max), e = 1 - (1 - t) * (1 - t);
      q.set(v.x - camX, v.y - camY, 10 + 170 * v.power * e, 6.5 * Math.min(1.4, v.power) * Math.pow(1 - t, 1.3));
    }
    const want = 0.0009 + Math.max(0, fx.hurt) * 0.014 + Math.max(0, fx.flashA) * 0.007; this.ab += (want - this.ab) * 0.5; U.uAb.value = this.ab < 0.0012 ? 0 : this.ab;          // (tiny offsets are rounded away so the pixel art stays crisp)
    U.uBloomK.value = fx.bloomK === undefined ? 0.42 : fx.bloomK;
    U.uFail.value = fx.failK; U.uBeat.value = fx.beat;
    r.setRenderTarget(null); r.clear(); r.render(this.pFinal.s, this.cam);
  }
}
