// Loads sprite sheets / environment images, builds recolors, and draws frames.
// Sheets are horizontal strips of `n` equal cells.  Anchor (ax, ay) is a fraction of the cell;
// default is bottom-center (feet).  `face` = direction the original art faces (1 = right, -1 = left).
import { drawProcedural, ICON } from './procart.js';
import { ENCH } from './enchant.js';
import { addFace } from './talkface.js';
import { restyleHair } from './herohair.js';

export const SHEET = {};   // id -> { img, n, w, h, face, ax, ay }
export const IMG = {};     // environment images by name
export const PORTRAIT = { img: null, big: null, w: 48, h: 60, chars: [] };      // the pixelated portraits (see tools/pixelate-portraits.ps1): one atlas, a row per person, a column per expression

const ENV = [
  'cemetery_tileset', 'cemetery_sky', 'cemetery_mountains', 'cemetery_graveyard',
  'cemetery_statue', 'cemetery_stone-1', 'cemetery_stone-2', 'cemetery_stone-3', 'cemetery_stone-4',
  'cemetery_tree-1', 'cemetery_tree-2', 'cemetery_tree-3', 'cemetery_bush-large', 'cemetery_bush-small',
  'church_tileset', 'church_backgrounds', 'church_column',
  'gcastle_tileset', 'gcastle_background', 'oldcastle_tileset', 'oldcastle_background',
  // Mountain at Dusk parallax (ansimuz, CC0), Haunted Forest Trees (ETTiNGRiNDER, CC0), Gothicvania Swamp + Town (ansimuz, CC0), Castlevania-esque stone and bricks (Chloe Wolfe, CC-BY 4.0)
  'dusk_sky', 'dusk_far', 'dusk_mountains', 'dusk_trees', 'dusk_fore', 'forest_tree_1', 'forest_tree_2', 'forest_tree_3', 'forest_tree_4',
  'swamp_background', 'swamp_mid01', 'swamp_mid02', 'swamp_props', 'swamp_tileset', 'swamp_trees',
  // Anokolisa 'Final' (moonlit graveyard), The Sidescroller's Dungeon tiles (32px art)
  'moon_sky', 'moon_tombs', 'moon_foliage1', 'moon_foliage2', 'dg_pillar_1', 'dg_pillar_2', 'dg_pillar_3', 'dg_pillar_4', 'dg_arch', 'dg_door', 'dg_crates', 'dg_urn_1', 'dg_urn_2', 'dg_urn_3', 'dg_banner_1', 'dg_banner_2', 'dg_banner_3', 'dg_banner_4', 'dg_banner_5', 'dg_banner_6', 'dg_statue',
  'town_sky', 'town_mid', 'town_house_1', 'town_house_2', 'town_house_3', 'town_barrel', 'town_crates', 'town_crate', 'town_lamp', 'town_cart', 'town_well', 'town_sign', 'crypt_tilemap',
  'gy_ladder', 'gy_spade', 'gy_mound', 'gy_stone', 'gy_stone_old', 'gy_lily', 'gy_daisy', 'gy_rose', 'gy_posy', 'gy_wreath', 'gy_willow', 'gy_cypress', 'gy_bush', 'gy_hedge', 'gy_bush_fl', 'gy_tuft', 'gy_wf_purple', 'gy_wf_tall', 'gy_wf_blue', 'gy_wf_poppy', 'gy_wf_white', 'gy_rock', 'gy_of_white', 'gy_of_red', 'gy_of_lav', 'gy_fence_a', 'gy_fence_b', 'gy_fence_c', 'gy_angel', 'cdl_a', 'cdl_b', 'signpost', 'gy_st1', 'gy_st3', 'gy_st4', 'gy_st5', 'gy_st6', 'gy_st7', 'gy_st8', 'orloj', 'orloj_small', 'orloj_calendar', 'gear_a', 'gear_b', 'gear_c', 'gear_d', 'gear_e',          // gear_*: strips of the Animated Gears pack (heosphorus, itch.io), packed by tools/pack-gears.ps1
           // orloj: the Prague astronomical clock, pixelated by tools/pixelate-orloj.ps1
           // Graveyard 400 Assets (worldswithoutend): her gravestones and the flowers at their feet (trimmed and shrunk to game size by buildGraveyard)
  'ba_castle',          // Gothicvania Bridge Expansion Pack 1 (ansimuz, CC0): the castle prop the gate of Arx Noctis is built from (src/keepgate.js)
];

// per-sheet overrides.  face: which way the art faces.  ax/ay: anchor fractions.  dx/dy: pixel nudges.
const META = {
  ghost_idle: { face: -1, ay: 0.6 }, ghost_appear: { face: -1, ay: 0.9 }, ghost_vanish: { face: -1, ay: 0.7 }, ghost_shriek: { face: -1, ay: 0.6 },
  fireskull: { face: -1, ay: 0.55 },
  hound_idle: { face: -1 }, hound_walk: { face: -1 }, hound_run: { face: -1 }, hound_jump: { face: -1 },
  skeleton_walk: { face: -1 }, skeleton_rise: { face: -1 }, zombie_walk: { face: -1 }, zombie_rise: { face: -1 },
  wraith: { face: -1 }, wraith_halo: { face: -1 }, hellcat: { face: -1 },
  ghoul_burning: { face: -1 }, wizard_idle: { face: -1 }, wizard_cast: { face: -1 },
  beast_idle: { face: -1 }, beast_breath: { face: -1 }, beast_burn: { face: -1 },
  nightmare_idle: { face: -1 }, nightmare_gallop: { face: -1 },
  angel_idle: { ay: 0.6 }, angel_attack: { ay: 0.6 },
  demon_idle: { face: -1 }, demon_attack: { face: -1 }, demon_attack_nb: { face: -1 },
  fireball: { ay: 0.5 }, death_small: {}, death_big: {},
  // (Szadi's sickle fighter, reaper_*, is drawn facing RIGHT in every animation - the default - so it has no entry here; it was once marked as facing left, which made him run backwards)
};
// the Crimson Count (assets2D, Gothic Vampire Undead Horde: xxg_4_free): his feet are on row 130 of each 144px cell
Object.assign(META, { vampire_idle: { ay: 0.9 }, vampire_run: { ay: 0.9 }, vampire_atk: { ay: 0.9 }, vampire_jump: { ay: 0.9 }, vampire_hurt: { ay: 0.9 }, vampire_dead: { ay: 0.9 } });
// the Boiler Golem (Old Golem, Eddie's Workshop): 160x104 cells, faces LEFT, its feet are on row 101
Object.assign(META, Object.fromEntries(['idle', 'walk', 'attack', 'attack2', 'spit', 'hit', 'death'].map(n => ['golem_' + n, { face: -1, ay: 101 / 104 }])));
// Some Ars Notoria cells leave empty rows under the feet (the gnu 7-9, the archmage 7); `dy` pushes them down (those rows + 2: enemies are drawn 1px high, and the feet should dip 1px into the floor) so the creature stands ON the ground instead of hovering over it.
// (an entry here replaces the "Ars sheets face left" default, so each says face: -1 itself)
Object.assign(META, { ars_gnu_r0: { face: 1, dy: 11 }, ars_gnu_r1: { face: 1, dy: 11 }, ars_gnu_r2: { face: -1, dy: 10 }, ars_gnu_r3: { face: -1, dy: 9 }, ars_mage2_r0: { face: -1, dy: 9 }, ars_mage2_r1: { face: -1, dy: 9 } });
// the bronze-robed, silver-masked mage (mage 1) fills its whole 85x94 cell: the hem of the robe is the bottom row
Object.assign(META, { ars_mage1_r0: { face: -1, dy: 2 }, ars_mage1_r1: { face: -1, dy: 2 }, libr_r0: { face: -1, dy: 9 }, libr_r1: { face: -1, dy: 9 }, shade_r1: { face: -1, dy: 2 }, shade_r2: { face: -1, dy: 2 }, shade_r3: { face: -1, dy: 2 }, shade_r4: { face: -1, dy: 2 } });
// the Keeper (the cloaked vendor of CraftPix's "Free City Trader" set, cut and shrunk by tools/cut-trader.ps1: trader_idle / wave / arms / talk / nod, 42x54 cells): faces RIGHT, feet on the bottom row, so no entry is needed
// the Gothic Hero (Ansimuz): feet on the bottom row of each cell, faces right.  hero_attack's body sits a little left of the cell centre.
Object.assign(META, { hero_idle: { ax: 0.5 }, hero_run: { ax: 0.5 }, hero_attack: { ax: 0.47 }, hero_jump: { ay: 1 }, hero_jump_attack: {}, hero_crouch: {}, hero_hurt: {} });

// the Black Knight (Fellor's pack, cut by tools/cut-knight.ps1): 119x60 cells, faces right, his feet on the bottom row; he stands left of the cell's middle, the rest is room for his blade
export const KNIGHT_SHEETS = ['idle', 'run', 'draw', 'slash1', 'slash2', 'slash3', 'thrust', 'heavy', 'arc', 'sweep', 'art', 'roll', 'jump', 'parry', 'hurt', 'death', 'buff'].map(n => 'bk_' + n);
Object.assign(META, Object.fromEntries(KNIGHT_SHEETS.map(id => [id, { ax: 0.3697 }])));

// the Brazen Hierophant (LuizMelo's "Evil Wizard 2", CC0, cut by tools/cut-wizard.ps1): 170x156 cells, faces right, his feet on row 142 and the middle of him on column 51 (the rest is room for his smoke)
Object.assign(META, Object.fromEntries(['idle', 'run', 'jump', 'fall', 'swing', 'whirl', 'hit', 'death'].map(n => ['hiero_' + n, { ax: 51 / 170, ay: 143 / 156 }])));

// the swamp creature and the Ars Notoria battle sprites are drawn facing LEFT (the townsfolk face RIGHT - the Gothicvania Town demo flips them with scale.x = -1 to go left)
const FACES_LEFT = /^(ars_|swamp_thing)/;

// (one failed request - a server that is restarting, a network blip, a busy host - must not end a new game before it starts: each picture gets three tries, the later ones under a slightly different address so a cached failure is not served again)
const loadImg = (src, tries = 3) => new Promise((res, rej) => { const go = n => { const i = new Image(); i.onload = () => res(i); i.onerror = () => { if (n + 1 < tries) setTimeout(() => go(n + 1), 400 * (n + 1)); else rej(new Error('failed to load ' + src)); }; i.src = n ? src + (src.includes('?') ? '&' : '?') + 'retry=' + n : src; }; go(0); });

function canvasOf(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

export function addSheet(id, img, n, w, h, meta = {}) {
  SHEET[id] = { id, img, n, w, h, face: 1, ax: 0.5, ay: 1, dx: 0, dy: 0, ...meta };
  return SHEET[id];
}

export async function loadAll(progress = () => {}) {
  const manifest = await (await fetch('assets/sprites.json')).json();
  const ids = Object.keys(manifest);
  const total = ids.length + ENV.length + 1; let done = 0, cyberImg = null;
  await Promise.all([
    loadImg('assets/sprites/cybertooth_sheet.png').then(img => { cyberImg = img; progress(++done / total); }),
    ...ids.map(async id => {
      const m = manifest[id]; const img = await loadImg('assets/' + m.file);
      addSheet(id, img, m.n, m.w, m.h, META[id] || (FACES_LEFT.test(id) ? { face: -1 } : {}));
      progress(++done / total);
    }),
    ...ENV.map(async name => { IMG[name] = await loadImg(`assets/env/${name}.png`); progress(++done / total); }),
    ...['hiero_smoke', 'hiero_smoke_still'].map(name => loadImg(`assets/sprites/${name}.png`).then(img => { IMG[name] = img; }).catch(() => {})),          // (where the smoke on the Hierophant's staff lies, frame by frame: drawn by three.js - tools/split-wizard-smoke.mjs)
    loadImg('assets/portraits/pixel/portraits.png').then(img => { PORTRAIT.img = img; }).catch(() => {}),
    loadImg('assets/portraits/pixel/portraits_big.png').then(img => { PORTRAIT.big = img; }).catch(() => {}),          // (head and shoulders at twice the detail, for the Limner's Room)                                  // (without the atlas the portraits are just empty frames)
    fetch('assets/portraits/pixel/portraits.json').then(r => r.json()).then(j => { PORTRAIT.w = j.w; PORTRAIT.h = j.h; PORTRAIT.chars = j.chars.map(c => c.id); }).catch(() => {}),
    ...['stranger', 'lady'].map(id => loadImg(`assets/portraits/talk/${id}.png`).then(img => addFace(id, img)).catch(() => {})),          // (the faces beside their words: talkface.js; without them the boxes are plain)
  ]);
  buildCyberTooth(cyberImg);              // the skull-headed serpent: one big grid sliced into strips
  buildRecolors();
  liftFire();                             // the Black Knight's painted fire is taken out of his pictures (three.js burns it: see flameblade.js)
  liftSwipes();                           // the painted sword swipes are taken out of the hero's pictures (three.js draws them: see slash.js).  Before the twin, the white cloak and the enchantments, so none of them has one
  newHair();                              // the Stranger's hair, longer and shaggy, as in his portrait (herohair.js).  After the swipes are gone (they are the same creams), before the twin, the white cloak and the enchantments, so all of them have it
  buildEvil();                            // the mirror twin: the hero in silver and violet (hero_*_evil)
  buildWhiteCape();                       // the hero's baked red cape -> white (used while the White Cloak option is on)
  buildLady();                            // the ghost who walks behind him
  buildGraveyard();                       // her stones and flowers, trimmed and shrunk
  crownSwampTrees();                      // the swamp's great trees: a ragged crown in place of the flat block
  levelFeet(['ars_gnu_r0', 'ars_gnu_r1', 'ars_gnu_r2', 'ars_gnu_r3']);          // the Cinder Warden: every frame's feet on the ground line
  drawProcedural(addSheet, SHEET, IMG);   // custom pixel art: bat, icons, props
  buildEnchants();                        // enchanted sword variants (needs the hero sheets)
}

// ---------- "Cyber-tooth" by Emcee Flesher (OGA-BY 3.0 / CC0): the original is one big grid, sliced here into the strips the engine uses ----------
// head 48x48: 5 shimmer columns x 3 poses (0 jaw shut, 1 maw wide open, 2 fangs forward)  -> strip frame = pose * 5 + shimmer
// vertebra and tail 36x36: 16 rotations x 5 shimmer rows                                  -> strip frame = shimmer * 16 + rotation
// vertebra rotation r points its peg (the end that plugs into the part ahead) at angle PI + r*PI/8 (r=0 left, 4 up, 8 right, 12 down), claws underneath
// when r=0; tail rotation r points the tip away from the body at angle r*PI/8 (0 right, 4 down, 8 left, 12 up).
const CT = { bone: [1512, 1], frost: [1008, 5], ember: [504, 5] };   // variant -> [top of its block in the sheet, shimmer frames] (the bone one has no shimmer)
function buildCyberTooth(img) {
  const strip = (id, w, h, n, cell, meta) => {
    const c = canvasOf(w * n, h), g = c.getContext('2d');
    for (let i = 0; i < n; i++) { const [sx, sy] = cell(i); g.drawImage(img, sx, sy, w, h, i * w, 0, w, h); }
    addSheet(id, c, n, w, h, meta);
  };
  for (const [v, [y0, sh]] of Object.entries(CT)) {
    const segY = y0 + 144, tailY = segY + sh * 36, k = i => (i < sh ? i : 0);
    strip(`ct_${v}_head`, 48, 48, 15, i => [k(i % 5) * 48, y0 + Math.floor(i / 5) * 48], { face: -1, ay: 0.5 });
    strip(`ct_${v}_seg`, 36, 36, 80, i => [(i % 16) * 36, segY + k(Math.floor(i / 16)) * 36], { ay: 0.5 });
    strip(`ct_${v}_tail`, 36, 36, 80, i => [(i % 16) * 36, tailY + k(Math.floor(i / 16)) * 36], { ay: 0.5 });
  }
}

// ---------- recolor helpers ----------
function rgb2hsl(r, g, b) {
  r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, s = 0; const l = (mx + mn) / 2;
  if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; }
  return [h, s, l];
}
function hsl2rgb(h, s, l) {
  if (s === 0) { const v = Math.round(l * 255); return [v, v, v]; }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = t => { if (t < 0) t += 1; if (t > 1) t -= 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return [Math.round(f(h + 1 / 3) * 255), Math.round(f(h) * 255), Math.round(f(h - 1 / 3) * 255)];
}
// fn(h,s,l) -> [h,s,l]   (h in 0..1)
export function recolor(srcId, dstId, fn) {
  const s = SHEET[srcId]; const c = canvasOf(s.img.width, s.img.height); const g = c.getContext('2d');
  g.drawImage(s.img, 0, 0); const d = g.getImageData(0, 0, c.width, c.height); const p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    if (p[i + 3] < 8) continue;
    const [h, sa, l] = rgb2hsl(p[i], p[i + 1], p[i + 2]); const o = fn(h, sa, l, p[i], p[i + 1], p[i + 2]);
    const [r, gg, b] = hsl2rgb(((o[0] % 1) + 1) % 1, Math.min(1, Math.max(0, o[1])), Math.min(1, Math.max(0, o[2])));
    p[i] = r; p[i + 1] = gg; p[i + 2] = b;
  }
  g.putImageData(d, 0, 0);
  addSheet(dstId, c, s.n, s.w, s.h, { face: s.face, ax: s.ax, ay: s.ay, dx: s.dx, dy: s.dy, jump: s.jump });
}

// The ghost: the villager woman's idle frames washed to cold moonlight, translucent, and faded away from the waist down (see ghost.js).
function buildLady() {
  const s = SHEET['npc_woman_idle']; if (!s) return;
  const c = canvasOf(s.img.width, s.img.height), g = c.getContext('2d'); g.drawImage(s.img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
    const i = (y * c.width + x) * 4; if (p[i + 3] < 8) continue;
    const L = (0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2]) / 255, k = 0.55 + 0.6 * L, fade = y < s.h * 0.42 ? 1 : Math.max(0, 1 - (y - s.h * 0.42) / (s.h * 0.4));
    p[i] = Math.min(255, 175 * k + 45); p[i + 1] = Math.min(255, 205 * k + 35); p[i + 2] = Math.min(255, 255 * k); p[i + 3] = Math.round(p[i + 3] * fade * 0.92);
  }
  g.putImageData(d, 0, 0);
  addSheet('ghost_lady', c, s.n, s.w, s.h, { face: s.face, ax: s.ax, ay: s.ay, dx: s.dx, dy: s.dy });
}

// THE BLACK KNIGHT'S BLADE is painted in flat orange.  Those pixels are taken out of every frame and remembered (SHEET[id].fire[f] = [[x, y, how hot], ...]), and drawn back as fire by flameblade.js.
// (the oranges of the pack: red high, green well above blue.  Its white dust, its grey flashes and the red glow of his anger stay in the picture)
function liftFire() {
  for (const id of KNIGHT_SHEETS) {
    const s = SHEET[id]; if (!s) continue;
    const c = canvasOf(s.img.width, s.img.height), g = c.getContext('2d'); g.drawImage(s.img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height), p = d.data; s.fire = Array.from({ length: s.n }, () => []);
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
      const i = (y * c.width + x) * 4, R = p[i], G = p[i + 1], B = p[i + 2];
      if (p[i + 3] < 40 || R <= 190 || G <= B + 30 || R - B <= 80) continue;
      s.fire[Math.floor(x / s.w)].push([x % s.w, y, G > 170 ? 1 : G > 145 ? 0.55 : 0.2]); p[i + 3] = 0;
    }
    g.putImageData(d, 0, 0); s.img = c;
  }
}

// The great swamp trees were drawn to hang from the top of a screen: their canopy is a flat dark BLOCK with a straight top and straight sides.  In the two-floor rooms the camera sees over it, and it showed as a
// hard-edged rectangle behind the upper floor.  Cut the block into a ragged crown (clumps of leaves round a low dome; the trunks and the leaves hanging below are untouched) and light its new edge with the
// tree's own greens.
function crownSwampTrees() {
  const im = IMG.swamp_trees; if (!im || !im.width) return;
  const W0 = im.width, H0 = im.height, c = canvasOf(W0, H0), g = c.getContext('2d'); g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, W0, H0), p = d.data, hash = n => { const q = Math.sin(n * 127.1 + 311.7) * 43758.5453; return q - Math.floor(q); };
  const greens = []; for (let i = 0; i < p.length && greens.length < 400; i += 4) if (p[i + 3] > 220 && p[i + 1] > p[i] + 8 && p[i + 1] > p[i + 2] + 4) greens.push([p[i], p[i + 1], p[i + 2]]);
  if (!greens.length) greens.push([34, 62, 32]);
  const clumps = [[13, 54, 13], [W0 - 14, 54, 13]];
  for (let i = 0, x = 20; x < W0 - 16; i++, x += 19 + Math.floor(hash(i) * 8)) clumps.push([x, 24 + 24 * ((x - W0 / 2) / (W0 / 2)) ** 2 + (hash(i + 40) - 0.5) * 12, 13 + hash(i + 80) * 9]);
  const keep = (x, y) => y >= 60 || (y >= 44 && x >= 20 && x < W0 - 20) || clumps.some(([cx, cy, r]) => { const a = Math.atan2(y - cy, x - cx); return Math.hypot(x - cx, y - cy) < r + 2.2 * Math.sin(a * 7 + cx) + 1.4 * Math.sin(a * 13 + cy); });
  const cut = new Uint8Array(W0 * 60);          // (1 = taken away)
  for (let y = 0; y < 60; y++) for (let x = 0; x < W0; x++) if (p[(y * W0 + x) * 4 + 3] > 0 && !keep(x, y)) { p[(y * W0 + x) * 4 + 3] = 0; cut[y * W0 + x] = 1; }
  for (let y = 0; y < 64; y++) for (let x = 0; x < W0; x++) {          // leaves along the new edge: thick right at it, thinning into the dark
    const i = (y * W0 + x) * 4; if (p[i + 3] < 200) continue;
    let depth = 0; for (let k = 1; k <= 7 && !depth; k++) if (y - k < 0 ? false : cut[(y - k) * W0 + x]) depth = k;
    if (!depth) continue; const h = hash((x >> 1) * 3.1 + (y >> 1) * 57.7);
    if (h < 0.62 - depth * 0.08) { const col = greens[Math.floor(hash((x >> 1) + (y >> 1) * 91.3) * greens.length)], k = 1 - depth * 0.07; p[i] = col[0] * k; p[i + 1] = col[1] * k; p[i + 2] = col[2] * k; }
  }
  g.putImageData(d, 0, 0); IMG.swamp_trees = c;
}

// The Graveyard pack's pieces come on 128x128 canvases with the object small in the middle: cut each to its own outline and shrink it (smoothly) to its height in game pixels.
const GY_HEIGHT = { gy_ladder: 60, gy_spade: 38, gy_mound: 19, gy_stone: 32, gy_stone_old: 28, gy_lily: 14, gy_daisy: 9, gy_rose: 13, gy_posy: 8, gy_wreath: 14, gy_willow: 112, gy_cypress: 72, gy_bush: 24, gy_hedge: 19, gy_bush_fl: 19, gy_tuft: 12, gy_wf_purple: 17, gy_wf_tall: 19, gy_wf_blue: 13, gy_wf_poppy: 17, gy_wf_white: 9, gy_rock: 16, gy_of_white: 13, gy_of_red: 13, gy_of_lav: 12, gy_fence_a: 27, gy_fence_b: 27, gy_fence_c: 27, gy_angel: 46, gy_st1: 42, gy_st3: 54, gy_st4: 32, gy_st5: 28, gy_st6: 50, gy_st7: 38, gy_st8: 22 };          // (the statues: 1 hooded mourner, 2 angel [gy_angel, gilded], 3 knight, 4 kneeling mourner, 5 gargoyle, 6 robed woman, 7 seated mourner, 8 owl)
function buildGraveyard() {
  for (const [name, h] of Object.entries(GY_HEIGHT)) {
    const im = IMG[name]; if (!im) continue;
    const c = canvasOf(im.width, im.height), g = c.getContext('2d'); g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data; let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 24) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (x1 < 0) continue;
    const sw = x1 - x0 + 1, sh = y1 - y0 + 1, k = h / sh, o = canvasOf(Math.max(1, Math.round(sw * k)), h), og = o.getContext('2d');
    og.imageSmoothingEnabled = true; og.imageSmoothingQuality = 'high'; og.drawImage(c, x0, y0, sw, sh, 0, 0, o.width, o.height); IMG[name] = o;
    if (name === 'gy_angel') { const id = og.getImageData(0, 0, o.width, o.height), p = id.data; for (let i = 0; i < p.length; i += 4) { if (p[i + 3] < 8) continue; const L = (0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2]) / 255, k = 0.3 + 1.0 * L; p[i] = Math.min(255, 238 * k + 8); p[i + 1] = Math.min(255, 188 * k); p[i + 2] = Math.min(255, 82 * k); } og.putImageData(id, 0, 0); }          // (the mourning angel is gilded: the Orloj's golden angels)
  }
}

// Some sheets' frames do not all end at the same row (the Cinder Warden's attack frames are a pixel lower than his stance): for those, find each frame's lowest opaque pixel and store the nudge (s.fdy[f])
// that puts it exactly on the ground line, so a boss never sinks into the floor in one frame and floats in the next.  (drawSheet adds it.)
function levelFeet(ids) {
  for (const id of ids) {
    const s = SHEET[id]; if (!s) continue;
    const c = canvasOf(s.img.width, s.img.height), g = c.getContext('2d'); g.drawImage(s.img, 0, 0); s.fdy = [];
    for (let f = 0; f < s.n; f++) {
      const d = g.getImageData(f * s.w, 0, s.w, s.h).data; let bot = -1;
      for (let y = s.h - 1; y >= 0 && bot < 0; y--) for (let x = 0; x < s.w; x++) if (d[(y * s.w + x) * 4 + 3] > 100) { bot = y; break; }
      s.fdy.push(bot < 0 ? 0 : -1 - (Math.round(-s.h * (s.ay === undefined ? 1 : s.ay)) + (s.dy || 0) + bot));
    }
  }
}

function buildRecolors() {
  // bone-white skeleton (the original is brown-red like the zombie)
  recolor('skeleton_walk', 'skeleton_w', (h, s, l) => [0.11, s * 0.28, Math.min(0.95, l * 1.35 + 0.12)]);
  recolor('skeleton_rise', 'skeleton_rise_w', (h, s, l) => [0.11, s * 0.28, Math.min(0.95, l * 1.35 + 0.12)]);
  recolor('skeleton_walk', 'skeleton_g', (h, s, l) => [0.33, Math.min(0.6, s * 0.9 + 0.12), Math.min(0.9, l * 1.25 + 0.1)]);          // a green one (some of the disco's dancers)
  // sickly green zombie
  recolor('zombie_walk', 'zombie_g', (h, s, l) => [0.24, Math.min(0.55, s * 0.7), l * 0.92 + 0.03]);
  recolor('zombie_rise', 'zombie_rise_g', (h, s, l) => [0.24, Math.min(0.55, s * 0.7), l * 0.92 + 0.03]);
  // frost hound
  for (const k of ['idle', 'walk', 'run', 'jump']) recolor('hound_' + k, 'houndb_' + k, (h, s, l) => [h > 0.5 || h < 0.08 ? 0.58 : h, s * 0.9, l * 1.05]);
  // Baelphegaz RISEN: his hide gone a greyish purple; what burned brightest on him (eyes, flame) burns violet
  for (const k of ['idle', 'breath', 'burn']) recolor('beast_' + k, 'risen_' + k, (h, s, l) => (s > 0.7 && l > 0.55 && h < 0.18 ? [0.77, 0.9, Math.min(0.88, l * 1.04)] : [0.74, Math.min(0.26, s * 0.25 + 0.1), l * 0.92 + 0.07]));
  // pale-green specter variant of the ghost
  for (const k of ['idle', 'appear', 'vanish', 'shriek']) recolor('ghost_' + k, 'ghostg_' + k, (h, s, l) => [0.42, s * 0.9, l]);
  // blue "frozen" nightmare is the original; make a cursed-green wraith lantern ghost
  recolor('wraith', 'wraith_g', (h, s, l) => [0.45, s, l * 1.05]);
  // the Rime Shade: the (until now unused) shadow that rises out of the floor, turned cold blue; the Librarian: the Archmage's robes in ink and old gold
  for (const k of [1, 2, 3, 4]) recolor('ars_shadow_r' + k, 'shade_r' + k, (h, s, l) => [0.55, Math.min(1, s * 1.1 + 0.15), Math.min(0.9, l * 1.4 + 0.08)]);
  recolor('ars_mage2_r0', 'libr_r0', (h, s, l) => [0.09, Math.min(1, s * 1.1), Math.min(0.9, l * 1.2 + 0.04)]); recolor('ars_mage2_r1', 'libr_r1', (h, s, l) => [0.09, Math.min(1, s * 1.1), Math.min(0.9, l * 1.2 + 0.04)]);
}

// ---------- the Stranger's hair ----------
function newHair() {
  for (const id of HERO_SHEETS) {
    const s = SHEET[id]; if (!s) continue;
    const c = canvasOf(s.img.width, s.img.height), g = c.getContext('2d'); g.drawImage(s.img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height); restyleHair(d.data, c.width, s.w, s.h, s.n); g.putImageData(d, 0, 0); s.img = c;
  }
}

// ---------- the mirror twin, as <sheet>_evil ----------
// The same sheets as the hero (his baked cape and his new hair included) with every one of the 19 colours of his sprite swapped: the crimson cape goes deep violet, the gold armour cold steel,
// the pale skin, hair and sword-arcs ghostly silver.  The twin is drawn with these; its eyes burn red in the effects layer.
const EVIL = new Map([[0xed053e, [74, 20, 104]], [0x810936, [50, 12, 76]], [0x800735, [40, 10, 62]], [0x983e1d, [96, 48, 120]], [0x671915, [32, 16, 44]], [0x691a17, [32, 16, 44]], [0x130a1b, [8, 5, 14]],
  [0xbc6c17, [84, 92, 138]], [0xffcc61, [176, 184, 222]], [0xe1924d, [132, 126, 150]], [0xffd9b9, [226, 226, 244]], [0xffdbb9, [226, 226, 244]], [0xaf9785, [108, 106, 140]], [0xc69985, [128, 120, 156]],
  [0xffc98b, [196, 192, 214]], [0x573b60, [50, 28, 82]], [0x966495, [112, 76, 150]],
  [0xf4e7c4, [230, 230, 248]], [0xd7c49a, [188, 186, 214]], [0xa8906a, [134, 128, 162]], [0x705a40, [86, 76, 110]],          // (the four tones of his hair)
  [0xfafaff, [246, 246, 255]], [0xe2e2f0, [208, 208, 236]], [0xc4c4da, [158, 154, 190]], [0x9696b8, [112, 108, 148]], [0x606086, [76, 68, 112]], [0x221c34, [14, 10, 26]]]);          // (the six tones of his hood)
function buildEvil() {
  for (const id of HERO_SHEETS) {
    const s = SHEET[id]; if (!s) continue;
    const c = canvasOf(s.img.width, s.img.height), g = c.getContext('2d'); g.drawImage(s.img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
    for (let i = 0; i < p.length; i += 4) {
      if (p[i + 3] < 8) continue; const to = EVIL.get((p[i] << 16) | (p[i + 1] << 8) | p[i + 2]);
      if (to) { p[i] = to[0]; p[i + 1] = to[1]; p[i + 2] = to[2]; } else { p[i] *= 0.55; p[i + 1] *= 0.45; p[i + 2] *= 0.8; }
    }
    g.putImageData(d, 0, 0); addSheet(id + '_evil', c, s.n, s.w, s.h, { face: s.face, ax: s.ax, ay: s.ay, dx: s.dx, dy: s.dy });
  }
}

// ---------- the white cloak, as <sheet>_cw ----------
// The Gothic Hero's baked crimson cape has two parts: a mantle draped over his shoulder and chest (kept, recolored white) and the long train streaming out behind his back.
// The train is CLEARED: the cloak is a sheet of cloth simulated in cloak.js and drawn behind the sprite, hung from the two ends of his shoulder line.
// (<sheet>_cwm is a mask of the kept cape pixels, used to stain them.)
const HERO_SHEETS = ['hero_idle', 'hero_run', 'hero_jump', 'hero_attack', 'hero_jump_attack', 'hero_crouch', 'hero_crouch_slash', 'hero_hurt'];
const CAPE = new Map([[0xed053e, [246, 246, 252]], [0x810936, [180, 184, 212]], [0x800735, [150, 154, 190]], [0x983e1d, [206, 208, 228]]]);
function buildWhiteCape() {
  for (const id of HERO_SHEETS) {
    const s = SHEET[id]; if (!s) continue;
    const c = canvasOf(s.img.width, s.img.height), g = c.getContext('2d'); g.drawImage(s.img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height), p = d.data, mk = new Uint8ClampedArray(p.length);
    for (let f = 0; f < s.n; f++) for (let y = 0; y < s.h; y++) {
      let lo = -1, hi = -1;                                                        // the body on this row: every opaque pixel that is not cape
      for (let x = 0; x < s.w; x++) { const i = (y * c.width + f * s.w + x) * 4; if (p[i + 3] >= 8 && !CAPE.has((p[i] << 16) | (p[i + 1] << 8) | p[i + 2])) { if (lo < 0) lo = x; hi = x; } }
      for (let x = 0; x < s.w; x++) {
        const i = (y * c.width + f * s.w + x) * 4; if (p[i + 3] < 8) continue; const to = CAPE.get((p[i] << 16) | (p[i + 1] << 8) | p[i + 2]); if (!to) continue;
        if (lo < 0 || (s.face === 1 ? x < lo : x > hi)) { p[i + 3] = 0; continue; }          // behind his back: the train (cleared)
        p[i] = to[0]; p[i + 1] = to[1]; p[i + 2] = to[2]; mk[i] = mk[i + 1] = mk[i + 2] = mk[i + 3] = 255;     // over the body: the mantle (white)
      }
    }
    g.putImageData(d, 0, 0); const meta = { face: s.face, ax: s.ax, ay: s.ay, dx: s.dx, dy: s.dy }; addSheet(id + '_cw', c, s.n, s.w, s.h, meta);
    const mc = canvasOf(c.width, c.height); mc.getContext('2d').putImageData(new ImageData(mk, c.width, c.height), 0, 0); addSheet(id + '_cwm', mc, s.n, s.w, s.h, meta);     // cape pixels only: drawn tinted on top to stain the sprite's cloak
  }
}

// Per-frame silhouette of a sheet: for every pixel row, the leftmost / rightmost opaque column (-1 = empty row).  Used to let the cloak
// wrap around the sprite.  Computed once per sheet, on demand.
const EXT = new Map();
export function sheetExtents(id) {
  if (EXT.has(id)) return EXT.get(id);
  const s = SHEET[id]; if (!s) return null;
  const c = canvasOf(s.img.width, s.img.height), g = c.getContext('2d'); g.drawImage(s.img, 0, 0); const px = g.getImageData(0, 0, c.width, c.height).data;
  const lo = new Int16Array(s.n * s.h).fill(-1), hi = new Int16Array(s.n * s.h).fill(-1);          // every opaque pixel
  const blo = new Int16Array(s.n * s.h).fill(-1), bhi = new Int16Array(s.n * s.h).fill(-1);         // the BODY: everything except the (crimson) cape pixels
  for (let f = 0; f < s.n; f++) for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
    const i = (y * c.width + f * s.w + x) * 4; if (px[i + 3] <= 20) continue; const k = f * s.h + y;
    if (lo[k] < 0) lo[k] = x; hi[k] = x;
    if (!CAPE.has((px[i] << 16) | (px[i + 1] << 8) | px[i + 2])) { if (blo[k] < 0) blo[k] = x; bhi[k] = x; }
  }
  const ex = { lo, hi, blo, bhi }; EXT.set(id, ex); return ex;
}

// ---------- the painted sword swipes, lifted out of the hero's pictures ----------
// Three frames of the Gothic Hero have a big cream crescent painted over them (the motion of the blade): hero_attack 2, hero_jump_attack 4 and hero_crouch_slash 1.
// They are cut out here, and what was cut is remembered per frame (sheet.swipe[f]) so that slash.js can draw the swipe in three.js instead, in exactly the same place and shape.
// A crescent is a CONNECTED patch of the four cream tones of at least 50 pixels: the face and hair use the same tones, but their patches are at most 45.
const SWIPE_CREAM = new Set([0xffd9b9, 0xaf9785, 0xffdbb9, 0xc69985]), SWIPE_SHADE = new Set([0xaf9785, 0xc69985]);          // (the crouch sheet's creams differ by a hair from the others')
// the point the blade turns about, in cell pixels: the swipe sweeps round it from its tail (the larger angle) to its head (the smaller)
const SWIPE_PIVOT = { hero_attack: [62, 17], hero_jump_attack: [50, 22], hero_crouch_slash: [45, 8] };
function liftSwipes() {
  for (const [id, pivot] of Object.entries(SWIPE_PIVOT)) {
    const s = SHEET[id]; if (!s) continue;
    const c = canvasOf(s.img.width, s.img.height), g = c.getContext('2d'); g.drawImage(s.img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height), p = d.data; s.swipe = [];
    for (let f = 0; f < s.n; f++) {
      const at = (x, y) => (y * c.width + f * s.w + x) * 4, rgb = i => (p[i] << 16) | (p[i + 1] << 8) | p[i + 2], cream = (x, y) => { const i = at(x, y); return p[i + 3] >= 10 && SWIPE_CREAM.has(rgb(i)); };
      const seen = new Uint8Array(s.w * s.h), px = [];
      for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
        if (seen[y * s.w + x] || !cream(x, y)) continue;
        const stack = [[x, y]], comp = []; seen[y * s.w + x] = 1;
        while (stack.length) { const [a, b] = stack.pop(); comp.push([a, b]);
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = a + dx, ny = b + dy; if (nx >= 0 && ny >= 0 && nx < s.w && ny < s.h && !seen[ny * s.w + nx] && cream(nx, ny)) { seen[ny * s.w + nx] = 1; stack.push([nx, ny]); } } }
        if (comp.length >= 50) px.push(...comp);
      }
      if (!px.length) continue;
      const pts = px.map(([x, y]) => [x, y, SWIPE_SHADE.has(rgb(at(x, y))) ? 1 : 0]);
      let a0 = Infinity, a1 = -Infinity; for (const [x, y] of px) { const a = Math.atan2(y + 0.5 - pivot[1], x + 0.5 - pivot[0]); a0 = Math.min(a0, a); a1 = Math.max(a1, a); }
      s.swipe[f] = { px: pts, pivot, a0, a1 };
      for (const [x, y] of px) p[at(x, y) + 3] = 0;          // (cut out of the picture)
    }
    g.putImageData(d, 0, 0); s.img = c;
  }
}

// ---------- sword enchantments: recolored slash-arc sheets, and sample points to emit particles from ----------
// The Gothic Hero's sword swings leave a cream-coloured slash arc baked into the attack frames.  Face and hair use the same two cream tones,
// but those patches are small (<= 10px wide), so we take cream clusters wider than 12px as "arc" - those get recolored per enchantment and
// supply the particle emission points.  (Frames without an arc simply emit from the hip.)
const CREAM = new Set([0xffd9b9, 0xaf9785]);
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const thin = (list, n) => { if (list.length <= n) return list; const o = []; for (let i = 0; i < n; i++) o.push(list[Math.floor(i * list.length / n)]); return o; };

function buildEnchants() {
  const ARC_SHEETS = ['hero_attack', 'hero_jump_attack', 'hero_crouch_slash'];
  for (const id of [...ARC_SHEETS, ...ARC_SHEETS.map(i => i + '_cw')]) {
    const s = SHEET[id]; if (!s) continue;
    const src = canvasOf(s.img.width, s.img.height), sg = src.getContext('2d'); sg.drawImage(s.img, 0, 0); const data = sg.getImageData(0, 0, src.width, src.height).data;
    const arcMask = new Uint8Array(src.width * src.height), pts = [];
    for (let f = 0; f < s.n; f++) {
      const px = [], seen = new Uint8Array(s.w * s.h);
      const key = (x, y) => { if (x < 0 || y < 0 || x >= s.w || y >= s.h) return -1; const i = (y * src.width + f * s.w + x) * 4; return data[i + 3] < 10 ? -1 : (data[i] << 16) | (data[i + 1] << 8) | data[i + 2]; };
      for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
        if (seen[y * s.w + x] || !CREAM.has(key(x, y))) continue;
        const stack = [[x, y]], comp = []; let x0 = x, x1 = x; seen[y * s.w + x] = 1;
        while (stack.length) { const [a, b] = stack.pop(); comp.push([a, b]); x0 = Math.min(x0, a); x1 = Math.max(x1, a);
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = a + dx, ny = b + dy; if (nx >= 0 && ny >= 0 && nx < s.w && ny < s.h && !seen[ny * s.w + nx] && CREAM.has(key(nx, ny))) { seen[ny * s.w + nx] = 1; stack.push([nx, ny]); } } }
        if (x1 - x0 > 12) for (const p of comp) { px.push(p); arcMask[p[1] * src.width + f * s.w + p[0]] = 1; }
      }
      const sw = SHEET[id.replace(/_cw$/, '')].swipe; if (sw && sw[f]) for (const [x, y] of sw[f].px) px.push([x, y]);          // (the lifted swipe still gives its places to the enchantment's sparks and to the swing's wind)
      pts.push(thin(px, 56));
    }
    s.pts = pts;
    for (const type of Object.keys(ENCH)) {
      const pal = ENCH[type].pal, c = canvasOf(src.width, src.height), g = c.getContext('2d'); g.drawImage(s.img, 0, 0);
      const out = g.getImageData(0, 0, c.width, c.height), p = out.data;
      for (let i = 0; i < p.length; i += 4) {
        if (!arcMask[i >> 2] || p[i + 3] < 10) continue;
        const l = (p[i] + p[i + 1] + p[i + 2]) / 765, col = l < 0.45 ? mixc(pal.dark, pal.mid, l / 0.45) : mixc(pal.mid, pal.bright, l * l * 0.55);      // brightness -> dark/mid/bright ramp
        p[i] = col[0]; p[i + 1] = col[1]; p[i + 2] = col[2];
      }
      g.putImageData(out, 0, 0); addSheet(`${id}_${type}`, c, s.n, s.w, s.h, { face: s.face, ax: s.ax, ay: s.ay, dx: s.dx, dy: s.dy });
    }
  }
}

// ---------- drawing ----------
const flashCache = new Map();   // key -> canvas
export function silhouette(id, color = '#ffffff') {
  const key = id + '|' + color; let c = flashCache.get(key);
  if (!c) {
    const s = SHEET[id]; c = canvasOf(s.img.width, s.img.height); const g = c.getContext('2d');
    g.drawImage(s.img, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
    flashCache.set(key, c);
  }
  return c;
}

// A KEY in the colour of its lock: the pale key icon, multiplied by rgb (0-255 each), cached per colour.  Draws with its centre at (x,y).
const keyCache = new Map();
export function drawKey(ctx, rgb, x, y, scale = 1, alpha = 1) {
  const s = SHEET.icons; if (!s) return; const ki = ICON.indexOf('key'), id = rgb.join(','); let c = keyCache.get(id);
  if (!c) {
    c = canvasOf(s.w, s.h); const g = c.getContext('2d'); g.drawImage(s.img, ki * s.w, 0, s.w, s.h, 0, 0, s.w, s.h);
    g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgb(' + id + ')'; g.fillRect(0, 0, s.w, s.h);
    g.globalCompositeOperation = 'destination-in'; g.drawImage(s.img, ki * s.w, 0, s.w, s.h, 0, 0, s.w, s.h);
    keyCache.set(id, c);
  }
  ctx.save(); ctx.globalAlpha *= alpha; ctx.imageSmoothingEnabled = false; ctx.drawImage(c, Math.round(x - s.w * scale / 2), Math.round(y - s.h * scale / 2), s.w * scale, s.h * scale); ctx.restore();
}

// Draw frame `f` of sheet `id` so its anchor lands on (x,y).
// o: { dir (entity facing: 1/-1), scale, alpha, flash (true or css color), flipY, rot, dy, dx, tint }
export function drawSheet(ctx, id, f, x, y, o = {}) {
  const s = SHEET[id]; if (!s) return;
  f = ((Math.floor(f) % s.n) + s.n) % s.n;
  const dir = o.dir === undefined ? 1 : o.dir; const flip = dir !== s.face;
  const sc = o.scale || 1;
  const src = o.flash ? silhouette(id, o.flash === true ? '#ffffff' : o.flash) : s.img;
  ctx.save();
  if (o.alpha !== undefined) ctx.globalAlpha *= o.alpha;
  ctx.translate(Math.round(x + (o.dx || 0)), Math.round(y + (o.dy || 0)));
  if (o.rot) ctx.rotate(o.rot);
  ctx.scale((flip ? -1 : 1) * sc, (o.flipY ? -1 : 1) * sc);
  const ax = o.ax !== undefined ? o.ax : s.ax, ay = o.ay !== undefined ? o.ay : s.ay;
  ctx.drawImage(src, f * s.w, 0, s.w, s.h, Math.round(-s.w * ax) + s.dx * (flip ? -1 : 1), Math.round(-s.h * ay) + s.dy + (s.fdy ? s.fdy[f] : 0), s.w, s.h);
  ctx.restore();
}

// Draw a plain image (environment) with integer snapping
export function drawImg(ctx, img, sx, sy, sw, sh, dx, dy, flip = false) {
  if (!flip) { ctx.drawImage(img, sx, sy, sw, sh, Math.round(dx), Math.round(dy), sw, sh); return; }
  ctx.save(); ctx.translate(Math.round(dx) + sw, Math.round(dy)); ctx.scale(-1, 1); ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh); ctx.restore();
}

// A simple animation player. frames: array of frame indices (or count), fps
export class Anim {
  constructor(id, fps = 10, frames = null, loop = true) { this.id = id; this.fps = fps; this.loop = loop; this.frames = frames || Array.from({ length: SHEET[id].n }, (_, i) => i); this.t = 0; this.done = false; }
  reset() { this.t = 0; this.done = false; }
  update(dt = 1) {
    this.t += dt * this.fps / 60;
    if (!this.loop && this.t >= this.frames.length) { this.t = this.frames.length - 0.001; this.done = true; }
  }
  get frame() { return this.frames[Math.floor(this.t) % this.frames.length]; }
}
