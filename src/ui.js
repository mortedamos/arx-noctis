// HUD, menus and overlay screens (all drawn with the pixel font on the 384x216 canvas).
import { W, H, clamp, lerp, easeOut, sentenceCase } from './util.js';
import { drawText, textWidth, wrapText, handText, hasFace } from './font.js';
import { Input } from './input.js';
import { Touch } from './touch.js';
import { Audio_ as A, GFX } from './audio.js';
import { SHEET, IMG, drawSheet, drawKey } from './assets.js';
import { ICON } from './procart.js';
import { ZONES } from './rooms.js';
import { SPELLS } from './player.js';
import { ENCH, enchTime } from './enchant.js';
import { ITEMS, ITEM_ORDER, KEYS, VAS, itemMax, itemCount, TINCT, TINCT_COUNT } from './itemdata.js';
import { STORY } from './story.js';
import { lines as dlines } from './dialogue.js';
import { BUILD } from './build.js';
import { secretStats, roomStats } from './secrets.js';
import { LEVELS, diffOf, levelOf } from './difficulty.js';
import { BestiaryScreen } from './bestiary.js';
import { LetterReader, savePages, PAGE_COUNT, letterTitle, loadLetters } from './letters.js';
import { mapCells } from './maplayout.js';
import { openLoadPanel } from './savefile.js';
import { isNative } from './native.js';
import { farewell } from './farewell.js';
import { voiceOf, chatter, typeStep } from './voices.js';
import { faceOf, tickFace, drawFace, faceBacking } from './talkface.js';
import { isIOS, isStandalone } from './pwa.js';
import { drawHillBack, drawOfferings, drawHillFront } from './endhill.js';
import { greatSigil } from './sigil.js';

const GOLD = '#e8b84a', PALE = '#e8dcc0', DIM = '#8a7d9a', RED = '#c23b2a';
const icon = (ctx, name, x, y, sc = 1, a) => drawSheet(ctx, 'icons', ICON.indexOf(name), x, y, { ay: 0.5, scale: sc, alpha: a });

export function panel(ctx, x, y, w, h, alpha = 0.9) {
  ctx.fillStyle = `rgba(8,5,16,${alpha})`; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#6b5a2e'; ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1); ctx.fillRect(x, y, 1, h); ctx.fillRect(x + w - 1, y, 1, h);
  ctx.fillStyle = '#b8913f'; ctx.fillRect(x + 1, y + 1, w - 2, 1); ctx.fillRect(x + 1, y + h - 2, w - 2, 1);
}
function bar(ctx, x, y, w, h, frac, c1, c2, lag) {
  ctx.fillStyle = '#05030a'; ctx.fillRect(x - 1, y - 1, w + 2, h + 2); ctx.fillStyle = '#2a2236'; ctx.fillRect(x, y, w, h);
  if (lag !== undefined && lag > frac) { ctx.fillStyle = '#e8d8a8'; ctx.fillRect(x, y, Math.round(w * lag), h); }
  const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, c1); g.addColorStop(1, c2); ctx.fillStyle = g; ctx.fillRect(x, y, Math.round(w * clamp(frac, 0, 1)), h);
  ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(x, y, Math.round(w * clamp(frac, 0, 1)), 1);
  ctx.fillStyle = '#b8913f'; ctx.fillRect(x - 2, y - 2, w + 4, 1); ctx.fillRect(x - 2, y + h + 1, w + 4, 1); ctx.fillRect(x - 2, y - 2, 1, h + 4); ctx.fillRect(x + w + 1, y - 2, 1, h + 4);
}

// ---------------------------------------------------------------------------------------------- HUD
export const HUD = {
  lagHp: 1, lagBoss: 1,
  draw(ctx, g) {
    const S = g.save, p = g.player; if (!S) return;
    const hpW = clamp(50 + S.maxHp * 0.45, 70, 150), mpW = clamp(36 + S.maxMp * 0.8, 50, 110);
    const hf = S.hp / S.maxHp; this.lagHp += (hf - this.lagHp) * (hf < this.lagHp ? g.ease(0.04) : 1);
    drawText(ctx, 'HP', 7, 6.5, { color: '#ff8a8a', outline: '#000', scale: 1.15, font: 'body' }); bar(ctx, 28, 7, hpW, 6, hf, '#ff4a4a', '#9a1a2a', this.lagHp);          // (HP, MP and LV are drawn in the body face: in Morris Roman a capital P looks like a D, and these labels have no word around them to say which it is)
    drawText(ctx, 'MP', 7, 16.5, { color: '#8ab4ff', outline: '#000', scale: 1.15, font: 'body' }); bar(ctx, 28, 17, mpW, 5, S.mp / S.maxMp, '#5a9aff', '#2a4ab0');
    const lv = 'LV ' + S.level; drawText(ctx, lv, 7, 25.5, { color: GOLD, outline: '#000', scale: 1.15, font: 'body' });
    const xf = p.xpNext ? S.xp / p.xpNext() : 0, xb = Math.round(7 + textWidth(lv, 1.15, { outline: '#000', font: 'body' }) + 3);          // (the XP bar sits just after the level, however many digits it has)
    ctx.fillStyle = '#000'; ctx.fillRect(xb, 28, 40, 3); ctx.fillStyle = '#6a5a1a'; ctx.fillRect(xb + 1, 29, 38, 1); ctx.fillStyle = GOLD; ctx.fillRect(xb + 1, 29, Math.round(38 * clamp(xf, 0, 1)), 1);
    // active sword enchantment: icon, name, time left
    const E = p.ench;
    if (E) {
      const def = ENCH[E.type], css = `rgb(${def.rgb.map(v => Math.round(v * 255)).join(',')})`, secs = Math.ceil(E.t / 60), low = E.t < 600 && Math.floor(E.t / 12) % 2;
      icon(ctx, def.icon, 15, 44, 1.1, low ? 0.4 : 1); drawText(ctx, `${def.name} ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`, 26, 36, { color: low ? '#8a7d9a' : css, outline: '#000' });
      ctx.fillStyle = '#000'; ctx.fillRect(25, 46, 52, 4); ctx.fillStyle = css; ctx.fillRect(26, 47, Math.round(50 * clamp(E.t / enchTime(S.flags.seals), 0, 1)), 2);          // (a full bar is a fresh one, seals and all)
    }
    // hotbar: unlocked spells + carried items.  Q / V move the box, C / I uses what is selected.
    const slots = p.hotbar();
    if (slots.length) {
      const sw = 21, gap = 2, tot = slots.length * (sw + gap) - gap, x0 = W - 6 - tot, y = 5;
      slots.forEach((e, i) => {
        const sel = e.id === p.sel, sx = x0 + i * (sw + gap); panel(ctx, sx, y, sw, sw, sel ? 0.96 : 0.68);
        if (sel) { ctx.strokeStyle = '#ffe9a0'; ctx.lineWidth = 1; ctx.strokeRect(sx - 0.5, y - 0.5, sw + 1, sw + 1); ctx.strokeStyle = 'rgba(255,233,160,0.4)'; ctx.strokeRect(sx - 1.5, y - 1.5, sw + 3, sw + 3); }
        if (e.kind === 'spell') { const sp = SPELLS[e.id], ok = S.mp >= sp.cost; icon(ctx, sp.icon, sx + sw / 2, y + sw / 2 - 1, 1.15, ok ? 1 : 0.4); drawText(ctx, String(sp.cost), sx + sw - 2, y + sw - 8.5, { align: 'right', color: ok ? '#8ab4ff' : '#666', outline: '#000' }); }
        else { const it = ITEMS[e.id], n = S.items[e.id]; icon(ctx, it.icon, sx + sw / 2, y + sw / 2 - 1, 1.15); drawText(ctx, String(n), sx + sw - 2, y + sw - 8.5, { align: 'right', color: n >= itemMax(S, e.id) ? GOLD : PALE, outline: '#000' }); }
      });
      const cur = slots.find(e => e.id === p.sel);
      if (cur) drawText(ctx, cur.kind === 'spell' ? SPELLS[cur.id].name : ITEMS[cur.id].short, W - 6, y + sw + 3, { align: 'right', color: PALE, outline: '#000' });
      if (slots.length > 1) drawText(ctx, 'Q', x0 - 9, y + 5, { color: DIM, outline: '#000' });
    }
    // gold: on a line of its own, clear of the selected thing's name above it (and of the tails of its letters), the coin just before the figures however long they grow
    const gold = String(S.gold), gy = 46; icon(ctx, 'coin', W - 14 - textWidth(gold, 1, { outline: '#000' }), gy + 3.5, 1); drawText(ctx, gold, W - 6, gy, { align: 'right', color: PALE, outline: '#000' });
    // boss bar
    const b = g.boss; if (b && b.active && !b.dead) {
      const w = 220, x = (W - w) / 2, y = H - 22, f = Math.max(0, b.hp / b.maxHp); this.lagBoss += (f - this.lagBoss) * (f < this.lagBoss ? g.ease(0.03) : 1);
      drawText(ctx, b.bossName, W / 2, y - 12, { align: 'center', color: '#ffd08a', outline: '#200' }); bar(ctx, x, y, w, 7, f, '#e04a3a', '#7a1010', this.lagBoss);
    } else this.lagBoss = 1;
  },
};

// ---------------------------------------------------------------------------------------------- banners, popups, prompts
export function drawBanner(ctx, b) {
  if (!b) return; const t = b.t, a = t < 20 ? t / 20 : t > b.dur - 30 ? Math.max(0, (b.dur - t) / 30) : 1;
  ctx.globalAlpha = a; const y = b.y || 56;
  const lines = b.sub ? wrapText(b.sub, W - 60, 1.1, 'body') : []; ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(0, y - 8, W, lines.length ? 26 + lines.length * 10 : 28);
  drawText(ctx, b.title, W / 2, y, { align: 'center', scale: 2, color: b.color || GOLD, outline: '#200' });
  if (b.sub) { lines.forEach((l, i) => drawText(ctx, l, W / 2, y + 20 + i * 10, { align: 'center', color: PALE, outline: '#000', scale: 1.1, font: 'body' })); }
  ctx.globalAlpha = 1;
}
export function drawPopups(ctx, list, cx, cy) {
  for (const p of list) { const a = Math.min(1, p.life / 20), said = p.font && hasFace('hand'); drawText(ctx, said ? handText(sentenceCase(p.text)) : p.text, p.x - cx, p.y - cy - (p.max > 55 ? Math.min(12, (p.max - p.life) * 0.18) : (60 - p.life) * 0.35), { align: 'center', color: p.color, outline: '#000', alpha: a, font: said ? 'hand' : undefined }); }          // (p.font: something somebody calls out - lettered like all speech)
}
// a small UP arrow on a plate that bobs over anything the player can use with UP (doors, altars, tablets, chests, waystones, people); a word under it for the ones worth naming
function arrowPlate(ctx, X, Y) {
  ctx.fillStyle = '#05030a'; ctx.fillRect(X - 6, Y - 6, 13, 13);                          // dark rim
  ctx.fillStyle = '#d8b25a'; ctx.fillRect(X - 5, Y - 5, 11, 11);                           // gold border
  ctx.fillStyle = '#2a2236'; ctx.fillRect(X - 4, Y - 4, 9, 9);                             // plate
}
export function drawPrompt(ctx, x, y, t, text) {
  const X = Math.round(x), Y = Math.round(y + 4 + Math.sin(t * 0.12) * 1.5), pulse = 0.75 + 0.25 * Math.sin(t * 0.2);
  arrowPlate(ctx, X, Y); ctx.globalAlpha = pulse; ctx.fillStyle = '#fff3c8';
  ctx.fillRect(X, Y - 3, 1, 1); ctx.fillRect(X - 1, Y - 2, 3, 1); ctx.fillRect(X - 2, Y - 1, 5, 1); ctx.fillRect(X - 1, Y, 3, 3);     // the arrow: head, then stem
  ctx.globalAlpha = 1;
  if (text && text !== 'UP') drawText(ctx, text, X, Y + 9, { align: 'center', color: PALE, outline: '#000', scale: 0.8 });
}
// the same plate with a sideways arrow, on the edge of the screen where a room opens into the next one (dir -1 = left, +1 = right); it nudges toward the exit
export function drawExitArrow(ctx, x, y, t, dir) {
  const X = Math.round(x + dir * (1 + Math.sin(t * 0.14) * 1.5)), Y = Math.round(y), pulse = 0.75 + 0.25 * Math.sin(t * 0.2);
  arrowPlate(ctx, X, Y); ctx.globalAlpha = pulse; ctx.fillStyle = '#fff3c8';
  const px = (dx, dy, w, h) => ctx.fillRect(dir > 0 ? X + dx : X - dx - w + 1, Y + dy, w, h);     // dx counts from the centre toward the arrow's tip
  px(3, 0, 1, 1); px(2, -1, 1, 3); px(1, -2, 1, 5); px(-3, -1, 4, 3);                              // the tip, the head widening, then the stem
  ctx.globalAlpha = 1;
}

// BESIDE A FACE (the Stranger's, the Lady's: talkface.js) the box is narrower and always three rows tall, so the picture is the same size every time; it stands from the top of the name to the foot of the box.
// Words that need more than three rows go on to a second box, cut between sentences.
const FACE_ROWS = 3, FACE_W = 49, FACE_X = 30, FACE_BOX_X = FACE_X + FACE_W + 3, FACE_WRAP = W - 30 - FACE_BOX_X - 20;
function facePages(text, font) {
  const rows = s => wrapText(s, FACE_WRAP, 1, font), all = rows(text); if (all.length <= FACE_ROWS) return [all];
  const pages = []; let hold = '';
  for (const sentence of text.split(/(?<=[.!?…])\s+/)) {
    const more = hold ? hold + ' ' + sentence : sentence; if (rows(more).length <= FACE_ROWS) { hold = more; continue; }
    if (hold) pages.push(rows(hold));
    let l = rows(sentence); while (l.length > FACE_ROWS) { pages.push(l.slice(0, FACE_ROWS)); l = l.slice(FACE_ROWS); }          // (a single sentence too long for one box is cut between rows)
    hold = l.length < rows(sentence).length ? l.join(' ') : sentence;
  }
  if (hold) pages.push(rows(hold)); return pages;
}
export class Dialog {
  constructor(text, o = {}) { if (o.font !== 'hand' || !/[a-z]/.test(text)) text = sentenceCase(text); /* (her words too, if they were typed all in capitals) */ this.font = hasFace('hand') ? 'hand' : 'mixed'; if (this.font === 'hand') text = handText(text);          // (every box - talk, stones, signs, doors - is lettered as the Lady speaks, one face that is easy to read; capitals are lowered to sentence case, her own words are left as written)
    this.name = o.name || null; this.face = faceOf(this.name); this.pages = this.face ? facePages(text, this.font) : [wrapText(text, 300, 1, this.font)];
    this.closed = false; this.onClose = o.onClose || null; this.choices = o.choices || null; this.sel = o.sel || 0; this.choice = -1; this.footer = o.footer || null; this.voice = o.voice || voiceOf(o.name); this.high = !!o.high; this.turn(0); }          // (voice: their speaking notes, voices.js; nobody named, no sound)
  turn(i) { this.page = i; this.lines = this.pages[i]; this.full = this.lines.join('\n'); this.t = 0; this.done = false; this.spoken = {}; this.type = {}; }
  get boxH() { return (this.face ? FACE_ROWS : this.lines.length) * 11 + 16 + (this.choices || this.footer ? 13 : 0); }
  get boxX() { return this.face ? FACE_BOX_X : 30; }
  update() {
    const skip = Input.pressed.confirm || Input.pressed.back || Input.pressed.attack || Input.pressed.jump, last = this.page >= this.pages.length - 1;
    if (skip) this.type.rest = 0; this.t = typeStep(this.type, this.full, this.t);          // (the words appear, resting at commas and full stops: voices.js)
    if (skip) this.spoken.mute = true; else chatter(this.spoken, this.voice, this.full, this.t);          // (they talk while the words fill the box, a note to a word; hurrying the words hushes them)
    if (this.face) tickFace(this.face);          // (the embers, the smoke: talkface.js)
    if (this.choices && last && this.t >= this.full.length) {                                       // a question: LEFT / RIGHT (or UP / DOWN) choose, ENTER / SPACE answers, ESC says no
      this.done = true; const n = this.choices.length;
      if (Input.pressed.left || Input.pressed.up) { this.sel = (this.sel + n - 1) % n; A.sfx('click'); } if (Input.pressed.right || Input.pressed.down) { this.sel = (this.sel + 1) % n; A.sfx('click'); }
      for (const t of Input.taps) { const i = Math.floor((t.x - this.boxX - 10) / 52); if (t.y > H - 60 && i >= 0 && i < n) { this.sel = i; this.choice = i; this.closed = true; } }          // (a tap on an answer)
      if (this.closed) return;
      if (Input.pressed.confirm || Input.pressed.jump) { this.choice = this.sel; this.closed = true; } else if (Input.pressed.back) { this.choice = n - 1; this.closed = true; }
      return;
    }
    if (skip) { if (this.t < this.full.length) this.t = this.full.length; else if (!last) { this.turn(this.page + 1); return; } else this.closed = true; } if (this.t > this.full.length) this.done = true;
  }
  draw(ctx) {
    const h = this.boxH, y = this.high ? 52 : H - h - 14, x = this.boxX; panel(ctx, x, y, W - 30 - x, h);          // (high: under the bars at the top instead)
    if (this.name) { const nw = textWidth(this.name, 1, { outline: true }) + 14; panel(ctx, x + 4, y - 12, nw, 14); drawText(ctx, this.name, x + 11, y - 9, { color: GOLD, outline: '#000' }); }       // who is speaking
    if (this.face) { const fh = FACE_ROWS * 11 + 16 + 12; panel(ctx, FACE_X, y - 12, FACE_W, fh, faceBacking(this.face)); drawFace(ctx, this.face, FACE_X + 2, y - 10, FACE_W - 4, fh - 4); }
    let n = Math.floor(this.t), yy = y + 8;
    for (const l of this.lines) { const s = l.slice(0, Math.max(0, Math.min(l.length, n))); drawText(ctx, s, x + 10, yy, { color: PALE, font: this.font }); n -= l.length + 1; yy += 11; }
    if (this.footer) drawText(ctx, this.footer, W - 42, y + h - 12, { align: 'right', color: '#b5a47a' });
    if (this.choices && this.done) this.choices.forEach((c, i) => { const sel = i === this.sel, cx = x + 14 + i * 52; drawText(ctx, (sel ? '> ' : '  ') + c, cx, y + h - 12, { color: sel ? GOLD : PALE, outline: '#000' }); });
    else if (this.done && !this.footer && Math.floor(performance.now() / 350) % 2) drawText(ctx, '>', W - 44, y + h - 11, { color: GOLD });
  }
}

// ---------------------------------------------------------------------------------------------- logo
let LOGO = null;
function logo() {
  if (LOGO) return LOGO; const sc = 6.5, text = 'Arx Noctis', w = Math.ceil(textWidth(text, sc, 'title')) + 20, h = 7 * sc + 24, K = (window.game && window.game.K) || 3;
  const mk = () => { const c = document.createElement('canvas'); c.width = w * K; c.height = h * K; c.lw = w; c.lh = h; const g = c.getContext('2d'); g.setTransform(K, 0, 0, K, 0, 0); return [c, g]; };
  const [c, g] = mk(), [t, tg] = mk(), [o, og] = mk();
  drawText(tg, text, w / 2, 10, { align: 'center', scale: sc, color: '#fff', font: 'title' });                  // letter shapes
  tg.globalCompositeOperation = 'source-in'; const gr = tg.createLinearGradient(0, 8, 0, 8 + 7 * sc + 6); gr.addColorStop(0, '#fff3b0'); gr.addColorStop(0.45, '#f0b43a'); gr.addColorStop(1, '#9a2a14'); tg.fillStyle = gr; tg.fillRect(0, 0, w, h);
  drawText(og, text, w / 2, 10, { align: 'center', scale: sc, color: '#2a0a0e', font: 'title' });               // dark outline source
  for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-2, -2], [2, 2], [-2, 2], [2, -2], [3, 3], [4, 4]]) g.drawImage(o, dx, dy, w, h);   // outline + drop shadow
  g.drawImage(t, 0, 0, w, h); LOGO = c; return c;
}

// ---------------------------------------------------------------------------------------------- menus
// A menu is one column of items, or - with `rows` - a list of rows, each a list of item indices.  A row of one item is centred; a row of two or more is a table of cells
// (COL_W px apart, centred under the menu's x).  An item marked `small` is drawn smaller (the table of the title screen).  Up and down keep the column; left and right move along a row.
const COL_W = 104;
class Menu {
  constructor(items, rows = null) { this.items = items; this.i = 0; this.hit = []; this.rows = rows; }
  moveInRows() {
    const R = this.rows, r = R.findIndex(row => row.includes(this.i)); if (r < 0) { this.i = R[0][0]; return; }
    const row = R[r], k = row.indexOf(this.i); let nr = r, nk = k;
    if (Input.pressed.up || Input.pressed.down) { nr = Input.pressed.up ? (r + R.length - 1) % R.length : (r + 1) % R.length; nk = Math.min(k, R[nr].length - 1); }
    else if (row.length > 1 && (Input.pressed.left || Input.pressed.right)) nk = (k + (Input.pressed.right ? 1 : row.length - 1)) % row.length;
    if (nr !== r || nk !== k) { this.i = R[nr][nk]; A.sfx('click'); }
  }
  update(g) {
    for (const t of Input.taps) for (let k = 0; k < this.hit.length; k++) {                  // a finger on an item (the rows are measured when the menu is drawn)
      const r = this.hit[k]; if (!r || t.x < r.x0 || t.x > r.x1 || t.y < r.y0 || t.y > r.y1) continue;
      this.i = k; const it = this.items[k]; if (it.adjust) { it.adjust(t.x < (r.x0 + r.x1) / 2 ? -1 : 1); A.sfx('click'); } else if (it.action && !it.disabled) { A.sfx('select'); it.action(); } return;
    }
    if (this.rows) this.moveInRows();
    else { const n = this.items.length; if (Input.pressed.up) { this.i = (this.i + n - 1) % n; A.sfx('click'); } if (Input.pressed.down) { this.i = (this.i + 1) % n; A.sfx('click'); } }
    const it = this.items[this.i];
    if (Input.pressed.left && it.adjust) { it.adjust(-1); A.sfx('click'); } if (Input.pressed.right && it.adjust) { it.adjust(1); A.sfx('click'); }
    if ((Input.pressed.confirm) && it.action && !it.disabled) { A.sfx('select'); it.action(); }
  }
  draw(ctx, x, y, gap = 14, align = 'center') {
    this.hit = [];
    if (this.rows) { this.drawRows(ctx, x, y, gap); return; }
    this.items.forEach((it, i) => {
      const sel = i === this.i, label = typeof it.label === 'function' ? it.label() : it.label, yy = y + i * gap, col = it.disabled ? '#4a4258' : sel ? GOLD : PALE;
      const sc = 1.25, w = textWidth(label, sc, { outline: true, font: this.font }), lx = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x, o = { color: col, outline: '#000', scale: sc, font: this.font };          // (this.font: a menu lettered in a face of its own - the options)
      drawText(ctx, label, lx, yy, o);
      this.hit[i] = align === 'center' ? { x0: x - Math.max(w / 2 + 14, 56), x1: x + Math.max(w / 2 + 14, 56), y0: yy - 2, y1: yy + gap - 3 } : { x0: lx - 14, x1: lx + Math.max(w + 14, 150), y0: yy - 2, y1: yy + gap - 3 };
      if (it.bar) { const v = clamp(it.bar(), 0, 1), bx = lx + 84; for (let k = 0; k < 10; k++) { ctx.fillStyle = '#05030a'; ctx.fillRect(bx + k * 7 - 1, yy - 0.5, 7, 8); ctx.fillStyle = k < Math.round(v * 10) ? col : '#3a3048'; ctx.fillRect(bx + k * 7, yy + 0.5, 5, 6); } }
      if (it.val) drawText(ctx, it.val(), lx + 84, yy, o);
      if (sel) { drawText(ctx, '>', lx - 11, yy, o); if (!it.bar && !it.val) drawText(ctx, '<', lx + w + 5, yy, o); }
    });
  }
  // the rows layout (see the note above Menu): big rows, then the small table, each row's cells centred on x
  drawRows(ctx, x, y, gap) {
    let yy = y, prevSmall = false;
    for (const row of this.rows) {
      const small = !!this.items[row[0]].small, sc = small ? this.smallScale || 1 : 1.25, rowGap = small ? this.smallGap || 12 : gap;
      if (small && !prevSmall) yy += 6;          // (a little air between the big items and the table)
      row.forEach((idx, k) => {
        const it = this.items[idx], sel = idx === this.i, label = typeof it.label === 'function' ? it.label() : it.label, col = it.disabled ? '#4a4258' : sel ? GOLD : PALE;
        const cx = x + (k - (row.length - 1) / 2) * COL_W, w = textWidth(label, sc, { outline: true, font: this.font }), lx = cx - w / 2, o = { color: col, outline: '#000', scale: sc, font: this.font };
        drawText(ctx, label, lx, yy, o);
        const half = Math.max(w / 2 + 12, 50);
        this.hit[idx] = { x0: cx - half, x1: cx + half, y0: yy - 2, y1: yy + rowGap - 3 };
        if (sel) { drawText(ctx, '>', lx - 11, yy, o); drawText(ctx, '<', lx + w + 5, yy, o); }
      });
      yy += rowGap; prevSmall = small;
    }
  }
}

// credits.txt -> a list of lines to scroll.   # heading   ## subheading   ### author   --- rule   blank = gap   ; comment (not shown)   anything else = text (wrapped)
const AUTHOR = '#a9c6e6';          // an author's name in the credits: moon-blue, apart from the gold headings and the pale text
// a single word wider than the page (a web address) is broken into pieces that fit
function breakLong(l) { const out = []; let cur = ''; if (textWidth(l, 1, 'hand') <= 262) return [l]; for (const ch of l) { if (textWidth(cur + ch, 1, 'hand') > 262) { out.push(cur); cur = ''; } cur += ch; } if (cur) out.push(cur); return out; }
function layoutCredits(text) {
  const items = []; let y = 0;
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.replace(/\s+$/, ''); if (line.startsWith(';')) continue;
    if (line === '') { y += 7; continue; }
    if (line.startsWith('---')) { items.push({ k: 'rule', y: y + 3 }); y += 11; continue; }
    if (line.startsWith('### ')) {          // "### Name" or "### Name - something": only the name takes the author colour, also where the line wraps
      const full = handText(line.slice(4)), cut = full.indexOf(' - '); let n = cut < 0 ? full.length : cut;          // (n: characters of the name still to be coloured)
      for (const l0 of wrapText(full, 262, 1, 'hand')) for (const l of breakLong(l0)) { items.push({ k: 'who', text: l.slice(0, n), rest: l.slice(n), y }); n = Math.max(0, n - l.length - 1); y += 11; }
      continue;
    }
    if (line.startsWith('## ')) { items.push({ k: 'h2', text: handText(line.slice(3)), y }); y += 14; continue; }
    if (line.startsWith('# ')) { y += 4; items.push({ k: 'h1', text: handText(line.slice(2)), y }); y += 20; continue; }
    for (const l0 of wrapText(handText(line), 262, 1, 'hand')) for (const l of breakLong(l0)) { items.push({ k: 'p', text: l, y }); y += 11; }          // (the credits are lettered in Eroded Motta, like the gravestones)
  }
  return { items, height: y };
}

// the lines of the credits, scrolled by c.scroll, inside the band [top, top + view)
function drawCreditLines(ctx, c, top, view) {
  ctx.save(); ctx.beginPath(); ctx.rect(0, top, W, view); ctx.clip();
  if (!c.lines) drawText(ctx, 'LOADING...', W / 2, top + 20, { align: 'center', color: DIM });
  else for (const it of c.lines.items) {
    const y = Math.round(top + 4 + it.y - c.scroll); if (y < top - 22 || y > top + view) continue;
    if (it.k === 'rule') { ctx.fillStyle = '#4a3a2a'; ctx.fillRect(W / 2 - 60, y, 120, 1); }
    else if (it.k === 'h1') drawText(ctx, it.text, W / 2, y, { align: 'center', scale: 1.5, color: GOLD, outline: '#000', font: 'hand' });
    else if (it.k === 'h2') drawText(ctx, it.text, W / 2, y, { align: 'center', color: '#e6c27a', outline: '#000', font: 'hand' });
    else if (it.k === 'who') {          // the two colours are centred as one line
      const a = textWidth(it.text, 1, 'hand'), x = Math.round(W / 2 - (a + textWidth(it.rest, 1, 'hand')) / 2);
      drawText(ctx, it.text, x, y, { color: AUTHOR, outline: '#000', font: 'hand' }); if (it.rest) drawText(ctx, it.rest, x + a, y, { color: PALE, outline: '#000', font: 'hand' });
    }
    else drawText(ctx, it.text, W / 2, y, { align: 'center', color: PALE, outline: '#000', font: 'hand' });
  }
  ctx.restore();
}
function loadCredits(cr) {
  fetch('credits.txt', { cache: 'no-cache' }).then(r => r.ok ? r.text() : Promise.reject(new Error(r.status))).then(t => { cr.lines = layoutCredits(t); })
    .catch(() => { cr.lines = layoutCredits('# CREDITS\ncredits.txt could not be loaded.'); });
}

const PAD_TOP = 0, PAD_GO = 12;          // (keys of the New Game screen, in TitleScreen.seedPad: the cursor starts on BEGIN at the top; numbers typed take it to BEGIN WITH SEED)
// leaving the game, where it is an app of its own (the Android app: native.js).  A web page cannot close itself, so only there is it offered
const quitApp = () => { try { window.Capacitor.Plugins.App.exitApp(); } catch (e) { console.warn('could not quit:', e); } };
export class TitleScreen {
  constructor(g) {
    this.g = g; this.t = 0; this.mode = 'main'; this.padI = PAD_TOP; const has = g.hasSave(), app = isNative();
    // NEW GAME and QUICK LOAD (the game saved in this browser) stand centred; the rest is a two-column table of smaller items (the rows below)
    this.main = new Menu([
      { label: 'NEW GAME', action: () => { this.mode = 'seed'; this.seed = ''; this.padI = PAD_TOP; Input.typed.length = 0; } }, { label: 'QUICK LOAD', disabled: !has, action: () => g.loadSlot() },          // (NEW GAME opens the seed keypad: BEGIN with nothing typed builds a random castle; a keypad of numbers is drawn in the game itself, on a phone and on a desktop: the game never opens a pop-up window)
      { label: 'LOAD GAME', small: true, action: () => { this.mode = 'file'; openLoadPanel(g, ok => { this.mode = 'main'; if (ok) g.loadSlot(); }); } },          // (a save file chosen and played: an HTML panel, see savefile.js)
      { label: 'CONTROLS', small: true, action: () => { this.mode = 'controls'; } }, { label: 'OPTIONS', small: true, action: () => { this.mode = 'options'; this.opts.i = 0; } }, { label: 'CREDITS', small: true, action: () => this.openCredits() },          // (no SAVE GAME here or in the pause menu: the game is saved at the altars)
      ...(app ? [{ label: 'QUIT GAME', small: true, action: quitApp }] : []),
    ], app ? [[0], [1], [2, 3], [4, 5], [6]] : [[0], [1], [2, 3], [4, 5]]); if (has) this.main.i = 1;
    this.homeHint = isIOS() && !isStandalone();          // (an iPhone in Safari: the save is not safe there for long - see pwa.js)
    this.opts = optionsMenu(() => { this.mode = 'main'; });
  }
  // the credits are read from credits.txt (a plain text file the game's owner can edit) each time they are opened.  Where the secret code has been used (game.js, codeFor), their song plays over them here too
  openCredits() {
    this.mode = 'credits'; loadCredits(this.cr = { lines: null, scroll: 0, t: 0 });
    if (this.g.songUnlocked() && A.resolve('credits')) { this.sang = true; A.play('credits', { fade: 0.4 }); }
  }
  // the keys of the New Game screen (drawn in the game, never a pop-up window): BEGIN at the top (a castle by chance); below "or...", the seed keypad - ten numbers in two rows, then DEL, BEGIN WITH SEED and BACK.
  // Each is { k, x, y, w, h } in game pixels.  It is pressed by a tap, by a mouse click, or by moving the cursor (this.padI) with the arrows / the controller's D-pad and pressing OK; typing numbers works as well
  seedPad() {
    const B = [{ k: 'BEGIN', x: 58, y: 15, w: 78, h: 25 }], num = (i, r, c) => B.push({ k: String(i), x: 90 + c * 42, y: 117 + r * 22, w: 36, h: 19 });
    [1, 2, 3, 4, 5].forEach((n, c) => num(n, 0, c)); [6, 7, 8, 9, 0].forEach((n, c) => num(n, 1, c));
    B.push({ k: 'DEL', x: 62, y: 166, w: 48, h: 21 }, { k: 'BEGIN WITH SEED', x: 118, y: 166, w: 148, h: 21 }, { k: 'BACK', x: 274, y: 166, w: 48, h: 21 });
    return B;
  }
  // ...then HOW HARD (difficulty.js): the three levels, one under another, and BACK.  A castle of the seed asked for (or a random one, or a secret code's) is made once a level is chosen
  askLevel(seed, code) { this.pick = { seed, code }; this.mode = 'level'; this.lvI = 0; }
  levelPad() { return [...LEVELS.map((L, i) => ({ x: 56, y: 37 + i * 41, w: 272, h: 37 })), { x: 168, y: 173, w: 48, h: 17 }]; }
  updateLevel(g) {
    const B = this.levelPad(), n = B.length, hit = p => B.findIndex(b => p.x >= b.x && p.x < b.x + b.w && p.y >= b.y && p.y < b.y + b.h);
    const press = i => { if (i === n - 1) { this.mode = 'seed'; A.sfx('back'); return; } A.sfx('click'); g.newGame(this.pick.seed, this.pick.code, i); };
    if (Input.hovered) { const i = hit(Input.hovered); if (i >= 0) this.lvI = i; }
    for (const tp of [...Input.taps, ...Input.clicks]) { const i = hit(tp); if (i >= 0) { this.lvI = i; press(i); return; } }
    if (Input.pressed.up || Input.pressed.down) { this.lvI = (this.lvI + (Input.pressed.up ? n - 1 : 1)) % n; A.sfx('click'); }
    if (Input.pressed.confirm) press(this.lvI); else if (Input.pressed.esc || Input.pressed.back) { this.mode = 'seed'; A.sfx('back'); }
  }
  drawLevel(ctx) {
    panel(ctx, 40, 6, W - 80, 188);
    drawText(ctx, 'HOW HARD SHALL IT BE?', W / 2, 17, { align: 'center', color: GOLD, outline: '#000', scale: 1.35 });
    this.levelPad().forEach((b, i) => {
      const sel = i === this.lvI, L = LEVELS[i];
      ctx.fillStyle = sel ? 'rgba(84,58,26,0.97)' : 'rgba(20,16,36,0.95)'; ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = sel ? GOLD : '#5d5772'; ctx.lineWidth = sel ? 2 : 1; ctx.strokeRect(b.x + (sel ? 1 : 0.5), b.y + (sel ? 1 : 0.5), b.w - (sel ? 2 : 1), b.h - (sel ? 2 : 1));
      if (!L) { drawText(ctx, 'BACK', b.x + b.w / 2, b.y + b.h / 2 - 3.5, { align: 'center', outline: '#000', color: sel ? '#fff0b0' : PALE }); return; }
      drawText(ctx, L.name.toUpperCase(), W / 2, b.y + 8, { align: 'center', scale: 1.35, outline: '#000', color: sel ? '#fff0b0' : GOLD });
      drawText(ctx, L.blurb, W / 2, b.y + 24, { align: 'center', color: sel ? '#f0e6cc' : '#c9bda0', font: 'mixed', scale: 0.9 });
    });
    drawText(ctx, 'It can be lowered later from the pause menu, never raised.', W / 2, 162, { align: 'center', color: '#8a7d9a', font: 'mixed', scale: 0.85 });
  }
  update() {
    this.t++; const g = this.g;
    if (this.mode === 'main') this.main.update(g);
    else if (this.mode === 'credits') {
      const c = this.cr;
      if (c.lines) { const view = H - 44 - 30, max = Math.max(0, c.lines.height - view); c.t++; if (Input.held.down) c.scroll += 2; else if (Input.held.up) c.scroll -= 2; else if (c.t > 100) c.scroll += 0.2; c.scroll = clamp(c.scroll, 0, max); }
      if (Input.pressed.back || Input.pressed.confirm || Input.taps.length) { this.mode = 'main'; A.sfx('back'); if (this.sang) { this.sang = false; A.play('title', { fade: 0.8 }); } }
    }
    else if (this.mode === 'seed') {
      const B = this.seedPad(), hit = p => B.findIndex(b => p.x >= b.x && p.x < b.x + b.w && p.y >= b.y && p.y < b.y + b.h); let fresh = false, go = false, leave = false, backspace = false, typed = false;
      const press = b => { if (b.k === 'BACK') { leave = true; return; } if (b.k === 'BEGIN WITH SEED' && this.seed === '') { A.sfx('back'); return; } A.sfx('click'); if (b.k === 'BEGIN') fresh = true; else if (b.k === 'BEGIN WITH SEED') go = true; else if (b.k === 'DEL') this.seed = this.seed.slice(0, -1); else if (this.seed.length < 9) this.seed += b.k; };
      for (const k of Input.typed.splice(0)) { if (k === '<') { backspace = true; this.seed = this.seed.slice(0, -1); } else { typed = true; if (this.seed.length < 9) this.seed += k; } }
      if (typed) this.padI = PAD_GO;          // (numbers typed on a keyboard, then ENTER: begins with them)
      if (Input.hovered) { const i = hit(Input.hovered); if (i >= 0) this.padI = i; }          // (a mouse moving over a key takes the cursor with it)
      for (const tp of [...Input.taps, ...Input.clicks]) { const i = hit(tp); if (i < 0) continue; this.padI = i; press(B[i]); }          // (a finger or a mouse click)
      // the cursor: left / right along a row, up / down to the nearest key in the next row (the three bottom keys sit between the numbers)
      const R = [[0], [1, 2, 3, 4, 5], [6, 7, 8, 9, 10], [11, 12, 13]], r = R.findIndex(row => row.includes(this.padI)), row = R[r], k = row.indexOf(this.padI), mid = i => B[i].x + B[i].w / 2; let ni = this.padI;
      if (Input.pressed.left) ni = row[(k + row.length - 1) % row.length]; else if (Input.pressed.right) ni = row[(k + 1) % row.length];
      else if (Input.pressed.up || Input.pressed.down) { const to = R[(r + (Input.pressed.up ? R.length - 1 : 1)) % R.length], cx = mid(this.padI); ni = to.reduce((best, i) => Math.abs(mid(i) - cx) < Math.abs(mid(best) - cx) ? i : best, to[0]); }
      if (ni !== this.padI) { this.padI = ni; A.sfx('click'); }
      if (Input.pressed.confirm) press(B[this.padI]);
      if (Input.pressed.esc || (Input.pressed.back && !backspace)) leave = true;          // (ESC, X, the controller's B, or the HIT button; BACKSPACE only deletes)
      if (leave) { this.mode = 'main'; A.sfx('back'); } else if (fresh) this.askLevel(); else if (go) { const code = g.codeFor(this.seed); if (code) this.askLevel(undefined, code); else this.askLevel(+this.seed); }
    } else if (this.mode === 'level') this.updateLevel(g);
    else if (this.mode === 'options') { this.opts.update(g); if (Input.pressed.back) { this.mode = 'main'; A.sfx('back'); } }
    else if (this.mode === 'file') { /* the HTML panel has the keys and the taps until it is closed */ }
    else if (Input.pressed.back || Input.pressed.confirm || Input.taps.length) { this.mode = 'main'; A.sfx('back'); }
  }
  draw(ctx) {
    const t = this.t; ctx.fillStyle = '#0a0a1c'; ctx.fillRect(0, 0, W, H);
    ctx.drawImage(IMG.cemetery_sky, 0, 0);
    const mx = -((t * 0.15) % 192); for (let x = mx; x < W; x += 192) ctx.drawImage(IMG.cemetery_mountains, Math.round(x), 52);
    const gx = -((t * 0.4) % 384); for (let x = gx; x < W; x += 384) ctx.drawImage(IMG.cemetery_graveyard, Math.round(x), H - 123 + 20);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, 0, W, H);
    const lg = logo(); const bob = Math.sin(t * 0.03) * 1.5; if (this.mode !== 'seed' && this.mode !== 'level') ctx.drawImage(lg, Math.round(W / 2 - lg.lw / 2), Math.round(14 + bob), lg.lw, lg.lh);          // (the New Game screen stands where the logo is)
    if (this.mode === 'main' && this.g.clean) { /* (the trailer's last card: the logo and the weather, no menu) */ }
    else if (this.mode === 'main' || this.mode === 'file') {
      this.main.draw(ctx, W / 2, 104);
      if (this.homeHint) drawText(ctx, 'KEEP YOUR SAVE: SHARE > ADD TO HOME SCREEN', W / 2 - 6, H - 12, { align: 'center', color: '#b5a47a', scale: 0.85 });          // (see savefile.js; small, to clear the build number in the corner)
      else drawText(ctx, Input.touchOn ? 'TAP AN ITEM' : 'ENTER / Z TO SELECT', W / 2, H - 13, { align: 'center', color: DIM });
      drawText(ctx, '© 2026 ArxNWorks', 3, H - 8, { color: '#6a6280', alpha: 0.8, scale: 0.7, font: 'mixed' });          // (the copyright notice, bottom left, across from the build number; the full wording is at the end of credits.txt)
    }
    else if (this.mode === 'credits') {
      const c = this.cr; ctx.fillStyle = 'rgba(6,4,14,0.95)'; ctx.fillRect(0, 0, W, H); drawText(ctx, 'CREDITS', W / 2, 12, { align: 'center', scale: 1.8, color: GOLD, outline: '#000', font: 'hand' });
      const top = 38, view = H - top - 30; drawCreditLines(ctx, c, top, view); ctx.fillStyle = 'rgba(10,10,28,0.9)'; ctx.fillRect(0, top - 6, W, 6);
      drawText(ctx, Input.touchOn ? 'UP / DOWN SCROLL     TAP TO GO BACK' : 'UP / DOWN SCROLL     ESC BACK', W / 2, H - 14, { align: 'center', color: DIM });
    }
    else if (this.mode === 'level') this.drawLevel(ctx);
    else if (this.mode === 'options') { panel(ctx, 60, 66, W - 120, 36 + this.opts.items.length * 14); drawText(ctx, 'OPTIONS', W / 2, 73, { align: 'center', scale: 1.5, color: GOLD, outline: '#000', font: PLAIN }); this.opts.draw(ctx, 84, 92, this.opts.gap, 'left'); }
    else if (this.mode === 'seed') {
      panel(ctx, 40, 6, W - 80, 188);
      drawText(ctx, 'BEGIN A NEW GAME', 148, 23, { color: GOLD, outline: '#000', scale: 1.35 });          // the first way: just begin (the key beside these words)
      ctx.fillStyle = '#4a3a64'; ctx.fillRect(56, 51, 112, 1); ctx.fillRect(216, 51, 112, 1);
      drawText(ctx, 'or...', W / 2, 47, { align: 'center', color: PALE, font: 'mixed' });          // the second: a castle of a chosen number
      wrapText('A seed is a number that decides how the castle is built: its rooms, its monsters and where things lie. The same seed always builds the same castle, so you can play one again or share it with a friend.', 272, 0.9, 'mixed')
        .forEach((ln, i) => drawText(ctx, ln, W / 2, 59 + i * 9.5, { align: 'center', color: '#c9bda0', font: 'mixed', scale: 0.9 }));
      drawText(ctx, 'Your seed:', 144, 100, { align: 'right', color: PALE, font: 'mixed' });
      ctx.fillStyle = 'rgba(8,6,18,0.95)'; ctx.fillRect(150, 96, 120, 15); ctx.strokeStyle = '#5d5772'; ctx.lineWidth = 1; ctx.strokeRect(150.5, 96.5, 119, 14);
      drawText(ctx, this.seed || (Input.touchOn ? 'tap numbers below' : 'type a number'), 155, 100, { color: this.seed ? '#fff0b0' : DIM, font: 'mixed', scale: this.seed ? 1 : 0.9 });
      if (this.seed && Math.floor(t / 24) % 2) { ctx.fillStyle = PALE; ctx.fillRect(Math.round(156 + textWidth(this.seed, 1, 'mixed')), 99, 1, 9); }
      this.seedPad().forEach((b, i) => {
        const sel = i === this.padI, top = b.k === 'BEGIN', main = top || b.k === 'BEGIN WITH SEED', off = b.k === 'BEGIN WITH SEED' && !this.seed;          // (the cursor key: a lit fill and a heavy gold edge)
        ctx.fillStyle = sel ? 'rgba(84,58,26,0.97)' : 'rgba(20,16,36,0.95)'; ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.strokeStyle = sel ? GOLD : main && !off ? '#8a7035' : '#5d5772'; ctx.lineWidth = sel ? 2 : 1; ctx.strokeRect(b.x + (sel ? 1 : 0.5), b.y + (sel ? 1 : 0.5), b.w - (sel ? 2 : 1), b.h - (sel ? 2 : 1));
        const sc = top ? 1.35 : b.k.length > 1 ? 1 : 1.4;
        drawText(ctx, b.k, b.x + b.w / 2, b.y + b.h / 2 - 3.5 * sc, { align: 'center', scale: sc, color: off ? DIM : sel ? '#fff0b0' : main ? GOLD : PALE });
      });
    }
    else controlsScreen(ctx);
    if (!this.g.clean) drawText(ctx, 'BUILD ' + BUILD.n + '  ' + BUILD.when, W - 3, H - 8, { align: 'right', color: '#6a6280', alpha: 0.8, scale: 0.7 });          // (which build this is: small, bottom right)
  }
}

// THE PAUSE MENU AND THE OPTIONS AND CONTROLS SCREENS are lettered like the Lady's speech (the 'hand' face, in mixed case): the easiest of the game's faces to read.  (Without that face they fall back to capitals.  Its capital Q looks like a crossed O: write q.  It has no colon, semicolon, [ ] or ^.)
const PLAIN = 'hand';
// the next Graphics level up (d 1) or down (-1), going round
function stepGraphics(d) { const i = GFX.indexOf(A.settings.gfx || 'high'); A.settings.gfx = GFX[(i + d + GFX.length) % GFX.length]; A.save(); if (window.game) window.game.applyGraphics(); }
function optionsMenu(onBack, extra = []) {          // (extra: rows only one screen has - the pause menu's LOWER DIFFICULTY - set above BACK)
  const onOff = v => (v ? 'On' : 'Off'), menu = new Menu([
    { label: 'Music', bar: () => A.settings.music, adjust: d => A.setVolume('music', A.settings.music + d * 0.1) },
    { label: 'Sound', bar: () => A.settings.sfx, adjust: d => { A.setVolume('sfx', A.settings.sfx + d * 0.1); A.sfx('select'); } },
    { label: 'Mute', val: () => onOff(A.settings.muted), action: () => A.toggleMute() },
    { label: 'White cloak', val: () => onOff(A.settings.cloak), action: () => { A.settings.cloak = !A.settings.cloak; A.save(); } },
    { label: 'Graphics', val: () => ({ low: 'Low', medium: 'Medium' })[A.settings.gfx] || 'High', adjust: d => stepGraphics(d), action: () => stepGraphics(1) },          // (see game.js, GRAPHICS)
    { label: 'Touch pad', val: () => onOff(Touch.on), action: () => Touch.show(!Touch.on, true) },
    ...(Touch.canBuzz ? [{ label: 'Vibration', val: () => onOff(A.settings.buzz !== false), action: () => { A.settings.buzz = A.settings.buzz === false; A.save(); Touch.buzz(); } }] : []),          // (the buzz of the touch buttons; turned on, it is felt at once)
    ...extra,
    { label: 'Back', action: onBack },
  ]);
  menu.font = PLAIN; menu.gap = menu.items.length > 8 ? 13 : 14; return menu;          // (the box it is drawn in is as tall as its rows; with nine of them they close up a little)
}
export function controlsScreen(ctx) {
  panel(ctx, 36, 14, W - 72, H - 28, 0.96); drawText(ctx, 'CONTROLS', W / 2, 22, { align: 'center', color: GOLD, scale: 2, font: PLAIN });          // (the headings in capitals, as on the credits: this face's mixed case makes a heading look all small)
  const rows = Input.touchOn ? [['Move', 'Slide a thumb round the pad'], ['Jump', 'Jump  (again in the air = double)'], ['Attack', 'Hit  (tap again to chain a combo)'], ['Duck', 'Hold the pad down  (hit while ducking)'], ['Drop down', 'Pad down + Jump  (thin platforms)'], ['Dash', 'Dash'], ['Use selected', 'Item  (spell or item)'], ['Select', 'Arrows beside Item / the top box'], ['Use / Door', 'Pad up'], ['Map', 'Map'], ['Pause', 'Menu'], ['Full screen', 'The square at the top']] : [['Move', 'Arrows / WASD'], ['Jump', 'Space / Z / K  (again = double)'], ['Attack', 'X / J  (tap again to chain a combo)'], ['Duck', 'Hold Down / S  (attack while ducking)'], ['Drop down', 'Down / S + Jump  (thin platforms)'], ['Dash', 'Shift / L'], ['Use selected', 'C / I  (spell or item)'], ['Select', 'q / V  (the box at the top)'], ['Use / Door', 'Up / W / E'], ['Map', 'M / Tab'], ['Pause', 'Esc / P / Enter'], ['Mute', 'N']];
  const fit = Math.min(1, ...rows.map(([, t]) => (W - 44 - 148) / textWidth(t, 1, PLAIN)));          // (the words on the right are all set a little smaller if the longest of them would run out of the box)
  rows.forEach(([a, b], i) => { drawText(ctx, a, 50, 46 + i * 11, { color: PALE, font: PLAIN }); drawText(ctx, b, 148, 46 + i * 11 + (1 - fit) * 1.5, { color: '#b5a47a', scale: fit, font: PLAIN });
    if (a !== 'Dash') return;          // (the dash must be found before it works: a quieter note beside it, set as small as it needs to be to stay in the box)
    const note = '(once you have the quicksilver step)', x = 148 + textWidth(b, 1, PLAIN) * fit + 6, k = Math.min(fit, (W - 44 - x) / textWidth(note, 1, PLAIN)); drawText(ctx, note, x, 46 + i * 11 + (1 - k) * 3.5, { color: '#8f84a8', scale: k, font: PLAIN }); });
  drawText(ctx, Input.touchOn ? 'Tap anywhere to return' : 'A gamepad works too.   Any key to return', W / 2, H - 28, { align: 'center', color: DIM, font: PLAIN });
}

// what the pause screen lists under ITEMS: the four powers (dim and unnamed until found) and the relics the masters leave
const POWERS = [['djump', 'feather', 'AETHER FEATHER'], ['dash', 'boot', 'QUICKSILVER'], ['ember', 'ember', 'SULPHUR'], ['thunder', 'thunder', 'VITRIOL']];
const RELICS = [['got_mantle', 'mantle', 'SALAMANDER', 'mantle'], ['got_lantern', 'lantern', 'IGNIS VAPOUR', 'lantern'], ['got_shard', 'shard', 'LACUNA', 'shard'], ['got_spring', 'spring', 'PERPETUUM', 'spring'], ['got_shoes', 'shoes', 'HERMES SHOES', 'shoes'], ['got_alembic', 'alembic', 'ALEMBIC STRIKE', 'alembic'], ['got_astrolabe', 'astrolabe', 'ASTROLABE', 'astrolabe'], ['got_ouroboros', 'ouroboros', 'OUROBOROS', 'ouroboros'], ['got_athanor', 'athanor', 'ATHANOR', 'athanor'], ['got_brimstone', 'brimstone', 'BRIMSTONE', 'brimstone'], ['got_ignis', 'ignis', 'IGNIS GEHENNAE', 'ignis'], ['got_signet', 'signet', 'REVERBERATION', 'signet'], ['got_whitecrystal', 'whitecrystal', 'THE WHITE CRYSTAL', 'whitecrystal']];
const KEY_USE = { key_grave: "the Gravekeeper's Vault, off the Mourning Fields.", key_hall: "the Steward's Vault, off the Portrait Gallery.", key_chapel: "the Verger's Vault, off the Bell Gallery.", key_crypt: 'the door of the Orloj Tower, high above Smouldering Lane in Prague.', key_mire: "the Ferryman's Vault, off the Weeping Hollow.", key_gear: "the Engineer's Vault, off the Escapement.", key_frost: 'the door of the Library of Ages, at the Crossing Hall.', key_gold: 'the door of the Shadow Throne, at the Crossing Hall.' };

// ---------------------------------------------------------------------------------------------- pause
// THE PAUSE SCREEN is in five sections, each with a tab at its head: MENU, STATS, ITEMS, PAGES and KEYS.  LEFT / RIGHT go from one to the next (in the MENU, from the end of a row), as do q / V, a pad's shoulder
// buttons, or a tap on the tab; UP / DOWN choose within one; ESC, BACK or MENU goes back to the game.
const TABS = ['MENU', 'STATS', 'ITEMS', 'PAGES', 'KEYS'], TAB_W = 72, TAB_X = (W - TAB_W * 5) / 2;
const BODY = { x: 8, y: 29, w: W - 16, h: 170 }, LIST = { x: 12, w: 164, y: 41, step: 10, rows: 15 }, PAGE_ROW = { y: 54, step: 22 };          // (the list is wide enough for the finds' full names)
const nameCase = s => String(s).toLowerCase().replace(/(^|[\s(-])([a-z])/g, (m, a, b) => a + b.toUpperCase()).replace(/(?<=\S\s)(Of|The|And|To|In|On|At|For|A|An)(?=\s)/g, w => w.toLowerCase());
const said = s => sentenceCase(String(s));
const plain = s => handText(s).replace(/Q/g, 'q');          // (anything shown in PLAIN: no colon, and a small q - see the note over PLAIN)
const playTime = s => { s = Math.floor(s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60, two = n => String(n).padStart(2, '0'); return h ? h + 'h ' + two(m) + 'm ' + two(x) + 's' : m + 'm ' + two(x) + 's'; };          // (PLAIN has no colon)

// ITEMS: the powers, the relics the masters leave, the finds, and what is in the satchel.  A row with `head` is a heading, which the cursor passes over.
function itemRows(g) {
  const S = g.save, F = S.flags, AB = (g.info && g.info.ABILITIES) || {}, UP = (g.info && g.info.UPGRADES) || {}, rows = [], head = name => rows.push({ head: name });
  head('Relics');          // (the powers and the relics the masters leave stand under one heading)
  for (const [k, ic, name] of POWERS) { const has = !!S.abilities[k]; rows.push({ ic, has, name: has ? nameCase(name) : '? ? ?', title: has ? nameCase(AB[k] ? AB[k].name : name) : 'Not yet found', desc: has && AB[k] ? said(AB[k].desc) : 'A power you have not found yet. The masters of the castle guard them.' }); }
  for (const [, ic, name, up] of RELICS.filter(([f]) => F[f])) rows.push({ ic, has: true, name: nameCase(name), title: nameCase(UP[up] ? UP[up].name : name), desc: said(UP[up] ? UP[up].desc : '') });
  const finds = [], vessels = ITEM_ORDER.reduce((n, id) => n + Math.min(VAS[id].length, F['vas_' + id] || 0), 0), allVessels = ITEM_ORDER.reduce((n, id) => n + VAS[id].length, 0);          // (save flags 'seals', 'tinct' and 'vas_<item>')
  if (F.seals) finds.push({ ic: 'seal', has: true, name: 'Temporal Seal', note: String(F.seals), title: 'Temporal Seal', desc: 'Each seal makes the powers that take hold of your sword last 20 seconds longer. You hold ' + F.seals + '.' });
  if (F.tinct) finds.push({ ic: 'tinctura', has: true, name: 'Tinctura Exaltationis', note: F.tinct + ' / ' + TINCT_COUNT, title: 'Tinctura Exaltationis', desc: 'What you throw strikes harder: daggers, magic arrows, torches and Sal Terrae, ' + Math.round(F.tinct * TINCT * 100) + '% more.' });
  if (vessels) finds.push({ ic: 'vas', has: true, name: 'Vas Multiplicationis', note: vessels + ' / ' + allVessels, title: 'Vas Multiplicationis', desc: 'Each one lets you carry more of one thing. Your satchel shows how many you can hold.' });
  if (finds.length) { head('Finds'); rows.push(...finds); }
  head('Satchel');
  for (const id of ITEM_ORDER) { const it = ITEMS[id], n = itemCount(S, id), max = itemMax(S, id); rows.push({ ic: it.icon, has: n > 0, name: nameCase(it.short), note: n + ' / ' + max, title: nameCase(it.name), desc: said(it.desc) + ' You carry ' + n + ' of ' + max + '.' }); }
  return rows;
}
// KEYS: all eight, in their own colours.  One not yet found keeps its name and its door to itself.
function keyRows(g) {
  const F = g.save.flags;
  return KEYS.map(k => {
    const used = !!F['unlocked_' + k.id], held = !used && !!F['has_' + k.id], has = used || held;
    return { key: k, has, used, name: has ? nameCase(k.name) : '? ? ?', note: used ? 'used' : held ? 'carried' : '', title: has ? nameCase(k.name) : 'Not yet found',
      desc: used ? 'Its door stands open: ' + (KEY_USE[k.id] || 'one locked door.') : held ? 'It opens ' + (KEY_USE[k.id] || 'one locked door.') + " The door is drawn with its padlock in the key's own colour." : 'A key you have not found yet.' };
  });
}
function statRows(g) {
  const S = g.save, rooms = roomStats(g), sec = secretStats(g);
  const masters = Object.values(g.world.rooms).filter(r => (r.spawns || []).some(s => s.type.startsWith('boss_'))), felled = masters.filter(r => S.flags['boss_' + r.id]).length;
  const slain = Object.values(S.bestiary || {}).reduce((n, b) => n + (b.kills || 0), 0);
  return [
    [['Level', String(S.level)], ['Experience', Math.floor(S.xp) + ' / ' + g.player.xpNext()], ['Life', Math.round(S.hp) + ' / ' + Math.round(S.maxHp)], ['Mana', Math.round(S.mp) + ' / ' + Math.round(S.maxMp)], ['Sword power', String(g.player.atkPower)], ['Gold', String(S.gold)]],
    [['Time', playTime(S.time)], ['Foes slain', String(slain)], ['Masters felled', felled + ' / ' + masters.length], ['Rooms found', rooms.found + ' / ' + rooms.total], ['Secrets found', sec.found + ' / ' + sec.total], ['Castle seed', String(S.seed)], ['Difficulty', levelOf(S).name]],
  ];
}

export class PauseMenu {
  constructor(g) {
    this.g = g; this.mode = 'main'; this.tab = 0; this.sel = [0, 0, 1, 0, 0]; this.top = 0; this.hit = [];
    this.note = null; this.armed = 0; this.lowArmed = 0;          // (a line of feedback under the menu - { text, bad, t } - and the countdown of a QUICK LOAD that has been asked for once)
    const say = (text, bad = false) => { this.note = { text, bad, t: 170 }; };
    // LOWER DIFFICULTY, among the options, while there is a level below: down, never up, and asked twice.  The first press says where it leads
    this.lower = diffOf(g.save) ? { label: () => (this.lowArmed > 0 ? 'Sure?' : 'Lower difficulty'), get disabled() { return !diffOf(g.save); }, action: () => {
      if (this.lowArmed > 0) { this.lowArmed = 0; g.lowerDifficulty(); say('NOW ON ' + levelOf(g.save).name); } else { this.lowArmed = 170; say('PRESS AGAIN TO LOWER TO ' + LEVELS[diffOf(g.save) - 1].name + '. IT CANNOT BE RAISED AGAIN', true); } } } : null;
    this.opts = optionsMenu(() => this.leaveOptions(), this.lower ? [this.lower] : []);
    this.main = new Menu([{ label: 'Resume', action: () => g.resume() }, { label: 'Map', action: () => g.openMap() }, { label: 'Bestiary', action: () => { this.mode = 'bestiary'; this.best = new BestiaryScreen(g, () => { this.mode = 'main'; }); } },
      { label: () => this.armed > 0 ? 'Sure?' : 'quick load', small: true, get disabled() { return !g.hasSave(); }, action: () => { if (this.armed > 0) { this.armed = 0; g.loadSlot(); } else { this.armed = 170; say('PRESS AGAIN: ANYTHING UNSAVED IS LOST', true); } } },          // (asked twice: it throws away the game as it is now)
      { label: 'Load game', small: true, action: () => { this.mode = 'file'; openLoadPanel(g, ok => { this.mode = 'main'; if (ok) g.loadSlot(); }); } },
      { label: 'Options', small: true, action: () => { this.mode = 'options'; this.opts.i = 0; this.note = null; this.armed = this.lowArmed = 0; } }, { label: 'Controls', small: true, action: () => { this.mode = 'controls'; } },
      { label: 'quit to title', small: true, action: () => g.toTitle() }], [[0], [1], [2], [3, 5], [4, 6], [7]]);          // (the loading down the left, the settings down the right.  Nothing here saves: the game is saved at the altars - see props.js)
    this.main.font = PLAIN; this.main.smallScale = 1.12; this.main.smallGap = 15;
  }
  go(i) { this.tab = (i + TABS.length) % TABS.length; this.hit = []; this.top = 0; this.armed = 0; A.sfx('select'); }
  leaveOptions() { this.mode = 'main'; this.note = null; this.lowArmed = 0; }
  // the rows of the section that is showing (ITEMS, PAGES, KEYS)
  rows() {
    const t = TABS[this.tab]; if (t === 'ITEMS') return itemRows(this.g); if (t === 'KEYS') return keyRows(this.g);
    if (t === 'PAGES') { const found = savePages(this.g.save); return Array.from({ length: PAGE_COUNT }, (_, k) => ({ page: k + 1, has: found.has(k + 1) })); }
    return [];
  }
  read(n) { A.sfx('page'); loadLetters(); this.mode = 'reader'; this.reader = new LetterReader(n); }
  update() {
    if (this.armed > 0) this.armed--; if (this.lowArmed > 0) this.lowArmed--; if (this.note && --this.note.t <= 0) this.note = null;
    if (this.mode !== 'main') {
      if (this.mode === 'bestiary') this.best.update(); else if (this.mode === 'reader') { this.reader.update(); if (this.reader.closed) { this.reader = null; this.mode = 'main'; } } else if (this.mode === 'options') { this.opts.update(this.g); if (this.lowArmed > 0 && this.opts.items[this.opts.i] !== this.lower) { this.lowArmed = 0; this.note = null; } if (Input.pressed.back) this.leaveOptions(); } else if (this.mode === 'file') { /* the HTML panel has the keys and the taps until it is closed */ } else if (Input.pressed.back || Input.pressed.confirm || Input.taps.length) this.mode = 'main';
      return;
    }
    const I = Input.pressed, tab = TABS[this.tab];
    for (const t of [...Input.taps, ...Input.clicks]) if (t.y < BODY.y) {
      const i = Math.floor((t.x - TAB_X) / TAB_W); if (i >= 0 && i < TABS.length) { this.go(i); return; } }
    if (I.itemPrev || I.itemNext) { this.go(this.tab + (I.itemNext ? 1 : -1)); return; }
    if (I.pkey || I.back) { this.g.resume(); return; }
    if (tab === 'MENU') {
      const row = this.main.rows.find(r => r.includes(this.main.i));
      if (I.left && (!row || row[0] === this.main.i)) { this.go(this.tab - 1); return; } if (I.right && (!row || row[row.length - 1] === this.main.i)) { this.go(this.tab + 1); return; }
      this.main.update(this.g); if (this.main.i !== 3) this.armed = 0;          // (the cursor left QUICK LOAD: the question is forgotten)
      return;
    }
    if (I.left || I.right) { this.go(this.tab + (I.right ? 1 : -1)); return; }
    const rows = this.rows(), can = rows.map((r, i) => (r.head ? -1 : i)).filter(i => i >= 0); if (!can.length) return;
    let k = can.indexOf(this.sel[this.tab]); if (k < 0) k = 0;
    if (I.up) { k = (k + can.length - 1) % can.length; A.sfx('click'); } if (I.down) { k = (k + 1) % can.length; A.sfx('click'); }
    let sel = can[k];
    for (const t of [...Input.taps, ...Input.clicks]) { const i = this.hit.findIndex(h => h && t.x >= h.x0 && t.x <= h.x1 && t.y >= h.y0 && t.y <= h.y1); if (i >= 0 && rows[i] && !rows[i].head) { sel = i; if (rows[i].page && rows[i].has) { this.sel[this.tab] = i; this.read(rows[i].page); return; } A.sfx('click'); } }
    this.sel[this.tab] = sel;
    if (I.confirm && rows[sel].page && rows[sel].has) this.read(rows[sel].page);
    // (the list follows the cursor, with the heading over it kept in view)
    if (!rows[sel].page && !rows[sel].key) { const want = sel > 0 && rows[sel - 1].head ? sel - 1 : sel; if (want < this.top) this.top = want; if (sel >= this.top + LIST.rows) this.top = sel - LIST.rows + 1; this.top = clamp(this.top, 0, Math.max(0, rows.length - LIST.rows)); }
  }
  draw(ctx) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, W, H);
    if (this.mode === 'options') { const h = 38 + this.opts.items.length * this.opts.gap; panel(ctx, 70, 40, W - 140, h); drawText(ctx, 'OPTIONS', W / 2, 47, { align: 'center', scale: 1.5, color: GOLD, outline: '#000', font: PLAIN }); this.opts.draw(ctx, 94, 68, this.opts.gap, 'left');
      if (this.note) drawText(ctx, plain(said(this.note.text)), W / 2, 44 + h, { align: 'center', color: this.note.bad ? '#e08a6a' : '#9ad8a0', outline: '#000', font: PLAIN }); return; }          // (what LOWER DIFFICULTY asks, under the box)
    if (this.mode === 'bestiary') { this.best.draw(ctx); return; }
    if (this.mode === 'reader') { this.reader.draw(ctx); return; }
    if (this.mode === 'controls') { controlsScreen(ctx); return; }
    panel(ctx, BODY.x, BODY.y, BODY.w, BODY.h);
    TABS.forEach((name, i) => {
      const x = TAB_X + i * TAB_W, on = i === this.tab;
      if (on) { panel(ctx, x + 2, 9, TAB_W - 4, BODY.y - 8, 0.97); ctx.fillStyle = 'rgba(8,5,16,0.97)'; ctx.fillRect(x + 3, BODY.y - 1, TAB_W - 6, 3); }          // (the open tab runs down into its page)
      else { ctx.fillStyle = 'rgba(8,5,16,0.96)'; ctx.fillRect(x + 4, 12, TAB_W - 8, BODY.y - 12); ctx.fillStyle = '#4a3f28'; ctx.fillRect(x + 4, 12, TAB_W - 8, 1); }
      drawText(ctx, name, x + TAB_W / 2, on ? 15 : 17, { align: 'center', color: on ? GOLD : DIM, outline: '#000', scale: on ? 1.2 : 1.05, font: PLAIN });
    });
    const tab = TABS[this.tab];
    if (tab === 'MENU') this.drawMenu(ctx); else if (tab === 'STATS') this.drawStats(ctx); else if (tab === 'PAGES') this.drawPages(ctx); else this.drawList(ctx);
    ctx.fillStyle = 'rgba(0,0,0,0.82)'; ctx.fillRect(0, H - 16, W, 16);          // (whatever the room is saying underneath stays out of the way)
    drawText(ctx, Input.touchOn ? 'Tap a tab        Back to resume' : tab === 'MENU' || tab === 'STATS' ? 'Left / Right for sections        Esc to resume' : 'Left / Right for sections      Up / Down to choose      Esc to resume', W / 2, H - 12, { align: 'center', color: '#8a7d9a', font: PLAIN });
  }
  drawMenu(ctx) {
    this.main.draw(ctx, W / 2, 56, 17);
    if (this.note) drawText(ctx, plain(said(this.note.text)), W / 2, 182, { align: 'center', color: this.note.bad ? '#e08a6a' : '#9ad8a0', font: PLAIN });          // (what QUICK LOAD asks before it throws the game away)
  }
  drawStats(ctx) {
    statRows(this.g).forEach((col, c) => col.forEach(([name, val], i) => {
      const x0 = c ? 206 : 28, x1 = c ? 356 : 178, y = 45 + i * 22;
      drawText(ctx, name, x0, y, { color: '#b8aa8c', font: PLAIN, scale: 1.15 }); drawText(ctx, val, x1, y, { align: 'right', color: GOLD, font: PLAIN, scale: 1.15 });
      ctx.fillStyle = 'rgba(184,145,63,0.18)'; ctx.fillRect(x0, y + 12, x1 - x0, 1);
      if (name === 'Experience') { const k = clamp(this.g.save.xp / this.g.player.xpNext(), 0, 1); ctx.fillStyle = '#c89a3a'; ctx.fillRect(x0, y + 12, Math.round((x1 - x0) * k), 1); }
    }));
  }
  drawPages(ctx) {
    const rows = this.rows(), sel = this.sel[this.tab], n = rows.filter(r => r.has).length; this.hit = [];
    drawText(ctx, n + ' of ' + PAGE_COUNT + ' pages found', W / 2, 38, { align: 'center', color: DIM, font: PLAIN });
    rows.forEach((r, i) => {
      const y = PAGE_ROW.y + i * PAGE_ROW.step, on = i === sel, col = !r.has ? '#5a5268' : on ? GOLD : PALE;
      ctx.fillStyle = on ? 'rgba(232,184,74,0.14)' : 'rgba(255,255,255,0.03)'; ctx.fillRect(56, y - 4, W - 112, 19);
      drawText(ctx, String(r.page), 68, y + 2, { color: col, font: PLAIN }); drawText(ctx, r.has ? plain(nameCase(letterTitle(r.page))) : '? ? ?', 86, y + 2, { color: col, font: PLAIN, scale: 1.15 });
      if (r.has) { ctx.fillStyle = '#d8c89a'; ctx.fillRect(W - 80, y, 8, 11); ctx.fillStyle = '#6a5a3a'; for (let q = 0; q < 4; q++) ctx.fillRect(W - 79, y + 2 + q * 2, 6, 1); if (on) drawText(ctx, Input.touchOn ? 'tap to read' : 'Enter to read', W - 88, y + 2, { align: 'right', color: DIM, font: PLAIN }); }
      this.hit[i] = { x0: 56, x1: W - 56, y0: y - 4, y1: y + 15 };
    });
  }
  // ITEMS and KEYS: a list down the left, and on the right what the thing under the cursor is
  drawList(ctx) {
    const rows = this.rows(), keys = TABS[this.tab] === 'KEYS', sel = this.sel[this.tab], top = keys ? 0 : this.top, step = keys ? 19 : LIST.step, show = keys ? rows.length : LIST.rows; this.hit = [];
    ctx.fillStyle = 'rgba(184,145,63,0.3)'; ctx.fillRect(LIST.x + LIST.w + 4, BODY.y + 6, 1, BODY.h - 12);
    const more = (y, up) => { ctx.fillStyle = DIM; for (let k = 0; k < 4; k++) ctx.fillRect(LIST.x + LIST.w - 4 - k, y + (up ? k : 3 - k), k * 2 + 1, 1); };
    if (top > 0) more(BODY.y + 3, true); if (top + show < rows.length) more(BODY.y + BODY.h - 8, false);          // (there is more above, or below)
    for (let i = top; i < Math.min(rows.length, top + show); i++) {
      const r = rows[i], y = LIST.y + (i - top) * step, on = i === sel;
      if (r.head) { const h = r.head.toUpperCase(); drawText(ctx, h, LIST.x + 2, y - 3, { color: '#b8913f', font: PLAIN }); const w = textWidth(h, 1, PLAIN); ctx.fillStyle = 'rgba(184,145,63,0.28)'; ctx.fillRect(LIST.x + 6 + w, y, LIST.w - 10 - w, 1); continue; }
      if (on) { ctx.fillStyle = 'rgba(232,184,74,0.18)'; ctx.fillRect(LIST.x, y - step / 2, LIST.w, step); }
      if (r.key) drawKey(ctx, r.has ? r.key.rgb : [74, 66, 88], LIST.x + 12, y, 0.85); else icon(ctx, r.ic, LIST.x + 10, y, 0.6, r.has ? 1 : 0.22);
      drawText(ctx, plain(r.name), LIST.x + (keys ? 24 : 20), y - 3, { color: !r.has ? '#5a5268' : on ? GOLD : PALE, font: PLAIN });
      if (r.note) drawText(ctx, r.note, LIST.x + LIST.w - 4, y - 3, { align: 'right', color: r.key && !r.used ? 'rgb(' + r.key.rgb.join(',') + ')' : '#8a7d9a', font: PLAIN, scale: 0.9 });
      this.hit[i] = { x0: LIST.x, x1: LIST.x + LIST.w, y0: y - step / 2, y1: y + step / 2 };
    }
    const it = rows[sel]; if (!it || it.head) return;
    const dx = LIST.x + LIST.w + 12, dw = W - 14 - dx;          // (what stands to the right of the list)
    if (it.key) drawKey(ctx, it.has ? it.key.rgb : [74, 66, 88], dx + 10, 52, 2); else icon(ctx, it.ic, dx + 10, 52, 1.7, it.has ? 1 : 0.3);
    const title = wrapText(plain(it.title), dw - 28, 1.2, PLAIN); title.forEach((ln, i) => drawText(ctx, ln, dx + 28, 47 + i * 13 - (title.length - 1) * 6, { color: GOLD, scale: 1.2, font: PLAIN, outline: '#000' }));
    wrapText(plain(it.desc), dw, 1.05, PLAIN).forEach((ln, i) => drawText(ctx, ln, dx, 78 + i * 12, { color: PALE, font: PLAIN, scale: 1.05 }));
  }
}

// ---------------------------------------------------------------------------------------------- map
// THE MAP.  It was criticised as confusing, so it was rethought in passes:
//   1. A strip of the castle that only scrolls shows no whole: now there are two views - DETAIL (the rooms as blocks of cells, centred on the room you have selected) and the WHOLE CASTLE (X switches).
//   2. A web of lines between the rooms (channels, doors, one-way routes) was the worst of it, and it is gone.  A room shows its doors as small marks INSIDE it, where they really are.  Only the room you
//      have selected shows where it leads: gold lines to its neighbours, and their names in the panel below.
//   3. Everything was the same blue.  Each zone now has its own colour (and the name of the selected room's zone is written over that room).
//   4. You had to nudge the map about with the arrows.  Now the arrows MOVE A CURSOR a block at a time (the map follows), and a panel names the room it rests on and what is in it.
//   5. The whole room flashed white to say 'you are here'.  Now a small pulsing pip stands exactly where you stand in your room.
//   6. (2026-11-20) The map is PACKED, and has no lines at all: rooms touch their parent zones and the zones touch each other, with no space between areas (the layout is in maplayout.js), and the cursor's room shows where it
//      leads only in the panel below.  It zooms: the mouse wheel, + / - (or the page keys, or a controller's shoulder buttons), the two buttons at the corner of the map, or X for the whole castle.
// Each room takes as many cells as it needs: one per screen of the room.
const ZCOL = { 1: '#4a6a3a', 2: '#8a6a2a', 3: '#6a4a9a', 4: '#4a7a7a', 5: '#9a2a3a', 6: '#a8542a', 7: '#3a7a5a', 8: '#9a7a3a', 9: '#3a6a9a', 10: '#8a5a2a', 11: '#5aa8d0', 12: '#7a86a8' };
const CELL_W = 10, CELL_H = 8, ZOOM_MAX = 3.2;          // (a cell is 10 x 8 px on the map; a room is one cell per 24 tiles across and per 14 tiles up: see mapCells)
const rgbOf = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const shade = (hex, k) => { const c = rgbOf(hex).map(v => Math.round(v * k)); return `rgb(${c[0]},${c[1]},${c[2]})`; };
function mapLayout(ROOMS) {          // (the size of the whole map: the rooms are placed, in cells, by maplayout.js)
  let x1 = 0, y1 = 0; for (const r of Object.values(ROOMS)) { const { cw, ch } = mapCells(r); x1 = Math.max(x1, r.map.x + cw); y1 = Math.max(y1, r.map.y + ch); }
  return { w: x1 * CELL_W, h: y1 * CELL_H };
}
const VIEW_Y0 = 24, VIEW_Y1 = 130;          // the map's window on the screen (the panel is beneath it)
export class MapScreen {
  // o.teleport = id of the waystone room we are standing in: the map becomes a destination picker for every attuned waystone
  constructor(g, o = {}) {
    this.g = g; this.t = 0; this.here = o.teleport || null; this.tele = !!o.teleport; this.zoom = 1; this.lastZoom = 1; this.sc = 1; this.rep = 0; this.zh = 0; this.left = 0;
    const S = g.save; this.stones = (g.world.stones || []).filter(id => S.flags['tp_' + id]);
    if (this.tele) { this.sel = Math.max(0, this.stones.indexOf(this.here)); this.came = null; }          // (the choice starts on the stone you stand at: the arrows lead off from there)
    this.R = Object.fromEntries(Object.entries(g.world.rooms).filter(([, r]) => !r.hidden));          // (the map knows nothing of the secret rooms)
    this.lay = mapLayout(this.R); this.zoom = this.sc = this.lastZoom = clamp(1, this.fitScale(), ZOOM_MAX); this.selId = this.R[g.room.id] ? g.room.id : (g.room.exits.map(e => e.room).find(id => this.R[id]) || 'v0');
    if (!this.tele) this.chart();
    const c = this.focusPoint(); this.cam = { x: c.x, y: c.y };
  }
  rectOf(r) { const { cw, ch } = mapCells(r); return { x: r.map.x * CELL_W, y: r.map.y * CELL_H, w: cw * CELL_W, h: ch * CELL_H, cw, ch }; }
  centre(r) { const q = this.rectOf(r); return { x: q.x + q.w / 2, y: q.y + q.h / 2 }; }
  focusRoom() { return this.tele ? this.R[this.stones[this.sel]] : this.R[this.selId] || null; }          // (null: the cursor is over uncharted dark)
  // ZOOM: this.zoom is how many screen pixels one map pixel is; it runs from the whole castle (fitScale) up to ZOOM_MAX
  fitScale() { const L = this.lay; return Math.min(1, 0.97 * W / L.w, (VIEW_Y1 - VIEW_Y0 - 4) / L.h); }
  get whole() { return this.zoom <= this.fitScale() * 1.04; }
  zoomBy(k) { this.zoom = clamp(this.zoom * k, this.fitScale(), ZOOM_MAX); }
  zoomRects() { return [{ k: 1.4, x: W - 24, y: VIEW_Y0 + 3, w: 20, h: 15, label: '+' }, { k: 1 / 1.4, x: W - 24, y: VIEW_Y0 + 21, w: 20, h: 15, label: '-' }]; }          // (the two buttons at the corner of the map: a click or a tap)
  targetScale() { return this.zoom; }
  stepZoom() {
    const wheel = Input.wheel; if (wheel) this.zoomBy(Math.exp(-wheel * 0.0016));
    if (Input.pressed.zoomIn) { this.zoomBy(1.25); this.zh = 0; A.sfx('click'); } else if (Input.pressed.zoomOut) { this.zoomBy(1 / 1.25); this.zh = 0; A.sfx('click'); }
    else if (Input.held.zoomIn && ++this.zh > 12) this.zoomBy(1.03); else if (Input.held.zoomOut && ++this.zh > 12) this.zoomBy(1 / 1.03); else if (!Input.held.zoomIn && !Input.held.zoomOut) this.zh = 0;
    for (const tp of [...Input.taps, ...Input.clicks]) for (const b of this.zoomRects()) if (tp.x >= b.x && tp.x < b.x + b.w && tp.y >= b.y && tp.y < b.y + b.h) { this.zoomBy(b.k); A.sfx('click'); }
  }
  toggleWhole() { if (this.whole) this.zoom = clamp(this.lastZoom > this.fitScale() * 1.04 ? this.lastZoom : 1, this.fitScale(), ZOOM_MAX); else { this.lastZoom = this.zoom; this.zoom = this.fitScale(); } A.sfx('select'); }
  // THE CURSOR is ONE BLOCK of the map (a cell: one screen of a room), and an arrow moves it one block.  It starts on the block he stands in, and may cross the dark between rooms, as far out as the
  // furthest room he has seen; the room under it (if he has seen it) is the one the panel describes.
  chart() {
    const S = this.g.save, g = this.g; this.at = new Map(); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const r of Object.values(this.R)) {
      if (!S.visited[r.id]) continue; const { cw, ch } = mapCells(r);
      for (let i = 0; i < cw; i++) for (let j = 0; j < ch; j++) this.at.set((r.map.x + i) + ',' + (r.map.y + j), r.id);
      x0 = Math.min(x0, r.map.x); y0 = Math.min(y0, r.map.y); x1 = Math.max(x1, r.map.x + cw - 1); y1 = Math.max(y1, r.map.y + ch - 1);
    }
    const r = this.R[this.selId] || this.R.v0, { cw, ch } = mapCells(r), inIt = r.id === g.room.id, fx = inIt ? clamp(g.player.x / g.room.pw, 0, 0.999) : 0.5, fy = inIt ? clamp(g.player.y / g.room.ph, 0, 0.999) : 0.5;
    this.cur = { x: r.map.x + Math.floor(fx * cw), y: r.map.y + Math.floor(fy * ch) };
    this.bounds = { x0: Math.min(x0, this.cur.x), y0: Math.min(y0, this.cur.y), x1: Math.max(x1, this.cur.x), y1: Math.max(y1, this.cur.y) };
  }
  step(dx, dy) {
    const B = this.bounds, x = clamp(this.cur.x + dx, B.x0, B.x1), y = clamp(this.cur.y + dy, B.y0, B.y1); if (x === this.cur.x && y === this.cur.y) return;
    this.cur = { x, y }; this.selId = this.at.get(x + ',' + y) || null; A.sfx('click');
  }
  focusPoint() { return this.tele ? this.centre(this.focusRoom()) : { x: (this.cur.x + 0.5) * CELL_W, y: (this.cur.y + 0.5) * CELL_H }; }          // (what the camera follows)
  // WAYSTONES are chosen by direction, as they lie on the map (d: 0 left, 1 right, 2 up, 3 down): the nearest one that way - those within 45 degrees of the arrow before any further to the side - and the opposite
  // arrow, straight after a move, takes the move back.  (Every attuned stone can be reached with the four arrows, whichever of them are attuned.)
  seek(d, dx, dy) {
    const back = this.came && d === (this.came.d ^ 1) ? this.came.from : -1; let best = back, score = Infinity;
    if (best < 0) { const c = this.centre(this.R[this.stones[this.sel]]); this.stones.forEach((id, i) => {
      if (i === this.sel || !this.R[id]) return; const q = this.centre(this.R[id]), ahead = (q.x - c.x) * dx + (q.y - c.y) * dy, aside = Math.abs((q.x - c.x) * dy) + Math.abs((q.y - c.y) * dx);
      if (ahead < 1) return; const s = (aside <= ahead ? 0 : 1e6) + ahead + 2 * aside; if (s < score) { score = s; best = i; } }); }
    if (best < 0) return;          // (nothing lies that way)
    this.came = back >= 0 ? null : { d, from: this.sel }; this.sel = best; A.sfx('select');
  }
  update() {
    this.t++; const g = this.g, dirs = [['left', -1, 0], ['right', 1, 0], ['up', 0, -1], ['down', 0, 1]];
    if (this.tele) {
      let any = false;          // (a held arrow repeats - but only one pressed here: the UP that woke the stone is still down as the map opens)
      dirs.forEach(([k, dx, dy], d) => { if (Input.pressed[k]) { this.seek(d, dx, dy); this.rep = 0; this.repKey = k; } else if (Input.held[k] && this.repKey === k) { any = true; if (++this.rep > 16 && this.rep % 9 === 0) this.seek(d, dx, dy); } });
      if (!any) this.rep = 0;
      if (Input.pressed.confirm) { const id = this.stones[this.sel]; if (id && id !== this.here) g.teleportTo(id); else A.sfx('back'); return; }
      if (Input.pressed.map || Input.pressed.back || Input.pressed.pkey) g.resume();
    } else {
      let any = false;
      for (const [k, dx, dy] of dirs) { if (Input.pressed[k]) { this.step(dx, dy); this.rep = 0; } else if (Input.held[k]) { any = true; if (++this.rep > 14 && this.rep % 4 === 0) this.step(dx, dy); } }          // (held, it runs on)
      if (!any) this.rep = 0;
      // (one button is often two actions at once - X is 'attack' and 'back', Z is 'jump' and 'confirm' - so it is one thing or the other: on the touch pad OK shows the whole castle and BACK leaves; on the keys X, Z and Space show it)
      const P = Input.pressed, whole = Input.touchOn ? P.jump : P.attack || P.jump, leave = P.map || P.pause || (Input.touchOn ? P.back : (P.back || P.confirm) && !whole);
      if (leave) g.resume(); else if (whole) this.toggleWhole();
    }
    this.stepZoom(); this.sc += (this.targetScale() - this.sc) * 0.25; const fc = this.focusPoint(), L = this.lay;
    // the camera follows the cursor, but never shows more than the map: a view wider than the map is centred on it
    const hx = W / 2 / this.sc, hy = (VIEW_Y1 - VIEW_Y0) / 2 / this.sc, keep = (v, lo, hi) => (lo > hi ? (lo + hi) / 2 : clamp(v, lo, hi));
    const wantX = keep(this.whole && !this.tele ? L.w / 2 : fc.x, hx, L.w - hx), wantY = keep(this.whole && !this.tele ? L.h / 2 : fc.y, hy, L.h - hy); this.cam.x += (wantX - this.cam.x) * 0.25; this.cam.y += (wantY - this.cam.y) * 0.25;
  }
  draw(ctx) {
    const g = this.g, S = g.save, ROOMS = this.R, sc = this.sc, rect = r => this.rectOf(r), flash = Math.floor(this.t / 14) % 2;
    ctx.fillStyle = 'rgba(4,2,10,0.96)'; ctx.fillRect(0, 0, W, H);
    drawText(ctx, this.tele ? 'WAYSTONE' : this.whole ? 'THE WHOLE CASTLE' : 'CASTLE MAP', W / 2, 2, { align: 'center', scale: 1.5, color: this.tele ? '#9fe8ff' : GOLD });
    const rooms = Object.values(ROOMS).filter(r => S.visited[r.id]), sel = this.focusRoom(), astro = !!S.flags.got_astrolabe;
    const sx = x => W / 2 + (x - this.cam.x) * sc, sy = y => (VIEW_Y0 + VIEW_Y1) / 2 + (y - this.cam.y) * sc;          // (map coordinates -> screen)
    ctx.save(); ctx.beginPath(); ctx.rect(0, VIEW_Y0, W, VIEW_Y1 - VIEW_Y0); ctx.clip(); ctx.translate(W / 2 - this.cam.x * sc, (VIEW_Y0 + VIEW_Y1) / 2 - this.cam.y * sc); ctx.scale(sc, sc);
    // the rooms beside the ones you know, as faint shapes (the Astrolabe)
    if (astro) { const near = new Set(); for (const r of rooms) for (const id of [...r.exits.map(e => e.room), ...r.doors.filter(d => !(d.hid && !S.flags[d.hid])).map(d => d.room)]) if (id && ROOMS[id] && !S.visited[id]) near.add(id);
      for (const id of near) { const q = rect(ROOMS[id]); ctx.fillStyle = 'rgba(120,110,150,0.22)'; ctx.fillRect(q.x, q.y, q.w, q.h); ctx.strokeStyle = 'rgba(180,170,210,0.35)'; ctx.strokeRect(q.x + 0.5, q.y + 0.5, q.w - 1, q.h - 1); } }
    // the rooms: each filled in its zone's colour, a bright wall with gaps where it opens on a neighbour, and the marks of what it holds
    for (const r of rooms) {
      const q = rect(r), x = q.x, y = q.y, w = q.w, h = q.h, stone = r.spawns.some(sp => sp.type === 'waystone'), shop = r.spawns.some(sp => sp.type === 'shopkeeper'), lit = S.flags['tp_' + r.id], zc = ZCOL[r.zone] || '#555555';
      const base = r.save ? '#5a1010' : stone ? (lit ? '#0c5a5a' : '#0a3a44') : shade(zc, 0.42), grid = r.save ? '#8a2020' : stone ? '#1a8a8a' : shade(zc, 0.7);
      ctx.fillStyle = base; ctx.fillRect(x, y, w, h);
      if (sc > 0.6) { ctx.fillStyle = grid; for (let i = 1; i < q.cw; i++) ctx.fillRect(x + i * CELL_W, y, 1, h); for (let j = 1; j < q.ch; j++) ctx.fillRect(x, y + j * CELL_H, w, 1); }
      const gaps = { L: new Set(), R: new Set() }; for (const e of r.exits) if (gaps[e.side]) gaps[e.side].add(Math.floor(clamp(((e.from + e.to) / 2) / r.h, 0, 0.999) * q.ch));
      ctx.fillStyle = '#d6defa'; ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1);
      for (let j = 0; j < q.ch; j++) { if (!gaps.L.has(j)) ctx.fillRect(x, y + j * CELL_H, 1, CELL_H); if (!gaps.R.has(j)) ctx.fillRect(x + w - 1, y + j * CELL_H, 1, CELL_H); }
      if (stone) {          // a waystone: a triangle, point up, over a dark edge so it reads on the cyan (under the door marks, which a small room's triangle would otherwise hide)
        const cx = x + w / 2, cy = y + h / 2; ctx.save(); ctx.beginPath(); ctx.moveTo(cx, cy - 1.9); ctx.lineTo(cx + 2.15, cy + 1.6); ctx.lineTo(cx - 2.15, cy + 1.6); ctx.closePath();
        ctx.lineWidth = 1; ctx.strokeStyle = '#05030a'; ctx.stroke(); ctx.fillStyle = lit ? '#e8ffff' : '#6a9aaa'; ctx.fill(); ctx.restore();
      }
      for (const d of r.doors) if (!(d.hid && !S.flags[d.hid])) {                       // a door: a small mark where it really is in the room (gold; light blue for a one-way door; violet for the Keeper's)
        const tx = Math.round(x + clamp((d.x + 0.5) / r.w, 0.04, 0.96) * w), ty = Math.round(y + clamp(d.gy / r.h, 0.1, 0.96) * h) - 2, one = d.tag === 'out', kp = ROOMS[d.room] && ROOMS[d.room].spawns.some(sp => sp.type === 'shopkeeper');
        ctx.fillStyle = '#05030a'; ctx.fillRect(tx - 1, ty - 1, 4, 5); ctx.fillStyle = kp ? '#c8a0ff' : one ? '#7fd8ff' : '#e8b84a'; ctx.fillRect(tx, ty, 2, 3); }
      if (shop) { const cx = x + w / 2, cy = y + h / 2; ctx.fillStyle = '#c8a0ff'; ctx.fillRect(Math.round(cx) - 2, Math.round(cy) - 2, 4, 4); ctx.fillStyle = '#2a1646'; ctx.fillRect(Math.round(cx) - 1, Math.round(cy) - 1, 2, 2); }
      if (r.boss) { const done = S.flags['boss_' + r.id]; icon(ctx, 'skull', x + w / 2, y + h / 2, 0.6, done ? 0.4 : 1); }
    }
    // where you are: a pulsing pip at your very spot in your room
    const here = ROOMS[g.room.id]; if (here && S.visited[here.id]) { const q = rect(here), px = q.x + clamp(g.player.x / g.room.pw, 0, 1) * q.w, py = q.y + clamp(g.player.y / g.room.ph, 0, 1) * q.h; ctx.fillStyle = '#05030a'; ctx.fillRect(Math.round(px) - 3, Math.round(py) - 3, 6, 6); ctx.fillStyle = flash ? '#ffffff' : '#ffe08a'; ctx.fillRect(Math.round(px) - 2, Math.round(py) - 2, 4, 4); }
    // treasure left behind (the Astrolabe)
    let left = 0;
    if (astro) for (const r of rooms) { const q = rect(r);
      for (const sp of r.spawns) { const o = sp.o || {}; if (o.secret) continue; if (!((sp.type === 'upgrade' && !S.flags[o.id]) || (sp.type === 'chest' && !S.flags[o.id + '_u']))) continue; left++;
        const mx = Math.round(q.x + (sp.x + 0.5) / r.w * q.w), my = Math.round(q.y + (sp.y - 0.5) / r.h * q.h), pulse = Math.floor(this.t / 14) % 2;
        ctx.fillStyle = '#05030a'; ctx.fillRect(mx - 3, my - 1, 7, 3); ctx.fillRect(mx - 1, my - 3, 3, 7); ctx.fillStyle = pulse ? '#ffe9a0' : '#e8b84a'; ctx.fillRect(mx - 2, my, 5, 1); ctx.fillRect(mx, my - 2, 1, 5); ctx.fillRect(mx - 1, my - 1, 3, 3); } }
    this.left = left;
    // the selected room: a bright frame (no lines to its neighbours: the rooms touch, and the panel below says where it leads)
    const links = [];
    if (sel && !this.tele) {
      for (const e of sel.exits) { const t = ROOMS[e.room]; if (t) links.push({ id: t.id, seen: !!S.visited[t.id] }); }
      for (const d of sel.doors) { if (d.hid && !S.flags[d.hid]) continue; const t = ROOMS[d.room]; if (t) links.push({ id: t.id, seen: !!S.visited[t.id] }); }
      const sq = rect(sel); ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1 / Math.max(sc, 0.5); ctx.strokeRect(sq.x - 2, sq.y - 2, sq.w + 4, sq.h + 4);
    }
    if (!this.tele) {          // the cursor: one block, in gold, over a dark edge
      const x = this.cur.x * CELL_W, y = this.cur.y * CELL_H, k = 1 / Math.max(sc, 0.5), pulse = 0.7 + 0.3 * Math.sin(this.t * 0.2);
      ctx.lineWidth = 3 * k; ctx.strokeStyle = '#05030a'; ctx.strokeRect(x, y, CELL_W, CELL_H); ctx.lineWidth = 1.5 * k; ctx.strokeStyle = `rgba(255,224,138,${pulse.toFixed(2)})`; ctx.strokeRect(x, y, CELL_W, CELL_H);
    }
    if (this.tele) for (let i = 0; i < this.stones.length; i++) {       // brackets round every attuned waystone; the chosen one pulses
      const r = ROOMS[this.stones[i]]; if (!r) continue; const q = rect(r), on = i === this.sel, pad = on ? 3 + (Math.floor(this.t / 8) % 2) : 2;
      ctx.strokeStyle = on ? '#bff4ff' : (r.id === this.here ? '#ffffff' : '#4aa8c8'); ctx.lineWidth = on ? 2 : 1; ctx.strokeRect(q.x - pad + 0.5, q.y - pad + 0.5, q.w + pad * 2 - 1, q.h + pad * 2 - 1);
    }
    ctx.restore();
    // the name of the zone the selected room is in, written over that room (in screen space, so it stays readable at any zoom).  No other zone is named: the map shows the names only for the cursor's room
    ctx.save(); ctx.beginPath(); ctx.rect(0, VIEW_Y0, W, VIEW_Y1 - VIEW_Y0); ctx.clip();
    if (sel && ZONES[sel.zone]) {
      const q = rect(sel), name = ZONES[sel.zone].name.toUpperCase(), tw = textWidth(name, 1), mid = sx(q.x + q.w / 2); let y = Math.round(sy(q.y)) - 10; if (y < VIEW_Y0 + 1) y = Math.round(sy(q.y + q.h)) + 3;          // (above the room; below it when there is no room above, at the top of the map)
      drawText(ctx, name, Math.round(clamp(mid, 4 + tw / 2, W - 4 - tw / 2)), y, { align: 'center', color: ZCOL[sel.zone] ? shade(ZCOL[sel.zone], 1.7) : '#aaa', outline: '#000' });
    }
    ctx.restore();
    for (const b of this.zoomRects()) {          // the zoom buttons, and how far in the map is
      const off = (b.label === '+' && this.zoom >= ZOOM_MAX - 0.01) || (b.label === '-' && this.whole);
      ctx.fillStyle = 'rgba(14,9,28,0.9)'; ctx.fillRect(b.x, b.y, b.w, b.h); ctx.strokeStyle = off ? '#3a3248' : '#b8913f'; ctx.lineWidth = 1; ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);
      drawText(ctx, b.label, b.x + b.w / 2, b.y + 3, { align: 'center', scale: 1.5, color: off ? '#4a4258' : GOLD });
    }
    drawText(ctx, Math.round(this.sc * 100) + '%', W - 14, VIEW_Y0 + 39, { align: 'center', color: DIM });
    if (this.tele) {
      const id = this.stones[this.sel], r = id && ROOMS[id];
      if (this.stones.length < 2) drawText(ctx, 'NO OTHER WAYSTONE IS ATTUNED YET', W / 2, H - 38, { align: 'center', color: PALE });
      else if (r) { drawText(ctx, (ZONES[r.zone].name + ' - ' + r.name).toUpperCase(), W / 2, H - 40, { align: 'center', color: '#bff4ff', scale: 1.2 }); drawText(ctx, id === this.here ? 'YOU ARE HERE' : this.stones.length + ' WAYSTONES ATTUNED', W / 2, H - 28, { align: 'center', color: DIM }); }
      drawText(ctx, Input.touchOn ? 'PAD CHOOSES     OK = TRAVEL     BACK = CANCEL' : 'ARROWS CHOOSE     ENTER TRAVEL     ESC CANCEL', W / 2, H - 12, { align: 'center', color: PALE });
      return;
    }
    // the panel: what the cursor rests on, what it holds, where it leads
    ctx.fillStyle = 'rgba(14,9,28,0.95)'; ctx.fillRect(0, VIEW_Y1 + 2, W, H - VIEW_Y1 - 2); ctx.fillStyle = '#3a2f4a'; ctx.fillRect(0, VIEW_Y1 + 2, W, 1);
    if (sel) {
      const zc = ZCOL[sel.zone] || '#888', onHere = sel.id === g.room.id, tags = [];
      if (sel.boss) tags.push(S.flags['boss_' + sel.id] ? 'BOSS DEFEATED' : 'BOSS'); if (sel.save) tags.push('SAVE'); if (sel.spawns.some(sp => sp.type === 'waystone')) tags.push(S.flags['tp_' + sel.id] ? 'WAYSTONE (ATTUNED)' : 'WAYSTONE'); if (sel.spawns.some(sp => sp.type === 'shopkeeper')) tags.push('THE KEEPER SELLS HERE');
      drawText(ctx, ZONES[sel.zone].name.toUpperCase(), 8, VIEW_Y1 + 5, { color: shade(zc, 1.8) }); drawText(ctx, (sel.name + (onHere ? '   (YOU ARE HERE)' : '')).toUpperCase(), 8, VIEW_Y1 + 15, { color: '#ffffff', scale: 1.15 });
      if (tags.length) drawText(ctx, tags.join('   '), 8, VIEW_Y1 + 28, { color: '#e8c872' });
      const dest = [...new Set(links.filter(l => l.seen).map(l => ROOMS[l.id].name))].slice(0, 4), unk = links.filter(l => !l.seen).length;
      const lead = (dest.length ? 'LEADS TO: ' + dest.join(', ').toUpperCase() : '') + (unk ? (dest.length ? '   +' : '') + unk + ' UNEXPLORED' : ''); if (lead) wrapText(lead, W - 16, 1).slice(0, 2).forEach((ln, i) => drawText(ctx, ln, 8, VIEW_Y1 + 38 + i * 9, { color: '#9fb0e8' }));
    } else drawText(ctx, 'UNCHARTED', 8, VIEW_Y1 + 5, { color: DIM });
    const sec = secretStats(g);
    if (astro) drawText(ctx, left ? `ASTROLABE: ${left} TREASURE${left === 1 ? '' : 'S'} LEFT (GOLD DIAMONDS)` : 'ASTROLABE: NO TREASURE LEFT IN ROOMS YOU HAVE SEEN', W / 2, 15, { align: 'center', color: '#e8c872' });
    drawText(ctx, `ROOMS ${Object.keys(S.visited).filter(id => ROOMS[id]).length}/${Object.keys(ROOMS).length}   SECRETS ${sec.found}/${sec.total}`, W - 8, VIEW_Y1 + 5, { align: 'right', color: PALE });
    drawText(ctx, 'GOLD DOOR   BLUE ONE-WAY   VIOLET KEEPER   RED SAVE   CYAN WAYSTONE', W / 2, H - 20, { align: 'center', color: '#6a6078' });
    drawText(ctx, Input.touchOn ? 'PAD MOVES THE CURSOR     + -: ZOOM     OK: WHOLE CASTLE     BACK CLOSES' : 'ARROWS: CURSOR    WHEEL, + -: ZOOM    X: WHOLE CASTLE    M OR ESC: CLOSE', W / 2, H - 10, { align: 'center', color: DIM });
  }
}

// ---------------------------------------------------------------------------------------------- story screens
// THE OPENING SCROLL, on a new game, before the grave on the hill (Game.newGame): the story rises slowly out of the dark, with the sign of Arx Noctis faint behind it.  Its words are [intro] in
// assets/dialogue.txt, a line to a paragraph (the ones here are only used if it is missing there).  It stops and waits when the last of them has come up.  A press, or OK / jump / hit held down, hurries it;
// ESC, MENU or the pad's B leaves it.
const INTRO = [
  'In Prague there were learned men who sought the Great Work: an end to all decay, and the keeping of what ought to pass. Their furnaces burned beneath quiet houses, and few asked what was fed to them.',
  'A young man came home from the war in Hungary, carrying a silver blade that no one had given him. With her, for a little while, he forgot what he had done with it.',
  'They saw something of the world together, and in the summer of 1541 they came home.',
  'That was the summer the sun went down behind the hills and did not rise again. Where it set stood a citadel that no mason had built: Arx Noctis, the Fortress of Night.',
  'Its Lord has walled the dawn behind his throne. Those who enter never return.',
  'At night his bells ring, and the dead climb out of their graves and walk down into the city. She was among the first they took.',
  'You left your name at her side, Stranger. You carry only your blade and your sorrow.',
  'Tonight you kneel on the hill above Prague, where she lies.',
];
const introText = () => dlines('intro') || INTRO;
const SCROLL = { wide: 300, size: 1.25, row: 15, gap: 16, speed: 0.2, rush: 2.6, rest: 0.62 };          // (rest: how far down the screen the last line comes to a stand)
export class IntroCrawl {
  constructor(g) {
    this.g = g; this.t = 0; this.y = 0; this.boost = 0; this.stood = 0; this.leaving = 0; this.rows = [];
    let y = 0; for (const para of introText()) { for (const text of wrapText(para, SCROLL.wide, SCROLL.size, 'mixed')) { this.rows.push({ text, y }); y += SCROLL.row; } y += SCROLL.gap; }
    this.end = Math.max(0, H + 8 + y - SCROLL.gap - SCROLL.row - H * SCROLL.rest);
  }
  update() {
    const I = Input.pressed, K = Input.held; this.t++;
    if (this.leaving) { if (++this.leaving > 40) this.g.beginPlay(); return; }
    if (this.t > 20 && (I.esc || I.pkey || (I.back && !I.attack))) { this.leaving = 1; return; }
    const press = this.t > 20 && (I.confirm || I.jump || I.attack || Input.taps.length > 0);
    if (this.y >= this.end) { if (++this.stood > 40 && press) this.leaving = 1; return; }          // (a moment's grace, so that a press meant to hurry it does not pass the last words by)
    if (press) this.boost = 30;
    const fast = this.boost > 0 || (this.t > 20 && (K.confirm || K.jump || K.attack)); if (this.boost > 0) this.boost--;
    this.y = Math.min(this.end, this.y + (fast ? SCROLL.rush : SCROLL.speed));
  }
  draw(ctx) {
    ctx.fillStyle = '#05030a'; ctx.fillRect(0, 0, W, H);
    const art = greatSigil(); ctx.save(); ctx.globalAlpha = 0.09 + 0.02 * Math.sin(this.t * 0.018); ctx.drawImage(art, Math.round((W - art.width) / 2), Math.round((H - art.height) / 2)); ctx.restore();          // the eclipsed sun
    for (const row of this.rows) {
      const y = H + 8 + row.y - this.y; if (y < -SCROLL.row || y > H) continue;
      const a = clamp((y - 5) / 36, 0, 1) * clamp((H - 20 - y) / 28, 0, 1); if (a > 0) drawText(ctx, row.text, W / 2, y, { align: 'center', color: PALE, outline: '#000', scale: SCROLL.size, font: 'mixed', alpha: a });          // (the words come out of the dark at the foot and go back into it at the head)
    }
    if (this.y >= this.end && this.stood > 40) drawText(ctx, Input.touchOn ? 'TAP TO BEGIN' : 'PRESS ENTER TO BEGIN', W / 2, H - 14, { align: 'center', color: GOLD, alpha: 0.65 + 0.35 * Math.sin(this.t * 0.07) });
    else drawText(ctx, Input.touchOn ? 'HOLD OK TO HURRY    BACK TO SKIP' : 'HOLD ENTER TO HURRY    ESC TO SKIP', W / 2, H - 12, { align: 'center', color: '#5a4a6a' });
    const dark = Math.max(1 - this.t / 45, this.leaving / 40); if (dark > 0) { ctx.fillStyle = 'rgba(0,0,0,' + clamp(dark, 0, 1) + ')'; ctx.fillRect(0, 0, W, H); }
  }
}

export class GameOver {
  // the funeral sting (music/sting_game_over.mp3) starts at the moment of death (Game.onPlayerDeath) and may still be ringing here: it is cut short if the player moves on before it ends
  constructor(g) { this.g = g; this.t = 0; this.menu = new Menu([{ label: 'CONTINUE FROM LAST SAVE', action: () => { A.stopSting(); g.respawn(); } }, { label: 'QUIT TO TITLE', action: () => { A.stopSting(); g.toTitle(); } }]); }
  update() { this.t++; if (this.t > 80) this.menu.update(this.g); }
  draw(ctx) {
    const a = clamp(this.t / 70, 0, 1); ctx.fillStyle = `rgba(10,0,4,${a * 0.9})`; ctx.fillRect(0, 0, W, H);
    if (this.t > 30) drawText(ctx, 'YOU DIED', W / 2, 62, { align: 'center', scale: 4, color: '#b01a2a', outline: '#000', alpha: clamp((this.t - 30) / 50, 0, 1) });
    if (this.t > 80) { this.menu.draw(ctx, W / 2, 120, 16); }
  }
}

// THE ENDING, on the hill above Prague.  The sun rises and the narration is read; then SHE speaks (her farewell grows with the Pages found: farewell.js) and goes into the light; he rises, the sword still in his
// hand - with all six Pages he goes down toward the city - the last words come, and in the quiet after them the blade HUMS once and glints.  A card says how many Pages and secrets were found, and how much of the castle.
// Then CONTINUE.
// phases: dawn, speak, fade, rise, last, hum, card.  Holding a button hurries the wordless parts along.
const DAWN_END = 720, FADE_END = 170;
export class Ending {
  constructor(g) { this.g = g; this.t = 0; this.menu = null; this.cr = null; this.F = farewell(g); this.phase = 'dawn'; this.p = 0; this.i = 0; this.dlg = null; this.hummed = false; }
  // after the ending, CONTINUE rolls the credits (credits.txt) over the dawn, and the credits song plays once over them - at the end of a game, and not from the title's CREDITS unless the secret code has been used
  // (the ending music goes on instead if there is no such song).  The roll is paced to the song.  UP / DOWN speed it up, ESC leaves.  At the end: back to the title.
  startCredits() {
    this.menu = null; if (A.resolve('credits')) { if (A.cur) A.cur.vol *= A.hush; A.play('credits', { fade: 0.4 }); }          // (the hushed ending music goes out from where it is, without swelling first)
    A.hush = 1; loadCredits(this.cr = { lines: null, scroll: -(H - 24 - 14), t: 0, done: false, pace: 0 }); A.sfx('select');
  }
  // how far the roll climbs in one frame: so that the last line leaves a few seconds before the song's last note (the usual pace if the song's length is not known)
  pace(c) {
    if (!c.pace) { const s = A.cur && A.cur.id === 'credits' ? A.cur.el.duration : 0; if (s > 60 && Number.isFinite(s)) c.pace = clamp((c.lines.height + 24 - c.scroll) / Math.max(1, (s - A.cur.el.currentTime - 9) * 60), 0.2, 0.45); }
    return c.pace || 0.32;
  }
  enter(phase) { this.phase = phase; this.p = 0; }
  update() {
    this.t++;
    if (this.cr) {
      const c = this.cr; c.t++;
      if (c.lines && !c.done) { c.scroll += Input.held.down ? 1.6 : Input.held.up ? -0.6 : this.pace(c); c.scroll = Math.max(-(H - 38), c.scroll); if (c.scroll > c.lines.height + 24) { c.done = true; this.menu = new Menu([{ label: 'RETURN TO TITLE', action: () => this.g.toTitle() }]); } }
      if (Input.pressed.esc || (!c.done && Input.taps.length)) { this.g.toTitle(); return; } if (this.menu) this.menu.update(this.g); return;
    }
    this.p += this.phase !== 'speak' && (Input.held.confirm || Input.held.attack || Input.held.jump) ? 4 : 1;
    if (this.phase === 'dawn') { if (this.p > DAWN_END) this.enter('speak'); }
    else if (this.phase === 'speak') {
      if (!this.dlg) { const line = this.F.lines[this.i]; if (!line) { this.enter('fade'); A.sfx('ghost'); return; } const [who, words, font] = line; this.dlg = new Dialog(words, { name: who, font }); return; }
      this.dlg.update(); if (this.dlg.closed) { this.dlg = null; this.i++; }
    } else if (this.phase === 'fade') { if (this.p > FADE_END) this.enter('rise'); }
    else if (this.phase === 'rise') { if (this.p > (this.F.all ? 400 : 110)) this.enter('last'); }
    else if (this.phase === 'last') { if (this.p > 50 + this.F.after.length * 60 + 110) { this.enter('hum'); A.hush = 0.12; } }          // (the music all but stops, so the blade is heard)
    else if (this.phase === 'hum') { if (!this.hummed && this.p > 60) { this.hummed = true; this.humAt = this.t; A.sfx('hum'); } if (this.p > 300) this.enter('card'); }
    else if (!this.menu && this.p > (this.phase === 'card' ? 110 : 20)) this.menu = new Menu([{ label: 'CONTINUE', action: () => this.startCredits() }]);
    if (this.menu) this.menu.update(this.g);
  }
  // where he is: kneeling at the grave, then standing; with all six Pages, walking down off the hill toward the city
  hero() {
    const ph = this.phase, before = ph === 'dawn' || ph === 'speak' || ph === 'fade';
    if (before) return { sheet: 'hero_crouch', f: 0, x: 68, y: 169, dir: -1, sc: 1, blade: null };
    if (!this.F.all) return { sheet: 'hero_idle', f: this.t / 10, x: 68, y: 169, dir: -1, sc: 1, blade: [5, -13] };
    const d = ph === 'rise' ? clamp((this.p - 70) / 320, 0, 1) : 1, walking = d > 0 && d < 1, sc = 1 - 0.18 * d;
    return { sheet: walking ? 'hero_run' : 'hero_idle', f: walking ? this.t / 7 : this.t / 10, x: 68 + 150 * d, y: 169 + 9 * d, dir: d > 0 ? 1 : -1, sc, blade: d > 0 ? [-5 * sc, -13 * sc] : [5, -13] };
  }
  // what was found: the Pages in gold, the secrets and rooms under them, and (with Pages still missing) her last word on it, set a little apart
  drawCard(ctx, al) {
    const C = this.F.card, rows = [...C.head.map(s => [s, 1.3, GOLD, 16]), ...C.tally.map(s => [s, 1.1, '#e9d8a6', 13]), ...C.tail.map((s, i) => [s, 1.1, '#cfe0ff', 13, i ? 0 : 5])];
    ctx.globalAlpha = al * 0.85; ctx.fillStyle = '#0a0612'; ctx.fillRect(0, 46, W, rows.reduce((h, r) => h + r[3] + (r[4] || 0), 14)); ctx.globalAlpha = 1;
    let y = 55; for (const [s, scale, color, step, gap = 0] of rows) { y += gap; drawText(ctx, s, W / 2, y, { align: 'center', scale, color, outline: '#000', alpha: al }); y += step; }
  }
  draw(ctx, top) {
    const t = this.t, ph = this.phase, p = this.p, a = clamp(t / 240, 0, 1);
    // THE HILL ABOVE PRAGUE AT DAWN: the sky warms from violet to gold, the sun climbs from behind the mountains and the city, and the light spreads over the hill
    const lerp3 = (A, B, C, k) => { const q = k < 0.5 ? [A, B, k * 2] : [B, C, (k - 0.5) * 2]; return q[0].map((v, i) => Math.round(v + (q[1][i] - v) * q[2])); };
    const k = easeOut(clamp((t - 40) / 520, 0, 1)), skyTop = lerp3([22, 14, 44], [120, 72, 120], [255, 214, 150], k), bot = lerp3([54, 28, 66], [236, 122, 78], [255, 236, 180], k), hz = 158;
    const grd = ctx.createLinearGradient(0, 0, 0, hz); grd.addColorStop(0, `rgb(${skyTop})`); grd.addColorStop(1, `rgb(${bot})`); ctx.fillStyle = grd; ctx.fillRect(0, 0, W, H);
    const sx = Math.round(W * 0.84), sy = hz + 30 - k * 128;                                              // (it rises behind the mountains and the city)
    const halo = ctx.createRadialGradient(sx, sy, 4, sx, sy, 150); halo.addColorStop(0, `rgba(255,236,170,${0.75 * k})`); halo.addColorStop(1, 'rgba(255,170,80,0)'); ctx.fillStyle = halo; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = `rgb(255,${Math.round(236 + 14 * k)},${Math.round(170 + 70 * k)})`; ctx.beginPath(); ctx.arc(sx, sy, 20 + k * 8, 0, Math.PI * 2); ctx.fill();
    const strip = (img, y, sc = 1) => { if (img) for (let x = 0; x < W; x += img.width * sc) ctx.drawImage(img, Math.round(x), Math.round(y), Math.round(img.width * sc), Math.round(img.height * sc)); };
    strip(IMG.dusk_far, hz - (IMG.dusk_far ? IMG.dusk_far.height : 0) + 36); strip(IMG.dusk_mountains, hz - (IMG.dusk_mountains ? IMG.dusk_mountains.height : 0) + 40); strip(IMG.town_mid, hz - (IMG.town_mid ? IMG.town_mid.height * 0.5 : 0) + 6, 0.5);          // (the city, far off and small, so the sun can climb above its roofs)
    ctx.fillStyle = `rgba(255,170,90,${0.3 * k})`; ctx.fillRect(0, 0, W, H); const gl = ctx.createLinearGradient(0, hz - 50, 0, hz + 10); gl.addColorStop(0, 'rgba(255,200,120,0)'); gl.addColorStop(1, `rgba(255,210,130,${0.45 * k})`); ctx.fillStyle = gl; ctx.fillRect(0, hz - 50, W, 60);          // (morning light on the roofs)
    drawHillBack(ctx, k, t);          // the hill, green and in flower as the day comes, with her grave on it (endhill.js)
    // the words: the first narration under the dawn, and again at the end, what became of him
    const title = al => { if (al > 0) drawText(ctx, STORY.ending.title, W / 2, 30, { align: 'center', scale: 2, color: '#fff0b0', outline: '#3a1008', alpha: al }); };
    const narrate = (list, y0, since, gap, fade) => list.forEach((txt, i) => { const al = clamp((since - i * gap) / 60, 0, 1) * fade; if (al > 0) drawText(ctx, txt, W / 2, y0 + i * 12, { align: 'center', scale: 1.15, color: '#3a1008', alpha: al }); });
    if (ph === 'dawn' || (ph === 'speak' && p < 40)) { const out = ph === 'speak' ? 1 - p / 40 : 1; title(clamp((t - 200) / 60, 0, 1) * out); narrate(STORY.ending.lines, 50, ph === 'dawn' ? p - 330 : 1e9, 40, out); }
    if (ph === 'last' || ph === 'hum' || ph === 'card' || ph === 'done') { const out = ph === 'card' ? 1 - clamp(p / 40, 0, 1) : 1; title(clamp((ph === 'last' ? p : 1e9) / 60, 0, 1) * out); narrate(this.F.after, 56, ph === 'last' ? p - 40 : 1e9, 60, out); }
    // the hill above Prague, in the sunlight: her grave and its flowers, the Stranger, and her beside him - seen at last without any blue light
    if (t > 300) {
      const fa = clamp((t - 300) / 60, 0, 1), H0 = this.hero(), key = SHEET[H0.sheet + '_cw'] ? H0.sheet + '_cw' : H0.sheet;
      drawOfferings(ctx, this.F.pages.size, k, t, fa);          // (one more laid on her grave for every Page found)
      drawSheet(ctx, key, H0.f, H0.x, H0.y, { dir: H0.dir, alpha: fa, scale: H0.sc });
      const going = ph === 'fade' ? clamp(p / FADE_END, 0, 1) : 0, here = ph === 'dawn' ? clamp((t - 480) / 120, 0, 1) : ph === 'speak' ? 1 : ph === 'fade' ? 1 - going : 0;
      if (here > 0) drawSheet(ctx, 'ghost_lady', t / 10, 94, 169 - going * going * 30, { dir: -1, alpha: here * 0.92 });
      if (going > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 26; i++) { const r = (i * 0.6180339) % 1, q = clamp(going * 1.6 - r * 0.6, 0, 1); if (q <= 0 || q >= 1) continue; ctx.fillStyle = `rgba(215,232,255,${(0.9 * (1 - q)).toFixed(3)})`; ctx.fillRect(Math.round(94 + Math.sin(i * 2.4 + q * 4) * (4 + r * 12)), Math.round(165 - r * 34 - q * 62), 1 + (i % 5 === 0), 1 + (i % 5 === 0)); } ctx.restore(); }          // (she goes up into the light)
      // THE HUM: a cold light runs on the blade, once
      if (this.hummed && H0.blade) { const e = (t - this.humAt) / 130; if (e < 1) { const v = Math.sin(Math.PI * Math.min(1, e * 1.15)) ** 2, bx = H0.x + H0.blade[0], by = H0.y + H0.blade[1], wob = 1 + 0.12 * Math.sin(t * 1.9);
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; const gr = ctx.createRadialGradient(bx, by, 0, bx, by, 22 * wob); gr.addColorStop(0, `rgba(150,200,255,${(0.85 * v).toFixed(3)})`); gr.addColorStop(1, 'rgba(90,140,255,0)'); ctx.fillStyle = gr; ctx.fillRect(bx - 26, by - 26, 52, 52);
        ctx.fillStyle = `rgba(235,245,255,${v.toFixed(3)})`; const s = Math.round(3 + 5 * v), X = Math.round(bx), Y = Math.round(by); ctx.fillRect(X - s, Y, s * 2 + 1, 1); ctx.fillRect(X, Y - s, 1, s * 2 + 1); ctx.fillRect(X - 1, Y - 1, 3, 3); ctx.restore(); } }
    }
    drawHillFront(ctx, k, t);          // (the long grass and the flowers in front of them)
    if (ph === 'speak' && this.dlg && top) { top.save(); top.translate(0, 28 - (H - this.dlg.boxH - 14)); this.dlg.draw(top); top.restore(); }          // (her words stand at the top, clear of the two of them)
    if (ph === 'card' && !this.cr) this.drawCard(ctx, clamp((p - 30) / 40, 0, 1));
    if (this.cr) {
      const c = this.cr, head = 24, view = H - head - 14; ctx.fillStyle = 'rgba(6,4,14,0.97)'; ctx.fillRect(0, 0, W, H);
      if (!c.done) { drawCreditLines(ctx, c, head, view); const f1 = ctx.createLinearGradient(0, head, 0, head + 18); f1.addColorStop(0, 'rgba(6,4,14,1)'); f1.addColorStop(1, 'rgba(6,4,14,0)'); ctx.fillStyle = f1; ctx.fillRect(0, head, W, 18); const f2 = ctx.createLinearGradient(0, H - 30, 0, H - 14); f2.addColorStop(0, 'rgba(6,4,14,0)'); f2.addColorStop(1, 'rgba(6,4,14,1)'); ctx.fillStyle = f2; ctx.fillRect(0, H - 30, W, 16); }
      else { const kk = clamp((c.t - 0) / 60, 0, 1); drawText(ctx, 'THANK YOU FOR PLAYING', W / 2, H / 2 - 22, { align: 'center', scale: 1.6, color: GOLD, outline: '#000', font: 'hand' }); }
      if (!c.done) drawText(ctx, Input.touchOn ? 'TAP TO LEAVE' : 'DOWN SPEEDS UP     ESC LEAVES', W / 2, H - 12, { align: 'center', color: DIM });
    }
    if (this.menu) this.menu.draw(ctx, W / 2, this.cr ? H / 2 + 4 : H - 28, 14);
  }
}
