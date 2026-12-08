// WHAT EACH BOSS, AND EACH ORDINARY MONSTER, IS VULNERABLE TO.  A blow says what it is by marks in its options (hurt(dmg, dir, opts)):
//   frost, sun - the sword under that gem (the Frost Blade, Sunbrand)      alembic - the Alembic Strike
//   fire, flame - Sulphur, a thrown torch, the Flame Blade, whatever is burning
//   salt - Sal Terrae, thrown or lying      dagger - a throwing dagger      arrow - a magic arrow      vitriol - Vitriol
// A blow a creature is vulnerable to does half as much again and says so.  Some bosses can also be STAGGERED by `needs` such blows in quick succession: see Boss.felt / Boss.startStagger in bosses.js.
// (the ordinary monsters' side of it is Enemy.hurt / Enemy.showWeak in enemies.js)
export const VULN_K = 1.5;
export const STAGGER_T = 300, STAGGER_REST = 900;          // how long a stagger lasts (5 s: it was 2.5, doubled on request), and how long after it before the same boss can be staggered again (frames)
export const MELT_T = 380;          // how long the Rimewyrm lies stunned once fire has melted its shell (also doubled)
export const VULN_WINDOW = 480;          // blows further apart than this do not add up

// by the boss's class (bosses.js).  `own`: it staggers by its own means (the Rimewyrm's melting shell)
export const VULN = {
  BossCinder: { to: ['frost'] },
  BossBeast: { to: ['salt'] },
  BossRisen: { to: ['salt'] },
  BossNightmare: { to: ['arrow'], needs: 3 },
  BossBramble: { to: ['salt'], needs: 1 },          // (it floats high: getting salt onto it at all is the hard part)
  BossAngel: { to: ['dagger'] },
  BossLibrarian: { to: ['fire', 'flame'] },
  BossVampire: { to: ['sun'] },
  BossGolem: { to: ['alembic'], needs: 3 },
  BossColossus: { to: ['vitriol'] },
  BossDrowned: { to: ['salt'] },
  BossRimewyrm: { to: ['fire', 'flame'], own: true },
  BossBlackKnight: { to: ['alembic'], needs: 2 },
  BossShadow: { to: ['sun'] },
};

// each kind of blow: its name as the Bestiary writes it, and its colour
export const KINDS = {
  frost: { name: 'THE FROST BLADE', rgb: [140, 214, 255] },
  sun: { name: 'SUNBRAND', rgb: [255, 214, 84] },
  alembic: { name: 'THE ALEMBIC STRIKE', rgb: [140, 245, 180] },
  fire: { name: 'FIRE', rgb: [255, 150, 60] },
  flame: { name: 'FIRE', rgb: [255, 150, 60] },
  salt: { name: 'SAL TERRAE', rgb: [244, 241, 230] },
  dagger: { name: 'THE THROWING DAGGER', rgb: [214, 224, 246] },
  arrow: { name: 'THE MAGIC ARROW', rgb: [200, 180, 255] },
  vitriol: { name: 'VITRIOL', rgb: [150, 204, 255] },
};
export const css = rgb => 'rgb(' + rgb.join(',') + ')';

// the kind of this blow that the boss (class name) is vulnerable to, or null
export const vulnerableKind = (cls, opts) => { const V = VULN[cls]; return (V && V.to.find(k => opts[k])) || null; };

// ------------------------------------------------------------------------------------------ THE ORDINARY MONSTERS
// By class too (enemies.js, beasts.js, dancers.js, portraits.js): one weakness each, worth what a boss's is (VULN_K).  They are never staggered.  'fire' is any fire, as above.
export const FOES = {
  Bat: 'dagger', Zombie: 'fire', Skeleton: 'sun', Ghost: 'sun', Wraith: 'arrow', FireSkull: 'frost', Hound: 'salt', Ghoul: 'frost',
  Wizard: 'dagger', Wyrm: 'arrow', GreatWyrm: 'arrow', FrostWyrm: 'fire', EmberWyrm: 'frost', Tome: 'fire', Grimoire: 'fire', Shade: 'sun',
  PhantomDancers: 'salt', HauntedPortrait: 'fire', SwampSpider: 'fire', SwampThing: 'salt', Acolyte: 'dagger', Sorcerer: 'vitriol', Archmage: 'arrow', Zealot: 'sun',
};
// what a monster (its class) is vulnerable to: one thing, never two (a list, as the Bestiary reads masters and monsters alike)
export const foeWeak = cls => (FOES[cls] ? [FOES[cls]] : []);
// a blow on a monster: { kind, k } if it is vulnerable to it (k: what the harm is multiplied by), or null
export function foeBlow(cls, opts) {
  const kind = FOES[cls];
  return kind && (kind === 'fire' ? opts.fire || opts.flame : opts[kind]) ? { kind, k: VULN_K } : null;
}

// ------------------------------------------------------------------------------------------ THE STAGGER EFFECT
// the sign of what felled it, as pixel art (9 x 9): salt's circle and bar, an alembic, an arrow, fire's triangle.  (No sign here is a male or female mark.)
const SIGNS = {
  salt: ['..#####..', '.#.....#.', '#.......#', '#.......#', '#########', '#.......#', '#.......#', '.#.....#.', '..#####..'],
  alembic: ['.###.....', '#...#....', '#...####.', '#...#...#', '.###....#', '..#.....#', '.#.#....#', '#...#..###', '#####....'],
  arrow: ['.........', '.....#...', '#.....#..', '.#.....#.', '#########', '.#.....#.', '#.....#..', '.....#...', '.........'],
  fire: ['....#....', '...#.#...', '...#.#...', '..#...#..', '..#...#..', '.#.....#.', '.#.....#.', '#.......#', '#########'],
};
SIGNS.flame = SIGNS.fire;
const art = new Map();
function sign(kind) {
  let c = art.get(kind); if (c) return c;
  const rows = SIGNS[kind] || SIGNS.salt, col = css((KINDS[kind] || KINDS.salt).rgb); c = document.createElement('canvas'); c.width = c.height = 11; const g = c.getContext('2d');
  const on = (i, j) => j >= 0 && j < 9 && rows[j][i] === '#' && i >= 0 && i < 9;
  g.fillStyle = 'rgba(6,2,10,0.85)'; for (let j = -1; j <= 9; j++) for (let i = -1; i <= 9; i++) if (!on(i, j) && (on(i - 1, j) || on(i + 1, j) || on(i, j - 1) || on(i, j + 1))) g.fillRect(i + 1, j + 1, 1, 1);
  g.fillStyle = col; for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) if (on(i, j)) g.fillRect(i + 1, j + 1, 1, 1);
  art.set(kind, c); return c;
}
// three of the signs going round above its head, and under them a bar that runs down with the time left.  x, y: the middle of the ring on the screen; left: 1 .. 0
export function drawStagger(g, x, y, kind, left, t, wide) {
  const rx = Math.max(16, Math.min(34, wide * 0.5)), img = sign(kind), ring = [0, 1, 2].map(i => { const a = t * 0.09 + i * Math.PI * 2 / 3; return { x: x + Math.cos(a) * rx, y: y + Math.sin(a) * 5, z: Math.sin(a) }; }).sort((p, q) => p.z - q.z);
  const a0 = g.globalAlpha;
  for (const s of ring) { g.globalAlpha = a0 * (s.z < -0.3 ? 0.55 : 1); g.drawImage(img, Math.round(s.x - 5.5), Math.round(s.y - 5.5)); }          // (the one behind is dimmed)
  g.globalAlpha = a0;
  const w = 30, bx = Math.round(x - w / 2), by = Math.round(y + 10);
  g.fillStyle = 'rgba(6,2,10,0.85)'; g.fillRect(bx - 1, by - 1, w + 2, 4);
  g.fillStyle = css((KINDS[kind] || KINDS.salt).rgb); g.fillRect(bx, by, Math.max(0, Math.round(w * left)), 2);
}
