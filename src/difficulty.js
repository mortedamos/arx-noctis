// DIFFICULTY.  Chosen when a game is begun (after the seed), kept in its save (S.diff: 0 Normal, 1 Hard, 2 Nightmare; an older save has none, and is Normal), and only ever LOWERED after that (the pause menu).
// The castle itself is the same on all three: a seed builds the same rooms.
//   pace    monsters, bosses and their shots run on a clock this much faster: walking, leaping, winding up, resting.  Jumps and charges cover the same ground, only quicker (game.js, hurry)
//   hp      a monster's hit points          bossHp  a master's
//   dmg     what a blow takes from the hero: every foe's, and every trap's
//   two, three   the chance that a monster which lets fly one thing at a time (a bone, a fireball, a wisp) lets fly two, or three, instead.  Not the masters: their shots are patterns of their own
//   tells   the masters announce their attacks: the sign and name over their heads, the warning chime and flash, and the painted danger zones.  (What comes out of nowhere - lightning, pillars, falling gears -
//           is marked on every level: without the mark it could only be dodged by luck.)
export const LEVELS = [
  { name: 'Normal', pace: 1, hp: 1, bossHp: 1, dmg: 1, two: 0, three: 0, tells: true, blurb: 'The castle as it was made.' },
  { name: 'Hard', pace: 1.1, hp: 1.25, bossHp: 1.1, dmg: 1.25, two: 0.3, three: 0, tells: false, blurb: 'No warnings. Foes are quicker, tougher and hit harder.' },
  { name: 'Nightmare', pace: 1.25, hp: 1.5, bossHp: 1.33, dmg: 1.5, two: 0.35, three: 0.15, tells: false, blurb: 'No warnings. Far quicker, far tougher, far harsher.' },
];
export const diffOf = S => (S && LEVELS[S.diff] ? S.diff : 0);
export const levelOf = S => LEVELS[diffOf(S)];
// how many a monster lets fly this time (1, 2 or 3)
export const volley = (L, r = Math.random()) => (r < L.three ? 3 : r < L.three + L.two ? 2 : 1);
