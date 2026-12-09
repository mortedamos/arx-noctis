// THE DOOR the Brazen Hierophant hears knocking: the door of the room he would not leave, as he remembers it from the inside - weathered stone, black oak, iron, and a ring to knock with.
// (He himself is LuizMelo's "Evil Wizard 2": the hiero_* sheets.)  Painted once, when first asked for, and kept as a sheet like any other sprite.
import { addSheet, SHEET } from './assets.js';
import { masonry, grain } from './masonry.js';

export const DOOR_W = 56, DOOR_H = 86;

const hs = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };

function door() {
  const W = DOOR_W, H = DOOR_H, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d'), arch = (inset, top) => { const r = W / 2 - inset; g.beginPath(); g.moveTo(inset, H); g.lineTo(inset, top + r * 0.8); g.quadraticCurveTo(inset, top, W / 2, top); g.quadraticCurveTo(W - inset, top, W - inset, top + r * 0.8); g.lineTo(W - inset, H); g.closePath(); };
  g.save(); arch(0, 0); g.clip(); masonry(g, 0, 0, W, H, { seed: 41, course: 9, block: 13, mortar: '#16161e', tones: [['#4a4c5c', 3], ['#3c3e4e', 3], ['#565a6c', 1]] }); g.restore();
  g.save(); arch(9, 10); g.clip();
  g.fillStyle = '#17110f'; g.fillRect(0, 0, W, H);
  for (let x = 9, i = 0; x < W - 9; i++) {
    const w = 6 + (i % 3 === 1 ? 2 : 0);
    g.fillStyle = ['#2c201a', '#332419', '#261b17'][i % 3]; g.fillRect(x, 0, w - 1, H);
    for (let n = 0; n < 46; n++) { g.fillStyle = hs(n, i) < 0.5 ? '#1b120e' : '#46311f'; g.fillRect(x + Math.floor(hs(n, i + 9) * (w - 1)), Math.floor(hs(i, n) * H), 1, 2 + Math.floor(hs(n, n + i) * 5)); }
    x += w;
  }
  for (const y of [30, 66]) {          // two iron straps, ending in spear points, studded
    g.fillStyle = '#0e0e14'; g.fillRect(9, y - 1, 30, 6); g.beginPath(); g.moveTo(39, y - 3); g.lineTo(46, y + 2); g.lineTo(39, y + 7); g.closePath(); g.fill();
    g.fillStyle = '#4a4a58'; g.fillRect(9, y, 30, 1); g.fillStyle = '#8a8a9a'; for (let x = 13; x < 38; x += 7) g.fillRect(x, y + 2, 2, 2);
  }
  g.restore();
  g.strokeStyle = '#08070b'; g.lineWidth = 2; arch(9, 10); g.stroke();
  g.fillStyle = '#0e0e14'; g.fillRect(35, 44, 7, 7); g.fillStyle = '#8a8a9a'; g.fillRect(37, 45, 3, 2);          // the knocker: a plate and a ring
  g.fillStyle = '#9a9aac'; for (let a = 0; a < Math.PI * 2; a += 0.2) g.fillRect(Math.round(38 + Math.cos(a) * 4), Math.round(52 + Math.sin(a) * 4), 1, 1);
  grain(g, W, H, 12, 1);
  return cv;
}

export function doorArt() {
  if (!SHEET.hiero_door) addSheet('hiero_door', door(), 1, DOOR_W, DOOR_H, { face: 1, ax: 0.5, ay: 1 });
}
