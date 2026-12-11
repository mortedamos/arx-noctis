// On-screen controls for phones and tablets.  They are drawn as HTML over the game (not in the canvas), appear by themselves on a touch screen (a coarse pointer, or the first touch), and hide again
// if a physical key is pressed.  ?touch=1 forces them on (handy on a desktop for testing), ?touch=0 keeps them off; Options > TOUCH PAD switches them by hand.
//   * the D-PAD is one round pad: slide a thumb round it to run, duck or go through a door (UP is also USE, like the arrow key);
//   * JUMP and HIT are the two big buttons (and double as OK / BACK in the menus, as Z and X do);  DASH, ITEM (use what is selected) and the two small arrows that change it are on the right;
//   * the buttons along the top: MAP, MENU (pause), full screen.  In menus only the D-pad, OK and BACK show; tapping a menu item picks it, and tapping the item box in the corner changes the item.
//     In every menu (and on the title screen, in talk, in the shop - wherever he is not walking about) the two big buttons are lettered OK and BACK; on the title screen there is no MENU.
// Every button holds the same named actions a key would (Input.touchHold / touchRelease), so the game does not know the difference.
// A thumb may ROLL between JUMP, HIT, DASH and ITEM without lifting (see rollable below), and each of the four takes a touch a little outside the circle that is drawn.
// A press is also FELT: a very short buzz as a button takes hold, and as the D-pad takes up a direction (Options > VIBRATION turns it off).  Only phones that let a page vibrate: Android - an iPhone gives web pages no vibration, and gets no such row.
// The buzz is strongest in the MIDDLE of a button (or of the D-pad's arrow) and weaker the farther out the thumb lands.
import { Input, ownKeys } from './input.js';
import { Audio_ as A } from './audio.js';
import { isNative } from './native.js';

const W = 384, H = 216;
const BUZZ_MS = 6, BUZZ_RIM_MS = 3;          // (a tick, no more.  A page cannot say how HARD to shake, only for how long - shorter is weaker: 6 ms in the middle of a button, down to 3 at its rim)
const ARROW_AT = { left: [-0.59, 0], right: [0.59, 0], up: [0, -0.59], down: [0, 0.59] }, ARROW_REACH = 0.6;          // (the middles of the D-pad's arrows, as the stylesheet places them - the pad runs -1..1 - and how far from one the buzz is at its weakest)
const WOBBLE_MS = 250;       // (a sliding thumb that sits on the edge of a direction drops it and takes it up again: that is not a new press, and does not buzz)
const REACH = 1.3;          // (how far out a rolling thumb takes up an action button, in radii of the circle drawn: the same as the ring of .tb.act::after below, which catches a thumb that lands there)
const CSS = `
#touch { position: fixed; inset: 0; z-index: 4; pointer-events: none; display: none; --u: clamp(38px, min(15vmin, 8.2vw), 96px);
  font-family: Georgia, 'Times New Roman', serif; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; touch-action: none; -webkit-tap-highlight-color: transparent; }
#touch .tb, #touch .dpad { position: absolute; pointer-events: auto; touch-action: none; border-radius: 50%; display: flex; align-items: center; justify-content: center; box-sizing: border-box;
  color: #f0dcae; font-weight: bold; font-size: calc(var(--u) * 0.3); letter-spacing: 0.5px; text-shadow: 0 1px 2px #000; border: 2px solid rgba(214,166,80,0.7);
  background: radial-gradient(circle at 35% 30%, rgba(96,62,40,0.55), rgba(22,10,16,0.64)); box-shadow: 0 2px 8px rgba(0,0,0,0.6), inset 0 0 10px rgba(0,0,0,0.5); opacity: 0.72; }
#touch .tb.on { transform: scale(0.92); opacity: 1; background: radial-gradient(circle at 40% 35%, rgba(205,142,60,0.8), rgba(96,42,20,0.85)); }
#touch .tb.act::after { content: ''; position: absolute; inset: calc(var(--u) * -0.18); border-radius: 50%; }   /* (the part of an action button that is felt but not seen) */
#touch .hide { display: none; }
#touch .tb.small { font-size: calc(var(--u) * 0.42); border-radius: 30%; }
#touch.ontitle .tb.fs { left: calc(50% - var(--u) * 0.4) !important; }   /* (with no MENU beside it on the title screen, the full-screen square stands in the middle) */
#touch .dpad { left: calc(env(safe-area-inset-left, 0px) + var(--u) * 0.45); bottom: calc(env(safe-area-inset-bottom, 0px) + var(--u) * 0.45); width: calc(var(--u) * 3.3); height: calc(var(--u) * 3.3); }
#touch .dpad i { position: absolute; font-style: normal; font-size: calc(var(--u) * 0.55); line-height: 1; color: rgba(240,220,174,0.75); width: 33%; height: 33%; display: flex; align-items: center; justify-content: center; border-radius: 50%; }
#touch .dpad i.on { color: #fff; background: rgba(205,142,60,0.7); }
#touch .dpad .u { top: 4%; left: 33.5%; } #touch .dpad .d { bottom: 4%; left: 33.5%; } #touch .dpad .l { left: 4%; top: 33.5%; } #touch .dpad .r { right: 4%; top: 33.5%; }
/* the arrows are SHAPES, not characters: iOS draws the characters U+25C0 / U+25B6 as blue emoji buttons, whatever the font says */
#touch .dpad i::before { content: ''; display: block; width: calc(var(--u) * 0.36); height: calc(var(--u) * 0.36); background: currentColor; } #touch .dpad .u::before { clip-path: polygon(50% 6%, 96% 90%, 4% 90%); } #touch .dpad .d::before { clip-path: polygon(4% 10%, 96% 10%, 50% 94%); } #touch .dpad .l::before { clip-path: polygon(6% 50%, 90% 4%, 90% 96%); } #touch .dpad .r::before { clip-path: polygon(94% 50%, 10% 4%, 10% 96%); }
#touch .dpad b { position: absolute; width: 26%; height: 26%; left: 37%; top: 37%; border-radius: 50%; background: rgba(0,0,0,0.35); border: 1px solid rgba(214,166,80,0.35); }
#touch .hint { position: absolute; left: 0; right: 0; top: calc(56.25vw + 10px); text-align: center; color: #b58a4a; font-size: 13px; letter-spacing: 1px; display: none; animation: tfade 12s forwards; }
@keyframes tfade { 0%, 75% { opacity: 1; } 100% { opacity: 0; } }
@media (orientation: portrait) { body.touch #wrap { align-items: flex-start; } #touch .hint { display: block; } }
`;

export const Touch = {
  on: false, forced: false, mode: '', game: null, btns: [], rels: [],

  init(game) {
    const q = new URLSearchParams(location.search).get('touch'); this.game = game; this.forced = q === '1'; const off = q === '0';
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    this.build();
    const coarse = matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(pointer: fine)').matches);
    this.canBuzz = typeof navigator.vibrate === 'function' && (this.forced || coarse);          // (a desktop browser has the function too, but nothing to shake)
    this.show(!off && (this.forced || coarse));
    if (!off) {
      addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && !this.on) this.show(true); }, true);                                 // a first touch brings the pad up
      addEventListener('keydown', e => { if (this.on && !this.forced && e.isTrusted && !this.manual && !ownKeys(e)) this.show(false); });                     // a real key press sends it away (not one pressed in a save file panel: see ownKeys)
    }
    const letGo = () => { for (const f of this.rels) f(); Input.releaseTouch(); };                                                             // (never leave a button stuck down)
    addEventListener('blur', letGo); document.addEventListener('visibilitychange', () => { if (document.hidden) letGo(); });
    // A finger that is no longer on the screen cannot be holding anything.  iOS now and then loses the LIFT of a finger (no pointerup): the hero then walks on for ever, or the pad stops answering.  The TOUCH events still say how many fingers are
    // down, so they are the second opinion: no fingers (and no mouse button) means let everything go.
    this.fingers = 0; this.mice = 0;
    const count = e => { this.fingers = (e.touches || []).length; if (!this.fingers) setTimeout(() => { if (!this.fingers && !this.mice) letGo(); }, 40); };
    for (const t of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) addEventListener(t, count, { capture: true, passive: true });
    addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') this.mice++; }, true);
    const mouseUp = e => { if (e.pointerType !== 'touch') this.mice = Math.max(0, this.mice - 1); };
    addEventListener('pointerup', mouseUp, true); addEventListener('pointercancel', mouseUp, true);
    // tapping the game: a menu item, a dialogue, the item box in the corner
    const stage = document.getElementById('stage');
    const at = e => { const r = stage.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; };
    stage.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !this.on) { const p = at(e); Input.hover(p.x, p.y); } });          // (a mouse on a desktop: see Input.clicks)
    stage.addEventListener('pointerdown', e => {
      const g = this.game, s = g.state, { x, y } = at(e);
      if (!this.on) { if (e.pointerType !== 'touch') Input.click(x, y); return; }
      if (s === 'play') { if (!g.cutscene && x > 322 && y < 52) this.blip('itemNext'); return; }
      Input.tap(x, y); if (s === 'dialog' || s === 'dead' || s === 'intro' || s === 'ending') this.blip('confirm');
    });
  },

  // The size of one control unit, and - on a phone held sideways - how much room the game gives up to the controls.  The picture stays 16:9, so there are two ways to make room, and the one that leaves
  // the bigger picture wins: (a) a gutter at each side, about three quarters of the controls' width, so the controls only overlap the edges of the picture a little (a wide phone); or
  // (b) the picture sits at the top and the controls take a strip along the bottom (a squarer tablet, which has the height to spare).  Returns { l, r, h }: the gutters, and the height left for the picture.
  layout() {
    const root = this.root; if (!root) return { l: 0, r: 0, h: innerHeight };
    const w = innerWidth, h = innerHeight, land = w > h * 1.2, vmin = Math.min(w, h), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const u = land ? clamp(Math.min(vmin * 0.125, w * 0.072), 36, 56) : clamp(Math.min(vmin * 0.15, w * 0.082), 38, 96);
    this.u = u; this.land = land; root.style.setProperty('--u', u + 'px');
    let l = 0, r = 0, ah = h, below = false;
    if (this.on && land) {
      const full = Math.min(w / W, h / H);
      if ((h - full * H) / 2 < u * 3.9) {                                                                                              // (a screen with room in its black bands has nothing to give up)
        let gl = u * 2.7, gr = u * 3.55; const keep = Math.max(w * 0.45, h * 0.62 * W / H);                 // (the picture never gets smaller than 62% of the screen's height: a small phone lets the controls overlap a bit more)
        if (w - gl - gr < keep) { const k = Math.max(0.4, (w - keep) / (gl + gr)); gl *= k; gr *= k; }
        const sA = Math.min((w - gl - gr) / W, h / H), sB = Math.min(w / W, (h - u * 4) / H);
        if (sB > sA * 1.02) { below = true; ah = h - u * 4; } else { l = gl; r = gr; }
      }
    }
    const wrap = document.getElementById('wrap'); wrap.style.paddingLeft = l + 'px'; wrap.style.paddingRight = r + 'px'; wrap.style.alignItems = below ? 'flex-start' : ''; this.below = below; return { l, r, h: ah };
  },

  show(v, manual = false) {
    if (v === this.on) return; this.on = v; this.manual = v && manual; Input.touchOn = v; this.root.style.display = v ? 'block' : 'none'; document.body.classList.toggle('touch', v);
    if (!v) { for (const f of this.rels) f(); Input.releaseTouch(); } this.mode = ''; if (this.game && this.game.resize) this.game.resize();
  },
  blip(a) { Input.touchHold(a); setTimeout(() => Input.touchRelease(a), 70); },
  // far: how far from the middle the press fell, 0 = dead centre, 1 = the rim.  (Chrome gives nothing until the page has had one whole tap: the very first press of all may be silent)
  buzz(far = 0) { if (A.settings.buzz === false) return; try { if (navigator.vibrate) navigator.vibrate(Math.round(BUZZ_MS - (BUZZ_MS - BUZZ_RIM_MS) * Math.min(1, far))); } catch {} },

  // called every step: which buttons make sense right now (the whole set while playing; just pad, OK and BACK in menus), and what they are lettered
  sync(g) {
    if (!this.on) return; const s = g.state, base = s === 'play' ? 'play' : (s === 'pause' || s === 'map') ? 'pause' : 'menu', title = s === 'title', dash = !!(g.save && g.save.abilities && g.save.abilities.dash), mode = base + (title ? '+title' : '') + (dash ? '+dash' : '');
    if (mode === this.mode) return; this.mode = mode; this.root.classList.toggle('ontitle', title);
    for (const b of this.btns) {
      b.el.classList.toggle('hide', !b.modes.includes(base) || (b.needs === 'dash' && !dash) || (title && !!b.notOnTitle));       // (the DASH button waits until the dash power is won; the title screen has nothing for MENU to pause)
      if (b.inMenu) b.el.textContent = base === 'play' ? b.label : b.inMenu;
    }
  },

  build() {
    const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; return e; };
    const root = this.root = el('div'); root.id = 'touch'; document.body.appendChild(root);
    root.addEventListener('contextmenu', e => e.preventDefault());
    root.appendChild(el('div', 'hint', 'TURN YOUR DEVICE SIDEWAYS FOR A BIGGER PICTURE'));
    const ALL = ['play', 'pause', 'menu'];
    // how far from the middle of a button a finger is: 0 = dead centre, 1 = the rim of the circle drawn  (the pressed button shrinks about its middle, and offsetWidth does not see it)
    const farFrom = (e, ev) => { const r = e.getBoundingClientRect(); return Math.hypot(ev.clientX - (r.left + r.width / 2), ev.clientY - (r.top + r.height / 2)) / (e.offsetWidth / 2); };
    // THE FOUR ACTION BUTTONS take a ROLLING thumb: a finger that came down on one of them and rolls on to another (in play, not in menus) presses that one too, and lets go of the one it left -
    // but not of JUMP, which stays held till the finger is lifted (a jump let go early is a short jump).  Rolling back on to JUMP presses it afresh (the double jump).  Between two buttons a finger keeps what it had.
    const rolls = [], fingers = new Map();          // (fingers: pointer id -> { on: the button it is on, kept: JUMP, once it has rolled off it })
    const press = (b, far) => { if (!b.n++) b.el.classList.add('on'); this.buzz(far); for (const a of b.acts) Input.touchHold(a); };
    const drop = b => { if (!--b.n) b.el.classList.remove('on'); for (const a of b.acts) Input.touchRelease(a); };
    const lift = id => { const f = fingers.get(id); if (!f) return; fingers.delete(id); drop(f.on); if (f.kept) drop(f.kept); };
    const rollable = (e, acts) => {
      const b = { el: e, acts, n: 0, jump: acts.includes('jump') }; rolls.push(b);
      e.addEventListener('pointerdown', ev => { ev.preventDefault(); for (const [id, f] of fingers) if (id === ev.pointerId || f.on === b || f.kept === b) lift(id);          // (a lift that never came: the new touch takes over)
        const far = farFrom(e, ev); try { e.setPointerCapture(ev.pointerId); } catch {} fingers.set(ev.pointerId, { on: b, kept: null }); press(b, far); });
      e.addEventListener('lostpointercapture', ev => lift(ev.pointerId));
    };
    addEventListener('pointermove', ev => {
      const f = fingers.get(ev.pointerId); if (!f || !this.mode.startsWith('play')) return;
      let to = null, near = REACH; for (const b of rolls) if (!b.el.classList.contains('hide')) { const d = farFrom(b.el, ev); if (d <= near) { to = b; near = d; } }
      if (!to || to === f.on) return;
      if (f.on.jump) f.kept = f.on; else drop(f.on);
      if (to === f.kept) { drop(to); f.kept = null; }
      f.on = to; press(to, near);
    }, true);
    addEventListener('pointerup', ev => lift(ev.pointerId), true); addEventListener('pointercancel', ev => lift(ev.pointerId), true);          // (the lift counts wherever it happens)
    this.rels.push(() => { for (const id of [...fingers.keys()]) lift(id); });
    // a round button that holds some actions while a finger is on it  (cls 'act': one of the four that roll, above)
    const button = (label, acts, pos, size, modes, cls = '', wide = size) => {
      const e = el('div', 'tb ' + cls, label); let id = null; e.style.height = `calc(var(--u) * ${size})`; e.style.width = `calc(var(--u) * ${wide})`;
      for (const k in pos) e.style[k] = typeof pos[k] === 'string' ? pos[k] : k === 'left' ?`calc(env(safe-area-inset-left, 0px) + var(--u) * ${pos[k]})` : k === 'right' ? `calc(env(safe-area-inset-right, 0px) + var(--u) * ${pos[k]})` : k === 'bottom' ? `calc(env(safe-area-inset-bottom, 0px) + var(--u) * ${pos[k]})` : pos[k];
      if (cls === 'act') rollable(e, acts);
      else {
        const down = ev => { ev.preventDefault(); if (id !== null) up(null); id = ev.pointerId;          // (a lift that never came: the new touch takes over)
          const far = farFrom(e, ev); try { e.setPointerCapture(id); } catch {} e.classList.add('on'); this.buzz(far); for (const a of acts) Input.touchHold(a); };
        const up = ev => { if (ev && ev.pointerId !== id) return; if (id === null) return; id = null; e.classList.remove('on'); for (const a of acts) Input.touchRelease(a); };
        e.addEventListener('pointerdown', down); e.addEventListener('pointerup', up); e.addEventListener('pointercancel', up); e.addEventListener('lostpointercapture', up); addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true); this.rels.push(() => up(null));
      }
      root.appendChild(e); this.btns.push({ el: e, modes }); return e;
    };
    const big = (label, inMenu, acts, pos) => { button(label, acts, pos, 1.35, ALL, 'act'); Object.assign(this.btns[this.btns.length - 1], { label, inMenu }); };          // (in the menus they say what they do there)
    big('JUMP', 'OK', ['jump', 'confirm'], { right: 0.3, bottom: 1.5 });
    big('HIT', 'BACK', ['attack', 'back'], { right: 1.95, bottom: 0.4 });
    button('DASH', ['dash'], { right: 3.65, bottom: 1.55 }, 1.05, ['play'], 'act'); this.btns[this.btns.length - 1].needs = 'dash';
    button('ITEM', ['spell'], { right: 1.95, bottom: 2.95 }, 1.05, ['play'], 'act');
    button('‹', ['itemPrev'], { right: 3.2, bottom: 3.15 }, 0.62, ['play'], 'small');
    button('›', ['itemNext'], { right: 1.2, bottom: 3.15 }, 0.62, ['play'], 'small');
    // along the top, in the middle (the corners belong to the game's own bars and item box)
    const top = (at, w, label, acts, modes) => button(label, acts, { top: 'calc(env(safe-area-inset-top, 0px) + 6px)', left: `calc(50% + var(--u) * ${at})` }, 0.74, modes, 'small', w);          // (centred as a row: MAP 1.15 wide, MENU 1.45, the full-screen square 0.8, 0.15 between)
    top(-1.875, 1.15, 'MAP', ['map'], ['play']);
    top(-0.575, 1.45, 'MENU', ['pause', 'back', 'esc'], ALL).style.fontSize = 'calc(var(--u) * 0.34)';          // (four letters, so a smaller size than MAP's: the word has to fit inside the button)
    this.btns[this.btns.length - 1].notOnTitle = true;
    const de = document.documentElement, reqFs = de.requestFullscreen || de.webkitRequestFullscreen, exitFs = document.exitFullscreen || document.webkitExitFullscreen;
    if (reqFs && !isNative()) {                                                                                                        // (phones that have no full screen, such as the iPhone's Safari, get no button; nor does the Android app, which is full screen already)
      const fs = top(1.025, 0.8, '⛶', [], ALL); fs.classList.add('fs'); fs.addEventListener('pointerup', () => {
        try { if (document.fullscreenElement || document.webkitFullscreenElement) exitFs.call(document); else { const p = reqFs.call(de); if (p && p.then) p.then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {})).catch(() => {}); } } catch {}
      });
    }
    // the D-pad: one round pad, a thumb slides round it
    const pad = el('div', 'dpad'), arrows = { up: el('i', 'u'), down: el('i', 'd'), left: el('i', 'l'), right: el('i', 'r') };          // (drawn by the stylesheet above: see the note on i::before)
    pad.appendChild(el('b')); for (const k in arrows) pad.appendChild(arrows[k]); root.appendChild(pad); this.btns.push({ el: pad, modes: ALL });
    const ACTS = { left: ['left'], right: ['right'], up: ['up', 'interact'], down: ['down'] }, held = { left: false, right: false, up: false, down: false }; let pid = null;
    const lost = {};          // (when each direction was last let go: see WOBBLE_MS)
    const set = (d, sliding = false, x = 0, y = 0) => {          // (x, y: where the thumb is, -1..1 over the pad)
      let far = Infinity; const now = performance.now();
      for (const k in held) if (held[k] !== !!d[k]) {
        held[k] = !!d[k]; arrows[k].classList.toggle('on', held[k]); for (const a of ACTS[k]) held[k] ? Input.touchHold(a) : Input.touchRelease(a);
        if (!held[k]) lost[k] = now; else if (!sliding || !(now - lost[k] < WOBBLE_MS)) far = Math.min(far, Math.hypot(x - ARROW_AT[k][0], y - ARROW_AT[k][1]) / ARROW_REACH);
      }
      if (far < Infinity) this.buzz(far);          // (one buzz, even when the thumb lands on a corner and takes up two directions at once: as strong as for the nearer arrow)
    };
    const read = (ev, sliding) => { const r = pad.getBoundingClientRect(), dx = (ev.clientX - (r.left + r.width / 2)) / (r.width / 2), dy = (ev.clientY - (r.top + r.height / 2)) / (r.height / 2); set({ left: dx < -0.28, right: dx > 0.28, up: dy < -0.42, down: dy > 0.42 }, sliding, dx, dy); };
    pad.addEventListener('pointerdown', ev => { ev.preventDefault(); if (pid !== null) { pid = null; set({}); } pid = ev.pointerId;          // (a lift that never came: the new touch takes over)
       try { pad.setPointerCapture(pid); } catch {} read(ev, false); });
    pad.addEventListener('pointermove', ev => { if (ev.pointerId === pid) read(ev, true); });
    const end = ev => { if (ev && ev.pointerId !== pid) return; pid = null; set({}); };
    pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', end); pad.addEventListener('lostpointercapture', end); addEventListener('pointerup', end, true); addEventListener('pointercancel', end, true); this.rels.push(() => end(null));          // (the lift counts wherever it happens, not only over the pad)
  },
};
