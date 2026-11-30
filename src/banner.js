// BANNERS THAT MOVE.  A hanging cloth is its flat picture drawn in thin strips, each strip pushed sideways by a slow wave that grows from nothing at the rod to a few pixels at the hem; three tones of the same
// picture (shaded, plain, lit) make the folds that travel down it.  A hero rushing past, or a heavy blow nearby, sets it swinging for a while.
// Two kinds: the cloth drawn here with the sign of Arx Noctis ('banner' decos), and the pictures hung by the generator ('hang' decos of dg_banner_*).
// (All of it 2D, not three.js: a banner hangs BEHIND the hero, and the effects layer lies over everything.)
import { IMG } from './assets.js';
import { sigilArt } from './sigil.js';
import { T } from './util.js';

const STRIP = 2;                  // the height of a strip, in game pixels
const KICK = 160;                 // how long a swing lasts, in frames
const art = new Map();            // picture -> { tones: [shaded, plain, lit], w, h, fix }
const kicks = new WeakMap();      // deco -> { t, push } (kept here: the deco belongs to the castle's blueprint and is not written on)

export const isBanner = d => d.t === 'banner' || (d.t === 'hang' && /^dg_banner/.test(d.img));
// the world row of its hem
export const bannerHem = d => d.t === 'banner' ? d.y + (d.len || 5) * T + 2 : d.y + (IMG[d.img] ? Math.round(IMG[d.img].height * (d.scale || 1)) : 60);

// push: -1 .. 1, the way the air goes and how hard
export function stirBanner(d, push, t) {
  const k = kicks.get(d);
  if (k && t - k.t < 28 && Math.abs(k.push) >= Math.abs(push)) return;          // (already swinging that hard: starting it over every frame would hold it still)
  kicks.set(d, { t, push: Math.max(-1, Math.min(1, push)) });
}

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
// a copy of the picture washed over with one colour
const wash = (src, colour) => { const c = canvas(src.width, src.height), g = c.getContext('2d'); g.drawImage(src, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = colour; g.fillRect(0, 0, c.width, c.height); return c; };
const tones = flat => [wash(flat, 'rgba(0,0,0,0.17)'), flat, wash(flat, 'rgba(255,232,214,0.055)')];

// the castle's own banner: the cloth with its swallow tail, row by row as pixel art, and the sign on it.  24 wide: the cloth is the middle 20
function clothArt(len, colour) {
  const key = 'c' + len + colour; let a = art.get(key); if (a) return a;
  const w = 24, h = len + 2, c = canvas(w, h), g = c.getContext('2d');
  g.fillStyle = colour;
  for (let y = 0; y < h; y++) {
    if (y < len - 4) { g.fillRect(2, y, 20, 1); continue; }
    const gap = Math.round((y + 1 - (len - 4)) * 10 / 6);          // (the notch of the tail, widening toward the foot)
    if (gap < 10) { g.fillRect(2, y, 10 - gap, 1); g.fillRect(12 + gap, y, 10 - gap, 1); }
  }
  g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(14, 0, 8, h); g.globalCompositeOperation = 'source-over';
  g.drawImage(sigilArt(), 2, 7);
  a = { tones: tones(c), w, h, fix: 3 }; art.set(key, a); return a;
}
// one of the picture banners: its rod (the top few rows) stays where it is
function pictureArt(name, scale) {
  const key = name + '@' + scale; let a = art.get(key); if (a) return a;
  const im = IMG[name]; if (!im || !im.width) return null;
  const w = Math.round(im.width * scale), h = Math.round(im.height * scale), c = canvas(w, h), g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(im, 0, 0, w, h);
  a = { tones: tones(c), w, h, fix: Math.round(6 * scale) }; art.set(key, a); return a;
}

// x, y: where the middle of its top edge is on the screen
export function drawHanging(g, d, x, y, t) {
  const a = d.t === 'banner' ? clothArt((d.len || 5) * T, d.color || '#7a1e2a') : pictureArt(d.img, d.scale || 1); if (!a) return;
  const left = Math.round(x - a.w / 2), phase = d.x * 0.037 + d.y * 0.011, reach = 2.4 * (0.65 + 0.35 * Math.sin(t * 0.013 + phase * 1.7));          // (the draught comes and goes)
  const kick = kicks.get(d), dt = kick ? t - kick.t : KICK, live = dt >= 0 && dt < KICK, fade = live ? Math.exp(-dt / 44) : 0;
  const swing = live ? kick.push * 10 * fade * Math.sin(dt * 0.11) : 0, flutter = live ? Math.abs(kick.push) * 2.2 * Math.exp(-dt / 32) : 0;
  for (let sy = 0; sy < a.h; sy += STRIP) {
    const sh = Math.min(STRIP, a.h - sy), k = Math.max(0, (sy - a.fix) / (a.h - a.fix)), wave = sy * 0.11 - t * 0.055 + phase, quick = sy * 0.31 - dt * 0.5;
    const off = reach * k * Math.sin(wave) + swing * Math.pow(k, 1.4) + flutter * k * Math.sin(quick);
    const dx = left + Math.round(off), half = a.w >> 1;
    for (let side = 0; side < 2; side++) {          // (the two halves take their light a little apart, so the folds run aslant across the cloth)
      const lie = wave + side * 1.1, slope = k > 0.12 ? Math.cos(lie) * Math.min(1, k * 1.6) * reach / 2.4 + flutter * k * Math.cos(quick + side * 1.1) * 0.5 : 0;
      g.drawImage(a.tones[slope > 0.45 ? 2 : slope < -0.45 ? 0 : 1], side * half, sy, half, sh, dx + side * half, y + sy, half, sh);
    }
  }
  if (d.t === 'banner') { g.fillStyle = '#c9a14a'; g.fillRect(Math.round(x) - 11, y, 22, 3); }          // (the gold rod)
}
