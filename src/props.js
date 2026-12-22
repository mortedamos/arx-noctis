// World objects: pickups, breakable candles, save altar, lore tablets, chests, upgrades, ability relics.
import { KEYS } from './itemdata.js';
import { STORY, voiced } from './story.js';
import { text as dtext } from './dialogue.js';
import { Entity, moveX, moveY } from './entity.js';
import { drawSheet, drawKey, IMG, SHEET } from './assets.js';
import { ICON } from './procart.js';
import { Audio_ as A } from './audio.js';
import { COLORS } from './fx.js';
import { T, rand, randi, dist, overlap, TAU, choice } from './util.js';
import { ENCH, ENCH_TYPES, ENCH_BIAS, TUNE } from './enchant.js';
import { ITEMS, ITEM_ORDER, addItem, itemFull, randomItemId, takeVas, VAS_NAME, TINCT, TINCT_COUNT } from './itemdata.js';
import { letterTitle, markPage } from './letters.js';
import { drawDeco } from './decor.js';
import { candleArt, CANDLE_H } from './candleart.js';
import { bellArt, bellRope, PIVOT_Y, CLAPPER_Y, LEVER } from './bellart.js';

export const ABILITIES = {
  djump: { name: 'AETHER FEATHER', desc: 'PRESS JUMP AGAIN IN MIDAIR TO DOUBLE JUMP.', icon: 'feather', color: [0.6, 0.85, 1] },
  dash: { name: 'QUICKSILVER STEP', desc: 'PRESS SHIFT TO DASH. YOU CANNOT BE HURT WHILE YOU MOVE LIKE QUICKSILVER.', icon: 'boot', color: [0.75, 0.5, 1] },
  ember: { name: 'SULPHUR RUNE', desc: 'PRESS C TO HURL FIRE. IT BURNS WOODEN BARRICADES AND MELTS ICE. Q / V CHANGE WHAT C USES.', icon: 'ember', color: [1, 0.55, 0.2] },
  thunder: { name: 'VITRIOL RUNE', desc: 'PRESS C TO CALL LIGHTNING DOWN ON YOUR FOES. THE CORROSIVE BOLT SHATTERS CRYSTAL.', icon: 'thunder', color: [0.9, 0.95, 1] },
  dawn: { name: 'AZOTH', desc: 'THE LIGHT THAT WAKES THE SUN.', icon: 'orb', color: [1, 0.9, 0.5] },
};
export const UPGRADES = {
  silberzahn: { name: 'SILBERZAHN', desc: 'SILVERFANG. YOUR SWORD.', icon: 'atkup', color: [0.82, 0.9, 1] },          // (its id is the flag 'got_silberzahn': the Player reads it)
  hpup: { name: 'ELIXIR VITAE', desc: 'MAX HP UP', icon: 'hpup', color: [1, 0.3, 0.35] },
  mpup: { name: 'QUINTESSENCE', desc: 'MAX MP UP', icon: 'mpup', color: [0.4, 0.7, 1] },
  atkup: { name: 'SAL MARTIS', desc: 'SWORD POWER UP', icon: 'atkup', color: [1, 0.85, 0.4] },
  mantle: { name: 'SALAMANDER MANTLE', desc: 'FIRE HURTS HALF AS MUCH, AND SOOT NEVER STAINS YOUR CLOAK', icon: 'mantle', color: [1, 0.55, 0.25] },
  lantern: { name: 'IGNIS VAPOUR LANTERN', desc: 'A PALE BLUE WISP, WARM AS A VOICE YOU KNEW. IT FOLLOWS YOU, LIGHTS THE DARK, CLEARS THE FOG AND DRAWS LOOT TO YOU', icon: 'lantern', color: [0.5, 0.72, 1] },
  shard: { name: 'LACUNA SHARD', desc: 'YOUR SWORD KNOCKS ARROWS, BONES AND ORBS ASIDE, HARMLESSLY', icon: 'shard', color: [0.8, 0.88, 1] },
  signet: { name: 'REVERBERATION SIGNET', desc: 'EVERY BLOW RETURNS. WHAT THE LACUNA SHARD TURNS ASIDE NOW WOUNDS WHATEVER IT STRIKES, SAVE THE MASTERS OF THE CASTLE', icon: 'signet', color: [0.85, 0.72, 1] },          // (the Black Knight's: its id is the flag 'got_signet')
  ignis: { name: 'IGNIS GEHENNAE', desc: 'THE FIRE OF THE PIT, FED TO THE ATHANOR. YOUR MANA RETURNS OF ITSELF TWICE AS FAST.', icon: 'ignis', color: [1, 0.28, 0.16] },          // (its id is the chest's; the flag is 'got_ignis')
  whitecrystal: { name: 'THE WHITE CRYSTAL', desc: 'A THIRD POWER BESIDE SULPHUR AND VITRIOL. IT COSTS 56 MANA AND HEALS YOU AS A PANACEA WOULD. Q / V CHANGE WHAT C USES.', icon: 'whitecrystal', color: [0.9, 0.95, 1] },          // (bought from the Keeper under Prague, and only once twenty Panacea have been used: the flag is 'got_whitecrystal')
  brimstone: { name: 'BRIMSTONE', desc: 'WHAT YOUR SULPHUR FIRE STRIKES CATCHES, AND BURNS A WHILE, AS FROM A TORCH.', icon: 'brimstone', color: [1, 0.86, 0.2] },          // (its id is the chest's; the flag is 'got_brimstone')
  athanor: { name: 'ATHANOR', desc: "THE ALCHEMIST'S SLOW FURNACE, WHICH NEVER GOES OUT. VERY SLOWLY, YOUR MANA RETURNS OF ITSELF.", icon: 'athanor', color: [0.45, 0.72, 1] },          // (its id is the flag 'got_athanor': the game loop reads it)
  spring: { name: 'PERPETUUM', desc: 'A SPRING THAT NEVER RUNS DOWN: YOUR DASH RECHARGES TWICE AS FAST', icon: 'spring', color: [1, 0.8, 0.4] },
  alembic: { name: 'ALEMBIC STRIKE', desc: 'IN THE AIR, HOLD DOWN AND ATTACK TO STRIKE BENEATH YOU', icon: 'alembic', color: [0.55, 0.95, 0.7] },
  astrolabe: { name: 'ASTROLABE', desc: "THE ORLOJ'S LITTLE SISTER. YOUR MAP NOW MARKS WHAT YOU HAVE LEFT BEHIND: TREASURE NOT TAKEN, AND THE ROOMS BESIDE THE ONES YOU KNOW.", icon: 'astrolabe', color: [1, 0.85, 0.45] },          // (its id is the flag 'got_astrolabe': the map reads it)
  goldkey: { name: 'KEY OF GOLD', desc: 'THE LAST KEY: IT OPENS THE DOOR OF THE SHADOW THRONE.', icon: 'key', color: KEYS.find(k => k.id === 'key_gold').rgb.map(v => v / 255) },          // (the Librarian's: its id is the flag 'has_key_gold'; the colour is its lock's)
  tinkey: { name: 'KEY OF TIN', desc: 'IT OPENS THE HIGH DOOR IN SMOULDERING LANE, WHICH LEADS UP THE ORLOJ TOWER.', icon: 'key', color: KEYS.find(k => k.id === 'key_crypt').rgb.map(v => v / 255) },          // (the Crimson Count's: its id is the flag 'has_key_crypt')
  frostkey: { name: 'KEY OF ANTIMONY', desc: 'IT OPENS THE LIBRARY OF AGES, DEEP IN ARX NOCTIS.', icon: 'key', color: KEYS.find(k => k.id === 'key_frost').rgb.map(v => v / 255) },          // (the Rimewyrm's: its id is the flag 'has_key_frost')
  ouroboros: { name: 'OUROBOROS', desc: 'THE SERPENT THAT EATS ITS OWN TAIL. DASH IN THE AIR AND A JUMP IS GIVEN BACK TO YOU, AND A DOUBLE JUMP, AND ANOTHER DASH: FOR AS LONG AS YOU CARE TO KEEP GOING.', icon: 'ouroboros', color: [0.55, 0.9, 0.5] },          // (its id is the flag 'got_crampons': the Player reads it)
  seal: { name: 'TEMPORAL SEAL', desc: '', icon: 'seal', color: [0.82, 0.62, 1] },          // (the puzzle rooms' prize; each adds to how long a sword enchantment lasts - enchant.js.  No line under its name: the timer on screen shows what it does)
  hoard: { name: 'A HOARD', desc: 'SOMEONE HID THIS AWAY LONG AGO: GOLD, A GREAT DEAL OF IT.', icon: 'coin', color: [1, 0.85, 0.3] },
  shoes: { name: 'SHOES OF HERMES', desc: 'MOVE 10% FASTER', icon: 'shoes', color: [1, 0.45, 0.95] },          // (its id is the flag 'got_shoes': the Player reads it)
  tinctura: { name: 'TINCTURA EXALTATIONIS', desc: '', icon: 'tinctura', color: [1, 0.66, 0.28], soft: true },          // (thrown items hit 3% harder for each: itemdata.js.  Its words say how much they now add up to: see collect)
  // VAS MULTIPLICATIONIS, one kind for each thing it can hold more of (itemdata.js VAS)
  ...Object.fromEntries(ITEM_ORDER.map(id => ['vas_' + id, { name: 'VAS MULTIPLICATIONIS', desc: '', icon: 'vas_' + id, color: [0.56, 0.36, 0.86], vas: id, soft: true }])),
};
export const iconFrame = name => ICON.indexOf(name);
const pageUpgrade = n => ({ name: 'A PAGE: ' + letterTitle(n), desc: 'A LETTER, FOLDED SMALL. IT IS KEPT IN LETTERS, IN THE PAUSE MENU.', icon: 'scroll', color: [0.95, 0.9, 0.75] });
// a key picked up from a chest, a ledge or the top of a tower (its id, with or without the chest's '_u', names it - see KEYS)
const keyBase = id => String(id).replace(/_u$/, '');
function keyUpgrade(id) { const K = KEYS.find(k => k.id === keyBase(id)); return { name: K ? K.name : 'IRON KEY', desc: 'OPENS A LOCKED DOOR', icon: 'key', color: K ? K.rgb.map(v => v / 255) : [1, 0.85, 0.4] }; }

// ------------------------------------------------------------------------------------------------ pickups
export class Pickup extends Entity {
  constructor(kind, x, y, vx = rand(-1, 1), vy = -2.8) {
    super(x, y, 10, 10); this.kind = kind; this.vx = vx; this.vy = vy; this.life = kind.startsWith('e_') ? 1500 : 720; this.magnet = false;      // enchant gems linger 25s
    this.ench = kind.startsWith('e_') ? ENCH[kind.slice(2)] : null;
    this.item = kind.startsWith('it_') ? kind.slice(3) : null; this.qty = this.item ? ITEMS[this.item].pack : 0; this.flagId = null; this.fullT = 0;      // carried-item pickups (dagger, torch, ...)
  }
  update(g) {
    this.t++; const p = g.player, room = g.room;
    const pc = { x: p.x, y: p.y - 16 }, d = dist(this.x, this.y - 5, pc.x, pc.y);
    const lamp = g.hasWisp(), reach = lamp ? 96 : 44;          // (the Marshlight Lantern's wisp draws loot from much further)
    if (this.item && g.save && itemFull(g.save, this.item)) { this.magnet = false; this.touched = false; }          // (an item you are already full of is not drawn to you, by the wisp or otherwise: it waits until you have room)
    if (this.blocked && d > 64) { this.blocked = false; this.touched = false; }          // (a pickup you are already full of is left alone until you walk away from it and come back)
    if (this.t > 24 && !p.dead && !this.blocked && !(this.item && g.save && itemFull(g.save, this.item)) && (lamp ? (this.touched || d < 20) : d < reach)) this.magnet = true;          // (with the lantern, the wisp must first fly out and TOUCH the loot - see Player.stepLantern; then it comes)
    if (this.touchT > 0) { this.touchT--; g.fx.glow(this.x, this.y - 6, 18 + this.touchT, [0.55, 0.78, 1], 0.5 * this.touchT / 14); }
    if (this.magnet) { const a = Math.atan2(pc.y - (this.y - 5), pc.x - this.x), sp = Math.min(4.5, 2 + this.t * 0.01 + (reach - Math.min(d, reach)) * 0.05); this.vx = Math.cos(a) * sp; this.vy = Math.sin(a) * sp; this.x += this.vx; this.y += this.vy; }
    else { this.vy = Math.min(this.vy + 0.14, 4); this.vx *= 0.97; moveX(this, room); const vy0 = this.vy; moveY(this, room); if (this.onGround && Math.abs(vy0) > 1) { this.vy = -vy0 * 0.35; this.onGround = false; } }
    if (--this.life <= 0) this.dead = true;
    if (d < 11 && !p.dead && !this.blocked) this.collect(g, p);
    const col = this.ench ? this.ench.rgb : (this.item ? [0.85, 0.9, 1] : { heart: [1, 0.3, 0.35], potion: [1, 0.3, 0.35], mana: [0.4, 0.7, 1], coin: [1, 0.85, 0.3], gem: [0.4, 0.95, 1] }[this.kind]);
    if (col) g.fx.glow(this.x, this.y - 6, this.ench ? 14 : 11, col, this.ench ? 0.14 : 0.2);          // (a sword gem's aura is behind it: see draw)
    if (this.ench) { g.fx.light(this.x, this.y - 6, 46, 0.6); if (this.t % 6 === 0) g.fx.emit({ x: this.x + rand(-6, 6), y: this.y - 6 + rand(-6, 6), vx: 0, vy: -rand(0.2, 0.6), life: 30, s0: 5, s1: 1, c0: col, a0: 1, a1: 0, kind: 6 }); }
  }
  collect(g, p) {
    const S = g.save;
    if (this.item) {         // a carried item: stack it (up to the item's maximum) - if you're full it stays where it is
      const it = ITEMS[this.item], add = addItem(S, this.item, this.qty);
      if (add <= 0) { this.blocked = true; this.magnet = false; this.touched = false; this.vx = 0; g.popup(p.x, p.y - 42, it.short + ' FULL', '#cfc2a0'); A.sfx('back'); return; }          // (said once: it stays where it is and is not pulled again until the hero has moved away)
      this.dead = true; if (this.flagId) S.flags[this.flagId] = true; A.sfx('pickup'); g.popup(p.x, p.y - 40, '+' + add + ' ' + it.short, '#e8dcc0'); g.fx.sparks(this.x, this.y - 6, 6, [[1, 1, 1], [0.7, 0.8, 1]], 1.8);
      if (!p.sel) p.sel = this.item; return;
    }
    this.dead = true;
    if (this.ench) { p.setEnchant(this.kind.slice(2)); return; }
    switch (this.kind) {
      case 'heart': p.heal(10); A.sfx('pickup'); break;
      case 'potion': p.heal(45); A.sfx('heal'); g.fx.ring(p.x, p.y - 16, 22, [0.5, 1, 0.6], 18); break;
      case 'mana': p.gainMp(18); A.sfx('mana'); g.popup(p.x, p.y - 40, '+MP', '#6aa8ff'); break;
      case 'coin': S.gold += 15; A.sfx('coin'); break;
      case 'gem': S.gold += 50; p.gainXp(10); A.sfx('coin'); g.popup(p.x, p.y - 40, '+50', '#7ff'); break;
    }
    g.fx.sparks(this.x, this.y - 6, 5, COLORS.gold, 1.6);
  }
  draw(ctx, cx, cy) {
    if (this.life < 150 && Math.floor(this.life / 5) % 2) return;
    const bob = this.magnet ? 0 : Math.sin(this.t * 0.1) * 1;
    if (this.ench) aura(ctx, this.x - cx, this.y - 6 - cy + bob, this.ench.rgb, 18, 0.55);
    if (this.kind === 'gem') { drawSheet(ctx, 'szadi_gem', Math.floor(this.t / 6) % 5, this.x - cx, this.y - 6 - cy + bob, { ay: 0.5, scale: 1.8 }); return; }       // Szadi's sparkling diamond
    drawSheet(ctx, 'icons', iconFrame(this.item ? ITEMS[this.item].icon : this.ench ? this.kind : { heart: 'heart', potion: 'potion', mana: 'mana', coin: 'coin', gem: 'gem' }[this.kind]), this.x - cx, this.y - 6 - cy + bob, { ay: 0.5, scale: this.ench ? 1.35 : this.item ? 1.15 : 1 });
  }
}

// Sometimes an enemy leaves a sword-enchantment gem.  Elite enemies drop more often; a "pity" bonus grows with every kill
// that drops nothing, so gems arrive about every 13 kills on average.  Bosses always drop one.
export function rollEnchantDrop(g, e, guaranteed = false) {
  g.enchPity = (g.enchPity || 0) + 1;
  const base = (e.xp || 0) >= 14 ? TUNE.dropElite : TUNE.dropBase, chance = guaranteed ? 1 : base + Math.min(TUNE.dropPityMax, g.enchPity * TUNE.dropPity);
  if (Math.random() >= chance) return false;
  g.enchPity = 0; const bias = ENCH_BIAS[e.name], type = bias && Math.random() < 0.55 ? bias : choice(ENCH_TYPES);
  g.pickups.push(new Pickup('e_' + type, e.x, e.cy - 8, rand(-0.6, 0.6), -3.4)); return true;
}

export function dropItem(g, kind, x, y) {
  if (!kind) return;
  if (kind === 'coin') { for (let i = 0; i < 2; i++) g.pickups.push(new Pickup('coin', x, y, rand(-1.4, 1.4), -rand(2, 3.4))); return; }
  g.pickups.push(new Pickup(kind, x, y));
}
// HEARTS ARE RARER by a quarter than the castle was laid out for: a pot or statue that was to hold one gives coins instead one time in four (settled as it is made, so its glow is true to what is in it)
const rarer = kind => (kind === 'heart' && Math.random() < 0.25 ? 'coin' : kind);
export function randomDrop(g, x, y, bonus = 0) {
  const r = Math.random();
  // a little over one kill in four leaves something (it used to be six in ten), and a coin drop is two coins worth 15 each (it was three worth 10).  A heart, the health restore: 3 in 100 (it was 4, and 8 before that).
  // An item (a thrown weapon, salt, a Panacea): 1 in 20 (it was 1 in 40)
  if (r < 0.03 + bonus) dropItem(g, 'heart', x, y); else if (r < 0.09 + bonus) dropItem(g, 'mana', x, y); else if (r < 0.21 + bonus) dropItem(g, 'coin', x, y); else if (r < 0.225 + bonus) dropItem(g, 'gem', x, y);
  else if (r < 0.275 + bonus) dropItem(g, 'it_' + randomItemId(), x, y);      // now and then a thrown weapon / bandage
}

// ------------------------------------------------------------------------------------------------ statue (breakable: 2-3 hits, but pays out 2-3 times what a candle does - and turns up about 2.5x less often)
const STATUE_SC = 0.72;
// a statue's glow: its own silhouette filled with the glow colour (made once per colour), drawn a little larger behind it so it reads as a glowing rim
const HALO = {};
function haloOf(im, rgb) { const k = rgb.join(','); if (!HALO[k]) { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = 'rgb(' + k + ')'; g.fillRect(0, 0, c.width, c.height); HALO[k] = c; } return HALO[k]; }

export class Statue {
  constructor(x, y, o = {}) { this.x = x; this.y = y; this.drop = rarer(o.drop); this.id = o.id; this.dead = false; this.maxHp = this.hp = Math.random() < 0.5 ? 2 : 3; this.shake = 0; this.lastAtk = -1; this.t = 0; }
  get box() { const im = IMG.cemetery_statue, w = Math.round(im.width * STATUE_SC * 0.6), h = Math.round(im.height * STATUE_SC); return { x: this.x - w / 2, y: this.y - h, w, h }; }
  hit(g, dmg, from) {
    if (this.dead || this.lastAtk === g.player.atkId) return false; this.lastAtk = g.player.atkId;     // one chip per swing
    const b = this.box, cx = this.x, cy = b.y + b.h * 0.55, stone = [[0.78, 0.78, 0.86], [0.42, 0.42, 0.52]]; this.hp--; this.shake = 8;
    if (this.hp > 0) { A.sfx('block'); g.fx.sparks(cx, cy, 8, stone, 2.4, { gy: 0.15 }); g.fx.burst(cx, cy, 5, stone, { speed: 1.2, s0: 8 }); g.shake(1.5, 4); return true; }
    this.dead = true; A.sfx('break'); g.shake(3, 10); g.fx.burst(cx, cy, 16, stone, { speed: 2.2, s0: 14 }); g.fx.sparks(cx, cy, 14, stone, 3, { gy: 0.2 }); g.fx.souls(cx, cy, 4, COLORS.warm);
    dropItem(g, this.drop || 'coin', cx, cy);                                                           // the assigned treasure, then 1-2 more things from inside
    for (let i = 0, extra = this.maxHp === 3 ? 1 : (Math.random() < 0.4 ? 1 : 0); i < extra; i++) dropItem(g, Math.random() < 0.12 ? 'gem' : Math.random() < 0.3 ? 'it_' + randomItemId() : rarer(choice(['coin', 'coin', 'heart', 'mana', 'potion'])), cx + rand(-9, 9), cy);
    return true;
  }
  // A statue has treasure inside, so it glows a little: a soft aura that slowly breathes (gold - or rose / blue when it holds a heart / mana), and now and then a twinkle drifts up off it.
  glowColor() { const d = this.drop || ''; return d === 'heart' ? [255, 130, 150] : d === 'mana' ? [130, 170, 255] : [255, 214, 120]; }
  update(g) {
    this.t++; if (this.shake > 0) this.shake--;
    breakSparkle(g, this.t, this.box, this.glowColor()); breakSparkle(g, this.t + 3, this.box, this.glowColor());          // (a statue holds treasure: twice the sparks)
  }
  draw(ctx, cx, cy) {
    const im = IMG.cemetery_statue, w = Math.round(im.width * STATUE_SC), h = Math.round(im.height * STATUE_SC), sx = this.shake ? Math.round(Math.sin(this.t * 2.4) * 1.5) : 0;
    ctx.drawImage(im, Math.round(this.x - cx - w / 2 + sx), Math.round(this.y - cy - h), w, h);
    if (this.hp < this.maxHp) {       // cracks, one more per hit taken
      ctx.save(); ctx.strokeStyle = 'rgba(12,8,22,0.85)'; ctx.lineWidth = 1; const x0 = Math.round(this.x - cx + sx), y0 = Math.round(this.y - cy - h);
      const lines = [[[-4, 0.30], [-1, 0.38], [-5, 0.5], [-2, 0.6]], [[5, 0.25], [2, 0.36], [6, 0.47], [3, 0.58]]];
      for (let k = 0; k < this.maxHp - this.hp; k++) { ctx.beginPath(); lines[k % 2].forEach(([dx, fy], i) => { const X = x0 + dx, Y = y0 + h * fy; if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); }); ctx.stroke(); }
      ctx.restore();
    }
  }
}

// ------------------------------------------------------------------------------------------------ barrel / crate (Gothicvania Town art): one hit, one small treat
// Anything breakable gives off little drifting sparks in the colour of what is inside (real particles in the effects layer - no painted glow): big enough to be seen, and a few every second
function breakSparkle(g, t, b, rgb) {
  if (!g || t % 7 || Math.random() > 0.34 || b.x + b.w < g.camera.x - 20 || b.x > g.camera.x + 400) return;
  if (g.room && g.room.id === 'vt' && !g.save.flags.sword_light) return;          // (in the Cart Road nothing sparkles until the light from his sword has shown him what it means: scenes.js SwordLightScene)
  const k = rgb.map(v => v / 255);
  g.fx.emit({ x: b.x + rand(0, b.w), y: b.y + rand(b.h * 0.1, b.h * 0.95), vx: rand(-0.1, 0.1), vy: -rand(0.15, 0.42), life: rand(60, 110), s0: rand(7, 10.5), s1: 2, c0: k, c1: [1, 1, 0.92], a0: 1, a1: 0, kind: 6 });
  if (Math.random() < 0.5) g.fx.emit({ x: b.x + rand(0, b.w), y: b.y + rand(b.h * 0.3, b.h), vx: rand(-0.06, 0.06), vy: -rand(0.08, 0.25), life: rand(40, 80), s0: rand(4, 6), s1: 1.5, c0: [1, 1, 0.95], c1: k, a0: 1, a1: 0, kind: 6 });
}
export class Barrel {
  constructor(x, y, o = {}) { this.x = x; this.y = y; this.drop = rarer(o.drop); this.dead = false; this.t = 0; this.crate = Math.abs(Math.floor(x / 16)) % 3 === 0; this.broken = 0; }
  get box() { return this.crate ? { x: this.x - 11, y: this.y - 20, w: 22, h: 20 } : { x: this.x - 9, y: this.y - 24, w: 18, h: 24 }; }
  hit(g) {
    if (this.dead || this.broken) return false; this.broken = 1; const wood = [[0.62, 0.42, 0.22], [0.3, 0.18, 0.08]]; A.sfx('break'); g.shake(1, 4);
    g.fx.burst(this.x, this.y - 11, 10, wood, { speed: 1.7, s0: 8 }); g.fx.sparks(this.x, this.y - 11, 9, wood, 2.6, { gy: 0.22 }); if (Math.random() < 0.7) dropItem(g, this.drop || rarer(choice(['coin', 'coin', 'heart', 'mana', 'coin'])), this.x, this.y - 12); return true;       // (three in ten are empty)
  }
  update(g) { this.t++; if (this.broken && ++this.broken > 80) this.dead = true; if (!this.broken) { const d = this.drop || ''; breakSparkle(g, this.t, this.box, d === 'heart' ? [255, 130, 150] : d === 'mana' ? [130, 170, 255] : [255, 214, 120]); } }
  draw(ctx, cx, cy) {
    const im = IMG[this.crate ? 'town_crate' : 'town_barrel'], sc = this.crate ? 0.6 : 0.82, w = Math.round(im.width * sc), h = Math.round(im.height * sc), X = Math.round(this.x - cx - w / 2), Y = Math.round(this.y - cy - h);
    if (!this.broken) { ctx.drawImage(im, X, Y, w, h); return; }
    ctx.save(); ctx.globalAlpha = this.broken > 50 ? Math.max(0, 1 - (this.broken - 50) / 30) : 1;                   // what is left: the bottom third of it, splintered
    const keep = Math.round(im.height * 0.34), kh = Math.round(h * 0.34); ctx.drawImage(im, 0, im.height - keep, im.width, keep, X, Y + h - kh, w, kh); ctx.restore();
  }
}

// ------------------------------------------------------------------------------------------------ THE BOOKCASE WITH A DOOR BEHIND IT (a secret: nothing marks it)
// It is drawn exactly as the other bookcases are: no sparkle, no glow, no words.  A blow shakes books out of it; the third brings it down, and the door that was behind it is there for good (flag o.id: see levelgen's hiddenDoor).
const BOOK_COLS = ['#7a1e2a', '#2c4a6e', '#3c6a40', '#8a6a2a', '#5a2c6c', '#a8884a'];
export class SecretCase {
  constructor(x, y, o = {}) { this.x = x; this.y = y; this.id = o.id; this.hp = 3; this.cool = 0; this.shake = 0; this.broken = 0; this.dead = false; this.books = []; }
  get box() { return { x: this.x - 15, y: this.y - 46, w: 30, h: 46 }; }
  spill(n) { for (let i = 0; i < n; i++) this.books.push({ x: this.x + rand(-12, 12), y: this.y - rand(8, 42), vx: rand(-0.9, 0.9), vy: -rand(0, 1.2), c: choice(BOOK_COLS), flat: false }); }
  hit(g) {
    if (this.dead || this.broken || this.cool > 0) return false; this.cool = 14; this.shake = 12;          // (one blow, one count: a swing is "active" for several steps)
    const wood = [[0.55, 0.36, 0.2], [0.24, 0.14, 0.07]]; g.fx.sparks(this.x, this.y - 24, 7, wood, 2.4, { gy: 0.2 });
    if (--this.hp > 0) { A.sfx('crumble'); g.shake(1, 5); this.spill(3); return true; }
    this.broken = 1; g.save.flags[this.id] = true; A.sfx('break'); A.sfx('crumble'); g.shake(2.5, 14); this.spill(14);
    g.fx.burst(this.x, this.y - 22, 16, wood, { speed: 2, s0: 9, gy: 0.04 }); g.fx.burst(this.x, this.y - 6, 10, [[0.5, 0.45, 0.4], [0.3, 0.28, 0.26]], { speed: 1.2, s0: 11 }); return true;
  }
  update() {
    if (this.cool > 0) this.cool--; if (this.shake > 0) this.shake--; if (this.broken) this.broken++;
    for (const b of this.books) if (!b.flat) { b.vy += 0.16; b.x += b.vx; b.y += b.vy; if (b.y >= this.y - 2) { b.y = this.y - 2; b.flat = true; } }
  }
  draw(ctx, cx, cy, g) {
    if (this.broken < 40) {
      const jolt = this.shake ? (this.shake % 4 < 2 ? 1 : -1) : 0;
      ctx.save(); if (this.broken) { ctx.globalAlpha = Math.max(0, 1 - this.broken / 30); ctx.translate(0, Math.min(24, this.broken * 1.6)); }          // (it sags and falls to pieces)
      drawDeco(ctx, { t: 'bookcase', x: this.x, y: this.y }, cx - jolt, cy, 0, null); ctx.restore();
    }
    for (const b of this.books) { const x = Math.round(b.x - cx), y = Math.round(b.y - cy); ctx.fillStyle = b.c; if (b.flat) ctx.fillRect(x - 4, y, 8, 2); else ctx.fillRect(x - 1, y - 5, 3, 7); }
  }
}

// A BOOK THAT STICKS OUT (the Reading Gallery).  UP pulls it, and the whole case slides aside from the door behind it.  It asks for no prompt: it has to be noticed.  (Flag o.id; levelgen lateDoor, decor 'shutcase'.)
export class BookPull {
  constructor(x, y, o = {}) { this.x = x; this.y = y; this.id = o.id; this.open = !!o.open; this.k = this.open ? 1 : 0; this.t = 0; this.dead = false; this.quiet = true; }
  get box() { return { x: this.x - 9, y: this.y - 36, w: 18, h: 36 }; }
  get slid() { const q = this.k; return q * q * (3 - 2 * q); }
  interact(g) { if (this.open) return false; this.open = true; g.save.flags[this.id] = true; g.saveGame(); A.sfx('click'); A.sfx('gear'); g.shake(1.2, 70); return true; }
  update(g) {
    this.t++;
    if (this.open && this.k < 1) { this.k = Math.min(1, this.k + 1 / 80); if (this.t % 3 === 0) g.fx.emit({ x: this.x - this.slid * 34 + rand(-14, 14), y: this.y - 1, vx: rand(0.1, 0.5), vy: -rand(0, 0.3), life: 34, s0: 5, s1: 2, c0: [0.6, 0.5, 0.4], a0: 0.5, a1: 0, kind: 0 }); if (this.t % 26 === 0) A.sfx('crumble'); }
    (g.room.slid ||= {})[this.id] = this.slid;
  }
  draw(ctx, cx, cy) {
    const x = Math.round(this.x - cx - this.slid * 34), y = Math.round(this.y - cy), out = this.open ? 4 : 2;          // (on the middle shelf of the case it works)
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(x + 1, y - 28 + out, 7, 13);
    ctx.fillStyle = '#12060a'; ctx.fillRect(x - 1, y - 29 + out, 7, 14); ctx.fillStyle = '#8e2430'; ctx.fillRect(x, y - 28 + out, 5, 12); ctx.fillStyle = '#b84650'; ctx.fillRect(x, y - 28 + out, 1, 12); ctx.fillStyle = '#e8c25a'; ctx.fillRect(x, y - 25 + out, 5, 1); ctx.fillRect(x, y - 20 + out, 5, 1);
    const glint = this.t % 190; if (!this.open && glint < 24) { const a = Math.sin(glint / 24 * Math.PI); ctx.fillStyle = 'rgba(255,244,200,' + a.toFixed(2) + ')'; ctx.fillRect(x + 4, y - 27 + out, 1, 5); ctx.fillRect(x + 2, y - 25 + out, 5, 1); }
  }
}

// ------------------------------------------------------------------------------------------------ SKULLS (a secret: six of them are hidden about the castle)
// A little skull - the head of the skeleton sprite - tucked into an out-of-the-way corner.  The sword breaks it, and the man it belonged to stands there for a moment (six.js Shade); nothing else seems to happen... until the sixth: then a door that was shut opens somewhere (flag skulls_done).
export const SKULL_COUNT = 6;
export class Skull {
  constructor(x, y, o = {}) { this.x = x; this.y = y; this.id = o.id; this.dead = false; this.t = 0; this.broken = 0; }
  get box() { return { x: this.x - 8, y: this.y - 14, w: 16, h: 14 }; }
  hit(g) {
    if (this.dead || this.broken) return false; this.broken = 1; const bone = [[0.92, 0.88, 0.78], [0.5, 0.45, 0.4]]; A.sfx('bone'); g.shake(1, 3);
    g.fx.burst(this.x, this.y - 6, 8, bone, { speed: 1.4, s0: 6 }); g.fx.sparks(this.x, this.y - 6, 7, bone, 2.2, { gy: 0.22 });
    g.save.flags[this.id] = true; g.skullShade(Number(this.id.slice(5)) - 1, this.x, this.y); if (g.skullsBroken() >= SKULL_COUNT) g.skullsDone(); return true;          // ('skull3' -> the third of the six men)
  }
  update(g) { this.t++; if (this.broken) { if (++this.broken > 50) this.dead = true; } else breakSparkle(g, this.t, this.box, [190, 215, 255]); }
  draw(ctx, cx, cy) {
    const s = SHEET.skeleton_walk; if (!s || !s.img) return; const x = Math.round(this.x - cx), y = Math.round(this.y - cy);
    ctx.save(); if (this.broken) ctx.globalAlpha = Math.max(0, 1 - this.broken / 40);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(x, y - 1, 6, 2, 0, 0, Math.PI * 2); ctx.fill();          // its shadow on the floor
    ctx.drawImage(s.img, 2 * s.w + 13, 6, 12, 13, x - 6, y - 14 + (this.broken ? this.broken * 0.2 : 0), 12, 13); ctx.restore();          // (just the head: frame 3 of the walking skeleton)
  }
}

// ------------------------------------------------------------------------------------------------ THE THREE CANDLES (a secret: nothing says what order they want)
// Three candles on iron stands, set far apart about the room (levelgen scatterCandles).  Light them in the right order and a portcullis somewhere in the room rises (it works exactly like a lever's); light one out of turn and
// every one gutters out - which is how the order is learnt.
export class LitCandle {
  constructor(x, y, o = {}) { this.x = x; this.y = y; this.id = o.id; this.i = o.i; this.order = o.order || [0, 1, 2]; this.v = o.h || 0; this.hh = CANDLE_H[this.v] - 1; this.open = !!o.open; this.lit = !!o.open; this.dead = false; this.t = 0; }
  get box() { return { x: this.x - 9, y: this.y - this.hh - 10, w: 18, h: this.hh + 10 }; }
  interact(g) {
    if (this.lit) return false; const r = g.room, seq = r.candleSeq || (r.candleSeq = []), all = g.props.filter(p => p instanceof LitCandle && p.id === this.id);
    this.lit = true; seq.push(this.i); A.sfx('fire'); g.fx.ring(this.x, this.y - this.hh, 22, [1, 0.8, 0.45], 16, 0.2);
    if (seq[seq.length - 1] !== this.order[seq.length - 1]) { A.sfx('back'); for (const c of all) { c.lit = false; g.fx.smoke(c.x, c.y - c.hh - 4, 3); } r.candleSeq = []; g.popup(this.x, this.y - this.hh - 22, 'THE FLAMES GUTTER OUT', '#cfc2a0'); return true; }
    if (seq.length >= 3) { for (const c of all) c.open = true; r.candleSeq = []; g.pullLever({ id: this.id, x: this.x, y: this.y - this.hh }); }
    return true;
  }
  update(g) {
    this.t++; if (this.lit) { g.fx.flame(this.x + 0.5, this.y - this.hh + 1, { scale: 0.8, seed: this.x, sparks: false }); g.fx.light(this.x, this.y - this.hh, 52, 0.65); }
    else if (this.t % 9 === 0) g.fx.emit({ x: this.x + rand(-6, 6), y: this.y - this.hh - rand(0, 10), vx: 0, vy: -rand(0.1, 0.4), life: 44, s0: 4.5, s1: 1, c0: [1, 0.86, 0.5], c1: [1, 1, 0.92], a0: 0.9, a1: 0, kind: 6 });
  }
  draw(ctx, cx, cy) {
    const x = Math.round(this.x - cx), y = Math.round(this.y - cy), art = candleArt(this.v);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(x, y, 8, 2, 0, 0, Math.PI * 2); ctx.fill();          // its shadow on the floor
    ctx.drawImage(art, x - 7, y - art.height + 1);          // (its feet a pixel into the stone)
  }
}

// ------------------------------------------------------------------------------------------------ THE BELL (a secret: the bell of the bell tower, still hanging)
// Ring it and it tolls over the burning city.  The first time, she comes to the sound - and gives him the page she wrote on the road home.
export class Bell {
  constructor(x, y, o = {}) { this.x = x; this.y = y; this.id = o.id || 'page5'; this.dead = false; this.t = 0; this.swing = 0; this.sw = 0; }
  get box() { return { x: this.x - 22, y: this.y - 54, w: 44, h: 54 }; }
  interact(g) {
    this.sw = 1; A.sfx('toll'); g.shake(1, 10); g.fx.ring(this.x, this.y - 30, 70, [0.9, 0.8, 0.5], 40, 0.1);
    if (!g.save.flags[this.id]) {
      g.save.flags[this.id] = true; markPage(5); g.after(150, () => {
        if (g.state !== 'play') return; g.ghost.reveal(420); A.sfx('ghost'); g.fx.ring(this.x, this.y - 20, 50, [0.55, 0.78, 1], 30, 0.1);
        g.talk(STORY.bell.map(voiced), () => A.sfx('item'));          // (one box per line of [bell], said by HER VOICE unless a line names someone else; the page is given without a banner, and not opened)
      });
    }
    return true;
  }
  update(g) {
    this.t++; this.sw *= 0.985; this.swing = Math.sin(this.t * 0.22) * 0.32 * this.sw; this.tongue = Math.sin(this.t * 0.22 - 1.4) * 0.42 * this.sw;          // (the clapper comes after the bell)
    g.fx.light(this.x, this.y - 34, 62, 0.34, [0.26, 0.18, 0.1]);          // (a little light finds the bronze: faint in colour, so that nothing is washed over)
    if (!g.save.flags[this.id] && this.t % 12 === 0) g.fx.emit({ x: this.x + rand(-8, 8), y: this.y - rand(20, 44), vx: 0, vy: -rand(0.1, 0.4), life: 50, s0: 5, s1: 1, c0: [1, 0.85, 0.5], a0: 0.8, a1: 0, kind: 0 });          // (round motes: a four-pointed glint on a bell reads as a cross)
  }
  draw(ctx, cx, cy) {          // (the art: bellart.js)
    const x = Math.round(this.x - cx), y = Math.round(this.y - cy), art = bellArt(), a = this.swing;
    ctx.drawImage(art.frame, x - 40, y - 70);
    const turn = (px, py) => [x + px * Math.cos(a) - py * Math.sin(a), y + PIVOT_Y + px * Math.sin(a) + py * Math.cos(a)];          // a point of the swinging part, from its pivot
    const [hx, hy] = turn(0, CLAPPER_Y - PIVOT_Y); ctx.save(); ctx.translate(hx, hy); ctx.rotate(this.tongue || 0); ctx.drawImage(art.clapper, -4, 0); ctx.restore();
    ctx.save(); ctx.translate(x, y + PIVOT_Y); ctx.rotate(a); ctx.drawImage(art.swinging, -24, -6); ctx.restore();
    const [lx, ly] = turn(LEVER[0], LEVER[1]); bellRope(ctx, lx, ly, x + 31, y - 17 + (ly - (y + PIVOT_Y + LEVER[1])), Math.sin(this.t * 0.18) * 2.2 * this.sw);
  }
}

// ------------------------------------------------------------------------------------------------ save altar
export class Altar {
  constructor(x, y) { this.x = x; this.y = y; this.t = 0; this.used = 0; this.dead = false; }
  get box() { return { x: this.x - 24, y: this.y - 40, w: 48, h: 40 }; }
  update(g) {
    this.t++;
    if (this.t === 1) this.circle = g.fx.quad({ kind: 'circle', x: this.x, y: this.y - 1, w: 88, h: 34, color: [0.7, 0.45, 1], life: 1, hold: true, spin: 0.01, p: [0, 12], a0: 0.55, a1: 0.55, pulse: 3, order: 1 });
    for (const [ox, oy, s] of [[-8.5, -23, 0.8], [8.5, -23, 0.8], [-0.5, -26, 1]]) g.fx.flame(this.x + ox, this.y + oy, { scale: s, seed: ox, color: 'purple', sparks: false });
    g.fx.light(this.x, this.y - 20, 80, 0.9, [0.72, 0.5, 1]);
    if (this.t % 6 === 0) g.fx.emit({ x: this.x + rand(-14, 14), y: this.y - 4, vx: 0, vy: -rand(0.3, 0.9), life: rand(50, 90), s0: 6, s1: 1, c0: [0.8, 0.6, 1], c1: [0.4, 0.3, 1], a0: 0.9, a1: 0, kind: 6 });
    if (this.used > 0) this.used--;
  }
  interact(g) {
    const p = g.player, S = g.save; S.hp = S.maxHp; S.mp = S.maxMp; this.used = 60; A.sfx('save');
    g.fx.ring(this.x, this.y - 20, 56, [0.8, 0.6, 1], 40, 0.14); g.fx.quad({ kind: 'beam', x: this.x, y: this.y - 80, w: 36, h: 190, color: [0.8, 0.6, 1], life: 50, a0: 1, a1: 0 });
    g.fx.souls(this.x, this.y - 10, 18, COLORS.purple); g.fx.flash([0.7, 0.5, 1], 0.2);
    S.room = g.room.id; S.spawnX = this.x; S.spawnY = this.y; const ok = g.saveGame();          // (the quick save: the slot QUICK LOAD plays.  An altar is the only place to save by hand)
    g.banner(ok ? 'QUICK SAVE COMPLETE' : 'COULD NOT SAVE', ok ? 'HEALTH AND MANA RESTORED' : 'THE BROWSER WOULD NOT KEEP THE SAVE. HEALTH AND MANA RESTORED'); g.offerFile(ok); return true;
  }
  draw(ctx, cx, cy) { drawSheet(ctx, 'altar', 0, this.x - cx, this.y - cy); }
}

// ------------------------------------------------------------------------------------------------ waystone (teleport)
// Every zone opens with a waystone chamber.  Walking up to the stone attunes it (once); pressing UP then opens the map, where any attuned waystone can be chosen.
export class Waystone {
  constructor(x, y, o = {}) { this.x = x; this.y = y; this.id = o.id; this.t = 0; this.dead = false; this.flare = 0; }
  get box() { return { x: this.x - 24, y: this.y - 48, w: 48, h: 48 }; }
  get lit() { return !!this.g.save.flags[this.id]; }
  attune(g) {
    g.save.flags[this.id] = true; this.flare = 90; A.sfx('ability'); g.fx.flash([0.45, 0.85, 1], 0.35); g.fx.ring(this.x, this.y - 24, 70, [0.45, 0.85, 1], 40, 0.12); g.fx.souls(this.x, this.y - 10, 16, COLORS.blue);
    g.fx.quad({ kind: 'beam', x: this.x, y: this.y - 90, w: 30, h: 200, color: [0.45, 0.85, 1], life: 60, a0: 1, a1: 0 }); g.banner('WAYSTONE ATTUNED', 'TRAVEL TO IT FROM ANY OTHER WAYSTONE', 230, { y: 60, color: '#9fe8ff' });
  }
  update(g) {
    this.g = g; this.t++; const p = g.player, lit = this.lit;
    if (this.t === 1) this.circle = g.fx.quad({ kind: 'circle', x: this.x, y: this.y - 1, w: 96, h: 36, color: [0.4, 0.85, 1], life: 1, hold: true, spin: 0.012, p: [0, 12], a0: 0.2, a1: 0.2, pulse: 3, order: 1 });
    if (this.circle) { const a = lit ? 0.6 + (this.flare > 0 ? 0.4 : 0) : 0.16; this.circle.a0 = this.circle.a1 = a; }
    if (this.flare > 0) this.flare--;
    if (lit) { g.fx.glow(this.x, this.y - 30, 34 + Math.sin(this.t * 0.07) * 4, [0.4, 0.85, 1], 0.4); g.fx.light(this.x, this.y - 30, 110, 0.9, [0.4, 0.85, 1]); if (this.t % 7 === 0) g.fx.emit({ x: this.x + rand(-12, 12), y: this.y - 4, vx: 0, vy: -rand(0.4, 1.0), life: rand(40, 80), s0: 5, s1: 1, c0: [0.5, 0.9, 1], c1: [0.2, 0.5, 1], a0: 0.9, a1: 0, kind: 6 }); }
    else if (this.t % 20 === 0) g.fx.emit({ x: this.x + rand(-6, 6), y: this.y - 34, vx: 0, vy: -rand(0.1, 0.3), life: 40, s0: 4, s1: 1, c0: [0.5, 0.7, 1], a0: 0.6, a1: 0, kind: 6 });
    if (!lit && !p.dead && Math.abs(p.x - this.x) < 44 && Math.abs(p.y - this.y) < 30) this.attune(g);
  }
  interact(g) { this.g = g; if (!this.lit) this.attune(g); g.openMap({ teleport: g.room.id }); return true; }
  draw(ctx, cx, cy) {
    const x = Math.round(this.x - cx), y = Math.round(this.y - cy), lit = this.g ? this.lit : false, pulse = 0.55 + 0.45 * Math.sin(this.t * 0.08);
    ctx.fillStyle = '#1c1828'; ctx.fillRect(x - 16, y - 4, 32, 4); ctx.fillStyle = '#2c2840'; ctx.fillRect(x - 12, y - 8, 24, 4); ctx.fillStyle = '#3a3552'; ctx.fillRect(x - 12, y - 8, 24, 1);
    ctx.fillStyle = '#3a3652'; ctx.beginPath(); ctx.moveTo(x - 8, y - 8); ctx.lineTo(x - 6, y - 40); ctx.lineTo(x, y - 48); ctx.lineTo(x + 6, y - 40); ctx.lineTo(x + 8, y - 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#26223a'; ctx.beginPath(); ctx.moveTo(x + 1, y - 8); ctx.lineTo(x + 1, y - 46); ctx.lineTo(x + 6, y - 40); ctx.lineTo(x + 8, y - 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#4e4870'; ctx.fillRect(x - 6, y - 40, 1, 31);
    ctx.save(); ctx.globalAlpha = lit ? 0.55 + 0.45 * pulse : 0.28; ctx.fillStyle = lit ? '#8fe8ff' : '#4a6a8a';           // the rune: a diamond over a stem, glowing once attuned
    ctx.fillRect(x - 1, y - 34, 2, 16); ctx.fillRect(x - 3, y - 30, 6, 2); ctx.fillRect(x - 2, y - 38, 4, 2); ctx.fillRect(x - 1, y - 40, 2, 1); ctx.fillRect(x - 4, y - 20, 8, 1); ctx.restore();
  }
}

// ------------------------------------------------------------------------------------------------ lore tablet
// Stones that are no longer set up (by their id): the rooms are built exactly as before - the place is only left bare - so no castle, and no saved hero, is moved by it.  Their words are gone from dialogue.txt.
export const GONE_TABLETS = new Set(['tab1', 'tabcharnel', 'tab4', 'tab5', 'tab9', 'tab14', 'tab19']);
// "The gate is worked from the other side": where the lever's flag is `<room>_gate`.  Once that is thrown the stone fades away (and is not set up again).
export const GATE_TABLETS = new Set(['tabdrowned', 'tabplunge', 'tabparapet']);
// A BRASS PLATE on an iron stake, for words that are read where there is no stone to read them from (the Steam Manifold): browned brass, green at the corners, four rivets, lines of worn lettering.
let PLAQUE = null;
function plaqueArt() {
  if (PLAQUE) return PLAQUE;
  const c = document.createElement('canvas'); c.width = 30; c.height = 32; const g = c.getContext('2d'), r = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  r(12, 19, 6, 13, '#0b0a0e'); r(13, 19, 4, 12, '#2c2a33'); r(13, 19, 1, 12, '#8a8794'); r(9, 29, 12, 3, '#0b0a0e'); r(10, 30, 10, 1, '#57545f');
  r(0, 0, 30, 21, '#0d0906'); r(1, 1, 28, 19, '#6c4b1b'); r(1, 1, 28, 1, '#e3cd8c'); r(1, 1, 1, 19, '#bf9a52'); r(1, 19, 28, 1, '#241609'); r(28, 1, 1, 19, '#46300f');
  r(3, 3, 24, 15, '#957030'); r(3, 3, 24, 1, '#46300f'); r(3, 17, 24, 1, '#bf9a52');
  for (const [y, from, to] of [[5, 7, 23], [8, 5, 25], [11, 6, 22], [14, 9, 20]]) for (let x = from; x < to; x += 2 + ((x * 7 + y) % 3 === 0 ? 1 : 0)) { r(x, y, 1, 2, '#241609'); r(x + 1, y + 1, 1, 1, '#d8b86a'); }
  for (const [x, y] of [[2, 2], [26, 2], [2, 17], [26, 17]]) { r(x, y, 2, 2, '#e3cd8c'); r(x + 1, y + 1, 1, 1, '#241609'); }
  for (const [x, y] of [[3, 16], [4, 16], [3, 15], [24, 4], [25, 4], [25, 5], [23, 16], [7, 3]]) r(x, y, 1, 1, '#3f6b57');
  return PLAQUE = c;
}
export class Tablet {
  constructor(x, y, o) { this.x = x; this.y = y; this.text = (o.sign && dtext('sign ' + o.sign)) || STORY.tablets[o.id] || o.text; this.id = o.id; this.sign = /^sign_/.test(o.id || ''); this.narr = !!o.narr; this.plate = !!o.plate; this.convo = STORY.convos && STORY.convos[o.id] || null; this.after = o.after || null; this.afterText = this.after ? STORY.tablets[o.id + ' after'] || o.afterText : null; this.t = 0; this.dead = false; this.gate = o.gate || null; this.fade = 0; }          // (gate: a flag - the lever's - that, once set and the gate risen, fades the stone away for good)          // (after: a flag of the save that changes what the stone says, to [tablet <id> after])          // (a signpost is a sign; every gravestone and tablet is her: see story.js)
  get box() { return this.narr ? { x: this.x - 20, y: this.y - 30, w: 40, h: 30 } : { x: this.x - 12, y: this.y - 26, w: 24, h: 26 }; }          // (a narr stone is only a place to read: the picture is the grave scenery already there, and the words are the game speaking, not her)
  get open() { return this.fade > 0; }          // (a stone that is fading is no longer read: Game.nearInteractable passes over whatever is `open`)
  update(g) { this.t++;
    if (this.gate && g.save.flags[this.gate] && !(g.gaze && !g.gaze.opened)) { this.fade = Math.min(1, this.fade + 1 / 70); if (this.fade >= 1) { this.dead = true; return; } }          // (the stone that says a gate is worked from the other side: once the gate is up it has nothing left to say, and goes with it)
    if (!this.sign && !this.narr) { const unread = !g.save.flags['read_' + this.id]; g.fx.glow(this.x, this.y - 13, 22 + 2 * Math.sin(this.t * 0.05), [0.6, 0.8, 1], ((unread ? 0.3 : 0.14) + 0.04 * Math.sin(this.t * 0.04)) * (1 - this.fade)); }          // (her stones glow faintly, softly: that is what tells them from the headstones that are only scenery, and from signs)
    if (this.t % 10 === 0 && !this.fade && !g.save.flags['read_' + this.id]) g.fx.emit({ x: this.x + rand(-5, 5), y: this.y - 18, vx: 0, vy: -rand(0.2, 0.5), life: 40, s0: 5, s1: 1, c0: [0.7, 0.85, 1], a0: 0.8, a1: 0, kind: 6 }); }
  interact(g) { if (this.fade > 0) return false; g.save.flags['read_' + this.id] = true; if (this.convo) { if (g.save.flags.got_lantern) g.player.lanFlare = 260; else g.ghost.reveal(900); const c = this.convo, run = i => { if (i >= c.length) return; const [who, words, font] = c[i]; g.showDialog(words, font ? { name: who, font, onClose: () => run(i + 1) } : { name: who, onClose: () => run(i + 1) }); }; run(0); A.sfx('select'); return true; }          // (a talking gravestone: two voices)
    if (this.narr) { const boxes = String(this.after && g.save.flags[this.after] ? this.afterText : this.text).split(' ~ '), run = i => { if (i < boxes.length) g.showDialog(boxes[i], { font: 'mixed', onClose: () => run(i + 1) }); }; run(0); A.sfx('select'); return true; }          /* (' ~ ' begins a new box) */ if (!this.sign) { if (g.save.flags.got_lantern) g.player.lanFlare = 260; else g.ghost.reveal(280); } if (this.sign) g.showDialog(this.text, {}); else { const [who, words, font] = voiced(this.text); g.showDialog(words, font ? { name: who, font } : { name: who }); }          A.sfx('select'); return true; }          // (her words are in her own handwriting)
  draw(ctx, cx, cy) { if (this.fade <= 0) { this.paint(ctx, cx, cy); return; } const a = ctx.globalAlpha; ctx.globalAlpha = a * (1 - this.fade); this.paint(ctx, cx, cy); ctx.globalAlpha = a; }
  paint(ctx, cx, cy) {
    if (this.plate) { ctx.drawImage(plaqueArt(), Math.round(this.x - cx) - 15, Math.round(this.y - cy) - 31); return; }
    if (this.narr) return;
    const x = this.x - cx, y = this.y - cy;
    if (this.sign && IMG.signpost) { const im = IMG.signpost; ctx.drawImage(im, Math.round(x - im.width / 2), Math.round(y - im.height + 1)); return; }          // (a signpost is a wooden post and board - FreeGameSprites, CC0 - never a stone; her words are on the headstones below)
    if (this.sign || !IMG.gy_stone) { drawSheet(ctx, 'tablet', 0, x, y); return; }          // (her stones are the Graveyard pack's headstone, with flowers at its foot)
    const st = IMG.gy_stone, fl = ['gy_lily', 'gy_rose', 'gy_daisy', 'gy_posy'], h = [...String(this.id)].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
    const put = (name, dx, up) => { const im = IMG[name]; if (im) ctx.drawImage(im, Math.round(x + dx - im.width / 2), Math.round(y - im.height + up)); };
    put(fl[h % 4], -11 - (h >> 3) % 3, 1); put(fl[(h >> 4) % 4], 11 + (h >> 6) % 3, 1);
    ctx.drawImage(st, Math.round(x - st.width / 2), Math.round(y - st.height + 1));
    put(fl[(h >> 9) % 4], -5 + (h >> 11) % 9, 0);
  }
}

// ------------------------------------------------------------------------------------------------ chest
// what comes out of a chest: a floating upgrade, or (when the contents are named e_fire, e_ice, e_sun) a gem of that blade that lies there until it is taken
export function chestGift(g, x, y, contents, id) {
  if (/^page[0-9]$/.test(contents)) { if (!g.save.flags[contents]) g.props.push(new Upgrade(x, y, { kind: 'page', n: +contents.slice(4), id: contents })); return; }          // (a page of the story: it keeps its own flag, however it was come by)
  if (String(contents).startsWith('e_')) { const pk = new Pickup(contents, x, y, 0, -1); pk.life = 1e9; g.pickups.push(pk); g.save.flags[id] = true; } else g.props.push(new Upgrade(x, y, { kind: contents, id }));
}
export class Chest {
  constructor(x, y, o) { this.x = x; this.y = y; this.contents = o.contents; this.id = o.id; this.lock = o.lock; this.locked = !!o.lock; this.open = false; this.t = 0; this.dead = false; }          // (lock: a flag that must be set before it opens - a puzzle's)
  get box() { return { x: this.x - 11, y: this.y - 16, w: 22, h: 16 }; }
  update(g) { this.t++; this.locked = !!this.lock && !g.save.flags[this.lock]; if (!this.open && !this.locked && this.t % 14 === 0) g.fx.emit({ x: this.x + rand(-8, 8), y: this.y - 14, vx: 0, vy: -rand(0.2, 0.5), life: 36, s0: 5, s1: 1, c0: [1, 0.9, 0.5], a0: 0.9, a1: 0, kind: 6 }); }
  interact(g) {
    if (this.open) return false; if (this.lock && !g.save.flags[this.lock]) { A.sfx('back'); g.popup(this.x, this.y - 30, 'LOCKED', '#cfc2a0'); return true; }
    this.open = true; g.save.flags[this.id] = true; A.sfx('door'); g.fx.burst(this.x, this.y - 12, 14, COLORS.gold, { speed: 2 }); g.fx.flash([1, 0.9, 0.5], 0.15);
    chestGift(g, this.x, this.y - 22, this.contents, this.id + '_u'); return true;
  }
  draw(ctx, cx, cy) {
    drawSheet(ctx, 'chest', this.open ? 1 : 0, this.x - cx, this.y - cy); if (!this.locked || this.open) return;
    const x = Math.round(this.x - cx), y = Math.round(this.y - cy);          // (locked: an iron chain across it, and a padlock)
    ctx.fillStyle = '#0d0c11'; ctx.fillRect(x - 15, y - 11, 30, 5); for (let k = -14; k < 14; k += 5) { ctx.fillStyle = '#b4b4c6'; ctx.fillRect(x + k, y - 10, 4, 3); ctx.fillStyle = '#e4e4f0'; ctx.fillRect(x + k, y - 10, 4, 1); ctx.fillStyle = '#0d0c11'; ctx.fillRect(x + k + 1, y - 9, 2, 1); }
    ctx.strokeStyle = '#e4e4f0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y - 9, 3.5, Math.PI, 0); ctx.stroke(); ctx.fillStyle = '#0d0c11'; ctx.fillRect(x - 6, y - 10, 12, 10); ctx.fillStyle = '#e8c25a'; ctx.fillRect(x - 5, y - 9, 10, 8); ctx.fillStyle = '#fff0b0'; ctx.fillRect(x - 5, y - 9, 10, 1); ctx.fillStyle = '#2a1a08'; ctx.fillRect(x - 1, y - 7, 2, 4);          // the padlock
  }
}

// ------------------------------------------------------------------------------------------------ lever
// A great iron lever set in a plate in the floor.  UP throws it over (once, for good: the flag o.id is kept in the save), and the gate it works - a portcullis somewhere else in the room - rises (Game.pullLever).
// OFF it leans back to the left, with a red grip and a red lamp on its base; ON it stands over to the right, both green.  (Until it is thrown it also sends up a spark now and then, so it is seen.)
const LEVER_S = 0.7;
export class Lever {
  constructor(x, y, o = {}) { this.x = x; this.y = y; this.id = o.id; this.open = !!o.open; this.k = this.open ? 1 : -1; this.t = 0; this.dead = false; }          // (k: where the handle is, -1 (back) .. 1 (over); `open` is what Game.nearInteractable reads to leave a thrown lever alone)
  get box() { return { x: this.x - 16, y: this.y - 28, w: 32, h: 28 }; }
  update(g) {
    this.t++; const to = this.open ? 1 : -1; this.k += Math.max(-0.09, Math.min(0.09, to - this.k));
    if (!this.open) {          // sparkles drift up from it, like those of the walls that can be broken: this is something to use
      g.fx.glow(this.x, this.y - 12, 16 + Math.sin(this.t * 0.08) * 2, [1, 0.85, 0.6], 0.16 + 0.06 * Math.sin(this.t * 0.06));
      if (this.t % 5 === 0) g.fx.emit({ x: this.x + rand(-11, 11), y: this.y - rand(2, 20), vx: rand(-0.1, 0.1), vy: -rand(0.12, 0.38), life: rand(55, 100), s0: rand(6.5, 10), s1: 2, c0: [1, 0.86, 0.5], c1: [1, 1, 0.92], a0: 1, a1: 0, kind: 6 });
    }
  }
  interact(g) { if (this.open) return false; this.open = true; g.pullLever(this); return true; }
  draw(ctx, cx, cy) {
    const x = Math.round(this.x - cx), y = Math.round(this.y - cy), ang = this.k * 0.85, on = this.k > 0;          // the handle swings from leaning left (off) to leaning right (on)
    ctx.save(); ctx.translate(x, y); ctx.scale(LEVER_S, LEVER_S);          // (drawn at its own size, then scaled: LEVER_S)
    ctx.fillStyle = '#17151c'; ctx.fillRect(-15, -3, 30, 3); ctx.fillStyle = '#34323e'; ctx.fillRect(-14, -6, 28, 3); ctx.fillStyle = '#5a5870'; ctx.fillRect(-14, -6, 28, 1);          // the floor plate
    ctx.fillStyle = '#8a8aa0'; for (const bx of [-11, 10]) ctx.fillRect(bx, -5, 2, 2);                                                                                                  // its bolts
    ctx.fillStyle = '#0d0c11'; ctx.fillRect(-8, -11, 16, 6); ctx.fillStyle = '#2a2833'; ctx.fillRect(-7, -10, 14, 4); ctx.fillStyle = '#48465a'; ctx.fillRect(-7, -10, 14, 1);          // the housing the handle comes out of
    ctx.save(); ctx.translate(0, -9); ctx.rotate(ang);
    ctx.fillStyle = '#0d0c11'; ctx.fillRect(-2.5, -21, 5, 22); ctx.fillStyle = '#b4b4c6'; ctx.fillRect(-1.5, -20, 3, 20); ctx.fillStyle = '#e4e4f0'; ctx.fillRect(-1.5, -20, 1, 20); ctx.fillStyle = '#6c6c80'; ctx.fillRect(1, -20, 1, 20);          // the iron shaft
    ctx.fillStyle = '#0d0c11'; ctx.beginPath(); ctx.arc(0, -23, 6, 0, 6.3); ctx.fill(); ctx.fillStyle = on ? '#3fbf58' : '#c8362c'; ctx.beginPath(); ctx.arc(0, -23, 4.6, 0, 6.3); ctx.fill(); ctx.fillStyle = on ? '#c8ffd0' : '#ffc0b0'; ctx.fillRect(-3, -26, 3, 2);          // the round grip, green or red
    ctx.restore();
    ctx.fillStyle = '#c8a24a'; ctx.beginPath(); ctx.arc(0, -9, 2.4, 0, 6.3); ctx.fill(); ctx.fillStyle = '#6a4e18'; ctx.beginPath(); ctx.arc(0, -9, 1, 0, 6.3); ctx.fill();          // the pivot pin
    ctx.restore();
    // the lamp on the front of the base (drawn at the game's own size, so that it stays crisp): two lenses, the left lit red when off, the right lit green when on
    ctx.fillStyle = '#0d0c11'; ctx.fillRect(x - 8, y - 2, 16, 5); ctx.fillStyle = on ? '#4a1c1a' : '#ff5444'; ctx.fillRect(x - 6, y - 1, 4, 3); ctx.fillStyle = on ? '#6cff86' : '#16381e'; ctx.fillRect(x + 2, y - 1, 4, 3);
  }
}

// THE AURA OF A THING TO BE PICKED UP is painted into the scene BEHIND it.  (The effects layer lies over every sprite, so a glow made there lies ON the thing, and a bright one blots it out.)
const AURAS = {};
function aura(ctx, x, y, color, r, a) {
  const rgb = color.map(v => Math.round(v * 255)).join(','); let c = AURAS[rgb];
  if (!c) { c = AURAS[rgb] = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(' + rgb + ',1)'); gr.addColorStop(0.45, 'rgba(' + rgb + ',0.5)'); gr.addColorStop(1, 'rgba(' + rgb + ',0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a; ctx.drawImage(c, x - r, y - r, r * 2, r * 2); ctx.restore();
}

// ------------------------------------------------------------------------------------------------ permanent upgrade (floating item)
export class Upgrade {
  constructor(x, y, o) { this.x = x; this.y = y; this.kind = o.kind; this.id = o.id; this.n = o.n; this.t = 0; this.dead = false; this.U = o.kind === 'page' ? pageUpgrade(o.n) : o.kind === 'key' ? keyUpgrade(o.id) : UPGRADES[o.kind]; }
  get box() { return { x: this.x - 8, y: this.y - 16, w: 16, h: 16 }; }
  update(g) {
    this.t++; const bob = Math.sin(this.t * 0.07) * 2, p = g.player; this.by = bob;
    const isKey = this.U.icon === 'key';          // (a key's glow is kept soft so the colour of the key itself - the colour of its lock - still reads)
    const soft = isKey || this.U.soft;          // (so is a dark jar's, which would else be lit to a white blot)
    g.fx.light(this.x, this.y - 8, 50, soft ? 0.45 : 0.7, this.U.color.map(v => v * 0.25));
    if (this.t % 5 === 0) g.fx.emit({ x: this.x + rand(-9, 9), y: this.y - 8 + rand(-6, 6), vx: 0, vy: -rand(0.1, 0.5), life: 36, s0: 5, s1: 1, c0: this.U.color, a0: 0.9, a1: 0, kind: 6 });
    if (this.id && this.id.startsWith('bu_') && this.t > 150 && !p.dead) { const dx = p.x - this.x, dy = p.y - 16 - (this.y - 8), dd = Math.hypot(dx, dy) || 1, sp = Math.min(dd, 1.6); this.x += dx / dd * sp; this.y += dy / dd * sp; }          // (a boss's gift drifts to the hero if left lying: it can never be walked past - the dark rooms ahead need the lantern)
    if (!p.dead && dist(p.x, p.y - 16, this.x, this.y - 8) < 14) this.collect(g);
  }
  collect(g) {
    this.dead = true; const S = g.save, hadLantern = !!S.flags.got_lantern; g.save.flags[this.id] = true;
    if (this.kind === 'hpup') { S.maxHp += 20; S.hp = S.maxHp; } else if (this.kind === 'mpup') { S.maxMp += 10; S.mp = S.maxMp; } else if (this.kind === 'atkup') S.atk += 2; else if (this.kind === 'brimstone') S.flags.got_brimstone = true; else if (this.kind === 'ignis') S.flags.got_ignis = true; else if (this.kind === 'alembic') S.flags.got_alembic = true; else if (this.kind === 'mantle') S.flags.got_mantle = true; else if (this.kind === 'lantern') S.flags.got_lantern = true; else if (this.kind === 'shard') S.flags.got_shard = true; else if (this.kind === 'spring') S.flags.got_spring = true; else if (this.kind === 'athanor') S.flags.got_athanor = true; else if (this.kind === 'signet') S.flags.got_signet = true; else if (this.kind === 'astrolabe') S.flags.got_astrolabe = true; else if (this.kind === 'goldkey') S.flags.has_key_gold = true; else if (this.kind === 'frostkey') S.flags.has_key_frost = true; else if (this.kind === 'tinkey') S.flags.has_key_crypt = true; else if (this.kind === 'hoard') { const n = randi(300, 500); S.gold += n; g.popup(this.x, this.y - 30, '+' + n + ' GOLD', '#ffd860'); } else if (this.kind === 'ouroboros') S.flags.got_ouroboros = true; else if (this.kind === 'seal') { S.flags.seals = (S.flags.seals || 0) + 1; if (g.player.ench) g.player.ench.t += TUNE.sealTime; } else if (this.kind === 'key') S.flags['has_' + keyBase(this.id)] = true;
    A.sfx('item'); g.fx.ring(this.x, this.y - 8, 44, this.U.color, 30); g.fx.flash(this.U.color, 0.3); g.fx.sparks(this.x, this.y - 8, 18, [[1, 1, 0.8], this.U.color], 3);
    let words = this.U.desc;
    if (this.kind === 'tinctura') { const n = S.flags.tinct = Math.min(TINCT_COUNT, (S.flags.tinct || 0) + 1); words = 'THROWN ITEMS +' + Math.round(n * TINCT * 100) + '% (' + n + ' OF ' + TINCT_COUNT + ')'; }
    else if (this.U.vas) { const max = takeVas(S, this.U.vas); words = VAS_NAME[this.U.vas] + ': YOU CAN NOW CARRY ' + max; }
    if (this.kind === 'page') g.foundPage(this.n);          // (a page is picked up without a word: no banner, and it is not opened; it is read from LETTERS in the pause menu)
    else g.banner(this.U.name, words);
    if (this.kind === 'lantern' && !hadLantern) g.lanternScene();          // (only the first time: a hero given the lantern by a secret code has no scene to see)
  }
  draw(ctx, cx, cy) {
    const soft = this.U.icon === 'key' || this.U.soft; aura(ctx, this.x - cx, this.y - 8 - cy + (this.by || 0), this.U.color, soft ? 17 : 22, (soft ? 0.26 : 0.46) + 0.05 * Math.sin(this.t * 0.09));
    if (this.kind === 'shoes') drawSheet(ctx, 'pedestal', 0, this.x - cx, this.y + 12 - cy);          // (the shoes stand on a little pedestal of their own)
    if (this.U.icon === 'key') { drawKey(ctx, this.U.color.map(v => Math.round(v * 255)), this.x - cx, this.y - 8 - cy + (this.by || 0), 1.4); return; }          // (a key wears the colour of its lock)
    drawSheet(ctx, 'icons', iconFrame(this.U.icon), this.x - cx, this.y - 8 - cy + (this.by || 0), { ay: 0.5, scale: 1.4 });
  }
}

// ------------------------------------------------------------------------------------------------ ability relic dropped by bosses
export class Relic {
  constructor(x, y, kind) { this.x = x; this.y = y; this.kind = kind; this.A = ABILITIES[kind]; this.t = 0; this.dead = false; this.ray = null; }
  get box() { return { x: this.x - 8, y: this.y - 16, w: 16, h: 16 }; }
  update(g) {
    this.t++; const p = g.player, bob = Math.sin(this.t * 0.06) * 3; this.by = bob; const col = this.A.color;
    if (!this.ray) this.ray = g.fx.quad({ kind: 'rays', x: this.x, y: this.y - 14, w: 112, h: 112, color: col, life: 1, hold: true, spin: 0.01, p: [0, 8, 0.34], a0: 0.24, a1: 0.24, order: 2 });
    this.ray.x = this.x; this.ray.y = this.y - 24 + bob; g.fx.light(this.x, this.y - 14, 90, 1, col.map(v => v * 0.2));          // (the rays stand round it, not over it)
    if (this.t % 4 === 0) g.fx.emit({ x: this.x + rand(-12, 12), y: this.y - 14 + rand(-12, 12), vx: 0, vy: -rand(0.2, 0.7), life: 50, s0: 6, s1: 1, c0: col, a0: 1, a1: 0, kind: 6 });
    if (!p.dead && dist(p.x, p.y - 16, this.x, this.y - 14) < 16) { this.dead = true; if (this.ray) this.ray.kill = true; g.gainAbility(this.kind, this.x, this.y - 14); }
  }
  draw(ctx, cx, cy) { aura(ctx, this.x - cx, this.y - 24 - cy + (this.by || 0), this.A.color, 30, 0.5 + 0.06 * Math.sin(this.t * 0.08)); drawSheet(ctx, 'pedestal', 0, this.x - cx, this.y - cy); drawSheet(ctx, 'icons', iconFrame(this.A.icon), this.x - cx, this.y - 24 - cy + (this.by || 0), { ay: 0.5, scale: 1.8 }); }
}
