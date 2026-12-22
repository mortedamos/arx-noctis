// Procedural castle.  The world seed decides every room's layout; each room is then PROVEN beatable by validate.js
// (real jump physics) before it is accepted.  If a room can't be made valid it falls back to its hand-built layout, so an
// impossible level can never reach the player.
//
//   - corridors are built from segments that respect the jump budget (steps <= 2 rows, gaps <= 3 tiles, platform bridges for
//     anything wider) with "modules" dropped in: save door, double-jump ledge, secret cell, the dash gulf, lore tablets
//   - towers zig-zag upward in 2-3 row hops;  boss arenas get randomised platforms;  sanctuaries are fixed
//   - the macro structure (zones, bosses, ability order, exits, save rooms) never changes, only the rooms' insides
import { B, ZONES, ROOMS as AUTHORED, HOUSES, DOORS, arrangeCandelabras, tidyRoom, inWater } from './rooms.js';
import { makePuzzle } from './puzzle.js';
import { ITEMS, ITEM_ORDER } from './itemdata.js';
const offerOf = (item, o = {}) => ({ item, qty: o.qty || ITEMS[item].pack, price: o.price || ITEMS[item].price, stock: o.stock || 3 });          // what a merchant sells: one pack, for its price, three times at most
import { TILE } from './world.js';
import { moverAt } from './movers.js';
import { validateRoom, checkSpawns, roomOf, surfaces, reach, simulate, simulateChain, deepestFall, findTraps, openGates } from './validate.js';
import { layCavern, MAX_FALL } from './cavern.js';
import { NOOKS, pickNooks, buildNook, clearNooks } from './nooks.js';
import { mulberry32, clamp } from './util.js';
import { packMap, mapCells } from './maplayout.js';
import { makePipes } from './pipelogic.js';

export const GEN_VERSION = 22;          // (22: the Lower Road is an OPEN descent - wider, made of caverns, a split way and stepped terraces; see cavern.js)
//                                        // (21: past the Mire Mother, the Weeping Falls lead down to a shrine and a waystone (her return door is gone); the mire's upper floors are rebuilt.  20: floor caches under cracked floors; the Cooper's House floor breaks (no lever); a taller Stone Bridge Tower; the Belfry's top leads left to a waystone; the Bellfounder's Cache under the Bell Tower Descent.  19: the Lower Road leads down to the Mire; the Restless Tower is now the Ossuary, going DOWN to the Moonlit Chapel; the Freezing Deep and Black Ice Falls lead down to the Frozen Caverns; the Index and Black Stairs climb to the Library and the Throne; the Pier Falls and Bell Tower Descent are serpentines.  18: the Moonlit Chapel is entered from the Great Hall, by a door at the top of a new tall stair between the Entrance Hall and the Portrait Gallery; the Gate of Arx Noctis has one door.  17: the Cistern is entered from under Karluv Bridge, and the Frozen Caverns lie beyond it)
// A change to SOME rooms that leaves every other stone where it was does not call for a new GEN_VERSION (which sends every saved hero back to the start): count it here and name the rooms, and only a hero saved inside one of
// them is moved, to that room's way in.  rooms: the change each one last had.  (1: the Ossuary got its second door, to the Drowned Vault.  2: Letosnik Abyss got its way into the Hoarfrost Plunge.  3: the Frozen Gallery, the Drowned Aqueduct and the Sluice were cut to fit the map.  4: the Broken Wall was shortened to make room for the Knight's Post.  5: the Bell Tower Descent was opened up.  6: the Portrait Gallery was shortened and ends in the Ballroom's door.  7: the city gate went up across the road on the Hill.  8: the city gate's passage became a door to the Cart Road; the Hill ends just past it, and the gate stands at the near end of the Cart Road.  9: short steps were set about the Ballroom.  10: the Frozen Well's door became a passage to the right.  11: the High Tower - a way out of the Entrance Hall's upper floor, and a third door high in the Ballroom.  12: the Falls Shrine got a way on, to the raft over the Black Water.  13: the Reading Gallery was made again, with room for its sliding case.  14: the Black Water was put before the Mire Mother: the Falls Shrine is walled again on the right, and the far bank opens on the Hollow and has an altar.  15: the shut places that finds lie in got six new shapes - see nooks.js - and every corridor with one was laid out afresh; the Cistern rooms cut to fit and the Drowned Vault moved with them.  17: the Deep Graves lost its ice wall and its cracked floor, and a bed of spikes now crosses its foot.)
export const PATCH = { n: 17, rooms: { dg: 17, hr: 16, l1: 15, h5: 1, ls: 2, i1: 15, q3: 15, q1: 15, p1: 4, vd: 5, h2: 15, v0: 8, vt: 8, bl: 11, ic: 10, h1: 11, sf: 14, l3: 15, rl: 14, br: 15, g1: 15, g2: 15, g4: 15, w1: 15, w2: 15, w3: 15, c1: 15, c2: 15, hub2: 15, u1: 15, u4: 15, k1: 15, i3: 15, t1: 15, dv: 15 } };
const MAX_TRY = 60;

// ------------------------------------------------------------------------------------------------ seeded random helpers
const hashStr = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
function makeRng(seed, id, attempt) {
  const f = mulberry32((Math.imul(seed | 0, 0x9e3779b1) ^ hashStr(id) ^ Math.imul(attempt + 1, 0x85ebca6b)) >>> 0);
  const r = { f, i: (a, b) => a + Math.floor(f() * (b - a + 1)), pick: a => a[Math.floor(f() * a.length)], chance: p => f() < p };
  r.shuffle = a => { const o = [...a]; for (let k = o.length - 1; k > 0; k--) { const j = Math.floor(f() * (k + 1)); [o[k], o[j]] = [o[j], o[k]]; } return o; };
  r.wpick = table => { let t = 0; for (const [, w] of table) t += w; let x = f() * t; for (const [k, w] of table) if ((x -= w) < 0) return k; return table[0][0]; };
  return r;
}

// ------------------------------------------------------------------------------------------------ the castle's blueprint
// (ids, zones, secrets and the order of everything are fixed; sizes and layouts are randomised)
//
// The castle has seven zones, each with ONE look (so a level never mixes tilesets):
//   6 Prague  ->  1 Graveyard  ->  (the Waystone Glade, the Mire Road, the Gate of Arx Noctis, the Quiet Corner) [7 Weeping Swamp | 2 Great Hall (whose Restless Tower has the door up to the 3 Moonlit Chapel)]  ->  (the Crossing Waystone, the Barricaded Gallery, the Archive Passage, the Throne Approach) [4 Crypts | 8 Clockwork Dungeon | 5 Shadow Throne]   (see CHAINS / PAIRS below)
//   and, under Prague's Karluv Bridge (a door in the river-side pier, reached by a fall and a dash): 9 Cistern -> (an ice wall that only fire melts) -> 11 Frozen Caverns
// Every zone opens with a WAYSTONE chamber (the teleport room), has a boss at its far end, and a sanctuary (save room) off one of its corridors.
const T1 = 'ARX NOCTIS SWALLOWED THE SUN LONG AGO. ONLY A STRANGER FOOLISH ENOUGH TO ENTER WILL SEE IT RISE AGAIN.';
// how each zone's weather / light looks (shared by all its rooms, including the waystone chamber)
const LOOK = {
  6: { weather: 'embers', ambient: 0.34, horizon: 12, tint: [0.16, 0.05, 0.0], vig: 0.55 },
  1: { weather: 'rain', storm: true, ambient: 0.12, horizon: 12 },
  7: { weather: 'wisps', wisps: 4, ambient: 0.16, horizon: 12, tint: [0.0, 0.03, 0.02] },          // (weather 'wisps' = drifting motes; wisps: 4 = four will-o'-the-wisps, see fx.js)
  2: { weather: 'dust', ambient: 0.35, horizon: 12 },
  3: { weather: 'wisps', ambient: 0.3, horizon: 12 },
  4: { weather: 'wisps', wisps: 3, ambient: 0.34, horizon: 12, tint: [0.0, 0.04, 0.06], vig: 0.6 },          // the Crypts: cold, ghost-lit
  5: { weather: 'mist', ambient: 0.58, horizon: 12, vig: 0.7, tint: [0.03, 0.0, 0.04] },
  9: { weather: 'mist', ambient: 0.3, horizon: 12, tint: [0.0, 0.04, 0.07], vig: 0.6 },          // the Cistern: cold, wet, teal
  8: { weather: 'steamworks', ambient: 0.36, horizon: 12, tint: [0.07, 0.04, 0.0], vig: 0.6 },          // the Clockwork Dungeon: brass-lit, with sparks
  10: { weather: 'pages', ambient: 0.3, horizon: 12, tint: [0.07, 0.035, 0.0], vig: 0.6 },          // the Library of Ages: lamplit, motes of paper dust
  11: { weather: 'snow', wisps: 6, ambient: 0.4, horizon: 12, tint: [0.0, 0.04, 0.09], vig: 0.55 },          // the Frozen Caverns: cold blue, snow drifting down
};
// the Parapets' open sky, and how their wall is broken (see genCorridor: mostly gaps and stepping stones)
const PARAPET = { weather: 'rain', storm: true, ambient: 0, horizon: 12, tint: [0.02, 0.02, 0.05], vig: 0 };          // (ambient 0: out under the sky, no darkness laid over the view)
const BROKEN = [['flat', 14], ['step', 10], ['pit', 22], ['bridge', 14], ['block', 9], ['stairs', 7], ['loot', 6], ['chasm', 14], ['wall', 6], ['ferry', 5]];
const SPEC = {
  // ======== ZONE 6 - PRAGUE (Gothicvania Town): calm at dusk until the Cinder Warden's torches (VillageScene), then it burns
  v0: { kind: 'authored', zone: 6, name: 'The Hill Above Prague' },
  vq: { kind: 'authored', zone: 6, name: 'Under the Yew', parent: 'v0', hidden: true },          // (a secret: a hollow to the left of the hill with the last page in it - no arrow, no label, not on the map)
  vt: { kind: 'authored', zone: 6, name: 'The Cart Road' },          // (the way down from the hill to the city: a gentle place to learn the controls by playing, with no signs - see rooms.js)
  v1: { kind: 'authored', zone: 6, name: 'Market Street' },
  tv: { kind: 'teleport', zone: 6, name: 'Waystone Square', outdoor: true, opts: LOOK[6] },
  // The ORLOJ TOWER: a locked door high on a ledge in Smouldering Lane (it needs the Key of Tin and the double jump) leads in.  The great astronomical clock hangs in the middle of the shaft; the door to the Clockwork Dungeon is on the landing beside it.
  ot: { kind: 'tower', zone: 8, name: 'The Orloj Tower', areaLabel: 'The Orloj Tower', parent: 'v2', orloj: true, w: [30, 34], h: [40, 46], top: [11, 13], opts: { ...LOOK[8], ambient: 0.36 }, abilities: ['djump'], topItem: { kind: 'astrolabe', id: 'got_astrolabe' },
    mods: [{ t: 'tablet', id: 'tab18', text: 'THE CLOCK STILL KEEPS PRAGUE\'S HOUR. THE APOSTLES STILL WALK IN THEIR WINDOWS, AND THE SUN IS STILL ON ITS DIAL. IT IS THE ONLY SUN LEFT.' }], candles: [3, 3], barrels: [1, 1], mix: { skeleton: [1, 2], ghost: [1, 1], fireskull: [2, 2], bat: [2, 2], sorcerer: [1, 1] } },
  // THE BOILER LOFT: a loft of brass and steam above the Orloj's clock, where the Boiler Golem keeps the fires.  Its door is the one on the tower's top landing; the door on its far side (to the Clockwork Dungeon) is sealed by a sigil until the golem is dead.
  og: { kind: 'arena', zone: 8, name: 'The Boiler Loft', areaLabel: 'The Orloj Tower', parent: 'ot', loft: true, w: [44, 50], h: 14, boss: 'golem', reward: 'athanor', plats: 0, abilities: ['djump'], decor: 'brazier', candles: [2, 2], jets: 2, jetGap: 12,
    opts: { ...LOOK[8], ambient: 0.32, boss: 'golem', music: 'boss' } },
  v2: { kind: 'corridor', zone: 6, name: 'Smouldering Lane', crown: { h: 544, id: 'v2_crown' }, tall: 26, w: [90, 104], outdoor: true, opts: LOOK[6],
    mods: [{ t: 'door', to: 'sv', kind: 'wood' }, { t: 'door', to: 'hv4', kind: 'house', tag: 'cooper' }, { t: 'djLedge', kind: 'atkup', id: 'v2_atk' }, { t: 'djLedge', kind: 'hpup', id: 'v2_hp' }, { t: 'tablet', id: 'tab9', near: 'start', text: 'THE BELLS WERE THE FIRST TO FALL SILENT. THE PRIEST BARRED THE CHAPEL DOOR AND PRAYED. IT DID NOT HELP.' }],
    candles: [3, 5], barrels: [1, 2], mix: { zombie: [2, 3], skeleton: [1, 2], hound: [1, 1], bat: [1, 2], fireskull: [1, 1], villager: [1, 2] } },
  v3: { kind: 'tower', zone: 6, name: 'The Bell Tower', bell: true, chase: true, w: [28, 32], h: [34, 38], top: [8, 10], opts: { ...LOOK[6], ambient: 0.4 },
    mods: [{ t: 'tablet', id: 'tab10', text: 'HE CALLS IT MERCY, TO BURN WHAT HE CANNOT PROTECT. THE WARDEN WAITS IN THE SQUARE BELOW THE HILL ROAD.' }], topItem: { kind: 'hpup', id: 'v3_hp' }, candles: [3, 4], mix: { bat: [2, 3], fireskull: [2, 3], zombie: [1, 2] } },          // (a max HP up on the top landing, where a max MP up used to lie)
  // THE BELL TOWER DESCENT: back down to street level.  In at the top on the left (off the Bell Tower's top landing), down a ragged serpentine, out along the floor on the right into the Burning Square.  As tall as the Bell Tower.
  vd: { kind: 'shaft', sameHeightAs: 'v3', open: true, trapFloor: { room: 'vdh', tx: 13, gy: 3 }, bottomEdge: true, S: 6, G: 8, zone: 6, name: 'Bell Tower Descent', w: [34, 35], h: [34, 38], top: [8, 10], opts: { ...LOOK[6], ambient: 0.4, weather: '' }, torchEvery: 1, barrels: [1, 1], foes: [['bat', 2], ['fireskull', 1], ['zombie', 1]] },
  // under its foot, through a stretch of cracked floor (the Alembic Strike): one room with a hoard in it, and a door back up
  vdh: { kind: 'hoardwell', zone: 6, name: "The Bellfounder's Cache", parent: 'vd', below: 'vd' },
  vb: { kind: 'arena', zone: 6, name: 'The Burning Square', w: [40, 46], outdoor: true, boss: 'cinder', reward: 'mantle', plats: 2, rise: 3, seal: 'both', candles: [3, 3], decor: 'village',
    opts: { ...LOOK[6], boss: 'cinder', music: 'boss' } },
  // THE STONE BRIDGE TOWER: the Gothic gate at the foot of the bridge (the game's year is 1541: the names "Old Town Bridge Tower" and "Charles Bridge" are younger), calm, with an altar in its gateway - the first place to save after the Cinder Warden - and a scaffold up its front to a gallery with a secret
  vs: { kind: 'gatetower', zone: 6, name: 'The Stone Bridge Tower', outdoor: true, opts: LOOK[6] },
  // KARLUV BRIDGE: the old stone bridge over the Vltava, between the burning city and the road to the Graveyard.  The castle's one open-air platforming run: broken spans, rubble and
  // stepping stones over the river (a fall is the river: spikes under the water), saints on the parapet, and a cracked wall hiding a prize.  Entered by a hero with only a single jump.
  br: { kind: 'corridor', zone: 6, name: 'Karluv Bridge', areaLabel: 'Karluv Bridge', bridge: true, under: 18, w: [96, 112], outdoor: true, opts: { ...LOOK[6], weather: 'mist', fog: 0.4, ambient: 0.4 },          // (no drifting embers on the bridge: a river mist)
   
    mods: [{ t: 'cell', gate: 'crack', kind: 'hpup', id: 'br_hp' }, { t: 'tablet', id: 'tab19', near: 'start', text: 'THIRTY SAINTS STAND WATCH ON THIS BRIDGE, AND NOT ONE COULD STOP THE FIRE. THE VLTAVA TAKES WHAT FALLS. THE TOLL-KEEPERS KEPT A CELLAR UNDER THE STONES, WHERE THE OLD WATERWORKS BEGIN, AND I HAVE ALWAYS WONDERED ABOUT THE PLANKS IN THE DECK.' }],
    candles: [3, 4], mix: { zombie: [1, 2], skeleton: [2, 3], hound: [1, 1], bat: [2, 3], fireskull: [2, 2] } },
  sv: { kind: 'sanctuary', zone: 6, name: 'Chapel Cellar', parent: 'v2' },
  // behind one of the burning houses on the Lane: the Alchemist's Quarters (an ice wall across them: Sulphur), and under them the Chamber of Seven Furnaces (late: placed by joinFurnaces, so nothing already there moves)
  aq: { kind: 'quarters', zone: 6, name: "The Alchemist's Quarters", late: true, abilities: ['djump'] },
  af: { kind: 'furnaces', zone: 6, name: 'Chamber of Seven Furnaces', late: true, abilities: ['djump'] },
  // the houses of the village can be entered (UP at the door): calm people inside, who give you something for listening
  hv1: { kind: 'interior', zone: 6, name: "Weaver's Cottage", parent: 'v1', look: 'cottage', npcs: [2, 2] },
  hv2: { kind: 'interior', zone: 6, name: "Smith's House", parent: 'v1', look: 'cottage', npcs: [1, 2], sellers: 1 },
  hv3: { kind: 'interior', zone: 6, name: "Baker's House", parent: 'v1', look: 'cottage', npcs: [2, 3] },
  // the Cooper's house stands EMPTY, and keeps a secret: a stretch of its floor is cracked, and gives way to the Alembic Strike, over the Cooper's cellar (hc), where a fifth Keeper has set up shop (shk)
  hv4: { kind: 'interior', zone: 6, name: "Cooper's House", parent: 'v2', look: 'cottage', empty: true, trapdoor: { room: 'hc', tx: 14, gy: 3 } },
  hc: { kind: 'cellar', zone: 6, name: "The Cooper's Cellar", parent: 'hv4', exitTo: 'v2', exitTag: 'cooper', shop: 'shk' },
  shk: { kind: 'shop', zone: 6, name: 'The First Bargain', parent: 'hc', tier: 0, wares: ['crystal'] },

  // ======== ZONE 1 - THE GRAVEYARD APPROACH (Gothicvania Cemetery)
  tg: { kind: 'teleport', zone: 1, name: 'Waystone Crossroads', outdoor: true, opts: LOOK[1] },
  g1: { kind: 'corridor', zone: 1, name: 'Iron Gate', w: [80, 92], outdoor: true, deck: true, opts: { ...LOOK[1], ambient: 0.1 },
    mods: [{ t: 'skull', id: 'skull1' }, { t: 'tablet', id: 'tab1', near: 'start', text: T1 }, { t: 'deckDoor', to: 'ga', kind: 'crypt' }, { t: 'cell', gate: 'crack', chest: true, kind: 'key', id: 'key_grave' }], candles: [3, 5], mix: { zombie: [2, 3], skeleton: [1, 1], bat: [1, 1] } },
  g2: { kind: 'corridor', zone: 1, name: 'Grave Hollow', w: [78, 92], outdoor: true, opts: { ...LOOK[1], fog: 0.85 },
    mods: [{ t: 'door', to: 's1', kind: 'crypt' }, { t: 'djLedge', kind: 'hpup', id: 'g2_hp' }, { t: 'cell', gate: 'barricade', kind: 'atkup', id: 'g2_atk' }, { t: 'tablet', id: 'tab2', text: 'THE DEAD HERE DO NOT REST. STRIKE THEM DOWN - OR BE LAID BESIDE THEM.' }],
    candles: [4, 6], mix: { skeleton: [2, 3], zombie: [2, 3], hound: [1, 2], bat: [2, 2] } },
  g4: { kind: 'corridor', zone: 1, name: 'The Mourning Fields', w: [70, 84], outdoor: true, deck: true, opts: { ...LOOK[1], fog: 0.7 },
    mods: [{ t: 'cell', gate: 'crack', kind: 'mpup', id: 'g4_mp' }, { t: 'door', to: 'vg', kind: 'crypt', key: 'key_grave' }, { t: 'tablet', id: 'tab11', text: 'THE VILLAGERS WHO FELL ARE BURIED HERE. THEY WALK AGAIN, LOOKING FOR THEIR HOMES.' }],
    candles: [3, 5], mix: { zombie: [2, 3], skeleton: [2, 2], hound: [1, 2], bat: [2, 2], wyrm: [1, 1] } },
  g3: { kind: 'arena', zone: 1, name: "Baelphegaz's Court", w: [36, 42], outdoor: true, boss: 'beast', reward: 'djump', plats: 2, rise: 3, seal: 'both', candles: [3, 3], decor: 'brazier',
    opts: { ...LOOK[1], ambient: 0.16, boss: 'beast', music: 'boss' } },
  // THE PIT OF DESPAIR: a very short room after Baelphegaz - a few bats, a few easy planks over what looks like a bottomless pit.  It IS one, in its way: falling out of the bottom drops you into the Abyss (see Game.enterAbyss)
  pd: { kind: 'despair', zone: 1, name: 'The Pit of Despair', outdoor: true, abilities: ['djump'], abyss: 'ls', opts: { ...LOOK[1], ambient: 0.1, fog: 0.25 } },
  // LETOSNIK ABYSS: a very long fall (waterfalls down the rock), a pool at the bottom, a few chests and, on a ledge, a page.  A door leads back up to the start of the Pit of Despair.
  ls: { kind: 'abyss', zone: 1, name: 'Letosnik Abyss', parent: 'pd', theme: 'cave', opts: { ...LOOK[9], tint: [0.045, 0.03, 0.012], ambient: 0.5, wisps: 8, music: 'zone9' } },          // (a natural cave: its own rock tiles and backdrop - see THEME.cave and drawCave in world.js)
  // THE HOARFROST PLUNGE: off the foot of the Abyss to the LEFT, down to the top of the Icefall - where the Abyss's water goes (see genPlunge and joinPlunge)
  hp: { kind: 'plunge', zone: 11, name: 'The Hoarfrost Plunge', areaLabel: 'The Hoarfrost Plunge', theme: 'cave', abilities: ['djump'], opts: { ...LOOK[9], tint: [0.025, 0.035, 0.045], ambient: 0.28, wisps: 8, vig: 0.5 } },          // (of the Frozen Caverns: their music, their name, their strength of foe)
  s1: { kind: 'sanctuary', zone: 1, name: "Gravekeeper's Crypt", parent: 'g2' },
  // the vaults: a locked door (its padlock is drawn over it), a key found earlier in the same zone, a chest behind it.  They are optional treasure rooms, so no castle can be locked out by one.
  sr: { kind: 'interior', zone: 1, name: 'The Reliquary', parent: 'hr', look: 'crypt', theme: 'chapel', ambient: 0.36, tint: [0.02, 0.03, 0.08], npcs: [0, 0], page: 3 },          // (behind the door the six skulls open: a page of the story)
  vg: { kind: 'interior', zone: 1, name: "The Gravekeeper's Vault", parent: 'g4', look: 'vault', theme: 'chapel', ambient: 0.42, tint: [0.02, 0.05, 0.01], npcs: [0, 0], chest: { kind: 'hpup', id: 'vg_chest' } },
  ga: { kind: 'interior', zone: 1, name: "Gravedigger's Shed", parent: 'g1', look: 'crypt', theme: 'chapel', npc: { kind: 'bearded', title: 'GRAVEDIGGER', text: 'THEY WALK AGAIN, AND I HAVE RUN OUT OF GROUND TO PUT THEM IN. THE HOLLOW BEYOND IS WORSE THAN THE GATE. TAKE THIS - IT HAS CLEARED MORE GRAVES THAN I CAN COUNT.', again: 'DIG DEEP. NEVER LOOK DOWN THE HOLE.', gifts: ['it_torch', 'it_torch'], sells: { item: 'torch', price: 40 } } },

  // ======== ZONE 7 - THE WEEPING SWAMP (Gothicvania Swamp) - you arrive with the Raven Feather
  // THE LOWER ROAD: the way down from the Mire Road to the Weeping Mire, past ledges of black earth and standing water
  // two more PUZZLE ROOMS off the shafts (see puzzle.js).  THE WISP CAUSEWAY: four bog vents and four levers; the first, third and fourth must burn.  Lever 1 toggles vents 1 and 2; lever 2 lights 2 and puts out 3; lever 3
  // toggles 3 and 4; lever 4 puts out 1 and toggles 4.  (Counted 0..3 here.)
  wv: { kind: 'interior', zone: 7, name: 'The Wisp Causeway', parent: 'lr', look: 'puzzle', w: [24, 24], theme: 'swamp', ambient: 0.36, tint: [0.0, 0.05, 0.03], fog: 0.22, empty: true, puzzle: { look: 'vent', foes: ['swampspider', 'swampthing', 'ghost'], count: 4, start: [], goal: [0, 2, 3], rules: [{ flip: [0, 1] }, { on: [1], off: [2] }, { flip: [2, 3] }, { off: [0], flip: [3] }], chest: { kind: 'seal', id: 'wv_chest' } } },
  // THE GLACIAL LATTICE: a beam of light through three lenses (a bit set = CLEAR); 1 and 3 clear and 2 frosted split it onto both side crystals.  Lever 1 toggles lens 1 and frosts 2; lever 2 toggles 2 and 3; lever 3
  // clears 1 and toggles 3.  No start needs more than two pulls, so it starts where two are needed (hardest)
  lz: { kind: 'interior', zone: 11, name: 'The Glacial Lattice', parent: 'fb', look: 'puzzle', w: [24, 24], theme: 'ice', ambient: 0.34, tint: [0.0, 0.03, 0.08], empty: true, puzzle: { look: 'lens', foes: ['wraith', 'frostwyrm', 'skeleton'], count: 3, hardest: true, goal: [0, 2], rules: [{ flip: [0], off: [1] }, { flip: [1, 2] }, { on: [0], flip: [2] }], chest: { kind: 'seal', id: 'lz_chest' } } },
  lr: { kind: 'cavern', zone: 7, name: 'The Lower Road', mapTall: 1, sideDoor: { to: 'wv' }, stallDoor: { to: 'shr' }, w: [44, 48], T: 7, deep: 72, water: { pools: 4 }, barrels: [1, 2], abilities: ['djump'], theme: 'swamp', opts: { ...LOOK[7], ambient: 0.34, weather: null, fog: 0.4 }, foes: [['swampthing', 3], ['zombie', 3], ['swampspider', 2], ['ghost', 2], ['bat', 2]] },
  tw: { kind: 'teleport', zone: 7, name: 'Waystone Boardwalk', outdoor: true, abilities: ['djump'], opts: LOOK[7] },
  w1: { kind: 'corridor', zone: 7, name: 'Mire Edge', w: [88, 102], outdoor: true, abilities: ['djump'], pools: [0, 3], opts: { ...LOOK[7], fog: 0.75 },
    mods: [{ t: 'skull', id: 'skull2' }, { t: 'djLedge', kind: 'hpup', id: 'w1_hp' }, { t: 'cell', gate: 'crack', chest: true, kind: 'key', id: 'key_mire' }, { t: 'tablet', id: 'tab12', near: 'start', text: 'THE MIRE TAKES WHAT THE GRAVE REFUSES. DO NOT STAND STILL.' }],
    candles: [3, 5], barrels: [2, 3], mix: { zombie: [1, 2], skeleton: [1, 2], bat: [1, 2], swampspider: [2, 3], swampthing: [1, 1] } },
  w2: { kind: 'corridor', zone: 7, name: 'Weeping Hollow', w: [80, 94], outdoor: true, abilities: ['djump'], deck: true, pools: [0, 3], opts: { ...LOOK[7], fog: 0.9 },
    mods: [{ t: 'door', to: 'sw', kind: 'wood' }, { t: 'door', to: 'vw', kind: 'crypt', key: 'key_mire' }, { t: 'cell', gate: 'crystal', kind: 'mpup', id: 'w2_mp' }],
    candles: [4, 6], barrels: [2, 3], mix: { swampspider: [2, 3], swampthing: [2, 2], hound: [1, 2], bat: [2, 2], skeleton: [1, 2] } },
  w3: { kind: 'corridor', zone: 7, name: 'Drowned Boardwalk', w: [80, 94], outdoor: true, abilities: ['djump'], deck: true, pools: [0, 3], opts: { ...LOOK[7], fog: 0.8 },
    mods: [{ t: 'cell', gate: 'crack', kind: 'atkup', id: 'w3_atk' }, { t: 'deckDoor', to: 'wa', kind: 'wood' }, { t: 'tablet', id: 'tab13', text: 'SOMETHING SINGS BENEATH THE WATER. IT KNOWS YOUR NAME.' }],
    candles: [4, 5], barrels: [2, 3], mix: { swampthing: [2, 3], swampspider: [2, 3], zombie: [1, 2], bat: [2, 2], wyrm: [1, 1] } },
  wb: { kind: 'arena', zone: 7, name: "The Mother's Hollow", w: [40, 46], outdoor: true, abilities: ['djump'], boss: 'bramble', reward: 'lantern', plats: 3, rise: 3, seal: 'both', flyRow: 6, candles: [3, 3], decor: 'swamp',
    opts: { ...LOOK[7], boss: 'bramble', music: 'boss', fog: 0.45 } },
  // beyond the Mother: THE WEEPING FALLS, a short way down among waterfalls to two pools.  A sign in the middle of the floor points the way: to the LEFT a waystone, to the RIGHT a shrine to save at
  wf: { kind: 'shaft', zone: 7, name: 'The Weeping Falls', w: [28, 32], T: 7, S: 6, G: 6, levels: [3, 3], bends: [0, 0], lastOpen: 'M', bottomEdge: true, bottomSpur: true, floorPools: true, cascades: true, signpost: 'falls', signText: 'TO THE LEFT - THE WAYSTONE.  TO THE RIGHT - THE SHRINE.', torchEvery: 2, abilities: ['djump'], theme: 'swamp', opts: { ...LOOK[7], ambient: 0.4, weather: null, fog: 0.35 }, foes: [] },
  sf: { kind: 'sanctuary', zone: 7, name: 'Falls Shrine', openL: true },
  // between the Drowned Boardwalk and the Mother, THE BLACK WATER: a river crossed on a raft (ferry.js) - a long ride, with things that climb aboard, spiders that let themselves down, bats, drowned ghosts, and smiles that watch from the dark and
  // spit what the wizards throw.  On the far bank a waystone and a find (no altar to save at); the Hollow lies just past it.
  rv: { kind: 'river', zone: 7, name: 'The Black Water', theme: 'swamp', abilities: ['djump'], opts: { ...LOOK[7], ambient: 0.36, weather: null, fog: 0.3, wisps: 2 } },
  rl: { kind: 'teleport', zone: 7, name: 'Waystone Far Bank', outdoor: true, w: [30, 32], find: { kind: 'tinctura', id: 'rl_tinct' }, abilities: ['djump'], opts: LOOK[7] },
  tm: { kind: 'teleport', zone: 7, name: 'Waystone Pools', outdoor: true, deadLeft: true, abilities: ['djump'], opts: LOOK[7] },
  sw: { kind: 'sanctuary', zone: 7, name: 'Boardwalk Chapel', parent: 'w2' },
  vw: { kind: 'interior', zone: 7, name: "The Ferryman's Vault", parent: 'w2', look: 'vault', theme: 'hall', ambient: 0.42, tint: [0.0, 0.06, 0.03], npcs: [0, 0], chest: { kind: 'mpup', id: 'vw_chest' } },
  wa: { kind: 'interior', zone: 7, name: "Fisherman's Hut", parent: 'w3', look: 'hut', theme: 'hall', tint: [0.0, 0.05, 0.02], npc: { kind: 'hatman', title: 'FISHERMAN', text: 'SOMETHING SINGS BENEATH THE BOARDS AT NIGHT. I STOPPED FISHING. I START COUNTING THE NOTES INSTEAD. TAKE THIS, AND KEEP MOVING.', again: 'IT HAS NOT SUNG FOR TWO NIGHTS. I DO NOT LIKE THE QUIET.', gifts: ['it_salt', 'it_marrow'], sells: { item: 'marrow', price: 40 } } },

  // ======== ZONE 2 - THE GREAT HALL
  th: { kind: 'teleport', zone: 2, name: 'Waystone Vestibule', opts: LOOK[2] },
  // the top of the Belfry: out to the LEFT of the stair's top landing, a small chamber with a waystone - the way back from the end of the Great Hall's branch (a SPUR: see below)
  tbf: { kind: 'teleport', zone: 2, name: 'Waystone Belfry', deadLeft: true, opts: LOOK[2] },
  h1: { kind: 'corridor', zone: 2, name: 'Entrance Hall', w: [82, 92], deck: true, upperExit: true, opts: { ...LOOK[2], ambient: 0.34 },
    mods: [{ t: 'skull', id: 'skull3' }, { t: 'door', to: 's2', kind: 'wood' }, { t: 'deckDoor', to: 'ha', kind: 'wood' }, { t: 'deckDoor', to: 'mr', kind: 'crypt' }, { t: 'tablet', id: 'tab3', near: 'start', text: 'THE GREAT HALL ONCE RANG WITH FEASTING. NOW THE FACES ON THE WALLS WATCH - AND SOME OF THEM WATCH BACK.' }],
    candles: [4, 6], barrels: [2, 4], mix: { bat: [3, 3], ghost: [1, 1], zealot: [3, 5] } },
  // THE HIGH TOWER, out of the Entrance Hall's upper floor on the right (a SPUR): half way up it the UPPER HALL leads across to the top of the Ballroom, and on its roof is THE PINNACLE (see genKeepTower, genUpperHall, genPinnacle)
  kt: { kind: 'keeptower', zone: 2, name: 'The High Tower', opts: { ...LOOK[2], ambient: 0.34 } },
  uh: { kind: 'upperhall', zone: 2, name: 'The Upper Hall', opts: { ...LOOK[2], ambient: 0.36 } },
  pn: { kind: 'pinnacle', zone: 2, name: 'The Pinnacle', parent: 'kt', opts: { ...PARAPET, music: 'zone12' } },
  // THE WARDER'S CHAMBER: one screen of the Great Hall between the Entrance Hall and the Portrait Gallery, with an iron grate in its floor and a lever beside it.  Under the grate:
  wc: { kind: 'warder', zone: 2, name: "The Warder's Chamber", into: 'h5', opts: { ...LOOK[2], ambient: 0.42 },
    mods: [{ t: 'tablet', id: 'tabstair', near: 'start', text: 'THE PORTRAIT GALLERY LIES ACROSS, TO THE RIGHT. THE GRATE LEADS DOWN INTO THE OSSUARY. FAR BELOW IT, THE MOONLIT CHAPEL.' }] },
  // THE OSSUARY: a sinister drop under the Warder's Chamber.  The hero falls in from above; a long ragged serpentine leads down through walls and planks of bone, full of skeletons, to the door of the Moonlit Chapel at the bottom
  // (locked by two sigils: the Phantom Steed and the Rimewyrm - the only way into the Chapel).  Half way down, a way out to the LEFT leads to a waystone: the way back, for there is no climbing out through the grate.  It plays the Crypts' music.
  // The Chapel's door stands in the RIGHT-hand corner of its foot; in the left-hand corner a second door goes down into the Drowned Vault (footLeft; so the last drop is in the middle: lastOpen).
  h5: { kind: 'shaft', zone: 2, name: 'The Ossuary', w: [28, 32], T: 6, S: 6, G: 6, levels: [9, 9], fallIn: true, sideRoom: 'ob', lastOpen: 'M', footLeft: { to: 'dv', tag: 'vault', kind: 'crypt' }, footSpur: true, chest: { kind: 'tinctura', id: 'h5_tinct' }, spikes: true, boneWalls: true, dress: 'bones', torchEvery: 2, barrels: [1, 2], abilities: ['djump'], opts: { ...LOOK[2], ambient: 0.3, tint: [0.03, 0.02, 0.02], vig: 0.66, music: 'zone4' },
    foes: [['skeleton', 14], ['fireskull', 2]] },
  // THE BONE HALL: out through the Ossuary's left-hand wall at its foot, a long dead end of skeletons and bone wyrms; the greatest of them lies at the far end, on the chests (see genBoneHall)
  bh: { kind: 'bonehall', zone: 2, name: 'The Bone Hall', abilities: ['djump'], opts: { ...LOOK[2], ambient: 0.3, tint: [0.03, 0.02, 0.02], vig: 0.66, music: 'zone4' }, mods: [{ t: 'tablet', id: 'tabbone', near: 'start', text: 'HERE THE CASTLE THROWS WHAT IT HAS NO MORE USE FOR. THE OLDEST THING IN THE HEAP HAS NOT HEARD THAT IT IS DEAD.' }] },
  dg: { kind: 'barrow', zone: 1, name: 'The Deep Graves', late: true, abilities: ['djump'], opts: { ambient: 0.34, tint: [0.02, 0.02, 0.04], vig: 0.55, music: 'zone4', weather: 'dust' } },          // (late: placed on the map after the packing, by joinBarrow)
  gw: { kind: 'greatwork', zone: 1, name: 'The Great Work', late: true, abilities: ['djump'], opts: { ambient: 0.32, tint: [0.03, 0.02, 0.05], vig: 0.6, music: 'zone4' } },
  ob: { kind: 'teleport', zone: 2, name: 'Waystone Undercroft', deadLeft: true, boneWalls: true, opts: { ...LOOK[2], ambient: 0.32, tint: [0.03, 0.02, 0.02], vig: 0.66 } },
  // THE DROWNED VAULT: where the mire has broken into the bone cellars - a short cut from the foot of the Ossuary down to the Weeping Hollow, shut by a gate whose lever is on the Ossuary side (see genDrowned and joinVault)
  dv: { kind: 'drowned', zone: 7, name: 'The Drowned Vault', theme: 'swamp', abilities: ['djump'], opts: { ...LOOK[7], ambient: 0.34, weather: null, fog: 0.35, wisps: 2 } },
  // THE PORTRAIT GALLERY ends against stone: the way on is a balcony at its far end, with the door up to the Ballroom (endBalcony).  It is cut to six map cells, and the seventh that it used to have is the Anteroom's.
  h2: { kind: 'corridor', zone: 2, name: 'Portrait Gallery', w: [58, 70], fit: 6, closedRight: true, endBalcony: { to: 'bl' }, levers: 1, opts: { ...LOOK[2], ambient: 0.36 }, secretDoor: { to: 'sit', hid: 'h2_portrait', portrait: true, head: 4 },
    mods: [{ t: 'djLedge', kind: 'mpup', id: 'h2_mp' }, { t: 'cell', gate: 'crystal', kind: 'hpup', id: 'h2_hp' }, { t: 'cell', gate: 'crack', kind: 'mpup', id: 'h2_mp2' }, { t: 'door', to: 'vh', kind: 'crypt', key: 'key_hall' }],
    candles: [4, 5], barrels: [2, 3], mix: { skeleton: [1, 1], ghost: [2, 2], fireskull: [1, 1], bat: [2, 2], wyrm: [1, 1], zealot: [4, 4] } },
  // THE SITTERS' ROOM, behind one of the gallery's pictures (see genSitters, and sitters.js)
  sit: { kind: 'sitters', lair: true, zone: 2, name: "The Sitters' Room", parent: 'h2', underDoor: true, opts: { ...LOOK[2], ambient: 0.1 } },          // (every lamp lit: here the lower the ambient, the lighter)
  // THE BALLROOM, over the far end of the gallery: see genBallroom.  Its dancers move in three-time (src/dancers.js).
  bl: { kind: 'ballroom', zone: 2, name: 'The Ballroom', parent: 'h2', mapOver: 1 },
  // THE ANTEROOM: a quiet room with an altar between the Ballroom's way out and the Phantom Stable (nothing to find, nothing to fight)
  an: { kind: 'anteroom', zone: 2, name: 'The Anteroom' },
  h4: { kind: 'arena', zone: 2, name: 'Phantom Stable', w: [40, 46], boss: 'nightmare', reward: 'dash', plats: 2, rise: 3, seal: 'both', abilities: ['djump'], decor: 'torch',
    opts: { weather: 'embers', ambient: 0.3, horizon: 12, boss: 'nightmare', music: 'boss' } },
  h3: { kind: 'tower', zone: 2, name: 'Belfry Stairs', w: [28, 32], h: [34, 40], top: [8, 10], topLeft: true, topRight: true, opts: { ...LOOK[2], ambient: 0.4 }, topItem: { kind: 'key', id: 'key_hall' },
    mods: [{ t: 'tablet', id: 'tab4', text: 'THE BELFRY STAIRS CLIMB TO THE CHAPEL. THE BELLS HAVE NOT RUNG SINCE THE LORD DESCENDED.' }], candles: [3, 4], barrels: [1, 2], mix: { bat: [3, 3], ghost: [1, 1], fireskull: [2, 2], zealot: [3, 3] } },
  s2: { kind: 'sanctuary', zone: 2, name: 'Hall Sanctuary', parent: 'h1' },
  vh: { kind: 'interior', zone: 2, name: "The Steward's Vault", parent: 'h2', look: 'vault', theme: 'hall', ambient: 0.42, tint: [0.05, 0.03, 0.0], npcs: [0, 0], chest: { kind: 'atkup', id: 'vh_chest' } },
  ha: { kind: 'interior', zone: 2, name: "Servants' Quarters", parent: 'h1', look: 'study', theme: 'hall', npc: { kind: 'woman', title: 'LAST SERVANT', text: 'THE LORD DISMISSED US ALL AT DUSK, BUT THE PICTURES WOULD NOT STOP WATCHING. I HID. I AM VERY GOOD AT HIDING. HERE - IT IS NOT MUCH, BUT IT IS HONEST.', again: 'THERE IS A MIRROR BEHIND THE OTHER DOOR UPSTAIRS. I DO NOT LOOK AT IT. NEITHER SHOULD YOU.', gifts: ['it_bandage', 'heart', 'it_dagger'], sells: { item: 'bandage', price: 70 } } },

  // another OPTIONAL boss: a second door on the upper floor of the Entrance Hall opens on a room with a great mirror on the back wall.  Walk in front of it and meet your reflection in the middle: the glass cracks and
  // your reflection crashes out, in silver and violet, and fights with a sword and the very items you carry (the fight is sealed in until it falls; it leaves a mana container)
  mr: { kind: 'arena', lair: true, mirror: true, zone: 2, name: 'The Mirror Room', parent: 'h1', w: [42, 46], boss: 'mirror', reward: 'shard', plats: 2, rise: 3, candles: [2, 2], decor: 'torch',
    opts: { ...LOOK[2], ambient: 0.26, tint: [0.02, 0, 0.08], vig: 0.62, boss: 'mirror', music: 'boss' } },

  // ======== ZONE 3 - THE MOONLIT CHAPEL
  tc: { kind: 'teleport', zone: 3, name: 'Waystone Chancel', opts: LOOK[3] },
  // ======== ZONE 12 - THE PARAPETS: the open walls of the keep under a storm, east from the top of the Belfry Stairs to the Black Stair, looking down on the lands below (see drawVista in world.js).  They run on from the Belfry's
  // top landing (the end of the Great Hall's chain) and meet a landing near the top of the Black Stair (joinParapets).  A gatehouse near the Belfry end has a portcullis whose lever is on the Black Stair side: from the Belfry,
  // reached early, the way is shut until somebody has come along the wall from the other end.  `cells`: how many screens wide the map wants each (the two stairs stand eleven apart).
  p0: { kind: 'gatehouse', zone: 12, name: 'The Gatehouse', theme: 'parapet', opts: PARAPET },
  // THE BLACK KNIGHT holds the wall before the gatehouse and its lever: none shall pass (BossBlackKnight).  A flat, open stretch with two raised walks, sealed at both ends while he stands; he leaves the Reverberation Signet.
  pk: { kind: 'arena', zone: 12, name: "The Knight's Post", theme: 'parapet', outdoor: true, w: [44, 48], boss: 'blackknight', bossAt: 0.44, reward: 'signet', plats: 2, rise: 3, seal: 'both', abilities: ['djump'],
    opts: { ...PARAPET, boss: 'blackknight', music: 'boss' } },
  p1: { kind: 'corridor', zone: 12, name: 'The Broken Wall', theme: 'parapet', outdoor: true, cells: 4, w: [92, 100], weights: BROKEN, abilities: ['djump'], opts: PARAPET,
    mods: [{ t: 'door', to: 'pb', kind: 'wood' }], candles: [0, 0], barrels: [1, 2], mix: { zealot: [3, 4], skeleton: [2, 3], bat: [3, 3], fireskull: [1, 2], wraith: [1, 1] } },
  p2: { kind: 'corridor', zone: 12, name: 'The Watch Walk', theme: 'parapet', outdoor: true, cells: 3, w: [60, 68], weights: BROKEN, abilities: ['djump'], opts: PARAPET,
    mods: [{ t: 'door', to: 'pg', kind: 'wood' }], candles: [0, 0], barrels: [1, 2], mix: { zealot: [3, 3], skeleton: [1, 2], bat: [2, 3], fireskull: [1, 2] } },
  pb: { kind: 'interior', zone: 12, name: 'The Signal Loft', parent: 'p1', underDoor: true, look: 'puzzle', w: [24, 24], theme: 'hall', ambient: 0.4, tint: [0.08, 0.04, 0.0], empty: true,          // (four signal fires, four levers: each works its own fire and its neighbours')
    puzzle: { look: 'beacon', foes: ['bat', 'fireskull', 'skeleton'], count: 4, start: [], hardest: true, goal: [0, 1, 2, 3], rules: [{ flip: [0, 1] }, { flip: [0, 1, 2] }, { flip: [1, 2, 3] }, { flip: [2, 3] }], chest: { kind: 'seal', id: 'pb_chest' } } },
  pg: { kind: 'interior', zone: 12, name: 'The Watch Room', parent: 'p2', underDoor: true, look: 'vault', theme: 'hall', ambient: 0.42, tint: [0.06, 0.03, 0.01], npcs: [0, 0], chest: { kind: 'hoard', id: 'pg_chest' }, reserve: 0.35 },          // (her stone that stood here is on the Watch Walk now: addWatchStone)
  c1: { kind: 'corridor', zone: 3, name: 'The Nave', w: [116, 128], candleCell: 2, deck: true, opts: { ...LOOK[3], ambient: 0.32, fog: 0.45 },
    mods: [{ t: 'skull', id: 'skull4' }, { t: 'door', to: 's3', kind: 'wood' }, { t: 'deckDoor', to: 'dc', kind: 'crypt' }, { t: 'cell', gate: 'crack', chest: true, kind: 'key', id: 'key_chapel' }, { t: 'tablet', id: 'tab5', near: 'start', text: 'HERE THE FAITHFUL PRAYED. HERE THEY WERE FIRST TAKEN.' }],
    candles: [4, 5], barrels: [1, 2], mix: { ghost: [2, 2], ghoul: [2, 3], wizard: [1, 1], acolyte: [1, 1], bat: [1, 1], frostwyrm: [1, 1], zealot: [1, 1] } },
  c2: { kind: 'corridor', zone: 3, name: 'Bell Gallery', w: [96, 108], leverCell: true, abilities: ['djump', 'dash'], opts: LOOK[3],
    mods: [{ t: 'gap' }, { t: 'door', to: 'shc', kind: 'wood', label: 'THE KEEPER', hint: 'SOMETHING IN THE DARK SELLS WHAT THE DEAD NO LONGER NEED.' }, { t: 'door', to: 'vc', kind: 'crypt', key: 'key_chapel' }, { t: 'tablet', id: 'tab6', near: 'gap', text: 'THE GULF IS TOO WIDE FOR ANY LEAP. ONLY ONE WHO STEPS THROUGH SHADOW MAY CROSS.' }],
    candles: [3, 4], mix: { wraith: [2, 2], ghost: [1, 1], wizard: [1, 1], acolyte: [1, 1], archmage: [1, 1], ghoul: [1, 2], bat: [2, 2], frostwyrm: [1, 1] } },
  c3: { kind: 'arena', zone: 3, name: 'Sanctum of the Seraph', w: [40, 46], h: 16, boss: 'angel', reward: 'alembic', plats: 3, rise: 4, seal: 'both', exitGate: 'barricade', abilities: ['djump'], decor: 'column', flyRow: 6,
    opts: { weather: 'wisps', ambient: 0.28, horizon: 14, boss: 'angel', music: 'boss' } },
  s3: { kind: 'sanctuary', zone: 3, name: 'Chapel Sanctuary', parent: 'c1' },
  vc: { kind: 'interior', zone: 3, name: "The Verger's Vault", parent: 'c2', look: 'vault', theme: 'chapel', ambient: 0.42, tint: [0.04, 0.02, 0.07], npcs: [0, 0], chest: { kind: 'hpup', id: 'vc_chest' } },

  // the disco: a joke room off the Nave's upper floor.  A door at one end, the Magic Shoes at the other; skeletons dance in the background until you reach the middle of the floor
  dc: { kind: 'disco', lair: true, zone: 3, name: 'The Disco', parent: 'c1', w: [42, 48] },
  // ======== ZONE 9 - THE CISTERN (the flooded waterworks under Prague, reached by a door in a pier of Karluv Bridge, where the river runs in: the water flows and carries you; the Drowned Warden keeps the gate; beyond the gate, a wall of ice
  // that only fire melts leads on to the Frozen Caverns).  It is entered with the double jump AND the dash (the fall under the bridge), so its rooms are built for a hero who has both.
  q0: { kind: 'shaft', zone: 9, name: 'The Pier Falls', abilities: ['djump', 'dash'], w: [25, 27], T: 7, S: 5, G: 6, levels: [6, 6], water: { pools: 5 }, bends: [0, 1], spikes: true, torchEvery: 2, barrels: [0, 1], opts: { ...LOOK[9], ambient: 0.4 }, foes: [['wraith', 3], ['ghost', 1], ['bat', 2]] },          // (the way down inside the bridge pier: waterfalls, pools on the ledges, Grief Wraiths)
  tq: { kind: 'teleport', zone: 9, name: 'Waystone Culvert', opts: LOOK[9] },
  q1: { kind: 'corridor', zone: 9, name: 'The Sluice', w: [92, 106], opts: { ...LOOK[9], fog: 0.3 }, abilities: ['djump', 'dash'], streams: [2, 3],
    mods: [{ t: 'skull', id: 'skull5' }, { t: 'door', to: 'sq', kind: 'wood' }, { t: 'djLedge', kind: 'mpup', id: 'q1_mp' }, { t: 'tablet', id: 'tab14', near: 'start', text: 'THE OLD CITY DREW ITS WATER FROM THESE VAULTS. NOW THE WATER DRAWS WHAT IT LIKES. DO NOT STAND STILL.' }],
    candles: [2, 3], barrels: [2, 3], mix: { zombie: [2, 3], swampthing: [1, 2], ghost: [1, 2], bat: [1, 2], frostwyrm: [1, 1], wraith: [1, 1] } },
  q2: { kind: 'tower', zone: 9, name: 'The Cascade Shaft', w: [28, 32], h: [36, 42], top: [9, 11], opts: { ...LOOK[9], ambient: 0.4 }, abilities: ['djump', 'dash'], falls: [2, 3],
    topItem: { kind: 'atkup', id: 'q2_atk' }, candles: [2, 3], barrels: [1, 2], mix: { zombie: [1, 2], ghost: [2, 2], wraith: [1, 1], bat: [2, 3], frostwyrm: [1, 1] } },
  q3: { kind: 'corridor', zone: 9, name: 'The Drowned Aqueduct', w: [84, 98], opts: { ...LOOK[9], fog: 0.3 }, abilities: ['djump', 'dash'], streams: [2, 3],
    mods: [{ t: 'tablet', id: 'tab15', near: 'start', text: 'BEYOND THE LAST SLUICE STANDS THE GATE THE WATER WAS MADE TO KEEP. SOMETHING OLDER THAN THE CITY KEEPS IT NOW.' }],
    candles: [2, 3], barrels: [2, 3], mix: { zombie: [2, 3], swampthing: [1, 2], ghost: [1, 2], bat: [1, 2], frostwyrm: [1, 2], swampspider: [1, 2] } },
  qb: { kind: 'arena', zone: 9, name: 'The Flooded Gate', w: [44, 50], h: 16, boss: 'drowned', reward: 'ember', plats: 0, seal: 'both', flyRow: 7, abilities: ['djump', 'dash'], decor: 'cistern', candles: [2, 2],
    opts: { ...LOOK[9], ambient: 0.28, boss: 'drowned', music: 'boss' } },
  tf: { kind: 'teleport', zone: 9, name: 'Waystone Floodgate', exitGate: 'ice', opts: LOOK[9] },          // (past the Flooded Gate - the Drowned Warden has just given fire - in front of the wall of ice that fire melts: a second waystone, so the way back to the wall is one jump)
  sq: { kind: 'sanctuary', zone: 9, name: 'Dry Sanctuary', parent: 'q1' },
  // ======== ZONE 8 - THE CLOCKWORK DUNGEON (the Brazen Hierophant's works: brass, pipes and steam, with gears behind gears)
  tk: { kind: 'teleport', zone: 8, name: 'Cogwheel Landing', areaLabel: 'The Clockwork Dungeon', opts: LOOK[8] },
  k1: { kind: 'corridor', zone: 8, name: 'The Escapement', w: [80, 94], levers: 2, jets: [4, 6], opts: { ...LOOK[8], fog: 0.12 }, abilities: ['djump', 'dash', 'ember'],
    mods: [{ t: 'door', to: 'sk', kind: 'wood' }, { t: 'door', to: 'vk', kind: 'crypt', key: 'key_gear' }, { t: 'cell', gate: 'barricade', chest: true, kind: 'key', id: 'key_gear' }, { t: 'djLedge', kind: 'atkup', id: 'k1_atk' }, { t: 'tablet', id: 'tab16', near: 'start', text: 'THE LORD\'S ENGINEER BUILT A MACHINE TO HOLD THE SUN BELOW THE HILLS. IT HAS NOT STOPPED TURNING SINCE, AND NEITHER HAS HE.' }],
    candles: [2, 3], barrels: [2, 3], mix: { skeleton: [1, 2], sorcerer: [1, 2], zealot: [1, 2], hound: [1, 1], bat: [1, 2], fireskull: [1, 2], emberwyrm: [1, 1] } },
  k2: { kind: 'tower', zone: 8, name: 'The Mainspring Shaft', w: [28, 32], h: [38, 44], top: [9, 11], opts: { ...LOOK[8], ambient: 0.4 }, abilities: ['djump', 'dash', 'ember'], midDoor: { to: 'kp', kind: 'wood' },          // (half way up, on a ledge: the way into the Winding Room - see ledgeDoor)
    topItem: { kind: 'mpup', id: 'k2_mp' }, candles: [2, 3], barrels: [1, 2], mix: { skeleton: [1, 2], sorcerer: [1, 1], fireskull: [3, 3], bat: [2, 2], emberwyrm: [1, 1], zealot: [1, 1] } },
  k3: { kind: 'gears', zone: 8, name: 'The Great Gear', w: [76, 80], opts: LOOK[8], abilities: ['djump', 'dash', 'ember'] },
  kb: { kind: 'arena', zone: 8, name: "The Hierophant's Foundry", w: [44, 50], h: 16, boss: 'colossus', reward: 'spring', plats: 2, rise: 3, seal: 'left', abilities: ['djump'], decor: 'brazier', candles: [2, 2], jets: 3,
    opts: { ...LOOK[8], ambient: 0.32, boss: 'colossus', music: 'boss' } },
  tkb: { kind: 'teleport', zone: 8, name: 'Waystone Counterweight', deadRight: true, opts: LOOK[8], abilities: ['djump', 'dash', 'ember'] },          // (past the Hierophant: see ANNEXES)
  sk: { kind: 'sanctuary', zone: 8, name: 'Brass Sanctuary', parent: 'k1', mapUnder: true },
  // A PUZZLE ROOM (see puzzle.js): three levers, three candelabras, and a chest that stays locked until all three burn.  (The second starts lit, so the THIRD lever lights the rest at once - and it is the only way: pulls of the other two have to be taken back.)  levers 1 and 3 toggle two candelabras each and lever 2 only the middle one (counted 0, 1, 2 from the left)
  kp: { kind: 'interior', zone: 8, name: 'The Winding Room', parent: 'k2', look: 'puzzle', w: [24, 24], theme: 'hall', ambient: 0.4, tint: [0.07, 0.04, 0.0], empty: true, puzzle: { count: 3, rules: [{ flip: [0, 1] }, { flip: [1] }, { flip: [0, 2] }], goal: [0, 1, 2], start: [1], randomLevers: true, foes: ['sorcerer', 'fireskull', 'hound'], chest: { kind: 'seal', id: 'kp_chest' } } },
  vk: { kind: 'interior', zone: 8, name: "The Engineer's Vault", parent: 'k1', mapUnder: true, look: 'vault', theme: 'hall', ambient: 0.42, tint: [0.07, 0.04, 0.0], npcs: [0, 0], chest: { kind: 'hpup', id: 'vk_chest' } },
  // ======== ZONE 10 - THE LIBRARY OF AGES (inside Arx Noctis, off the Crossing Hall behind a locked door: the Lord's archive, where haunted books fly and the Librarian keeps the KEY OF GOLD that opens the Shadow Throne)
  // THE INDEX STAIR: the climb from the Archive Passage up to the Library of Ages
  xl: { kind: 'tower', zone: 10, name: 'The Index Stair', w: [26, 30], h: [44, 46], top: [9, 11], tall: true, abilities: ['djump', 'dash', 'ember'], opts: { ...LOOK[10], ambient: 0.4 }, candles: [2, 3], barrels: [1, 2], mix: { tome: [3, 4], grimoire: [1, 1], ghost: [1, 2], bat: [2, 3] } },
  tl: { kind: 'teleport', zone: 10, name: 'Waystone Reading Room', opts: LOOK[10], abilities: ['djump', 'dash', 'ember'] },
  l1: { kind: 'corridor', zone: 10, name: 'The Stacks', w: [84, 98], deck: true, opts: { ...LOOK[10], ambient: 0.32 }, abilities: ['djump', 'dash', 'ember'], secretDoor: { to: 'stkv', hid: 'nook_lever', slide: true, deck: true },          // (a bookcase here slides aside once the lever in the Book Nook is thrown: see hiddenDoor.  Both its small rooms are UPSTAIRS: under the room lies the Charnel Stacks)
    mods: [{ t: 'deckDoor', to: 'sl', kind: 'wood' }, { t: 'cell', gate: 'crack', kind: 'hpup', id: 'l1_hp' }, { t: 'tablet', id: 'tab20', near: 'start', text: 'THE LORD READ EVERY BOOK IN THE WORLD AND FOUND THE ENDING WRONG. HE HAS BEEN REWRITING IT EVER SINCE, AND THE BOOKS HAVE LEARNED TO FIGHT BACK.' }],
    candles: [4, 6], barrels: [1, 2], mix: { tome: [3, 5], grimoire: [1, 1], ghost: [1, 2], portrait: [1, 2], wizard: [1, 1] } },
  l2: { kind: 'tower', zone: 10, name: 'The Spiral Stair', w: [28, 32], h: [38, 44], top: [9, 11], opts: { ...LOOK[10], ambient: 0.4 }, abilities: ['djump', 'dash', 'ember'], secretDoor: { to: 'nook', hid: 'l2_case', bookcase: true },          // (one of the bookcases at the foot of the stair breaks, and there is a door behind it)
    topItem: { kind: 'mpup', id: 'l2_mp' }, candles: [2, 3], barrels: [1, 2], mix: { tome: [3, 4], grimoire: [1, 2], ghost: [1, 1], bat: [1, 2] } },
  l3: { kind: 'corridor', zone: 10, name: 'The Reading Gallery', w: [78, 90], levers: 1, opts: { ...LOOK[10], ambient: 0.32 }, abilities: ['djump', 'dash', 'ember'], secretDoor: { to: 'wst', hid: 'l3_book', slide: true, book: true },
    mods: [{ t: 'door', to: 'shl', kind: 'wood', label: 'THE KEEPER', hint: 'SOMETHING IN THE DARK SELLS WHAT THE DEAD NO LONGER NEED.' }, { t: 'cell', gate: 'crystal', kind: 'atkup', id: 'l3_atk' }, { t: 'tablet', id: 'tab21', near: 'start', text: 'THE LIBRARIAN WAS ONLY EVER ASKED TO KEEP THE KEYS. HE KEPT EVERYTHING ELSE TOO, AND NOW NOTHING MAY BE BORROWED.' }],
    candles: [3, 4], barrels: [1, 2], mix: { tome: [3, 4], grimoire: [1, 2], wraith: [1, 1], ghost: [1, 1], archmage: [1, 1] } },
  // THE WALLED STUDY, behind a case in the Reading Gallery that one book pulls aside (see genStudy)
  wst: { kind: 'study', lair: true, zone: 10, name: 'The Walled Study', parent: 'l3', underDoor: true, abilities: ['djump', 'dash', 'ember'], opts: { ...LOOK[10], ambient: 0.3 } },
  lb: { kind: 'arena', zone: 10, name: "The Librarian's Study", w: [44, 50], h: 16, boss: 'librarian', reward: 'goldkey', reward2: 'ouroboros', plats: 3, rise: 3, seal: 'left', flyRow: 6, abilities: ['djump'], decor: 'column', candles: [2, 2],
    opts: { ...LOOK[10], ambient: 0.3, boss: 'librarian', music: 'boss' } },
  // beyond the Librarian: THE DEEP SHELVES, a short quiet way down between bookcases.  A sign in the middle of the floor points the way, as at the Weeping Falls: to the LEFT a waystone, to the RIGHT a shrine to save at
  ld: { kind: 'shaft', zone: 10, name: 'The Deep Shelves', w: [28, 32], T: 7, S: 6, G: 6, levels: [3, 3], bends: [0, 0], lastOpen: 'M', bottomEdge: true, bottomSpur: true, signpost: 'shelves', torchEvery: 2, dress: 'books', abilities: ['djump', 'dash', 'ember'], opts: { ...LOOK[10], ambient: 0.4 }, foes: [] },
  tld: { kind: 'teleport', zone: 10, name: 'Waystone Scriptorium', deadLeft: true, opts: LOOK[10], abilities: ['djump', 'dash', 'ember'] },
  lsv: { kind: 'sanctuary', zone: 10, name: "The Scribe's Rest", openL: true },
  sl: { kind: 'sanctuary', zone: 10, name: 'Reading Nook', parent: 'l1' },
  // THE CHARNEL STACKS: a way between the Library and the Crypts, for one who has the Vitriol Rune AND the Ouroboros (genCharnel, joinCharnel.  late: the map places it after everything else)
  cs: { kind: 'charnel', zone: 10, name: 'The Charnel Stacks', late: true, abilities: ['djump', 'dash', 'ember'], opts: { ...LOOK[10], ambient: 0.4 } },
  // THE LIBRARY'S SECRET: nothing in the castle says it is there.  A bookcase at the foot of the Spiral Stair breaks and shows the door of the BOOK NOOK; the lever in the Nook moves a bookcase in The Stacks, and behind that is the SEALED ARCHIVE with its Sal Martis
  nook: { kind: 'interior', zone: 10, name: 'The Book Nook', parent: 'l2', look: 'nook', w: [24, 24], theme: 'hall', ambient: 0.55, tint: [0.12, 0.06, 0.0], empty: true, lever: 'nook_lever' },
  stkv: { kind: 'interior', zone: 10, name: 'The Sealed Archive', parent: 'l1', look: 'archive', w: [22, 22], theme: 'hall', ambient: 0.4, tint: [0.05, 0.02, 0.08], empty: true, item: { kind: 'atkup', id: 'stk_atk' } },
  // ======== ZONE 11 - THE FROZEN CAVERNS (beyond the Cistern, behind a wall of ice that only fire melts; the ice floors are slippery; walls of ice bar the way and hide treasure; at the far end the RIMEWYRM guards the KEY OF ANTIMONY, which opens the Library)
  // THE FREEZING DEEP: down from the Cistern's wall of ice, far under the earth, into the Frozen Caverns: water runs along every floor and falls from lip to lip down to a deep pool cold enough to chill the blood; loose icicles overhead
  fd: { kind: 'shaft', zone: 11, name: 'The Freezing Deep', w: [28, 32], T: 12, S: 6, G: 6, levels: [12, 12], bottomEdge: true, flow: 0.4, freezing: true, spikes: true, dress: 'ice', torchEvery: 3, barrels: [1, 1], abilities: ['djump', 'dash', 'ember'], theme: 'ice', opts: { ...LOOK[11], ambient: 0.34, weather: 'snow' }, foes: [['wraith', 3], ['frostwyrm', 2], ['zombie', 3], ['skeleton', 3], ['bat', 2]] },
  // (the Freezing Deep is the freezing river; the Black Ice Falls is that river frozen mid-fall: blackIce - see freezeOver)
  fb: { kind: 'shaft', blackIce: true, zone: 11, name: 'The Black Ice Falls', sideDoor: { to: 'lz', raise: 2, right: true }, w: [28, 32], T: 12, S: 6, G: 6, levels: [8, 8], bottomEdge: true, flow: 0.45, freezing: true, spikes: true, dress: 'ice', torchEvery: 3, barrels: [1, 1], abilities: ['djump', 'dash', 'ember'], theme: 'ice', opts: { ...LOOK[11], ambient: 0.9, weather: null, wisps: 3, tint: [0.0, 0.01, 0.035], vig: 0.66 }, foes: [['wraith', 3], ['frostwyrm', 2], ['skeleton', 3], ['bat', 2]] },          // (deeper still, to the Frozen Caverns themselves)
  ti: { kind: 'teleport', zone: 11, name: 'Waystone Rime Hollow', opts: LOOK[11], abilities: ['djump', 'dash', 'ember'] },
  i1: { kind: 'corridor', zone: 11, name: 'The Frozen Gallery', w: [102, 116], leverCell: true, opts: { ...LOOK[11], fog: 0.15 }, abilities: ['djump', 'dash', 'ember'],
    mods: [{ t: 'iceWall' }, { t: 'door', to: 'si', kind: 'wood' }, { t: 'cell', gate: 'ice', kind: 'hpup', id: 'i1_hp' }, { t: 'tablet', id: 'tab22', near: 'start', text: 'THE COLD CAME UP FROM THE FOUNDATIONS THE DAY THE SUN WAS TAKEN. NOTHING THAT FELL IN HAS THAWED. NOTHING THAT WALKS HERE FEELS IT.' }],
    candles: [1, 2], barrels: [1, 2], mix: { frostwyrm: [1, 2], hound: [1, 2], shade: [1, 2], bat: [2, 3], skeleton: [1, 1] } },
  i2: { kind: 'tower', zone: 11, name: 'The Icefall', w: [28, 32], h: [36, 42], top: [9, 11], opts: { ...LOOK[11], ambient: 0.45 }, abilities: ['djump', 'dash', 'ember'],
    topItem: { kind: 'mpup', id: 'i2_mp' }, candles: [1, 2], barrels: [1, 1], mix: { frostwyrm: [1, 2], ghost: [1, 2], wraith: [1, 1], bat: [2, 3] } },
  i3: { kind: 'corridor', zone: 11, name: 'The Glacier Road', w: [100, 114], opts: { ...LOOK[11], fog: 0.15, dark: true, wisps: 12 }, abilities: ['djump', 'dash', 'ember'],          // (DARK: only the hero's wisp, the ghostly blue wisps that drift here and the glare of the ice show the way - the ice throws every light back)
    mods: [{ t: 'skull', id: 'skull6' }, { t: 'iceWall' }, { t: 'iceWall' }, { t: 'cell', gate: 'ice', kind: 'hpup', id: 'i3_hp' }, { t: 'cell', gate: 'crack', kind: 'atkup', id: 'i3_atk' }],
    candles: [3, 4], barrels: [1, 2], mix: { frostwyrm: [1, 2], hound: [2, 2], wraith: [1, 2], ghost: [1, 1], bat: [1, 2] } },
  ib: { kind: 'arena', zone: 11, name: "The Rimewyrm's Heart", w: [46, 52], h: 16, boss: 'rimewyrm', reward: 'well', plats: 3, rise: 3, seal: 'left', flyRow: 8, abilities: ['djump', 'dash', 'ember'], decor: 'ice',          // (the end of the Frozen Caverns: when the Rimewyrm falls the floor shatters and the hero drops into the FROZEN WELL, where its treasure waits in chests)
    opts: { ...LOOK[11], ambient: 0.4, wisps: 9, fog: 0.08, boss: 'rimewyrm', music: 'boss' } },
  ic: { kind: 'well', zone: 11, name: 'The Frozen Well', parent: 'ib', opts: { ...LOOK[11], ambient: 0.34, wisps: 9, fog: 0.1, music: 'zone11' } },          // (first reached by falling from the Rimewyrm's arena; along its floor to the right, a chamber with a waystone)
  tic: { kind: 'teleport', zone: 11, name: 'Waystone Ice Grotto', deadRight: true, opts: LOOK[11], abilities: ['djump', 'dash', 'ember'] },
  si: { kind: 'sanctuary', zone: 11, name: 'Rime Sanctuary', parent: 'i1' },
  // ======== THE KEEPER'S STALLS: a hooded figure in a small dark room off a corridor in the later zones sells things for the gold you have gathered (see shop.js)
  shc: { kind: 'shop', zone: 3, name: 'The Hooded Stall', parent: 'c2', tier: 0 },
  shu: { kind: 'shop', zone: 4, name: 'The Quiet Bargain', parent: 'u1', tier: 1 },
  shl: { kind: 'shop', zone: 10, name: 'The Margin Market', parent: 'l3', tier: 2 },
  sht: { kind: 'shop', zone: 5, name: 'The Last Bargain', parent: 't1', tier: 3 },
  shr: { kind: 'shop', zone: 7, name: 'The Sunken Stall', parent: 'lr', tier: 0, wares: ['seal'] },          // (off the right-hand side of the Lower Road, about half way down; it alone sells a TEMPORAL SEAL)
  // ======== THE CROSSROADS: the way splits in two, and every door is signed.  (The doors themselves - what each needs, where it leads, what locks it - are in PAIRS below.)
  // THE THREE ROADS used to be one busy stretch with a waystone, a high door, two gates into the keep and the Reliquary's door.  Now each has a place of its own, in the order they are met:
  hw: { kind: 'teleport', zone: 1, name: 'The Waystone Glade', outdoor: true, abilities: ['djump'], opts: { ...LOOK[1], ambient: 0.14 } },          // the waystone, alone
  hub1: { kind: 'corridor', zone: 1, name: 'The Mire Road', w: [32, 38], outdoor: true, calm: true, abilities: ['djump'], opts: { ...LOOK[1], ambient: 0.14 }, mods: [], candles: [2, 3], mix: {} },          // only the high door to the Mire
  hk: { kind: 'corridor', zone: 1, name: 'The Gate of Arx Noctis', w: [46, 52], outdoor: true, calm: true, abilities: ['djump'], opts: { ...LOOK[1], ambient: 0.12 }, mods: [], candles: [2, 3], mix: {} },          // the one gate into the keep: the Great Hall (the Chapel is entered from inside it)
  hr: { kind: 'corridor', zone: 1, name: 'The Quiet Corner', w: [30, 36], outdoor: true, calm: true, closedRight: true, abilities: ['djump'], opts: { ...LOOK[1], ambient: 0.1 }, mods: [{ t: 'door', to: 'sr', kind: 'crypt', lock: ['skulls_done'] }, { t: 'tablet', id: 'tabsix', near: 'door', to: 'sr', text: 'IN THE WAR I KILLED SIX MEN.' }], candles: [1, 2], mix: {} },          // beyond the gates, out of the way: the Reliquary's door, and a gravestone
  // THE CROSSING HALL, likewise, is four short places: the waystone, the barricaded way to the Crypts (and the hidden page), the Library's door, and last the Throne's door.
  hx: { kind: 'teleport', zone: 3, name: 'The Crossing Waystone', abilities: ['djump', 'dash', 'ember'], opts: { ...LOOK[3], ambient: 0.34 } },          // the waystone, alone
  hub2: { kind: 'corridor', zone: 3, name: 'The Barricaded Gallery', w: [48, 56], calm: true, abilities: ['djump', 'dash', 'ember'], opts: { ...LOOK[3], ambient: 0.34, fog: 0.4 }, mods: [{ t: 'cell', gate: 'crack', hollow: true, kind: 'hpup', secret: true, id: 'hub2_hp' }], candles: [2, 3], mix: {}, sideDoor: { to: 'vy', kind: 'wood', head: 5 } },          // the barricaded door to the Crypts, and the Vestry's door
  // THE VESTRY, a puzzle room (see puzzle.js): four altar candles on a ledge, three levers, soot on the wall to show which candles should burn (the second and fourth), and a locked chest.
  // Lever 1 lights the first two and puts out the third; lever 2 puts out the second and third and lights the fourth; lever 3 toggles the first.  (Candles are counted 0..3 from the left here.)
  vy: { kind: 'interior', zone: 3, name: 'The Vestry', parent: 'hub2', look: 'puzzle', w: [24, 24], theme: 'chapel', ambient: 0.38, tint: [0.03, 0.02, 0.07], empty: true, puzzle: { look: 'altar', foes: ['acolyte', 'ghost', 'ghoul'], count: 4, start: [], goal: [1, 3], rules: [{ on: [0, 1], off: [2] }, { on: [3], off: [1, 2] }, { flip: [0] }], chest: { kind: 'seal', id: 'vy_chest' } } },
  hl: { kind: 'corridor', zone: 3, name: 'The Archive Passage', w: [42, 50], calm: true, closedRight: true, abilities: ['djump', 'dash', 'ember'], opts: { ...LOOK[3], ambient: 0.32, fog: 0.4 }, mods: [], candles: [2, 3], mix: {} },          // only the Library's locked door
  ht: { kind: 'corridor', zone: 3, name: 'The Throne Approach', w: [44, 52], calm: true, abilities: ['djump', 'dash', 'ember'], opts: { ...LOOK[3], ambient: 0.28, fog: 0.4 }, mods: [], candles: [2, 3], mix: {} },          // the last door: the Shadow Throne

  // ======== ZONE 4 - THE CRYPTS (ruled by the Crimson Count; it was the clockwork Underworks - the rooms are the same, the dead have moved in)
  tu: { kind: 'teleport', zone: 4, name: 'Waystone Charnel', opts: LOOK[4] },
  u1: { kind: 'corridor', zone: 4, name: 'The Oubliette', w: [70, 82], levers: 1, opts: { ...LOOK[4], fog: 0.45 },
    mods: [{ t: 'door', to: 's5', kind: 'wood' }, { t: 'door', to: 'shu', kind: 'wood', label: 'THE KEEPER', hint: 'SOMETHING IN THE DARK SELLS WHAT THE DEAD NO LONGER NEED.' }, { t: 'door', to: 'vu', kind: 'crypt' }, { t: 'djLedge', kind: 'hpup', id: 'u1_hp' }, { t: 'tablet', id: 'tab7', near: 'start', text: 'HERE THE LORD LAID HIS HOUSEHOLD TO REST. THEY WERE PROMISED SLEEP. THE COUNT HAS BEEN WAKING THEM, ONE BY ONE.' }],
    candles: [3, 4], barrels: [2, 3], mix: { skeleton: [2, 2], ghost: [2, 3], wraith: [1, 2], fireskull: [1, 2], bat: [1, 2], wyrm: [1, 1] } },
  // THE CATACOMBS: between the Oubliette and the Bone Stair, on the road to the Count - the long way under the household's vaults, on two floors, where the older dead lie.  Three finds in chests: one up on a ledge,
  // one behind a cracked wall and one behind a barricade.  (deckChest: a chest on the upper floor.)
  u4: { kind: 'corridor', zone: 4, name: 'The Catacombs', w: [100, 110], deck: true, abilities: ['djump', 'dash', 'ember'], opts: { ...LOOK[4], ambient: 0.4, fog: 0.45 },
    deckChest: { kind: 'vas_marrow', id: 'u4_vas1' },
    mods: [{ t: 'cell', gate: 'crack', chest: true, secret: true, kind: 'tinctura', id: 'u4_tinct' }, { t: 'cell', gate: 'barricade', chest: true, kind: 'vas_bandage', id: 'u4_vas2' },
      { t: 'tablet', id: 'tabcat', near: 'start', text: 'THE HOUSEHOLD WAS NOT THE FIRST TO BE LAID HERE. BENEATH IT THE BONES ARE OLDER THAN THE CITY, AND NOT ALL OF THEM KNOW THEY ARE DEAD.' }],
    candles: [4, 5], barrels: [2, 3], mix: { skeleton: [4, 5], ghoul: [2, 3], ghost: [2, 2], wraith: [1, 2], fireskull: [1, 2], bat: [2, 3], wyrm: [1, 1] } },
  u2: { kind: 'tower', zone: 4, name: 'The Bone Stair', w: [28, 32], h: [36, 42], top: [9, 11], opts: { ...LOOK[4], ambient: 0.45, dark: true },          // (DARK: only the wisp shows the way)
    mods: [{ t: 'tablet', id: 'tab17', near: 'start', text: 'IT IS VERY DARK HERE. DO NOT BE AFRAID OF IT. I WILL GO AHEAD OF YOU.' }],
    topItem: { kind: 'hoard', id: 'u2_hoard' }, candles: [1, 1], barrels: [1, 2], mix: { skeleton: [1, 2], ghost: [2, 2], wraith: [1, 1], fireskull: [2, 3], bat: [2, 2], wyrm: [1, 1] } },
  u3: { kind: 'arena', zone: 4, name: "The Count's Crypt", w: [44, 50], boss: 'vampire', reward: 'thunder', reward2: 'tinkey', plats: 2, rise: 3, seal: 'left', abilities: ['djump'], candles: [2, 2], decor: 'torch',
    opts: { ...LOOK[4], ambient: 0.22, tint: [0.07, 0, 0.04], vig: 0.6, boss: 'vampire', music: 'boss' } },
  tuc: { kind: 'teleport', zone: 4, name: 'Waystone Sepulchre', deadRight: true, opts: LOOK[4], abilities: ['djump', 'dash', 'ember', 'thunder'] },          // (past the Count: see ANNEXES)
  s5: { kind: 'sanctuary', zone: 4, name: 'Crypt Sanctuary', parent: 'u1' },
  // THE HOUSEHOLD VAULTS and the other RIDDLE ROOMS (late: placed on the map after the packing, by joinVaults and joinNear): each keeps a Tinctura Exaltationis behind a riddle (riddles.js, steampipes.js, limner.js)
  cv: { kind: 'vaults', zone: 4, name: 'The Household Vaults', late: true, abilities: ['djump', 'dash', 'ember'], opts: { ...LOOK[4], ambient: 0.36 } },
  yr: { kind: 'riddle', riddle: 'year', slot: 0, tinct: 'yr_tinct', zone: 4, name: 'The Hall of Years', parent: 'cv', late: true, abilities: ['djump', 'dash', 'ember'], opts: { ...LOOK[4], ambient: 0.4 } },
  cr: { kind: 'riddle', riddle: 'carillon', tinct: 'cr_tinct', zone: 6, name: 'The Belfry', parent: 'vd', late: true, abilities: [], opts: { ...LOOK[6], ambient: 0.4, weather: '' } },
  kq: { kind: 'riddle', riddle: 'pipes', tinct: 'kq_tinct', zone: 8, name: 'The Steam Manifold', parent: 'k1', late: true, abilities: ['djump', 'dash', 'ember'], opts: { ...LOOK[8], ambient: 0.4 } },
  lk: { kind: 'riddle', riddle: 'likeness', tinct: 'lk_tinct', zone: 2, name: "The Limner's Room", parent: 'h2', late: true, abilities: [], opts: { ...LOOK[2], ambient: 0.22 } },          // (a low darkness: the faces have to be read)
  vu: { kind: 'interior', zone: 4, name: "The Count's Treasury", parent: 'u1', look: 'vault', theme: 'chapel', ambient: 0.4, tint: [0.0, 0.05, 0.06], npcs: [0, 0], chest: { kind: 'atkup', id: 'vu_chest' } },

  // ======== ZONE 5 - THE SHADOW THRONE (the waystone chamber is the last thing before the Shadow Lord)
  // THE BLACK STAIR: the long climb from the Throne Approach up to the Lord's own floors
  xt: { kind: 'tower', zone: 5, name: 'The Black Stair', w: [26, 30], h: [96, 100], top: [9, 11], tall: true, abilities: ['djump', 'dash', 'ember', 'thunder'], opts: { ...LOOK[5], ambient: 0.34, weather: 'embers' }, candles: [3, 4], barrels: [1, 2], mix: { wraith: [3, 4], skeleton: [3, 4], bat: [3, 4], fireskull: [3, 3], zealot: [2, 3] } },
  tt: { kind: 'teleport', zone: 5, name: 'Waystone Antechamber', opts: LOOK[5] },
  t1: { kind: 'corridor', zone: 5, name: 'Hall of Shadows', w: [80, 92], deck: true, opts: { ...LOOK[5], fog: 0.55 },
    mods: [{ t: 'door', to: 's4', kind: 'wood' }, { t: 'door', to: 'sht', kind: 'wood', label: 'THE KEEPER', hint: 'SOMETHING IN THE DARK SELLS WHAT THE DEAD NO LONGER NEED.' }, { t: 'deckDoor', to: 'ta', kind: 'wood' }, { t: 'cell', gate: 'crystal', kind: 'mpup', id: 't1_mp' }, { t: 'tablet', id: 'tab8', near: 'start', text: 'HE WAITS ABOVE. THE ONE WHO TOOK THE SUN. TURN BACK, STRANGER - OR BRING THE DAWN.' }],
    candles: [3, 3], barrels: [2, 3], mix: { skeleton: [1, 1], wraith: [2, 2], archmage: [1, 1], bat: [4, 4], ghost: [2, 2], sorcerer: [1, 1], fireskull: [2, 2], wyrm: [1, 2], zealot: [4, 4] } },
  // THE LAST DARK: the room before the Shadow Lord's.  A plain platform, and a pit too wide for anything but the Ouroboros: jump, double jump, dash, jump, double jump, dash, without ever coming down.  As you cross, the music dies away and the light goes out
  // (def.pitFade: see Game.stepPlay), until only the wisp shows anything.  A door at the far side leads on into the Throne.
  // THE HALL OF SORROW: between the Hall of Shadows and the Last Dark, a bare floor from wall to wall - no platform, nothing to climb - where Baelphegaz waits, raised again, and swells as he is cut (BossRisen)
  tz: { kind: 'arena', zone: 5, name: 'The Hall of Sorrow', w: [40, 44], h: 18, boss: 'risen', reward: 'hpup', plats: 0, seal: 'both', abilities: ['djump', 'dash'], decor: 'banner',
    opts: { ...LOOK[5], ambient: 0.46, weather: 'embers', vig: 0.7, boss: 'risen', music: 'boss' } },
  tp: { kind: 'chasm', zone: 5, name: 'The Last Dark', pit: [84, 96], opts: { ...LOOK[5], ambient: 0.3, weather: null } },
  t2: { kind: 'arena', zone: 5, name: 'Throne of Shadows', w: [44, 50], h: 16, boss: 'shadow', reward: 'dawn', plats: 3, rise: 3, seal: 'left', abilities: ['djump'], decor: 'banner', flyRow: 5,
    opts: { ...LOOK[5], ambient: 0.5, weather: 'embers', vig: 0.75, boss: 'shadow', music: 'boss_final' } },
  s4: { kind: 'sanctuary', zone: 5, name: 'Last Sanctuary', parent: 't1', mapSide: 'above' },          // (its door is on the floor, but the map shows it over the Hall of Shadows, as asked)
  ta: { kind: 'interior', zone: 5, name: 'The Hidden Study', parent: 't1', look: 'study', theme: 'hall', ambient: 0.5, tint: [0.03, 0.0, 0.05], npc: { kind: 'oldman', title: 'THE LORD\'S SCRIBE', text: 'I WROTE DOWN EVERYTHING HE DID, AND NEVER ONCE LOOKED UP. NOW I CANNOT STOP LOOKING. HE IS ABOVE US. TAKE THIS, STRANGER - AND WHEN YOU MEET HIM, DO NOT LET HIM SPEAK.', again: 'I HAVE NO MORE PAGES. ONLY THE ONES I CANNOT BURN.', gifts: ['it_salt', 'it_salt', 'heart'], sells: { item: 'salt', price: 50 } } },
};
const ORDER = ['v0', 'vq', 'vt', 'v1', 'tv', 'v2', 'aq', 'af', 'v3', 'vd', 'vdh', 'vb', 'vs', 'br', 'ot', 'og', 'sv', 'tg', 'g1', 'g2', 'g4', 'vg', 'g3', 'pd', 'ls', 'hp', 's1', 'hw', 'hub1', 'hk', 'hr', 'sr', 'dg', 'gw', 'lr', 'wv', 'shr', 'tw', 'w1','w2', 'vw', 'w3', 'wb', 'wf', 'sf', 'rv', 'rl', 'tm', 'sw', 'q0', 'tq', 'q1', 'q2', 'q3', 'qb', 'tf', 'sq', 'th', 'h1', 'kt', 'uh', 'pn', 'h5', 'ob', 'bh', 'dv', 'wc', 'h2', 'sit', 'vh', 'bl', 'an', 'h4', 'h3', 'p0', 'pk', 'p1', 'p2', 'pb', 'pg', 'tbf', 's2', 'tc', 'c1', 'c2', 'vc', 'c3', 's3', 'dc', 'hx', 'hub2', 'vy', 'hl', 'ht', 'tu', 'u1', 'vu', 'u4', 'cv', 'yr', 'cr', 'kq', 'lk', 'u2', 'u3', 'tuc', 's5', 'tk', 'k1', 'vk', 'k2', 'kp', 'k3', 'kb', 'tkb', 'sk', 'xl', 'tl', 'l1', 'stkv', 'l2', 'nook', 'l3', 'wst', 'lb', 'ld', 'tld', 'lsv', 'sl', 'cs', 'fd', 'fb', 'lz', 'ti', 'i1', 'i2', 'i3', 'ib', 'ic', 'tic', 'si', 'shc', 'shu', 'shl', 'sht', 'xt', 'tt', 't1', 'tz', 'tp', 't2', 's4', 'hv1', 'hv2', 'hv3', 'hv4', 'hc', 'shk', 'ga', 'wa', 'ha', 'ta', 'mr'];
// The castle is a GRAPH, not a road.  Each chain is a run of rooms joined edge to edge (a's right end opens into b's left end); the chains meet at two crossroads (hub1, hub2), whose doors are signed:
//   village - graveyard - hub1 -+- the Mire (a door high on a ledge: needs the double jump) - the Mother's Hollow (a dead end: its return door drops you back at hub1)
//                               +- the Great Hall (Entrance Hall - the Warder's Chamber - Portrait Gallery - ...).  Under the Chamber's grate is the Ossuary, a drop to a door to the Chapel with two sigils (the Hall's boss and the Rimewyrm)
//                                  ... and through that door the Chapel - hub2 -+- the Crypts (their door is barricaded: burn it) ---+
//                                                     +- (the Clockwork Dungeon: its door is over a gulf) -+-- back to hub2; the Throne door has two sigils and a crystal wall (thunder)
//                                                     +- the Throne
// Every branch ends in a way back: past its master a door leads on (ANNEXES) to a waystone - the Count's and the Hierophant's straight into a waystone chamber, the Librarian's by way of the Deep Shelves, where there is a shrine too.
// Off the main row, Karluv Bridge has a door of its own (the 'cistern' pair): in a pier under the deck, reached by a fall through the planks and then the double jump and the dash.  It leads into the Cistern, the Flooded Gate, a waystone room (tf)
// and a wall of ice that only fire melts, and so on into the Frozen Caverns; past the Rimewyrm, the Frozen Well walks on into a waystone chamber.
const CHAINS = [
  ['v0', 'vt', 'v1', 'tv', 'v2', 'v3', 'vd', 'vb', 'vs', 'br', 'tg', 'g1', 'g2', 'g4', 'g3', 'pd', 'hw', 'hub1', 'hk', 'hr'],
  ['lr', 'tw', 'w1', 'w2', 'w3', 'rv', 'rl', 'wb', 'wf', 'sf'],          // (down the Lower Road to the Mire; over the Black Water on the raft to the Mother; past her, down the Weeping Falls to a shrine)
  ['th', 'h1', 'wc', 'h2', 'an', 'h4', 'h3', 'p0', 'pk', 'p1', 'p2'],          // (the Entrance Hall, the Warder's Chamber - the Ossuary lies under its grate - the Portrait Gallery, the Anteroom [reached from the Gallery only through the Ballroom: see WALLED], the Phantom Stable, the Belfry, and from its top the Parapets)
  ['tc', 'c1', 'c2', 'c3', 'hx', 'hub2', 'ht', 'hl'],
  ['tu', 'u1', 'u4', 'u2', 'u3'],
  ['xt', 'tt', 't1', 'tz', 'tp', 't2'],          // (up the Black Stair; Baelphegaz waits again between the Hall of Shadows and the Last Dark)
  ['tk', 'k1', 'k2', 'k3', 'kb'],
  ['xl', 'tl', 'l1', 'l2', 'l3', 'lb'],          // (up the Index Stair)
  ['q0', 'tq', 'q1', 'q2', 'q3', 'qb', 'tf', 'fd', 'fb', 'ti', 'i1', 'i2', 'i3', 'ib'],          // (the Pier Falls and the Cistern, then - through the ice wall at the end of the waystone room 'tf' - the Frozen Caverns)
];
// SPURS: a room off the side of another, by an open edge on its own at a height of its own (the left of the Belfry's top landing: def.spurExit), not part of any chain
const SPURS = [{ of: 'h3', id: 'tbf' }, { of: 'h5', id: 'ob' }, { of: 'h5', id: 'bh', at: 'footExit', need: true }, { of: 'wf', id: 'tm', need: true }, { of: 'ld', id: 'tld', need: true }, { of: 'ls', id: 'hp' }, { of: 'h1', id: 'kt', right: true, need: true }, { of: 'kt', id: 'uh', right: true, need: true }];          // (and off the Ossuary, half way down; and off the foot of the Weeping Falls and of the Deep Shelves.  need: the map must find room for it there.  right: off the right-hand side, at def.sideExit - the High Tower off the Entrance Hall's upper floor, the Upper Hall off its middle landing)
// OVER: a room drawn right on top of another on the map (dx: how many cells along from its left edge), reached by a door and not by an open edge
const OVER = [{ of: 'kt', id: 'pn', dx: -1, need: true }];
const BESIDE = [{ of: 'k2', id: 'kp' }, { of: 'fb', id: 'lz' }, { of: 'lr', id: 'shr', need: true }, { of: 'lr', id: 'wv', need: true, either: true }, { of: 'ic', id: 'tic', need: true }, { of: 'ld', id: 'lsv', need: true }];          // (side rooms drawn to the RIGHT of their parent on the map, level with their door; either: on whichever side of the parent their door is)
const UNDER = [{ of: 'wc', id: 'h5' }, { of: 'h5', id: 'dv', dx: 0 }, { of: 'u3', id: 'tuc', dx: 1 }, { of: 'kb', id: 'tkb', dx: 1 }, { of: 'lb', id: 'ld', dx: 1 }];          // (a room reached by falling into it sits right under its room on the map; and the Drowned Vault under the Ossuary, running on to the right; and the rooms past a master - see ANNEXES - under the end of its arena)
const WALLED = new Set(['h2>an', 'v0>vt']);          // (neighbours on the map with no open edge between them: stone, or - the Hill and the Cart Road - the city gate, whose door joins them)
const LINKS = CHAINS.flatMap(c => c.slice(1).map((id, i) => [c[i], 'R', id, 'L'])).filter(l => !WALLED.has(l[0] + '>' + l[2])).concat([['vq', 'R', 'v0', 'L'], ['ic', 'R', 'tic', 'L'], ['ld', 'R', 'lsv', 'L']]);          // (the secret hollow joins the hill's left edge; the Frozen Well and the Deep Shelves each walk on to the right)
// the crossroads' doors (two-way): hub a, its door tag ta, the first room of the branch b, the tag of that room's door tb; mod = how the door is built (see genCorridor), lock = boss flags it needs
const PAIRS = [
  { a: 'hk', ta: 'hall', b: 'th', tb: 'in', kind: 'wood', mod: 'door', label: 'ARX NOCTIS: THE GREAT HALL', hint: 'THE GATE OF THE KEEP. EVERYTHING BEYOND IT BELONGS TO THE LORD.' },
  { a: 'hub1', ta: 'mire', b: 'lr', tb: 'in', kind: 'crypt', mod: 'djDoor', label: 'THE LOWER ROAD', hint: 'THE DOOR IS HIGH. ONLY A WINGED LEAP WILL REACH IT. THE ROAD GOES DOWN TO THE WEEPING MIRE, WHICH ENDS WHERE ITS MOTHER WAITS.' },          // (down the Lower Road, and by a door at its foot into the Mire)
  { a: 'h5', ta: 'chapel', b: 'tc', tb: 'in', kind: 'crypt', side: 'B', label: 'ARX NOCTIS: THE MOONLIT CHAPEL', hint: 'THE DOOR AT THE FOOT OF THE OSSUARY. IT OPENS ONLY WHEN THE MASTERS OF THE GREAT HALL AND OF THE FROZEN CAVERNS ARE DEAD. THE FROZEN CAVERNS LIE BEYOND THE CISTERN, UNDER KARLUV BRIDGE IN PRAGUE.', lock:['boss_h4', 'boss_ib'] },
  { a: 'hub2', ta: 'crypts', b: 'tu', tb: 'in', kind: 'crypt', mod: 'cellDoor', gate: 'barricade', label: 'THE CRYPTS', hint: 'THE WAY IS BARRICADED. FIRE WILL CLEAR IT.' },
  // the Clockwork Dungeon is entered through the Orloj Tower, in PRAGUE: a locked door high on a ledge (a double jump) in Smouldering Lane...
  { a: 'v2', ta: 'orloj', b: 'ot', tb: 'in', kind: 'crypt', mod: 'djDoor', key: 'key_crypt', wide: true, label: 'THE ORLOJ TOWER', hint: 'THE DOOR IS HIGH, AND LOCKED. IT NEEDS THE KEY OF TIN.' },
  // ...and from the landing beside the clock, the way on into the Clockwork Dungeon
  { a: 'ot', ta: 'clockwork', b: 'og', tb: 'in', kind: 'crypt', side: 'R' },
  // ...which opens into the Boiler Loft, whose far door (sealed by the golem's sigil) is the way on into the Clockwork Dungeon
  { a: 'og', ta: 'forge', b: 'tk', tb: 'in', kind: 'crypt', side: 'R', lock: ['boss_og'], hint: 'THE BOILER GOLEM STILL BARS THE WAY ON.' },
  // the Cistern: a door in the pier under Karluv Bridge (a fall through the planks, then the double jump and the dash, to its ledge; no gate: the way in is the fall).  Beyond the Flooded Gate, past a second waystone, a wall of ice (fire melts it) is the way on into the Frozen Caverns.  The Library: a locked door, its key (the KEY OF ANTIMONY) is held by the Rimewyrm at the far end of the Frozen Caverns
  { a: 'br', ta: 'cistern', b: 'q0', tb: 'in', kind: 'crypt', mod: 'vaultDoor' },          // (down through the Pier Falls, and by a door at their foot into the Waystone Culvert: DOOR_LINK 'q0>tq')
  { a: 'hl', ta: 'library', b: 'xl', tb: 'in', kind: 'crypt', mod: 'door', key: 'key_frost', label: 'ARX NOCTIS: THE LIBRARY OF AGES', hint: 'LOCKED. THE KEY LIES IN THE FROZEN CAVERNS. THE LIBRARIAN KEEPS THE KEY TO THE THRONE.' },
  { a: 'ht', ta: 'throne', b: 'xt', tb: 'in', kind: 'crypt', mod: 'cellDoor', gate: 'crystal', key: 'key_gold', label: 'THE SHADOW THRONE', hint: 'CRYSTAL SEALS THE WAY, TWO SIGILS MUST BURN (THE COUNT OF THE CRYPTS AND THE LORD OF THE CLOCKWORK DUNGEON), AND THE DOOR IS LOCKED: THE LIBRARIAN KEEPS THE KEY.', lock: ['boss_u3', 'boss_kb'] },
];
// one-way doors: a branch that drops you back at an earlier room  [room, its door tag, that room, the door there it arrives at]
const RETURNS = [['ls', 'out', 'pd', undefined]];
// past a master of the castle: the door at the far end of its arena, and the room beyond (both ways; the room beyond leads to a waystone)  [arena, the room past it]
const ANNEXES = [['u3', 'tuc'], ['kb', 'tkb'], ['lb', 'ld']];
// what each boss gives (and what each door asks for): the order in which things can be done.  tools/test-world.mjs proves from this table that every castle can be finished.
export const PROGRESS = {
  gives: { g3: 'djump', h4: 'dash', qb: 'ember', u3: 'thunder', t2: 'dawn', c3: 'alembic', lb: 'ouroboros' },          // (qb, the Drowned Warden, gives fire; c3, the Seraph of Ash, leaves the Alembic Strike)
  doors: { mire: { needs: ['djump'] }, hall: {}, chapel: { bosses: ['h4', 'ib'] }, crypts: { needs: ['ember'] }, orloj: { needs: ['djump'], key: 'key_crypt' }, clockwork: {}, forge: { bosses: ['og'] }, cistern: { needs: ['djump', 'dash'] }, library: { key: 'key_frost' }, throne: { needs: ['thunder'], bosses: ['u3', 'kb'], key: 'key_gold' } },
};
// some neighbouring areas are joined by a DOOR at each end (UP) instead of an open edge: 'a>b' = a's far-right door leads to b's far-left door.  (Only when both are generated rooms: the hand-built classic ones keep their open edges.)
const DOOR_LINK = { 'xl>tl': 'wood', 'xt>tt': 'crypt', 'lr>tw': 'crypt', 'q0>tq': 'crypt', 'tp>t2': 'crypt', 'v2>v3': 'wood', 'g1>g2': 'crypt', 'w1>w2': 'wood', 'c1>c2': 'wood', 'u1>u4': 'wood', 'u4>u2': 'wood', 'k1>k2': 'wood', 'q1>q2': 'wood' };          // (consecutive rooms of a chain that are joined by doors instead)
// abilities the player owns when coming BACK through a zone (they've beaten that zone's boss by then)
const BACK = { 12: ['djump'], 10: ['djump', 'dash', 'ember'], 11: ['djump', 'dash', 'ember'], 9: ['djump', 'dash'], 8: ['djump', 'dash', 'ember'], 6: [], 1: ['djump'], 7: ['djump'], 2: ['djump', 'dash'], 3: ['djump', 'dash', 'ember'], 4: ['djump', 'dash', 'ember', 'thunder'], 5: ['djump', 'dash', 'ember', 'thunder', 'dawn'] };
// Everything after Baelphegaz (who gives the double jump) is built for a hero who HAS it - Prague and the Graveyard (zones 6 and 1) are not.  Such a room's baseline abilities include the double jump.
const hasDJ = spec => (spec.abilities || []).includes('djump') || ![6, 1].includes(spec.zone);
const GATE = { barricade: TILE.BARRICADE, crystal: TILE.CRYSTAL, crack: TILE.CRACK, ice: TILE.ICE, lever: TILE.GATE, floor: TILE.FLOOR };
// haunted portraits lurk among the pictures in the castle's halls: more in the Portrait Gallery and the Shadow Throne, a chance of one elsewhere indoors
for (const id of ['h1', 'h2', 'h3', 'c1', 'c2', 'c3', 'u1', 'u2', 't1']) if (SPEC[id] && SPEC[id].mix) SPEC[id].mix.portrait = id === 'h2' ? [3, 4] : id === 't1' ? [1, 1] : [0, 1];
const PORTRAIT_PEOPLE = 15;
const BOSS_TYPE = { risen: 'boss_risen', drowned: 'boss_drowned', vampire: 'boss_vampire', beast: 'boss_beast', nightmare: 'boss_nightmare', angel: 'boss_angel', colossus: 'boss_colossus', shadow: 'boss_shadow', cinder: 'boss_cinder', bramble: 'boss_bramble', mirror: 'boss_mirror', golem: 'boss_golem', librarian: 'boss_librarian', rimewyrm: 'boss_rimewyrm', blackknight: 'boss_blackknight' };
const FLYERS = new Set(['bat', 'ghost', 'wraith', 'fireskull', 'wyrm', 'greatwyrm', 'frostwyrm', 'emberwyrm', 'tome', 'grimoire', 'dancers']);
const FLYING_BOSS = new Set(['angel', 'shadow', 'bramble', 'drowned', 'librarian', 'rimewyrm']);

// ------------------------------------------------------------------------------------------------ shared: populate + decorate
// a signpost's words for a crossroads door, and the extra facts a door can carry (which door it is, where it arrives, what locks it)
const signText = m => (m.label + (m.hint ? ' - ' + m.hint : '')).toUpperCase();
function patchDoor(b, d) { const o = b.def.doors[b.def.doors.length - 1]; if (d.tag) o.tag = d.tag; if (d.destTag) o.destTag = d.destTag; if (d.lock) { o.lock = d.lock; o.lockText = d.hint; } if (d.needs) o.needs = d.needs; if (d.key) o.key = d.key; if (d.gated) { o.gated = true; o.gate = d.gate; } if (d.reqs) o.reqs = d.reqs; if (d.arrive) o.arrive = d.arrive; }
// A DOOR ADDED AFTERWARDS (spec.sideDoor: { to }): set into a room that has already been made and proved, with no random numbers drawn, so the room is stone for stone what it would be without it; only the ground just in
// front of it is cleared (of enemies, pots and scenery).  head = rows of air it wants over the floor (5 keeps it out of the cells).
// A HIDDEN one (spec.secretDoor: { to, hid }) is not there - not drawn, not usable, not on the map - until the save holds the flag `hid`.
//   bookcase: a bookcase that the sword brings down stands in front of it (props.js SecretCase), with others like it along the same floor
//   slide:    a bookcase stands over it, and has moved aside when the flag is set (decor.js 'shutcase')
//   portrait: a great picture hangs over it, and swings open under the sword (sitters.js SecretPortrait)
//   book:     (with slide) one book of the case sticks out, and UP pulls it (props.js BookPull)
const BESIDE_NOTHING = new Set(['tablet', 'waystone', 'chest', 'upgrade', 'lever', 'skull', 'altar', 'bell', 'litcandle', 'itemspawn', 'villager']);          // (a hidden door is never set beside these)
function lateDoor(b, sd, S, seen, spots) {          // spots: [column, standing row], the best first
  const W = b.w, at = (x, y) => (x < 0 || y < 0 || x >= W || y >= b.h ? -1 : b.def.tiles[y * W + x]);
  const clear = (x, gy, from, to) => { for (let dx = from; dx <= to; dx++) { if (at(x + dx, gy) !== TILE.SOLID && !(sd.deck && at(x + dx, gy) === TILE.PLAT)) return false; for (let k = 1; k <= (sd.head || 3); k++) if (at(x + dx, gy - k) !== TILE.EMPTY) return false; } return true; };          // (level floor with air over it)
  const widths = sd.hid ? [[sd.slide || sd.portrait ? -4 : -2, 2]] : [[-2, 2], [-1, 1]];          // (an open door will make do with a narrower stretch if there is nothing better)
  const spot = widths.reduce((found, [from, to]) => found || spots.find(([x, gy]) => clear(x, gy, from, to) && seen.has(S.id[gy * W + x]) && !b.def.doors.some(d => Math.abs(d.x - x) < 8 && Math.abs(d.gy - gy) < 6) && !b.def.spawns.some(s => BESIDE_NOTHING.has(s.type) && Math.abs(s.x - x) < 6 && Math.abs(s.y - gy) < 5)), null);
  if (!spot) return false;
  const [x, gy] = spot, close = (px, py) => px > x - (sd.slide || sd.portrait ? 5 : 3.5) && px < x + 3.5 && py > gy - (sd.portrait ? 6 : 5) && py <= gy;
  b.def.spawns = b.def.spawns.filter(s => !close(s.x, s.y));
  b.def.decos = b.def.decos.filter(d => d.t === 'torch' || d.t === 'dgtorch' || d.t === 'battlement' || !close((d.x - 8) / 16, d.y / 16));          // (the battlement runs on behind the door)
  b.door(x, gy, sd.to, 3, 12, sd.kind || 'wood'); if (sd.hid) { b.def.doors[b.def.doors.length - 1].hid = sd.hid; b.def.decos[b.def.decos.length - 1].hid = sd.hid; }
  if (sd.bookcase) { b.e('secretcase', x, gy, { id: sd.hid }); for (const k of [6, 12]) if (clear(x - k, gy, -1, 1)) b.d('bookcase', x - k, gy, { back: true }); }
  if (sd.slide) b.d('shutcase', x, gy, { flag: sd.hid });
  if (sd.portrait) b.e('secretportrait', x, gy, { id: sd.hid });
  if (sd.book) { b.e('bookpull', x, gy, { id: sd.hid }); for (const k of [-7, 5]) if (clear(x + k, gy, -1, 1)) b.d('bookcase', x + k, gy, { back: true }); }          // (and other cases like it near by)
  return true;
}
// A DOOR HALF WAY UP A SHAFT (spec.midDoor: { to }): a fixed ledge of planks against one wall, with the door on it - as near the middle of the climb as it can be put without crowding a step or lying in a moving one's path, and
// proved reachable.  Added after the shaft is made, with no random numbers: the climb is what it would be without it.
function ledgeDoor(b, sd, movers, floor, top) {
  const W = b.w, mid = Math.round((floor + top) / 2);
  const crowded = (x0, row, LEN) => { for (let y = row - 4; y <= row + 2; y++) for (let x = x0; x < x0 + LEN; x++) if (b.def.tiles[y * W + x] !== TILE.EMPTY) return true;
    return movers.some(m => (Math.max(m.x0, m.x1) + m.w / 2) / 16 > x0 - 1 && (Math.min(m.x0, m.x1) - m.w / 2) / 16 < x0 + LEN + 1 && m.y0 / 16 > row - 5 && m.y0 / 16 < row + 3); };
  for (const right of [true, false]) for (const LEN of [8, 6, 5]) for (let k = 0; k <= (LEN === 5 ? 9 : 8); k++) for (const row of k ? [mid - k, mid + k] : [mid]) {          // (against the right-hand wall wherever it will go at all - the map draws the room to the right; a shorter ledge only where a long one will not)
    const x0 = right ? W - LEN : 0; if (row < top + 6 || row > floor - 7 || Math.abs(row - mid) > (floor - top) * 0.23 || crowded(x0, row, LEN)) continue;          // (never further from half way than a quarter of the climb)
    const x = x0 ? W - 4 : 3, before = Uint8Array.from(b.def.tiles); b.plat(x0, LEN, row);
    if (!validateMoving({ ...b.def, doors: [...b.def.doors, { x, gy: row, room: sd.to }] }, movers).ok) { b.def.tiles.set(before); continue; }
    const close = (px, py) => px >= x0 - 1 && px <= x0 + LEN && py > row - 5 && py <= row + 1;
    b.def.spawns = b.def.spawns.filter(s => !close(s.x, s.y)); b.def.decos = b.def.decos.filter(d => !close((d.x - 8) / 16, d.y / 16));
    b.door(x, row, sd.to, 3, 12, sd.kind || 'wood'); return true;
  }
  return false;
}
// is there empty room for a framed portrait (about 3 tiles across, 3 high) hanging with its bottom edge on tile row `row`, centred on column x?
const wallRoom = (b, x, row) => { const W = b.w; for (let ty = row - 3; ty < row; ty++) for (let tx = x - 1; tx <= x + 1; tx++) { if (tx < 0 || tx >= W || ty < 0) return false; if (b.def.tiles[ty * W + tx] !== 0) return false; } return true; };
function reachSurfaces(S, seen) { return S.list.filter(sf => seen.has(sf.id)); }

// enemies, candles and decor go ONLY onto surfaces the validator proved reachable
function populate(b, W, H, spec, r, S, seen, g, hasCeiling, pads, avoid = []) {
  const reach = reachSurfaces(S, seen), ground = reach.filter(sf => sf.x1 - sf.x0 >= 2), used = [];
  const farFromPad = x => pads.every(p => Math.abs(x - p) >= 8) && !avoid.some(([a, z]) => x >= a && x <= z), free = (x, gap = 3) => !used.some(u => Math.abs(u - x) < gap);
  const pickGround = (minLen = 3, gap = 3) => { for (let t = 0; t < 60; t++) { const c = ground.filter(sf => sf.x1 - sf.x0 + 1 >= minLen); if (!c.length) return null; const sf = r.pick(c), x = r.i(sf.x0 + 1, Math.max(sf.x0 + 1, sf.x1 - 1)); if (farFromPad(x) && free(x, gap)) { used.push(x); return { sf, x }; } } return null; };
  const rows = { candle: [] };
  for (const [type, [lo, hi]] of Object.entries(spec.mix || {})) {
    const n = r.i(lo, hi);
    for (let i = 0; i < n; i++) {
      if (type === 'portrait') {                                                                           // on a wall, three tiles above the floor, where there is room for the whole frame
        let c = null; for (let tr = 0; tr < 10 && !c; tr++) { const q = pickGround(3, 1); if (q && wallRoom(b, q.x, q.sf.ty - 3)) c = q; } if (!c) continue;          // (a picture on the wall needs no floor space of its own)
        b.e('portrait', c.x, c.sf.ty - 3, { ci: r.i(0, PORTRAIT_PEOPLE - 1), frame: r.i(0, 4) }); continue;
      }
      if (type === 'bat') {
        const c = pickGround(1) || null; if (!c) continue;
        if (hasCeiling) b.e('bat', c.x, 3); else b.e('bat', c.x, Math.max(3, c.sf.ty - r.i(5, 7)));
      } else if (FLYERS.has(type)) { const c = pickGround(1); if (!c) continue; b.e(type, c.x, Math.max(hasCeiling ? 4 : 3, c.sf.ty - r.i(4, 6))); }
      else { const c = pickGround(type === 'hound' ? 6 : 3); if (!c) continue; b.e(type, c.x, c.sf.ty, spec.zone === 11 && type === 'hound' ? { frost: true } : {}); }          // (the Frozen Caverns' hounds are the frost ones)
    }
  }
  for (let i = 0, n = spec.barrels ? Math.round(r.i(spec.barrels[0], spec.barrels[1]) * 0.6) : 0; i < n; i++) { const c = pickGround(2, 2); if (c) b.e('barrel', c.x, c.sf.ty, { drop: r.pick(['coin', 'coin', 'heart', 'mana', 'coin', 'heart']) }); }          // clay pots: one hit, one small treat
  const nCandle = spec.candles ? r.i(spec.candles[0], spec.candles[1]) : 0, drops = ['heart', 'mana', 'coin', 'coin', 'potion', 'heart'];
  for (let i = 0; i < nCandle; i++) { const c = pickGround(3); if (c) b.candle(c.x, c.sf.ty); }                                   // lit candelabras: ambiance only, nothing to break
  const ns = nCandle / 2.5, nStatue = Math.floor(ns) + (r.chance(ns - Math.floor(ns)) ? 1 : 0);                                  // statues: breakable (2-3 hits), rich, and 2.5x rarer
  for (let i = 0; i < nStatue; i++) { const c = pickGround(3); if (c) b.e('statue', c.x, c.sf.ty, { drop: r.pick(drops) }); }
  if (r.chance(0.35)) { const c = pickGround(2); if (c) { const item = r.wpick(ITEM_ORDER.map(k => [k, ITEMS[k].weight])); b.e('itemspawn', c.x, c.sf.ty, { item, qty: ITEMS[item].pack, id: 'ip_' + b.def.id + '_' + c.x }); } }       // a carried item lying on the floor (gone for good once picked up)
  return { used, ground };
}

// statues (the Graveyard pack: 1 hooded mourner, 3 knight, 4 kneeling mourner, 5 gargoyle, 6 robed woman, 7 seated mourner, 8 owl; the angel, 2, stands at the Orloj Tower): which stand in which places, and about one flat column in N gets one.
// They are scenery behind the hero, set from a hash of the column so the random stream (and so every castle) stays as it was.
const STATUES = { graveyard: [['gy_st1', 'gy_st3', 'gy_st4', 'gy_st6', 'gy_st7', 'gy_st8'], 14], hall: [['gy_st3', 'gy_st6', 'gy_st1', 'gy_st7'], 20], chapel: [['gy_st1', 'gy_st4', 'gy_st6', 'gy_st7', 'gy_st8'], 20], throne: [['gy_st3', 'gy_st5', 'gy_st1'], 22], underworks: [['gy_st5', 'gy_st1', 'gy_st4', 'gy_st8'], 24], cistern: [['gy_st5', 'gy_st8'], 40], swamp: [['gy_st4', 'gy_st7'], 40], village: [['gy_st1', 'gy_st6'], 42], bridge: [['gy_st1', 'gy_st3', 'gy_st6', 'gy_st7', 'gy_st4', 'gy_st8'], 8] };
// The Great Hall's banners (cloth ones and pictures) are strewn along its rooms at random (decorate), and could bunch three and four together.  Once a room is finished, from the left, any strewn one that would
// hang within BANNER_GAP tiles of another banner already up is taken down.  No random numbers are drawn and no stone moves: every castle is otherwise as it was.  (Banners hung by hand stay where they are.)
const BANNER_GAP = 20;          // (tiles: the screen is 24 wide)
function thinBanners(def, gap = BANNER_GAP) {
  const up = def.decos.filter(d => !d.strewn && (d.t === 'banner' || (d.t === 'hang' && /^dg_banner/.test(d.img)))).map(d => d.x), down = new Set();
  for (const d of def.decos.filter(d => d.strewn).sort((a, z) => a.x - z.x)) if (up.some(x => Math.abs(x - d.x) < gap * 16)) down.add(d); else up.push(d.x);
  if (down.size) def.decos = def.decos.filter(d => !down.has(d));
}
function decorate(b, W, spec, r, g, ceilRows, flatCols) {
  const th = spec.bridge ? 'bridge' : spec.theme || ZONES[spec.zone].theme;
  const stat = STATUES[th]; if (stat) { const set = stat[0], last = []; for (const x of flatCols) if (((x * 83492791 + 17) >>> 0) % stat[1] === 0) {          // (never the same statue as either of the last two in the room)
    let i = (((x * 2654435761) >>> 0) >>> 13) % set.length; for (let t = 0; t < set.length && set.length > 2 && last.includes(i); t++) i = (i + 1) % set.length; if (set.length === 2 && i === last[last.length - 1]) i = 1 - i; last.push(i); if (last.length > 2) last.shift();
    b.d('img', x, g[x], { img: set[i], back: true });
  } }
  if (th === 'bridge') {          // saints along the parapet (above), a lamp now and then, a brazier or two
    for (const x of flatCols) if (((x * 40503 + 29) >>> 0) % 19 === 4) b.d('img', x, g[x], { img: 'town_lamp' });
    for (let i = 0, n = r.i(1, 2); i < n && flatCols.length; i++) { const x = r.pick(flatCols); b.d('brazier', x, g[x]); }
    return;
  }
  if (th === 'swamp' || th === 'graveyard') for (const x of flatCols) {          // small foreground flowers, now and then, bigger than life and in front of the hero's feet (a hash of the column: the random stream is untouched)
    if (((x * 40503 + 17) >>> 0) % 37 === 0) b.d('img', x, g[x], { img: ['gy_daisy', 'gy_posy', 'gy_lily'][((x * 7) >>> 0) % 3], fore: true, scale: 1.4, sink: 5 });
    if (th === 'swamp' && ((x * 2654435761) >>> 0) % 23 < 3) b.d('img', x, g[x], { img: ['gy_lily', 'gy_posy', 'gy_daisy'][((x * 2654435761) >>> 0) % 3] });          // and wild ones on the ground
  }
  if (th === 'swamp') {          // Gothicvania Swamp: huge twisted trees behind, ferns and vines on the ground, the odd headstone
    let last = -99; for (let i = 0; i < Math.round(W / 9) && flatCols.length; i++) { const x = r.pick(flatCols); if (Math.abs(x - last) < 14) continue; last = x; b.d('img', x, g[x], { img: 'swamp_trees', back: true, sink: 3 }); }
    last = -9; for (let i = 0; i < Math.round(W / 4) && flatCols.length; i++) { const x = r.pick(flatCols); if (Math.abs(x - last) < 6) continue; last = x; const im = r.chance(0.6) ? 'swamp_props' : r.pick(['cemetery_stone-1', 'cemetery_stone-3', 'cemetery_bush-small']); b.d('img', x, g[x], { img: im, back: false, sink: im === 'swamp_props' ? 4 : 1 }); }          // (the vine sheet's pictures end 1-4px above the bottom of the image: sunk so they stand IN the ground)
    return;          // (the shallow pools that used to lie on the swamp's floor are gone: they made no sense there)
  }
  if (th === 'parapet') {          // a crenellated wall behind the walk (broken only where the walk is) and braziers; nothing hangs from the sky, nothing stands up against it
    for (let x = 0; x < W; x++) if (g[x] >= 0) battlement(b, x, g[x], i => i >= 0 && i < W && g[i] === g[x]);
    for (let i = 0, n = r.i(2, 3); i < n && flatCols.length; i++) { const x = r.pick(flatCols); b.d('brazier', x, g[x]); }
    return;
  }
  if (th === 'clockwork') {       // braziers for light, and the gears turning behind (the steampunk pack's boilers, valves and clocks were taken out: they did not suit the place)
    for (let i = 0, n = r.i(2, 3); i < n && flatCols.length; i++) { const x = r.pick(flatCols); b.d('brazier', x, g[x]); }
    for (const x of flatCols) { const h = ((x * 2654435761) >>> 0) % 61; if (h < 2) b.d('animgear', x, g[x] - 5 - (h % 3), { img: ['gear_a', 'gear_b', 'gear_c', 'gear_d', 'gear_e'][((x * 7) >>> 0) % 5], scale: 0.75 + 0.15 * (x % 3), rate: (x % 2 ? 0.45 : -0.45), phase: x, a: 0.3 }); }          // (a few turning accents from the Animated Gears pack, behind everything)
    return;
  }
  if (th === 'village') {         // a street of burning houses (drawn behind the tiles), with lamps, carts, barrels and braziers along it
    const homes = [];                                                                               // houses whose door is a real door (UP) are set first, so the door lines up with the house's own painted one
    for (const d of b.def.doors) if (d.house) { const img = r.pick(Object.keys(HOUSES)), hx = d.x - Math.round(DOORS[img][0] / 16); homes.push(hx); b.house(hx, d.gy, img, r.shuffle(HOUSES[img].map((_, k) => k)).slice(0, r.i(1, 2)), true); }
    for (let i = 0; i < Math.round(W / 14) && flatCols.length; i++) { const x = r.pick(flatCols); if (homes.some(h => Math.abs(h - x) < 15)) continue; homes.push(x); const img = r.pick(Object.keys(HOUSES)); b.house(x, g[x], img, r.shuffle(HOUSES[img].map((_, k) => k)).slice(0, r.i(1, 2))); }
    let last = -9; for (let i = 0; i < Math.round(W / 5) && flatCols.length; i++) { const x = r.pick(flatCols); if (Math.abs(x - last) < 5) continue; last = x; b.d('img', x, g[x], { img: r.pick(['town_lamp', 'town_lamp', 'town_crates', 'town_crates', 'town_cart', 'town_well', 'town_lamp', 'town_cart', 'town_crates']) }); }      // (the shop sign hangs above house doors - see B.house - never on the street)
    for (let i = 0, n = r.i(1, 3); i < n && flatCols.length; i++) { const x = r.pick(flatCols); b.d('brazier', x, g[x]); }
    return;
  }
  if (th === 'graveyard') {
    const kinds = [['cemetery_stone-1', 5, false], ['cemetery_stone-2', 5, false], ['cemetery_stone-3', 4, false], ['cemetery_stone-4', 4, false], ['cemetery_bush-small', 4, false], ['cemetery_bush-large', 3, true], ['cemetery_tree-1', 3, true], ['cemetery_tree-2', 3, true], ['cemetery_tree-3', 3, true],
      ['forest_tree_1', 3, true], ['forest_tree_2', 3, true], ['forest_tree_3', 3, true], ['forest_tree_4', 3, true]];       // the four gnarled dead trees are from Haunted Forest Trees (ETTiNGRiNDER, CC0)
    let last = -9; const n = Math.round(W / 6);
    for (let i = 0; i < n && flatCols.length; i++) { const x = r.pick(flatCols); if (Math.abs(x - last) < 4) continue; last = x; const k = r.wpick(kinds.map(k => [k, k[1]])); b.d('img', x, g[x], { img: k[0], back: k[2] }); }
    if (flatCols.length) { const x = r.pick(flatCols.slice(0, Math.max(1, flatCols.length >> 1))); b.d('img', x, g[x], { img: 'cemetery_statue', back: false }); }
    for (const x of flatCols) { const h = ((x * 2654435761) >>> 0) % 23; if (h < 4) b.d('img', x, g[x], { img: ['gy_lily', 'gy_daisy', 'gy_rose', 'gy_posy'][h] }); }          // wild flowers among the graves (from a hash of the column: the random stream is untouched)
    return;
  }
  const xs = []; for (let x = r.i(7, 11); x < W - 5; x += r.i(10, 15)) xs.push(x);
  if (th === 'hall') for (const x of xs) b.d('dgtorch', x, spec.deck ? 11 : 7); else b.torches(xs, spec.deck ? 10 : 6);
  if (spec.deck) { const lo = xs.map(x => x + 5).filter(x => x < W - 4); if (th === 'hall') for (const x of lo) b.d('dgtorch', x, 20); else b.torches(lo, 19); }          // a second row of torches for the lower floor          // the Hall's torches are the Sidescroller's Dungeon ones (the flame is in the sprite)
  const spread = (n, gap, fn) => { const used = []; for (let i = 0; i < n * 4 && used.length < n && flatCols.length; i++) { const x = r.pick(flatCols); if (used.some(u => Math.abs(u - x) < gap)) continue; used.push(x); fn(x); } };
  const banner = th === 'hall' ? '#7a1e2a' : th === 'throne' ? '#6a1020' : th === 'chapel' ? '#5a2a6a' : null;
  if (banner) for (let i = 0; i < Math.round(W / 20); i++) b.d('banner', r.i(8, W - 9), 2, { len: r.i(4, 7), color: banner, ...(th === 'hall' ? { strewn: true } : {}) });          // (strewn: the Hall's are thinned afterwards, see thinBanners)
  const place = (t, n) => { for (let i = 0; i < n && flatCols.length; i++) { const x = r.pick(flatCols); b.d(t, x, g[x]); } };
  if (th === 'hall' || th === 'chapel' || th === 'throne') place('cdl', r.i(2, 4));
  if (th === 'chapel' || th === 'throne') place('column', r.i(2, 4));
  if (th === 'underworks') place('brazier', r.i(2, 3)); if (th === 'cistern') place('brazier', r.i(1, 2));
  // set dressing: the Hall is a library of bookcases (drawn in code) between teal Sidescroller's pillars; the Chapel and the Throne keep to their columns, banners and candelabras;
  // the Underworks is crates, urns and barred windows
  if (th === 'hall' || th === 'chapel' || th === 'throne' || th === 'underworks') spread(b.def.id === 'h2' ? r.i(3, 4) : r.i(1, 3), b.def.id === 'h2' ? 11 : 15, x => { if (wallRoom(b, x, g[x] - 3)) b.d('portrait', x, g[x] - 3, { ci: r.i(0, PORTRAIT_PEOPLE - 1), emo: r.pick([0, 0, 1, 1, 4, 2, 3]), frame: r.i(0, 4) }); });          // framed portraits on the walls (some are not just pictures: see portraits.js)
  if (th === 'hall') {
    spread(r.i(1, 2), 16, x => b.d('bookcase', x, g[x], { back: true })); spread(r.i(1, 2), 14, x => b.d('img', x, g[x], { img: 'dg_pillar_' + r.i(1, 4), back: true }));
    spread(r.i(1, 2), 12, x => b.d('img', x, g[x], { img: 'dg_urn_' + r.i(1, 3) })); spread(1, 12, x => b.d('hang', x, 2, { img: 'dg_banner_' + r.i(1, 6), strewn: true }));
  } else if (th === 'throne') spread(1, 12, x => b.d('hang', x, 2, { img: 'dg_banner_' + r.pick([1, 4]) }));
  else if (th === 'cistern') {
    spread(r.i(1, 2), 14, x => b.d('img', x, g[x], { img: 'dg_pillar_' + r.i(1, 4), back: true })); spread(r.i(1, 2), 12, x => b.d('img', x, g[x], { img: 'dg_urn_' + r.i(1, 3) })); spread(1, 14, x => b.d('img', x, g[x], { img: 'dg_crates' }));
  } else if (th === 'library') {
    spread(r.i(2, 3), 12, x => b.d('bookcase', x, g[x], { back: true })); spread(r.i(1, 2), 16, x => b.d('img', x, g[x], { img: 'dg_pillar_' + r.i(1, 4), back: true })); place('cdl', r.i(2, 3));
    spread(r.i(1, 2), 14, x => b.d('img', x, g[x], { img: 'dg_urn_' + r.i(1, 3) })); spread(1, 14, x => b.d('hang', x, 2, { img: 'dg_banner_' + r.pick([2, 3, 5]) }));
  } else if (th === 'ice') {
    spread(r.i(3, 5), 8, x => b.d('icicles', x, 2, { n: r.i(2, 3) })); spread(r.i(2, 3), 14, x => b.d('crystals', x, g[x], { n: r.i(2, 4) }));
    if (ceilRows) {          // a few LOOSE icicles over the path (a drop of at least four tiles): they shiver when you come close, then fall (see icicles.js)
      const traps = []; spread(r.i(3, 5), 15, x => { if (x >= 9 && x <= W - 9 && g[x] - ceilRows >= 5 && b.def.tiles[(ceilRows - 1) * W + x] !== 0 && Array.from({ length: g[x] - ceilRows }, (_, k) => b.def.tiles[(ceilRows + k) * W + x]).every(v => v === 0)) traps.push({ x: x * 16 + 8, y: ceilRows * 16, len: r.i(18, 26), w: r.i(6, 8) }); });
      if (traps.length) b.def.icicleTraps = traps;
    }
  } else if (th === 'underworks') {
    spread(r.i(1, 2), 14, x => b.d('img', x, g[x], { img: 'dg_crates' })); spread(1, 14, x => b.d('img', x, g[x], { img: 'dg_urn_' + r.i(1, 3) })); spread(r.i(1, 2), 16, x => b.d('barwin', x, 8, { back: true }));
  }
}

// ------------------------------------------------------------------------------------------------ MOVING PLATFORMS (see movers.js)
// The validator cannot follow platforms that move, so a room that has them is shown FROZEN SNAPSHOTS: every platform at one end of its track, at the other, and alternating both ways.  Together those
// cover every pair of neighbouring platforms at its extremes (the widest gap, the biggest climb), so the room is only accepted if it can be crossed in all of them - whenever you jump, the platforms are
// somewhere between those extremes, never worse.  (Platforms are numbered along the route: neighbours always differ in parity.)
const MOVER_STYLE = { 8: 'brass', 7: 'wood', 9: 'teal', 10: 'wood', 11: 'teal' };          // (every other zone: stone)
const moverStyle = spec => MOVER_STYLE[spec.zone] || 'stone';
const moverCombos = (n, mid) => { const cs = [Array(n).fill(0), Array(n).fill(1), Array.from({ length: n }, (_, i) => i % 2), Array.from({ length: n }, (_, i) => 1 - (i % 2))]; if (mid) cs.push(Array(n).fill(0.5)); const seen = new Set(); return cs.filter(c => { const k = c.join(); if (seen.has(k)) return false; seen.add(k); return true; }); };
// the tiles a platform covers when it is `s` of the way along its track (a position between two rows counts as the lower row: the worse case for a jump up)
function moverTiles(d, s, W, H) {
  const [px, py] = moverAt(d, s), ty = Math.ceil(py / 16 - 0.01), out = [];
  for (let tx = Math.floor((px - d.w / 2) / 16); tx <= Math.floor((px + d.w / 2 - 1) / 16); tx++) if (ty > 2 && ty < H - 1 && tx >= 0 && tx < W) out.push(ty * W + tx);
  return out;
}
// validateRoom for a room with moving platforms.  Returns what validateRoom does (ok, errs, S, seen) except that `seen` leaves out the platforms' own surfaces (nothing is ever placed on a slab).
function validateMoving(def, movers, mid = false) {
  if (!movers.length) return validateRoom(def);
  let first = null, mask = [];
  for (const [ci, combo] of moverCombos(movers.length, mid).entries()) {
    const vdef = { ...def, tiles: Uint8Array.from(def.tiles) }, cover = [];
    movers.forEach((d, i) => { for (const k of moverTiles(d, combo[i], def.w, def.h)) if (vdef.tiles[k] === 0) { vdef.tiles[k] = TILE.PLAT; cover.push(k); } });
    const v = validateRoom(vdef); if (!v.ok) return { ok: false, errs: v.errs.slice(0, 3).map(e => 'moving platforms ' + combo.join('') + ': ' + e) };
    if (ci === 0) { first = v; mask = cover; }
  }
  const slab = new Set(mask.map(k => first.S.id[k]).filter(i => i >= 0));
  return { ok: true, errs: [], S: first.S, seen: new Set([...first.seen].filter(i => !slab.has(i))) };
}

// A corridor with ferries is validated in two parts, which keeps it fast (a whole corridor takes a while to prove, and the platforms would multiply that): the whole room once, with every ferry's pit
// filled in (so that everything except the crossings is proved, including how the pit's two sides connect to the rest), and then each ferry on its own in a tiny room - just its pit and a few tiles of floor
// either side - in the snapshots above, in BOTH directions.
function validateFerries(def, ferries, movers, abil) {
  if (!ferries.length) return validateRoom(def);
  const W = def.w, H = def.h, fdef = { ...def, tiles: Uint8Array.from(def.tiles) };
  for (const f of ferries) for (let cx = f.x0; cx < f.x0 + f.P; cx++) for (let ty = f.gy; ty < H; ty++) fdef.tiles[ty * W + cx] = TILE.SOLID;
  const v = validateRoom(fdef); if (!v.ok) return v;
  let mi = 0;
  for (const f of ferries) {
    const ms = movers.slice(mi, mi += f.n), L = 3, tw = L + f.P + L, tiles = new Uint8Array(tw * H), ox = (f.x0 - L) * 16;
    for (let tx = 0; tx < tw; tx++) {
      for (let ty = 0; ty < 3; ty++) tiles[ty * tw + tx] = def.tiles[ty * W + Math.max(0, f.x0 - 1)];                         // (the ceiling, if the room has one)
      if (tx >= L && tx < L + f.P) tiles[(H - 1) * tw + tx] = TILE.SPIKE; else for (let ty = f.gy; ty < H; ty++) tiles[ty * tw + tx] = TILE.SOLID;
    }
    const shifted = ms.map(d => ({ ...d, x0: d.x0 - ox, x1: d.x1 - ox }));
    for (const combo of moverCombos(ms.length)) {
      const t2 = Uint8Array.from(tiles); shifted.forEach((d, i) => { for (const k of moverTiles(d, combo[i], tw, H)) if (t2[k] === 0) t2[k] = TILE.PLAT; });
      const room = roomOf({ ...def, w: tw, tiles: t2 }), S = surfaces(room), a = S.id[f.gy * tw + 1], z = S.id[f.gy * tw + tw - 2];
      if (a < 0 || z < 0 || !reach(room, S, [a], abil).has(z) || !reach(room, S, [z], abil).has(a)) return { ok: false, errs: ['ferry at ' + f.x0 + ' cannot be crossed (platforms ' + combo.join('') + ')'] };
    }
  }
  return v;
}

// ------------------------------------------------------------------------------------------------ SECRETS
// A few corridors hide a SECRET: an alcove behind a cracked wall (cut it open with the sword).  What is inside is a HOARD (a chest of 400 gold).  (Six of them used to hold one of the Lady's one-line letters - a flavour pickup
// from before the story pages, which unlocked nothing and was not part of the Letters book; they hold hoards now: the story is told by the six pages.)  The Astrolabe does not mark them, and the end of the game counts how many were found (see secrets.js).
export const SECRETS = { g2: 'hoard', g4: 'hoard', w2: 'hoard', w3: 'hoard', h2: 'hoard', c2: 'hoard', u1: 'hoard', q3: 'hoard', k1: 'hoard', l1: 'hoard', l3: 'hoard', i1: 'hoard', t1: 'hoard' };
// FLOOR CACHES: a hollow under the ground with a HOARD in it, lidded with cracked floor (TILE.FLOOR) that only the ALEMBIC STRIKE breaks - as barricades wait for the fire and crystal for the lightning.  The strike comes late
// (the Seraph of Ash), so most of these are things to go back for.  A plank in the hollow gets the hero out again.  (A room with one is six rows deeper; the camera keeps its usual depth until he goes down: def.camFloor.)
export const FLOOR_CACHES = ['g2', 'w1', 'c2', 'u1', 'k1', 'i1'];
const CACHE_FINDS = { g2: ['tinctura', 'g2_tinct'], k1: ['vas_bandage', 'k1_vas'] };          // (two of them hold a find instead of the gold: a new id, so that a save which emptied the hoard finds the chest shut again)
// ------------------------------------------------------------------------------------------------ CORRIDOR
// THE SWAMP'S UPPER FLOOR (Weeping Hollow, the Drowned Boardwalk): broken, rolling country, as busy as the floor under it.  Laid left to right: GAPS to jump, wide ones crossed on STEPPING PLANKS, HILLS, HOLLOWS,
// still POOLS, high PERCHES, blocks, and SPILLS - a trough of running water that pours over its lip, through a hole, to a pool on the floor below (it carries him along if he stands in it).  Every one of the
// first eight turns up if there is room.  `slots`: columns kept flat for the upper floor's doors.  g = the lower floor's rows (a hole is only cut where there is sound ground well below it).
function swampUpper(b, r, { da, db, DK, g, keepOut, block, slots, catches }) {          // (block: what a feature must stay out of - the divider and each feature already made; keepOut: what later doors and cascades must)
  const out = { da, db, pools: [], currents: [], spills: [], holes: [], wet: [] };
  const taken = (a, z) => block.concat(slots.map(s => [s - 3, s + 3])).find(([p, q]) => z >= p && a <= q);
  const sound = (a, w) => { for (let c = a - 1; c <= a + w; c++) if (!(g[c] >= 17)) return false; return true; };
  const hole = (x, w) => { b.rect(x, DK, w, 2, TILE.EMPTY); };
  const trough = (x, w) => { b.rect(x, DK, w, 1, TILE.EMPTY); out.wet.push([x, x + w - 1]); };          // (one row deep: the lower row of the slab is its bed)
  const first = r.shuffle(['spill', 'gap', 'stones', 'hill', 'spill', 'pool', 'perch', 'dip']);
  let x = da + 3, i = 0;
  for (let guard = 0; guard < 90 && x < db - 6; guard++) {
    let f = i < first.length ? first[i] : r.wpick([['gap', 3], ['hill', 3], ['dip', 2], ['pool', 2], ['stones', 2], ['spill', 2], ['perch', 1], ['block', 1]]);
    let tw = f === 'spill' ? r.i(4, 6) : 0, hw = f === 'spill' ? r.i(2, 3) : 0, dir = f === 'spill' ? (r.chance(0.5) ? 1 : -1) : 0, retry = false;
    let w = f === 'gap' ? r.i(3, 4) : f === 'stones' ? r.i(9, 11) : f === 'hill' ? r.i(5, 9) : f === 'spill' ? tw + hw : f === 'perch' ? 5 : f === 'block' ? r.i(3, 4) : r.i(4, 6);
    if (x + w > db - 3) { i++; continue; }
    const t = taken(x - 1, x + w); if (t) { x = Math.max(x + 1, t[1] + 2); continue; }
    const at = d => (d > 0 ? x + tw : x + hw - 1);          // (a spill: the column the water falls into)
    if (f === 'gap' || f === 'stones') retry = !sound(x, w);
    else if (f === 'spill') {
      if (!catches(at(dir), dir) && catches(at(-dir), -dir)) dir = -dir;
      retry = !sound(dir > 0 ? x + tw : x, hw) || (!out.spills.length && guard < 40 && !catches(at(dir), dir));          // (the first of them comes down into a pool)
    }
    if (retry) {          // (no hole can be cut here - spikes or masonry below: something else stands here, and the gap is tried again further on)
      first.splice(Math.min(first.length, i + 2), 0, f); f = r.pick(['hill', 'dip', 'pool', 'perch']); w = f === 'perch' ? 5 : r.i(4, 6);
      if (x + w > db - 3 || taken(x - 1, x + w)) { x += 2; i++; continue; }
    }
    if (f === 'gap' || f === 'stones') {
      hole(x, w); out.holes.push([x, w]);
      if (f === 'stones') for (const [at, len] of w <= 9 ? [[3, 3]] : [[2, 2], [w - 4, 2]]) b.plat(x + at, len, DK + r.pick([-1, 0, 0]));
    } else if (f === 'spill') {
      const tx = dir > 0 ? x : x + hw, hx = dir > 0 ? x + tw : x;
      trough(tx, tw); hole(hx, hw);
      const lip = (dir > 0 ? tx + tw : tx) * 16, fc = dir > 0 ? tx + tw : tx - 1;
      out.currents.push({ x0: tx * 16, x1: (tx + tw) * 16, y: (DK + 1) * 16, vx: dir * 0.28, spill: true });
      b.d('spill', fc, DK + 1, { lip, dir, from: (DK + 1) * 16, to: g[fc] * 16 });
      out.spills.push({ fc, dir, deco: b.def.decos[b.def.decos.length - 1] });
    } else if (f === 'hill') { const n = w >= 7 ? 3 : 2; for (let k = 0; k < n; k++) b.rect(x + k, DK - 1 - k, w - 2 * k, 1); }
    else if (f === 'dip') b.rect(x, DK, w, 1, TILE.EMPTY);
    else if (f === 'pool') { trough(x, w); out.pools.push({ x0: x * 16, x1: (x + w) * 16, y: DK * 16, yb: (DK + 1) * 16 }); }
    else if (f === 'perch') b.plat(x, 4, DK - 3);
    else b.rect(x, DK - r.i(1, 2), w, 3);
    block.push([x - 2, x + w + 1]); keepOut.push([x - 2, x + w + 1]); i++; x += w + r.i(2, 4);
  }
  if (out.pools.length) b.def.pools = out.pools.slice();
  if (out.currents.length) b.def.currents = out.currents;
  return out;
}
// ...and its scenery: the floor below has its trees and stones from decorate(); this gives the upper floor its own, standing on whatever it is made of
function decorateSwampUpper(b, r, { da, db, wet }, DK) {
  const at = (x, y) => b.def.tiles[y * b.w + x];
  const surf = x => { for (let y = DK - 3; y <= DK + 1; y++) if (at(x, y) === TILE.SOLID && at(x, y - 1) === TILE.EMPTY) return y; return -1; };
  const kept = x => b.def.doors.some(d => d.gy <= DK + 1 && Math.abs(d.x - x) < 4) || wet.some(([a, z]) => x >= a - 1 && x <= z + 1);
  const flat = []; for (let x = da + 1; x < db - 1; x++) { const y = surf(x); if (y >= 0 && surf(x - 1) === y && surf(x + 1) === y && !kept(x) && at(x, y - 2) === TILE.EMPTY) flat.push([x, y]); }
  const spread = (n, gap, fn) => { const used = []; for (let k = 0; k < n * 6 && used.length < n && flat.length; k++) { const [x, y] = r.pick(flat); if (used.some(u => Math.abs(u - x) < gap)) continue; used.push(x); fn(x, y); } };
  const len = db - da;
  spread(Math.round(len / 13), 11, (x, y) => b.d('img', x, y, { img: 'swamp_trees', back: true, sink: 3, scale: 0.48 + 0.24 * r.f() }));
  spread(Math.round(len / 18), 12, (x, y) => b.d('img', x, y, { img: r.pick(['gy_st4', 'gy_st7']), back: true }));
  spread(Math.round(len / 5), 4, (x, y) => { const im = r.chance(0.55) ? 'swamp_props' : r.pick(['cemetery_stone-1', 'cemetery_stone-2', 'cemetery_stone-3', 'cemetery_bush-small', 'cemetery_bush-large']); b.d('img', x, y, { img: im, back: im === 'cemetery_bush-large', sink: im === 'swamp_props' ? 4 : 1 }); });
  for (const [x, y] of flat) { const h = ((x * 2654435761) >>> 0) % 17; if (h < 3) b.d('img', x, y, { img: ['gy_lily', 'gy_posy', 'gy_daisy'][h] }); else if (h === 9 && x % 3 === 0) b.d('img', x, y, { img: 'gy_posy', fore: true, scale: 1.4, sink: 5 }); }
}
const END_RUN = 19;          // (the columns a balcony at the end of a corridor takes: spec.endBalcony)
function genCorridor(id, spec, r) {
  // DECK: a tall room with TWO floors - a staircase of one-way platforms climbs to an upper floor over the middle of the room (its standing row is DK) and another staircase comes down at the far end
  const DASH = (spec.abilities || []).includes('dash');          // (a room entered with the DASH as well: wider pits, longer bridges - the dash and the double jump together carry much further)
  const DJ = hasDJ(spec);                          // (a room entered with the double jump in hand is built for it: wider gaps, taller steps, higher ledges)
  const outdoor = !!spec.outdoor, DECK = !!spec.deck, DY = DECK ? 12 : (spec.tall || 0), H0 = 14 + DY + (spec.under || 0), VR = spec.vault || 0, FV = FLOOR_CACHES.includes(id) ? 6 : 0, H = H0 + VR + FV, BASE = 12 + DY, DK = 13, PAD = 6, ceil = outdoor ? 0 : 2, gyMin = (outdoor ? 8 : 9) + DY;
  const LEVERS = spec.levers && !outdoor && !DECK && ceil > 0 ? spec.levers : 0, leverMods = []; for (let k = 0; k < LEVERS; k++) leverMods.push({ t: 'lever', k }, { t: 'portcullis', k });          // (LEVERS: pairs of a floor lever and a portcullis that spans the room from floor to ceiling: only in rooms with a ceiling and no upper floor to climb round by)
  const mods = [...(spec.mods || []), ...leverMods, ...(spec.leverCell ? [{ t: 'cell', gate: 'lever', k: 'cL', chest: true, kind: 'hoard', secret: true, id: 'lc_' + id }, { t: 'lever', k: 'cL' }] : []), ...(spec.candleCell ? [{ t: 'cell', gate: 'lever', k: 'cP', page: spec.candleCell, secret: true, id: 'page' + spec.candleCell }, { t: 'candles', k: 'cP' }] : []), ...(SECRETS[id] ? [{ t: 'cell', gate: 'crack', secret: true, chest: SECRETS[id] === 'hoard', kind: SECRETS[id], id: 'sx_' + id }] : []), ...(FV ? [{ t: 'floorCache', id: 'fc_' + id }] : [])].map(m => ({ ...m })), flatMods = mods.filter(m => ['door', 'djLedge', 'cell', 'gap', 'djDoor', 'cellDoor', 'vaultDoor', 'gapDoor', 'iceWall', 'lever', 'portcullis', 'candles', 'floorCache'].includes(m.t)), tablets = mods.filter(m => m.t === 'tablet'), deckDoors = mods.filter(m => m.t === 'deckDoor'), skulls = mods.filter(m => m.t === 'skull');
  { const finds = mods.filter(m => m.t === 'cell'); pickNooks(r, finds, !outdoor && !DECK && DY === 0, DJ).forEach((n, i) => Object.assign(finds[i], n)); }          // (each find that is shut away gets a shape and a way round, see nooks.js; a room with none draws no random numbers here)
  const target = r.i(spec.w[0], spec.w[1]);
  const g = [], plats = [], ledges = [], doors = [], items = [], cells = [], climbs = [], signs = [], ferries = [], iceWalls = [], trenches = [], vaults = [], levers = [], gates = [], puzzles = [], caches = []; let x = 0, gy = BASE, gapStart = -1, gapEnd = -1;
  const col = v => { g[x++] = v; };
  const flat = n => { for (let i = 0; i < n; i++) col(gy); };
  const canStep = (up, h) => { const ng = gy + (up ? -h : h); return ng >= gyMin && ng <= BASE; };
  const step = (up, h) => { gy += up ? -h : h; };
  const toBase = () => { while (gy < BASE) { step(false, Math.min(2, BASE - gy)); flat(r.i(2, 3)); } };

  const SEG = {
    flat: () => flat(r.i(2, 5)),
    step: () => { const up = gy >= BASE ? true : r.chance(0.5), h = r.i(1, DJ ? 3 : 2); if (canStep(up, h)) { step(up, h); flat(r.i(2, 4)); } else flat(3); },
    pit: () => { flat(2); const w = DASH ? r.i(4, 6) : DJ ? r.i(3, 5) : r.i(2, 3); for (let i = 0; i < w; i++) col(-1); flat(r.i(3, 4)); },
    bridge: () => { flat(2); const len = DASH ? r.i(10, 15) : DJ ? r.i(9, 14) : r.i(6, 10), x0 = x; for (let i = 0; i < len; i++) col(-1); const n = Math.ceil(len / (DASH ? 6 : DJ ? 5 : 4)); for (let k = 0; k < n; k++) { const c = Math.round(x0 + (k + 1) * len / (n + 1)), pl = r.i(2, 3); plats.push([c - Math.floor(pl / 2), pl, gy - r.i(0, DJ ? 2 : 1)]); } flat(r.i(3, 4)); },
    block: () => { const h = DJ ? r.i(2, 3) : r.i(1, 2); if (!canStep(true, h)) return flat(3); flat(2); step(true, h); flat(r.i(2, 4)); step(false, h); flat(r.i(2, 3)); },
    stairs: () => { const n = r.i(2, 3), up = gy > gyMin + n && r.chance(0.6); for (let i = 0; i < n; i++) { if (!canStep(up, 1)) break; step(up, 1); flat(2); } flat(1); },
    loot: () => { const len = r.i(3, 5); flat(1); plats.push([x + 1, len, gy - (DJ ? r.i(3, 5) : 3)]); flat(len + 2); },
    // a CHASM: a wide bottomless pit crossed by small one-way platforms at changing heights (stepping stones - no two more than two rows apart, no gap wider than three)
    chasm: () => {
      flat(2); const n = r.i(3, 4), x0 = x, ps = []; let off = r.i(1, 2), row = gy - r.i(0, 1);
      for (let k = 0; k < n; k++) { const len = r.i(2, 3); if (k) row = Math.max(gy - (DJ ? 4 : 3), Math.min(gy, row + r.pick(DJ ? [-3, -2, -1, 1, 2, 3] : [-2, -1, 1, 2]))); ps.push([off, len, row]); off += len + (DJ ? r.i(3, 5) : r.i(2, 3)); }
      ps[ps.length - 1][2] = Math.max(ps[ps.length - 1][2], gy - (DJ ? 3 : 2)); const width = off - 1 + r.i(0, 1);
      for (let i = 0; i < width; i++) col(-1); for (const [o, len, rw] of ps) plats.push([x0 + o, len, rw]); flat(r.i(3, 4));
    },
    // a FERRY: a wide pit (spikes below) crossed on one to three moving slabs - sideways shuttles and lifts, alternating.  (Zone 6, Prague, has none; the Clockwork Dungeon has the most.)
    ferry: () => {
      const n = spec.zone === 8 ? r.i(2, 3) : r.i(1, 2), SWt = 4, gapRest = DJ ? 3 : 2, P = n * SWt + (n + 1) * gapRest + r.i(0, 1);
      flat(2); const x0 = x; for (let i = 0; i < P; i++) col(-1);
      ferries.push({ x0, P, n, gy, vert1: r.chance(0.5) }); flat(r.i(3, 4));
    },
    // a WALL (open air only): four rows high - too tall to jump - with a one-way platform halfway up each face, so you go up in two hops, cross the top and drop down the far side
    wall: () => {
      if (!outdoor || gy !== BASE || !canStep(true, 4)) return SEG.block();
      flat(2); plats.push([x, 3, gy - 2]); flat(3); step(true, 4); flat(2); step(false, 4); plats.push([x, 3, gy - 2]); flat(3 + r.i(0, 1));          // (a platform on each face: the wall can be crossed both ways)
    },
  };
  const CITY = spec.zone === 6 && !spec.bridge;          // Prague is a city where people live: streets of steps and blocks, never pits, spikes or platforms over them
  const FERRY = spec.zone === 6 || spec.bridge ? 0 : spec.zone === 8 ? 26 : 7, MIN_FERRIES = spec.zone === 8 ? 2 : 0;          // (how often a moving-platform crossing turns up: never in Prague or on Karluv Bridge, now and then elsewhere, all the time in the Clockwork Dungeon)
  const WEIGHTS = (spec.weights || [['flat', 19], ['step', 16], ['pit', 15], ['bridge', 8], ['block', 11], ['stairs', 9], ['loot', 8], ['chasm', 9], ['wall', 7], ['ferry', FERRY]]).filter(([k, w]) => w > 0 && (!CITY || !['pit', 'bridge', 'chasm'].includes(k)) && (!spec.calm || ['flat', 'step', 'block'].includes(k)));          // (a calm place - the gates and crossroads - has only level ground, a step or a low block: no pits, no walls, no ferries)      // spikes live ONLY at the bottom of pits and gaps (never on open ground, where scenery can hide them)
  const MOD = {
    door: m => { toBase(); flat(2); const w = r.i(5, 7), x0 = x; flat(w); doors.push({ x: x0 + (w >> 1), gy, to: m.to, kind: m.kind || 'wood', tag: m.tag, destTag: m.destTag, lock: m.lock, hint: m.hint, key: m.key }); if (m.label) signs.push({ x: x0 - 1, text: signText(m), key: m.tag || m.to }); flat(2); },
    // a door on a high ledge: only the double jump gets you up to it
    djDoor: m => { toBase(); flat(2); const padX = x; flat(3); plats.push([padX, 3, gy - 3]); const lx = x, row = gy - 3 - (outdoor ? 5 : 4), LW = m.wide ? 10 : 6; ledges.push([lx, LW, row]); flat(LW + 2); doors.push({ x: lx + (LW >> 1), gy: row, to: m.to, kind: m.kind || 'crypt', tag: m.tag, destTag: m.destTag, lock: m.lock, hint: m.hint, needs: 'djump', key: m.key }); if (m.label) signs.push({ x: padX - 1, text: signText(m), key: m.tag || m.to }); },
    // a door inside a sealed cell: burn the barricade (or shatter the crystal) to reach it
    cellDoor: m => { toBase(); flat(2); const xs = x + 4, x0 = x; flat(14); cells.push({ ...m, xs, x0, wide: 14, gy, door: true }); if (m.label) signs.push({ x: x0 - 1, text: signText(m), key: m.tag || m.to }); },          // (the sign stands before the cell's steps, which fill the first four columns)
    // a door beyond the dash gulf
    gapDoor: m => { toBase(); flat(6); gapStart = x; const G = r.i(spec.gapW?.[0] ?? 9, spec.gapW?.[1] ?? 9); for (let i = 0; i < G; i++) col(-1); gapEnd = x - 1; flat(6); doors.push({ x: x - 3, gy, to: m.to, kind: m.kind || 'crypt', tag: m.tag, destTag: m.destTag, lock: m.lock, hint: m.hint, needs: 'dash' }); if (m.label) signs.push({ x: gapStart - 3, text: signText(m), key: m.tag || m.to }); },
    djLedge: m => { toBase(); flat(2); const padX = x; flat(3); plats.push([padX, 3, gy - 3]); const lx = x, row = gy - 3 - (outdoor ? 5 : 4); ledges.push([lx, 6, row]); flat(8); items.push({ ...m, tx: lx + 3, gy: row, needs: 'djump' }); },
    cell: m => { toBase(); flat(2); const x0 = x, wide = NOOKS[m.shape].w; flat(wide); cells.push({ ...m, x0, wide, gy }); },          // (a find shut away: level ground for its nook to be built on)
    floorCache: m => { toBase(); flat(2); const x0 = x; flat(14); caches.push({ ...m, x0 }); },
    // THE DOOR UNDER KARLUV BRIDGE: a stretch of the deck is wooden planks (one-way: you drop through them with DOWN + JUMP).  Under them is open air and then the river - the same river, at the same level, as under the rest of the bridge.
    // Whoever drops has to break the fall with a DOUBLE JUMP and carry on sideways with a DASH, under the stone deck, to a ledge in the next arch: a toll-house pier with a cell of ICE in it (only fire melts it) and the door to the Frozen
    // Caverns behind that.  Without both, the fall ends in the river (and the spikes under it: back to the bridge).  There is no way back up from the ledge, and none is needed: a waystone stands inside the door.  See the carving below.
    vaultDoor: m => { toBase(); flat(2); const e0 = x; flat(40); vaults.push({ e0, m }); cells.push({ ...m, xs: e0 + 7, x0: e0 + 3, wide: 14, gy: BASE + 10, door: true, vault: true, arriveAt: BASE }); },
    // a LEVER on the floor, and (further along) the PORTCULLIS it raises: two columns of iron bars from the ceiling to the floor, right across the way
    lever: m => { toBase(); flat(3); levers.push({ x, gy, k: m.k }); flat(4); },
    portcullis: m => { toBase(); flat(3); gates.push({ x, gy, k: m.k }); flat(2); flat(3); },
    candles: m => { toBase(); flat(2); const x0 = x; flat(14); puzzles.push({ k: m.k, x0, gy }); },          // (a candle puzzle: the candles are made here, and set about the room once it is finished - see scatterCandles)
    // a WALL OF ICE: two blocks thick and seven high (taller than a double jump reaches) right across the way: only fire melts it
    iceWall: () => { toBase(); flat(3); iceWalls.push({ x, gy }); flat(2); flat(3); },
    climb: side => { toBase(); const x0 = x; flat(14); climbs.push({ x0, side }); },                                  // 14 flat columns: the foot of a staircase up to the upper floor
    gap: () => { toBase(); flat(6); gapStart = x; const G = r.i(spec.gapW?.[0] ?? 9, spec.gapW?.[1] ?? 9); for (let i = 0; i < G; i++) col(-1); gapEnd = x - 1; flat(6); },
  };
  const leverFirst = list => { for (let k = 0; k < LEVERS; k++) { const li = list.findIndex(m => m.t === 'lever' && m.k === k), pi = list.findIndex(m => m.t === 'portcullis' && m.k === k); if (li > pi) [list[li], list[pi]] = [list[pi], list[li]]; } return list; };          // (a lever always comes before the gate it works)
  flat(PAD); if (DECK) MOD.climb('L');
  const tEnd = target - (DECK ? 15 : 0), order = leverFirst(r.shuffle(flatMods)), need = { door: 9, djLedge: 15, cell: 18, gap: 22, djDoor: 15, cellDoor: 18, gapDoor: 22, vaultDoor: 46, iceWall: 11, lever: 9, portcullis: 11, candles: 17, floorCache: 16 }, needOf = m => (m.t === 'cell' ? NOOKS[m.shape].w + 4 : need[m.t]), reserved = order.reduce((s, m) => s + needOf(m), 0);
  const slotW = Math.max(6, (tEnd - PAD * 2 - reserved) / (order.length + 1));
  // (spec.fit: cut to exactly this many map cells - the map's lining-up needs it, see fitCistern.  Everything the room is meant to hold stays; the random country between them is rationed)
  const fitTo = spec.fit ? spec.fit * 24 : 0;          // (aimed at: the map draws anything from 12 tiles under this to 11 over it as spec.fit cells)
  if (fitTo) for (let s = 0; s <= order.length; s++) {
    const left = order.slice(s).reduce((t, m) => t + needOf(m), 0), share = Math.floor((fitTo - (spec.endBalcony ? END_RUN : PAD) - x - left) / (order.length + 1 - s));
    if (share >= 7) { const until = x + share - 5; while (x < until) SEG[r.wpick(WEIGHTS)](); } else flat(2);          // (a stretch overshoots as often as not: aim short; a balcony at the end takes its share too)
    if (s < order.length) MOD[order[s].t](order[s]);
  } else for (let s = 0; s <= order.length; s++) {
    const left = order.slice(s).reduce((t, m) => t + needOf(m), 0), until = Math.min(x + Math.max(5, Math.round(slotW * (0.7 + 0.6 * r.f()))), Math.max(x + 5, tEnd - PAD - left));
    while (x < until) SEG[r.wpick(WEIGHTS)]();
    if (s < order.length) MOD[order[s].t](order[s]);
  }
  if (!fitTo) while (x < tEnd - PAD) SEG[r.wpick(WEIGHTS)]();
  if (DECK) MOD.climb('R'); toBase(); let endX = -1; if (spec.endBalcony) { flat(2); endX = x; flat(END_RUN - 2); } else flat(PAD);
  if (ferries.length < MIN_FERRIES) return { ok: false, errs: ['too few moving-platform crossings'] };

  if ((spec.cells || spec.fit) && mapCells({ w: x, h: H }).cw !== (spec.cells || spec.fit)) return { ok: false, errs: ['not as wide as the map wants it'], def: { tiles: [], w: 0, h: 0 } };
  const W = x, b = new B(id, spec.name, spec.zone, W, H, { ...spec.opts, theme: spec.theme, ...(DECK || spec.tall || spec.under || FV ? { horizon: BASE } : {}) });
  for (let cx = 0; cx < W; cx++) { if (g[cx] >= 0) b.rect(cx, g[cx], 1, H - g[cx]); else { b.put(cx, H0 - 1, TILE.SPIKE); if (VR + FV) b.rect(cx, H0, 1, VR + FV); } }
  if (FV) b.def.camFloor = (H0 + VR) * 16;
  for (const c of caches) {          // the hollow (ten wide, four high), its lid of cracked floor, a plank to climb out by, the hoard, and something to see it by
    const x0 = c.x0, ice = (spec.theme || ZONES[spec.zone].theme) === 'ice';
    b.rect(x0 + 2, BASE + 1, 10, 4, TILE.EMPTY); b.rect(x0 + 5, BASE, 4, 1, TILE.FLOOR); b.plat(x0 + 4, 3, BASE + 3);
    b.d('vaultback', x0 + 6.5, BASE, { w: 160, h: 80 }); if (ice) b.d('crystals', x0 + 3, BASE + 5, { n: 3 }); else b.d('brazier', x0 + 3, BASE + 5);
    const [what, cid] = CACHE_FINDS[id] || ['hoard', c.id];
    b.e('chest', x0 + 9, BASE + 5, { contents: what, id: cid, secret: true });
  }
  const iceTiles = []; for (const w of iceWalls) for (let dx = 0; dx < 2; dx++) for (let k = 1; k <= 7; k++) { b.put(w.x + dx, w.gy - k, TILE.ICE); iceTiles.push([w.x + dx, w.gy - k]); }
  const movers = [], style = moverStyle(spec);                                                       // the moving slabs of each ferry, evenly spaced along its pit: sideways shuttles and lifts alternating
  for (const f of ferries) {
    const SWt = 4, gapR = (f.P - f.n * SWt) / (f.n + 1), y0 = f.gy * 16;
    for (let k = 0; k < f.n; k++) {
      const c = Math.round((f.x0 + gapR + SWt / 2 + k * (SWt + gapR)) * 16), ph = r.f(), vert = f.n === 1 ? f.vert1 : k % 2 === 1;
      const o = vert ? { x0: c, y0, x1: c, y1: Math.round((f.gy - 2.5) * 16), w: SWt * 16, period: 230 + r.i(0, 40), ph, style } : { x0: c - 16, y0, x1: c + 16, y1: y0, w: SWt * 16, period: 260 + r.i(0, 40), ph, style }, roll = r.f();
      if (!vert && spec.zone === 8 && roll > 0.7) o.vent = true;                                                  // (a steam-vent slab: only in the Clockwork Dungeon, only on the sideways ones)
      else if (f.n >= 2 && k >= 1 && roll < (spec.zone === 8 ? 0.3 : 0.22)) o.crumble = true;                      // (a crumbling slab: never the first of a ferry, and never the only one)
      movers.push(o);
    }
  }
  if (movers.length) b.def.movers = movers;
  if (spec.bridge) {                                                                                // the bridge: a deck three stones thick on round-headed arches and piers, with the river running under it
    const E = TILE.EMPTY; let cx = 4;
    while (cx < W) {
      const a0 = cx + 3, a1 = Math.min(W - 1, a0 + r.i(6, 8));                                      // [a0, a1] is an arch; the pier before it is three columns wide
      for (let c = a0; c <= a1; c++) { if (g[c] < 0) continue; const top = g[c] + 3 + (c === a0 || c === a1 ? 1 : 0); b.rect(c, top, 1, H0 - top, E); }          // (the arch's shoulders are one stone lower than its crown)
      cx = a1 + 1;
    }
    for (const v of vaults) {          // the toll-house pier (solid stone from the deck's underside down, with the cell in it: see the cells below), the ledge in front of the cell's door, the open arch beside it, and the planks in the deck
      const e0 = v.e0, LY = BASE + 10, P0 = e0 + 3, P1 = e0 + 13, L0 = P1 + 1, LW = 6, T0 = L0 + LW + 7, PWd = 4, B1 = T0 + PWd + 3, under = H0 - (BASE + 3);
      b.rect(P0, BASE + 3, P1 - P0 + 1, under, TILE.SOLID);                                              // the pier
      b.rect(L0, BASE + 3, B1 - L0 + 1, under, TILE.EMPTY); b.rect(B1 + 1, BASE + 3, 3, under, TILE.SOLID);          // the open arch (down to the bottom of the room) and the pier that ends it
      b.rect(L0, H0 - 1, B1 - L0 + 1, 1, TILE.SPIKE);                                                    // spikes at the bottom of the river: whoever misses the ledge lands on them and goes back to the bridge, as in any pit
      b.rect(L0, LY, LW, 1, TILE.SOLID);                                                                 // the ledge in front of the ice
      b.rect(T0, BASE + 1, PWd, 2, TILE.EMPTY); b.rect(T0, BASE, PWd, 1, TILE.PLAT);                    // the planks: the stone of the deck is gone under them, and they give way to DOWN + JUMP
      b.d('brazier', L0 + LW - 2, LY);                                                                   // (a fire on the ledge: it shows from far above)
    }
    b.def.rivers = [{ x0: 0, x1: W * 16, y: (H0 - 7) * 16 + 8, vx: 1.0 }];          // the river runs under the whole bridge, at one level
  }
  if (!outdoor) b.ceil(0, W, ceil);
  const leverDefs = levers.filter(lv => gates.some(q => q.k === lv.k)).map(lv => { const gt = gates.find(q => q.k === lv.k), gate = []; for (const dx of [0, 1]) for (let ty = ceil; ty < gt.gy; ty++) { b.put(gt.x + dx, ty, TILE.GATE); gate.push([gt.x + dx, ty]); } return { id: 'lv_' + id + '_' + lv.k, x: lv.x, gy: lv.gy, gate, gx: gt.x }; });
  for (const [px, len, row] of plats) b.plat(px, len, row);
  for (const [lx, len, row] of ledges) b.ledge(lx, len, row);
  if (endX >= 0) {          // THE BALCONY at the far end: a plank to climb by, a stone floor out from the end wall, and the door on it; behind it the room ends in stone
    b.rect(W - 2, 0, 2, H); b.plat(endX + 1, 4, BASE - 3); b.ledge(endX + 7, W - 2 - (endX + 7), BASE - 6);
    doors.push({ x: W - 7, gy: BASE - 6, to: spec.endBalcony.to, kind: 'wood', deck: true });
  }
  let upper = null, noDeckDoor = false;          // (the mire's upper floor, once it is made)
  if (DECK) {                                                                                      // the upper floor, with the odd hole, raised block and floating platform
    const L = climbs.find(c => c.side === 'L'), R = climbs.find(c => c.side === 'R'), da = L.x0 + 14, db = R.x0 - 1, len = db - da + 1;
    if (len < 14) return { ok: false, errs: ['upper floor too short'] };
    for (let k = 0; k < 3; k++) { b.plat(L.x0 + 1 + k * 4, 4, BASE - 3 - 3 * k); b.plat(R.x0 + 9 - k * 4, 4, BASE - 3 - 3 * k); }          // a staircase of one-way platforms up each end
    b.rect(da, DK, len, 2);
    // (the swamp's upper floor is country of its own, not a plank: see swampUpper)
    const rolling = (spec.theme || ZONES[spec.zone].theme) === 'swamp', feats = rolling ? [] : r.shuffle(['hole', 'block', 'hole', 'block', 'plat']).slice(0, r.i(2, 4)), nf = Math.min(feats.length, Math.floor((len - 10) / 8)), keepOut = ferries.map(f => [f.x0 - 3, f.x0 + f.P + 3]);          // (nothing on the upper floor above a ferry: a fall from it would land in the spikes)
    let holes = [], slots = [];
    // A DIVIDER: a wall that runs from above the upper floor right down through it, leaving only a low tunnel along the lower floor.  OVER it by a platform halfway up, or UNDER it: drop through a hole, walk the tunnel, and climb back
    // through a second hole on a staircase of one-way platforms.  (It needs a flat, clear stretch of the lower floor, and no door on it.)
    if (len >= 46 && r.chance(0.65)) {
      const okc = c0 => { for (let c = c0 - 10; c <= c0 + 9; c++) { if (gapStart >= 0 && c >= gapStart - 4 && c <= gapEnd + 4) return false; if (ferries.some(f => c >= f.x0 - 3 && c <= f.x0 + f.P + 3)) return false; if (doors.some(d => !d.deck && Math.abs(d.x - c) < 3)) return false; if (climbs.some(q => c >= q.x0 - 2 && c <= q.x0 + 15)) return false; if (cells.some(q => c >= q.x0 - 2 && c <= q.x0 + q.wide - 1)) return false; if (ledges.some(([lx, ln]) => c >= lx - 7 && c <= lx + ln)) return false; if (items.some(it => Math.abs(it.tx - c) < 8)) return false; } return true; };
      const cand = []; for (let c0 = da + 12; c0 <= db - 12; c0++) if (okc(c0)) cand.push(c0);
      if (cand.length) {
        const cx = r.pick(cand), wallTop = DK - 4, wallBot = BASE - 4;
        for (let c = cx - 10; c <= cx + 9; c++) { b.rect(c, DK + 2, 1, BASE - DK - 2, TILE.EMPTY); b.rect(c, BASE, 1, H - BASE); g[c] = BASE; }          // (the lower floor is levelled here: flat, no pit, no spikes)
        b.rect(cx, wallTop, 2, wallBot - wallTop + 1);                                              // the wall (through the slab, down to the tunnel's roof)
        b.rect(cx - 6, DK, 3, 2, TILE.EMPTY);                                                       // hole A: drop through to the lower floor
        b.plat(cx - 2, 2, DK - 2);                                                                  // the way OVER: a platform against the wall's near face...
        b.rect(cx + 5, DK, 3, 2, TILE.EMPTY);                                                       // hole B: climb back up
        b.plat(cx + 2, 3, BASE - 3); b.plat(cx + 3, 3, BASE - 6); b.plat(cx + 5, 3, BASE - 9);    // ...and the staircase beneath hole B (the top step is level with the slab's underside)
        keepOut.push([cx - 10, cx + 10]); b.def.divider = cx; b.def.dividerRows = [wallTop, wallBot];          // (where the wall stands: Room.prerender draws it with the theme's own wall tiles, if the theme has any)
      }
    }
    for (let k = 0; k < nf; k++) {
      const cx = da + 5 + Math.round((len - 10) * (k + 0.5) / nf), f = feats[k];
      if (keepOut.some(([a, z]) => cx >= a - 4 && cx <= z + 2)) continue;          // (clear of the divider)
      if (f === 'hole') { const w = r.i(2, 3); b.rect(cx, DK, w, 2, TILE.EMPTY); keepOut.push([cx - 2, cx + w + 1]); holes.push([cx, w]); }                   // a gap to jump (fall and you land on the lower floor)
      else if (f === 'block') { const w = r.i(3, 4), h = r.i(1, 2); b.rect(cx, DK - h, w, h); keepOut.push([cx - 2, cx + w + 1]); }
      else { b.plat(cx, 4, DK - 3); keepOut.push([cx - 1, cx + 5]); }
    }
    if (rolling) {
      for (const m of deckDoors) {          // (a flat stretch is set aside for each upper door before the country is made round it)
        const cand = []; for (let cx = da + Math.round(len * 0.25); cx <= db - Math.round(len * 0.25); cx++) if (!keepOut.some(([a, z]) => cx + 3 >= a && cx - 3 <= z) && slots.every(s => Math.abs(s - cx) >= 13)) cand.push(cx);
        if (!cand.length) return { ok: false, errs: ['no place for the upper door'] };
        slots.push(r.pick(cand));
      }
      const catches = (fc, dir) => [[1, 3], [0, 3], [1, 2]].some(([back, n]) => {          // (is there level, open ground under here for a pool? see the pools below)
        const s = fc - (dir > 0 ? back : n - 1 - back), e = s + n - 1, T1 = (cx, ty) => b.def.tiles[ty * W + cx];
        if (cells.some(q => e >= q.x0 && s <= q.x0 + q.wide + 1) || doors.some(d => e >= d.x - 4 && s <= d.x + 4) || ferries.some(f => e >= f.x0 - 3 && s <= f.x0 + f.P + 3) || climbs.some(q => e >= q.x0 - 1 && s <= q.x0 + 15)) return false;
        for (let cx = s - 1; cx <= e + 1; cx++) if (!(g[cx] >= 17) || g[cx] !== g[s] || T1(cx, g[cx]) !== TILE.SOLID || T1(cx, g[cx] + 1) !== TILE.SOLID || [1, 2, 3].some(k => T1(cx, g[cx] - k) !== 0)) return false;
        return true; });
      upper = swampUpper(b, r, { da, db, DK, g, keepOut, block: keepOut.slice(ferries.length), slots, catches });          // (over a ferry: hills and pools are welcome, only a hole is not - and there is no ground under one to cut it over)
      if (upper.spills.length < 1 || upper.holes.length + upper.spills.length < 3) return { ok: false, errs: ['the upper floor of the mire came out too plain'] };
      holes = r.shuffle(upper.holes.slice()).slice(0, 2);          // (a waterfall from the sky through only two of the gaps: the spills are the water to see)
    }
    if ((spec.theme || ZONES[spec.zone].theme) === 'swamp') {                                          // a tall mire room has WATERFALLS: through every hole in the upper floor, from the sky to the lower floor, and a couple of cascades that seep through the slab
      const low = c => (g[c] >= 0 ? g[c] : BASE), taken = [];
      for (const [hx, hw] of holes) { b.d('waterfall', hx + hw / 2 - 0.5, low(hx + (hw >> 1)), { top: -80, w: hw * 16 - 10 }); taken.push(hx + hw / 2); }
      const cand = []; for (let c = da + 6; c <= db - 6; c++) if (!keepOut.some(([a, z]) => c >= a && c <= z) && !slots.some(s => Math.abs(s - c) < 4) && g[c - 1] >= 17 && g[c] >= 17 && g[c + 1] >= 17) cand.push(c);
      for (let i = 0, want = holes.length >= 2 ? 1 : 2; i < want; i++) {
        const ok = r.shuffle(cand.filter(c => taken.every(q => Math.abs(q - c) >= 14))); if (!ok.length) break; const c = ok[0]; taken.push(c);
        b.d('waterfall', c, DK, { top: -80, w: 22 }); b.d('waterfall', c, g[c], { top: (DK + 2) * 16, w: 16 });          // (it falls on to the upper floor, and comes out again under it)
      }
    }
    deckDoors.forEach((m, k) => {                                                                  // a door on the upper floor leads to a small room of its own (and two of them stand well apart)
      if (slots[k] !== undefined) { doors.push({ x: slots[k], gy: DK, to: m.to, kind: m.kind || 'wood', deck: true }); return; }
      const cand = []; for (let cx = da + 4; cx <= db - 4; cx++) if (!keepOut.some(([a, z]) => cx >= a && cx <= z) && doors.every(d => !d.deck || Math.abs(d.x - cx) >= 13)) cand.push(cx);
      if (!cand.length) { noDeckDoor = true; return; }
      const mid = cand.filter(cx => cx > da + len * 0.25 && cx < da + len * 0.75); doors.push({ x: r.pick(mid.length ? mid : cand), gy: DK, to: m.to, kind: m.kind || 'wood', deck: true });
    });
    if (noDeckDoor) return { ok: false, errs: ['no place for the upper door'] };
    if (spec.upperExit) { b.plat(db + 1, W - db - 1, DK); b.def.sideExit = { tx: W - 2, gy: DK }; }          // (a gallery of planks runs on from the upper floor, over the last stair, and out at the right-hand end)
  } else if (deckDoors.length) return { ok: false, errs: ['an upper door needs an upper floor'] };
  if (spec.doorL) doors.push({ x: 4, gy: BASE, to: spec.doorL.to, kind: spec.doorL.kind, tag: spec.doorL.tag, destTag: spec.doorL.destTag }); if (spec.doorR) doors.push({ x: W - 5, gy: BASE, to: spec.doorR.to, kind: spec.doorR.kind, tag: spec.doorR.tag, destTag: spec.doorR.destTag });       // doors between areas
  const meta = { abilities: [...new Set([...(spec.abilities || []), ...(DJ ? ['djump'] : [])])], back: spec.bridge ? ['djump'] : BACK[spec.zone], entry: { L: { tx: 1, gy: BASE }, R: { tx: W - 2, gy: BASE } }, must: [], items: [], start: { tx: 4, gy: BASE } };
  if (spec.closedLeft) { meta.entry.L = null; b.d('gate', 0, BASE); }
  if (b.def.sideExit) meta.must.push({ tx: b.def.sideExit.tx, gy: b.def.sideExit.gy, name: 'the way out of the upper floor' });
  for (const d of doors) {
    if (d.tag === 'hall') b.d('keepgate', d.x, BASE, {});          // the gate of Arx Noctis: the door from the crossroads into the keep stands in it (see keepgate.js)
    if (d.tag === 'orloj') b.d('orlojtower', d.x, BASE, {});          // the Orloj Tower itself: it rises from the ground behind the door's ledge (the ledge is its balcony); see orlojtower.js
    b.door(d.x, d.gy, d.to, 3, 12, d.kind); patchDoor(b, d); if (d.deck) meta.must.push({ tx: d.x, gy: d.gy, name: 'upper door' });
    if (d.needs) meta.items.push({ id: 'door_' + d.tag, tx: d.x, gy: d.gy, needs: d.needs });                    // (the validator proves the door is out of reach without it)
    if (d.lock) b.d('sigils', d.x, d.gy, { flags: d.lock });
    if (d.key) b.d('padlock', d.x, d.gy, { key: d.key });                                                     // (a locked door: its padlock and chains, until it is opened)
  }
  for (const it of items) { if (it.chest) b.e('chest', it.tx, it.gy, { contents: it.kind, id: it.id }); else b.e('upgrade', it.tx, it.gy, { kind: it.kind, id: it.id }); meta.items.push({ id: it.id, tx: it.tx, gy: it.gy, needs: 'djump' }); }
  for (const c of cells) {
    const solid = c.gate ? GATE[c.gate] : TILE.EMPTY;
    const nk = c.door ? { tx: b.cell(c.xs, 7, solid, c.gy), gy: c.gy, gate: [3, 2, 1].map(k => [c.xs + 6, c.gy - k]) } : buildNook(b, c.shape, c.flip, c.x0, c.gy, solid), { tx: cx, gy: cy, gate } = nk;          // (a door keeps to the plain cell; a find has the shape picked for it)
    if (c.door) { b.door(cx, c.gy, c.to, 3, 12, c.kind || 'crypt'); patchDoor(b, { ...c, gated: !!c.gate, ...(c.vault ? { reqs: ['djump', 'dash'], arrive: { x: cx, gy: c.arriveAt } } : {}) }); meta.items.push({ id: 'door_' + c.tag, tx: cx, gy: c.gy, ...(c.gate ? { gate } : {}), ...(c.vault ? { needs: ['djump', 'dash'] } : {}) }); if (c.lock) b.d('sigils', cx, c.gy, { flags: c.lock }); if (c.key) b.d('padlock', cx, c.gy, { key: c.key }); continue; }          // (a door in a sealed cell)
    if (c.skull) b.e('skull', cx, cy, { id: c.id }); else if (c.page) b.e('upgrade', cx, cy, { kind: 'page', n: c.page, id: c.id, secret: true }); else if (c.chest) b.e('chest', cx, cy, { contents: c.kind, id: c.id, ...(c.secret ? { secret: true } : {}) }); else b.e('upgrade', cx, cy, { kind: c.kind, id: c.id, ...(c.secret ? { secret: true } : {}) });
    if (c.hollow) for (const [hx, hy] of gate) (b.def.hollow ||= []).push(hx + ',' + hy);          // (a hollow wall: it looks like any other, and gives under the sword)
    if (c.gate === 'lever') {          // the alcove is shut by a portcullis, raised by a lever (or a candle puzzle) elsewhere in the room
      const lvr = levers.find(q => q.k === c.k), pz = puzzles.find(q => q.k === c.k), at = lvr || (pz && { x: pz.x0 + 7, gy: pz.gy });
      if (!at) throw new Error('lever cell without a lever'); leverDefs.push({ id: 'lv_' + id + '_' + c.k, x: at.x, gy: at.gy, gate, gx: nk.mid, cell: { tx: cx, gy: cy }, puzzle: pz ? { x0: pz.x0, gy: pz.gy } : null });
      meta.must.push({ tx: cx, gy: cy, name: 'lever cell' }); continue;
    }
    meta.items.push({ id: c.id, tx: cx, gy: cy, gate, gateName: c.gate, back: true });          // (back: whoever gets in can get out again)
  }
  for (const c of caches) meta.items.push({ id: c.id, tx: c.x0 + 9, gy: BASE + 5, gate: [0, 1, 2, 3].map(k => [c.x0 + 5 + k, BASE]), gateName: 'floor', back: true });
  if (leverDefs.length) { b.def.levers = leverDefs.map(({ id: lid, x: lx, gy: lgy, gate }) => ({ id: lid, x: lx, gy: lgy, gate })); for (const lv of leverDefs) { if (lv.puzzle) { const P = lv.puzzle, hs = r.shuffle([0, 1, 2]), order = r.shuffle([0, 1, 2]); for (let i = 0; i < 3; i++) { b.e('litcandle', P.x0 + 3 + i * 4, P.gy, { id: lv.id, i, h: hs[i], order: order.map(k => k) , hs }); meta.must.push({ tx: P.x0 + 3 + i * 4, gy: P.gy, name: 'candle' }); } } else { b.e('lever', lv.x, lv.gy, { id: lv.id }); meta.must.push({ tx: lv.x, gy: lv.gy, name: 'lever' }); } } meta.levers = leverDefs.map(lv => ({ id: lv.id, tx: lv.x, gy: lv.gy, gate: lv.gate, beyond: lv.cell ? { tx: lv.cell.tx, gy: lv.cell.gy } : { tx: lv.gx + 3, gy: lv.gy } })); }
  if (gapStart >= 0) { meta.abilities = ['djump', 'dash']; meta.gap = { x0: gapStart, x1: gapEnd }; }
  // tablets: near the start, or just before the gulf
  const flatCols = []; for (let cx = 2; cx < W - 2; cx++) if (g[cx] >= 0 && g[cx - 1] === g[cx] && g[cx + 1] === g[cx] && !vaults.some(v => cx >= v.e0 + 22 && cx <= v.e0 + 38) && !leverDefs.some(lv => Math.abs(cx - lv.x) < 4 || (cx >= lv.gx - 3 && cx <= lv.gx + 4)) && !caches.some(c => cx >= c.x0 + 3 && cx <= c.x0 + 10) && !cells.some(c => !c.door && cx >= c.x0 - 1 && cx <= c.x0 + c.wide)) flatCols.push(cx);          // (nothing stands on a floor that will give way)
  const solidAt = (tx, ty) => b.def.tiles[ty * W + tx];
  for (const t of tablets) {
    let tx = -1;
    if (t.near === 'gap' && gapStart >= 0) tx = gapStart - 3; else if (t.near === 'door' && doors.some(d => d.to === t.to)) { const dd = doors.find(d => d.to === t.to), cand = flatCols.filter(c => Math.abs(c - dd.x) >= 4 && Math.abs(c - dd.x) <= 8 && !solidAt(c, g[c] - 1) && doors.every(d => Math.abs(d.x - c) >= 4)); if (cand.length) tx = r.pick(cand); } else { const cand = flatCols.filter(c => c >= PAD + 2 && c <= PAD + 16 && !solidAt(c, g[c] - 1) && !doors.some(d => Math.abs(d.x - c) < 4)); if (cand.length) tx = r.pick(cand); }
    if (tx < 0) { const cand = flatCols.filter(c => !solidAt(c, g[c] - 1) && !doors.some(d => Math.abs(d.x - c) < 4)); tx = cand.length ? r.pick(cand) : -1; }          // (never in front of a door: a tablet would take the UP key)
    if (tx < 0) return { ok: false, errs: ['no place for tablet'] };
    b.tablet(tx, g[tx], t.text, t.id); meta.must.push({ tx, gy: g[tx], name: 'tablet ' + t.id });
  }
  // THE SKULLS: no cell, no barrier - one lies out on the open ground, tucked in a corner (the foot of a wall or a step) if the room has one, well away from the ends, doors, signs and everything else
  for (const sk of skulls) {
    const busy = c => doors.some(d => Math.abs(d.x - c) < 5) || signs.some(q => Math.abs(q.x - c) < 4) || cells.some(q => c >= q.x0 - 2 && c <= q.x0 + q.wide - 1) || b.def.spawns.some(sp => ['tablet', 'waystone', 'chest', 'upgrade', 'lever', 'skull', 'altar', 'statue', 'barrel', 'bell', 'litcandle'].includes(sp.type) && Math.abs(sp.x - c) < 4) || gates.some(q => Math.abs(q.x - c) < 4) || levers.some(q => Math.abs(q.x - c) < 3) || ferries.some(fr => c >= fr.x0 - 3 && c <= fr.x0 + fr.P + 3) || puzzles.some(q => c >= q.x0 - 2 && c <= q.x0 + 16) || caches.some(q => c >= q.x0 && c <= q.x0 + 13) || climbs.some(q => c >= q.x0 - 2 && c <= q.x0 + 15) || (gapStart >= 0 && c >= gapStart - 4 && c <= gapEnd + 4);
    const open = c => c >= PAD + 8 && c < W - PAD - 8 && g[c] >= 0 && !solidAt(c, g[c] - 1) && !solidAt(c, g[c] - 2) && !solidAt(c, g[c] - 3) && g[c - 1] === g[c] && g[c + 1] === g[c] && !busy(c);
    const corner = c => [c - 2, c + 2].some(q => g[q] >= 0 && g[q] < g[c] - 1) || [c - 1, c + 1].some(q => g[q] >= 0 && g[q] < g[c] - 1);          // (the foot of a wall or a step)
    const all = flatCols.filter(open), tuck = all.filter(corner), from = tuck.length ? tuck : all;
    if (!from.length) return { ok: false, errs: ['no place for a skull'] };
    const tx = r.pick(from); b.e('skull', tx, g[tx], { id: sk.id }); meta.must.push({ tx, gy: g[tx], name: 'skull ' + sk.id });
  }
  signs.forEach((s, i) => { if (g[s.x] === undefined || g[s.x] < 0) return; b.tablet(s.x, g[s.x], s.text, 'sign_' + id + '_' + i, s.key);  meta.must.push({ tx: s.x, gy: g[s.x], name: 'sign' }); });          // (the crossroads' signposts)
  if (spec.waystone) {                                                                                  // a waystone at the crossroads, near where you arrive, so you can always come back to it
    const cand = flatCols.filter(c => g[c] === BASE && c >= PAD + 3 && c <= PAD + 44 && doors.every(d => Math.abs(d.x - c) >= 6) && signs.every(s => Math.abs(s.x - c) >= 4) && !cells.some(q => c >= q.x0 - 2 && c <= q.x0 + q.wide - 2));
    if (!cand.length) return { ok: false, errs: ['no place for the waystone'] };
    const wx = r.pick(cand); b.e('waystone', wx, BASE, { id: 'tp_' + id }); meta.must.push({ tx: wx, gy: BASE, name: 'waystone' });
  }
  if (spec.streams) {                                                                                    // flowing water on level floor, clear of everything you use and of every pit: it carries the hero along
    const near = new Set(), mark = (x0, rad) => { for (let k = -rad; k <= rad; k++) near.add(x0 + k); };
    for (const d of doors) mark(d.x, 4); for (const s of signs) mark(s.x, 3); for (const c of cells) mark(c.x0 + (c.wide >> 1), (c.wide >> 1) + 1); for (const c of climbs) mark(c.x0 + 7, 9); for (const c of caches) mark(c.x0 + 7, 7);
    for (const s of b.def.spawns) if (['tablet', 'waystone', 'upgrade', 'chest', 'statue', 'barrel', 'altar'].includes(s.type)) mark(s.x, 3);
    const okc = cx => { if (cx < PAD || cx >= W - PAD || g[cx] < 3 || near.has(cx) || b.def.tiles[(g[cx] - 1) * W + cx] !== 0 || b.def.tiles[(g[cx] - 2) * W + cx] !== 0) return false; return true; };
    const runs = []; let a0 = -1;
    for (let cx = PAD; cx <= W - PAD; cx++) { if (okc(cx) && (a0 < 0 || g[cx] === g[a0])) { if (a0 < 0) a0 = cx; } else { if (a0 >= 0 && cx - a0 >= 10) runs.push([a0, cx - 1]); a0 = okc(cx) ? cx : -1; } }
    const want = r.i(spec.streams[0], spec.streams[1]), picked = [];
    for (const [s0, e0] of r.shuffle(runs)) { if (picked.length >= want) break; const len = Math.min(e0 - s0 + 1, r.i(10, 22)), st = s0 + r.i(0, e0 - s0 + 1 - len); if (picked.some(q => st < q[1] + 6 && st + len > q[0] - 6)) continue; const e1 = st + len - 1, pitBeyond = d => { for (let k = 1; k <= 7; k++) { const q = d > 0 ? e1 + k : st - k; if (g[q] !== undefined && g[q] < 0) return true; } return false; }, dir0 = r.chance(0.5) ? 1 : -1, dir = !pitBeyond(dir0) ? dir0 : !pitBeyond(-dir0) ? -dir0 : 0;          // (never into a pit: the water is pushing you AWAY from one, or the stretch is not used)
      if (!dir) continue; picked.push([st, e1, dir]); }
    for (const [s0, e0] of picked) { b.put(s0, g[s0] - 1, TILE.SOLID); b.put(e0, g[e0] - 1, TILE.SOLID); }          // a stone sill at each end: the water is held in a trough, it never runs on into nothing
    const list = picked.map(([s0, e0, dir]) => ({ x0: (s0 + 1) * 16, x1: e0 * 16, y: g[s0] * 16, vx: dir * (0.30 + 0.2 * r.f()) }));
    if (!list.length) return { ok: false, errs: ['no place for a stream'] };
    for (const c of list) { const up = c.vx > 0 ? Math.floor(c.x0 / 16) + 1 : Math.floor(c.x1 / 16) - 2; b.d('waterfall', up, Math.round(c.y / 16), { top: -80, w: 20 }); }          // (it pours in from the ceiling at the upstream end)
    b.def.currents = list;
  }
  const jetList = [];
  if (spec.jets) {                                                                                       // STEAM JETS (see steamjets.js): on level floor with clear air above, apart from each other and from everything the hero uses
    const near = new Set(), mark = (x0, rad) => { for (let k = -rad; k <= rad; k++) near.add(x0 + k); };
    for (const d of doors) mark(d.x, 5); for (const s of signs) mark(s.x, 3); for (const c of cells) mark(c.x0 + (c.wide >> 1), (c.wide >> 1) + 1); for (const c of climbs) mark(c.x0 + 7, 9); for (const c of caches) mark(c.x0 + 7, 7);
    for (const f of ferries) for (let q = f.x0 - 3; q <= f.x0 + f.P + 3; q++) near.add(q); for (const w of iceWalls) mark(w.x, 3); for (const pz of puzzles) for (let q = pz.x0 - 3; q <= pz.x0 + 17; q++) near.add(q);
    for (const lv of leverDefs) { mark(lv.x, 4); mark(lv.gx, 4); } if (gapStart >= 0) for (let q = gapStart - 6; q <= gapEnd + 6; q++) near.add(q);
    for (const s of b.def.spawns) if (['tablet', 'waystone', 'upgrade', 'chest', 'statue', 'barrel', 'altar', 'lever', 'skull', 'bell', 'litcandle'].includes(s.type)) mark(s.x, 3);
    const clear = cx => { for (let dx = -1; dx <= 1; dx++) for (let k = 1; k <= 5; k++) if (b.def.tiles[(g[cx] - k) * W + cx + dx] !== 0) return false; return true; };
    const ok = cx => cx >= PAD + 8 && cx < W - PAD - 8 && g[cx] >= 0 && g[cx - 1] === g[cx] && g[cx + 1] === g[cx] && !near.has(cx) && clear(cx);
    const cand = []; for (let cx = 0; cx < W; cx++) if (ok(cx)) cand.push(cx);
    const want = r.i(spec.jets[0], spec.jets[1]);
    for (const cx of r.shuffle(cand)) { if (jetList.length >= want) break; if (jetList.some(j => Math.abs(j.cx - cx) < 8)) continue; jetList.push({ cx, x: cx * 16 + 8, y: g[cx] * 16, h: 88, ph: r.f(), period: 230 + r.i(0, 50) }); }
    if (jetList.length < spec.jets[0]) return { ok: false, errs: ['no room for the steam jets'] };
    b.def.jets = jetList.map(({ cx, ...j }) => j);
    for (let i = flatCols.length - 1; i >= 0; i--) if (jetList.some(j => Math.abs(j.cx - flatCols[i]) < 3)) flatCols.splice(i, 1);          // (no brazier or candelabra on a vent)
  }
  const poolList = [];
  if (spec.pools) {                                                                                      // POOLS (the Weeping Swamp): now and then a ONE-TILE HOLLOW in the level ground, three to five tiles wide, with a step down and a step up, and water in it (drawn by the water shader; see Player.waterAt)
    const near = new Set(), mark = (x0, rad) => { for (let k = -rad; k <= rad; k++) near.add(x0 + k); };
    for (const d of doors) mark(d.x, 3); for (const s of signs) mark(s.x, 2); for (const c of cells) mark(c.x0 + (c.wide >> 1), (c.wide >> 1) - 1); for (const c of climbs) mark(c.x0 + 7, 7); for (const c of caches) mark(c.x0 + 7, 7);          // (a pool is harmless: it only keeps clear of what the hero uses)
    for (const f of ferries) for (let q = f.x0 - 2; q <= f.x0 + f.P + 2; q++) near.add(q); for (const w of iceWalls) mark(w.x, 3); for (const pz of puzzles) for (let q = pz.x0 - 3; q <= pz.x0 + 17; q++) near.add(q);
    for (const lv of leverDefs) { mark(lv.x, 3); mark(lv.gx, 3); } if (gapStart >= 0) for (let q = gapStart - 4; q <= gapEnd + 4; q++) near.add(q); for (const j of jetList) mark(j.cx, 3);
    for (const s of b.def.spawns) if (['tablet', 'waystone', 'upgrade', 'chest', 'statue', 'barrel', 'altar', 'lever', 'skull', 'bell', 'litcandle'].includes(s.type)) mark(s.x, 2);
    const T0 = (cx, row) => (cx < 0 || cx >= W || row < 0 || row >= H ? -1 : b.def.tiles[row * W + cx]);
    const okc = cx => cx >= PAD + 2 && cx < W - PAD - 2 && g[cx] >= 5 && !near.has(cx) && T0(cx, g[cx]) === TILE.SOLID && T0(cx, g[cx] + 1) === TILE.SOLID && [1, 2, 3].every(k => T0(cx, g[cx] - k) === 0);          // (plain solid ground, thick enough, clear air above)
    const want = r.i(spec.pools[0], spec.pools[1]);
    for (const sp of upper ? upper.spills : []) {          // (a pool to catch the water that comes down from the upper floor, where the ground below will take one)
      for (const [back, n] of [[1, 4], [0, 4], [2, 4], [1, 3], [0, 3], [1, 2], [0, 2]]) {          // (as wide as will fit, around the column the water falls into)
        const s = sp.fc - (sp.dir > 0 ? back : n - 1 - back), e = s + n - 1; let ok = s > 2 && e < W - 3 && g[s - 1] === g[s] && g[e + 1] === g[s] && T0(s - 1, g[s]) === TILE.SOLID && T0(e + 1, g[s]) === TILE.SOLID;
        for (let cx = s; ok && cx <= e; cx++) ok = okc(cx) && g[cx] === g[s];
        if (!ok || poolList.some(q => s < q[1] + 3 && e > q[0] - 3)) continue;
        poolList.push([s, e, g[s]]); sp.deco.to = g[s] * 16 + 8; break;
      }
    }
    for (let tries = 0; tries < 40 && poolList.length < want; tries++) {
      const w = r.i(3, 5), s = r.i(PAD + 3, Math.max(PAD + 3, W - PAD - 4 - w)), e = s + w - 1; let ok = okc(s - 1) && okc(e + 1) && g[s - 1] === g[s] && g[e + 1] === g[s];          // (the ground on both sides is the same height: the hollow is bounded by a step up at each end)
      for (let cx = s; ok && cx <= e; cx++) ok = okc(cx) && g[cx] === g[s];
      if (!ok || poolList.some(q => s < q[1] + 8 && e > q[0] - 8)) continue; poolList.push([s, e, g[s]]);
    }
    for (const [s, e, row] of poolList) for (let cx = s; cx <= e; cx++) { b.put(cx, row, TILE.EMPTY); g[cx] = row + 1; }
    if (poolList.length) b.def.pools = [...(b.def.pools || []), ...poolList.map(([s, e, row]) => ({ x0: s * 16, x1: (e + 1) * 16, y: row * 16, yb: (row + 1) * 16 }))];
    for (let i = flatCols.length - 1; i >= 0; i--) if (poolList.some(([s, e]) => flatCols[i] >= s - 1 && flatCols[i] <= e + 1)) flatCols.splice(i, 1);          // (no scenery standing in the water)
  }
  const closedRight = !!spec.hub || !!spec.closedRight; if (closedRight && gapStart < 0) meta.entry.R = null;          // (a crossroads has no way on at its right end)
  b.def.meta = meta; b.def.entries = { L: meta.entry.L, R: closedRight ? null : meta.entry.R };
  // (the walls of ice are proved with the ice melted: the room is checked as it will be once the Ember has cleared the way, and a wall may not stand in a doorway)
  let vbase = b.def; if (iceTiles.length) { const t2 = Uint8Array.from(b.def.tiles); for (const [tx, ty] of iceTiles) t2[ty * W + tx] = 0; vbase = { ...b.def, tiles: t2 }; }
  const v = validateFerries(vbase, ferries, movers, meta.abilities); if (!v.ok) return { ok: false, errs: v.errs, def: b.def };
  populate(b, W, H, spec, r, v.S, v.seen, g, !outdoor, [1, W - 2], (endX >= 0 ? [[endX - 1, W]] : []).concat(ferries.map(f => [f.x0 - 1, f.x0 + f.P])).concat(jetList.map(j => [j.cx - 2, j.cx + 2])).concat(vaults.map(v => [v.e0 + 22, v.e0 + 38])).concat(iceWalls.map(w => [w.x - 1, w.x + 2])).concat(leverDefs.map(lv => lv.puzzle ? [lv.puzzle.x0 - 1, lv.puzzle.x0 + 15] : [lv.x - 3, lv.x + 3])).concat(leverDefs.map(lv => [lv.gx - 2, lv.gx + 3])).concat(poolList.map(([s, e]) => [s - 1, e + 1])).concat(caches.map(c => [c.x0 + 3, c.x0 + 10])).concat(cells.filter(c => !c.door && NOOKS[c.shape].roofed).map(c => [c.x0, c.x0 + c.wide - 1])));          // (nothing is placed over a pit, or in a pool - nor under a chamber that hangs from the ceiling, where a flyer would start inside the stone)
  if (upper) b.def.spawns = b.def.spawns.filter(s => FLYERS.has(s.type) || !(s.y === DK + 1 && upper.wet.some(([a, z]) => s.x >= a - 1 && s.x <= z + 1)));          // (nothing stands in the upper water)
  decorate(b, W, spec, r, g, ceil, flatCols);
  if (endX >= 0) b.def.decos = b.def.decos.filter(d => !(['torch', 'dgtorch', 'brazier'].includes(d.t) && d.x > (endX - 1) * 16));          // (no fire on the plank up to the balcony, nor on the balcony: its candelabra are enough)
  { const spans = cells.filter(c => !c.door).map(c => [c.x0, c.x0 + c.wide - 1]); if (spans.length) { b.def.nooks = spans; clearNooks(b.def, spans); } }
  if (upper) decorateSwampUpper(b, r, upper, DK);
  if (spec.deckChest && DECK) {          // a chest on the upper floor, as near three fifths along it as there is clear ground (no random numbers)
    const at = (x, y) => b.def.tiles[y * W + x], room = x => [-1, 0, 1].every(k => at(x + k, DK) !== TILE.EMPTY && [1, 2, 3].every(q => at(x + k, DK - q) === TILE.EMPTY));
    const x = Array.from({ length: W - 12 }, (_, i) => i + 6).sort((p, q) => Math.abs(p - W * 0.6) - Math.abs(q - W * 0.6)).find(x => room(x) && v.seen.has(v.S.id[DK * W + x]) && !b.def.doors.some(d => Math.abs(d.x - x) < 6 && d.gy === DK) && !b.def.spawns.some(q => BESIDE_NOTHING.has(q.type) && Math.abs(q.x - x) < 5 && Math.abs(q.y - DK) < 4));
    if (x === undefined) return { ok: false, errs: ['no room for the chest upstairs'] };
    b.def.spawns = b.def.spawns.filter(q => !(Math.abs(q.x - x) < 3 && q.y === DK)); b.e('chest', x, DK, { contents: spec.deckChest.kind, id: spec.deckChest.id });
  }
  for (const sd of [spec.secretDoor, spec.sideDoor]) if (sd) { const want = Math.round(W * (sd.hid ? 0.65 : 0.5)), edge = sd.hid ? 14 : 4, spots = g.map((gy, x) => [x, sd.deck ? DK : gy]).filter(([x, gy]) => gy >= 0 && x >= edge && x < W - edge).sort((p, q) => Math.abs(p[0] - want) - Math.abs(q[0] - want)); if (!lateDoor(b, sd, v.S, v.seen, spots)) return { ok: false, errs: ['no wall for the added door'] }; }
  const sp = checkSpawns(b.def); if (sp.length) return { ok: false, errs: sp, def: b.def };
  return { ok: true, def: b.def };
}

// ------------------------------------------------------------------------------------------------ TOWER (vertical climb)
function genTower(id, spec, r) {
  const DJ = hasDJ(spec), DASH = (spec.abilities || []).includes('dash');          // (with the dash in hand the steps can lie much further apart)
  const W = r.i(spec.w[0], spec.w[1]), H = r.i(spec.h[0], spec.h[1]), floor = H - 2, top = r.i(spec.top[0], spec.top[1]);
  const b = new B(id, spec.name, spec.zone, W, H, { ...spec.opts, horizon: floor }); b.def.interior = true;                  // (a tower is a building: brickwork and narrow windows behind you, never open sky)
  b.floor(0, W, floor).ceil(0, W, 2);
  const plats = []; let prev = { x: r.i(3, 6), len: r.i(5, 6), row: floor - r.i(2, 3) }; plats.push(prev); let dir = 1, guard = 0;
  const add = (nx, len, row) => { const xmin = spec.bell && row < top + 9 ? W - 14 : 1; prev = { x: Math.max(xmin, Math.min(W - 2 - len, nx)), len, row }; plats.push(prev); };          // (the bell tower: above nine rows over the top landing's height the climb keeps to the right, under the landing - the bell's ledge on the left has nothing to jump from)
  while (prev.row - top > 3 && guard++ < 60) {
    let rise = r.i(2, DJ ? 4 : 3); if (prev.row - rise < top + 2) rise = Math.max(1, prev.row - (top + 2));
    const len = r.i(5, 6), gap = DASH ? r.i(2, 5) : r.i(0, DJ ? 3 : 2); let nx;
    if (dir > 0) { nx = prev.x + prev.len + gap; if (nx + len > W - 2) dir = -1; }
    if (dir < 0) { nx = prev.x - gap - len; if (nx < 1) { dir = 1; nx = prev.x + prev.len + gap; } }
    add(nx, len, prev.row - rise);
  }
  while (prev.x + prev.len < W - 17 && guard++ < 90) add(prev.x + prev.len + r.i(0, 2), r.i(5, 6), prev.row);       // work over to the right side, under the top ledge
  // some of the steps are MOVING platforms instead: a step that slides about 1.25 tiles either way (never the first or the last, never two in a row; none in Prague).  The Clockwork Dungeon has the most.
  const movers = [], MOVE_P = spec.zone === 6 || spec.orloj ? 0 : spec.zone === 8 ? 0.9 : 0.18, mstyle = moverStyle(spec), AMPT = 1.25;
  plats.forEach((p, i) => {
    if (!MOVE_P || i < 1 || i >= plats.length - 2 || p.moves || (plats[i - 1] && plats[i - 1].moves && !(spec.zone === 8 && r.chance(0.45))) || !r.chance(MOVE_P)) return;          // (the Mainspring Shaft is mostly moving steps, sometimes two in a row)
    if (p.x - AMPT < 1 || p.x + p.len + AMPT > W - 1) return;
    p.moves = true; const c = (p.x + p.len / 2) * 16;
    movers.push({ x0: Math.round(c - AMPT * 16), y0: p.row * 16, x1: Math.round(c + AMPT * 16), y1: p.row * 16, w: p.len * 16, period: 260 + r.i(0, 40), ph: r.f(), style: mstyle });
  });
  for (const p of plats) if (!p.moves) b.plat(p.x, p.len, p.row);
  if (movers.length) b.def.movers = movers;
  b.plat(W - 14, 14, top);                                                   // the top landing (one-way, so you can jump up through it)
  if (spec.orloj) { const sc = 1.45, hpx = 112 * sc; b.d('cog', W / 2 - 8.2, top - 6.5, { r: 40, n: 15, spin: 0.011, a: 0.8 }).d('cog', W / 2 + 7.6, top - 1.5, { r: 30, n: 11, spin: -0.0145, phase: 0.5, a: 0.8 }).d('cog', W / 2 - 6.5, top + 3.5, { r: 22, n: 8, spin: 0.020, a: 0.8 }).d('cog', W / 2 + 6.4, top - 9, { r: 18, n: 7, spin: 0.023, phase: 1, a: 0.8 });
    b.d('animgear', W / 2 - 11, top - 2, { img: 'gear_b', scale: 1.1, rate: 0.5, a: 0.36 }).d('animgear', W / 2 + 11, top + 6, { img: 'gear_a', scale: 1.2, rate: -0.45, a: 0.36 }).d('animgear', W / 2 - 3, top + 11, { img: 'gear_c', scale: 1.0, rate: 0.5, a: 0.32 });          // (accents from the Animated Gears pack, beside the generated cogs)
    b.d('img', W / 2 - 0.5, top - 4.2 + hpx / 32, { img: 'orloj', back: true, scale: sc });
    b.d('pendulum', 4, top - 11, { len: 112, bob: 10, speed: 0.032, swing: 0.3 }).d('pendulum', W - 5, top - 11, { len: 112, bob: 10, speed: 0.032, phase: 3.1, swing: 0.3 }); }          // THE ORLOJ: centred in the shaft, behind everything, its centre a little above the landing where the door to the Clockwork Dungeon stands
  const meta = { abilities: [...new Set([...(spec.abilities || []), ...(DJ ? ['djump'] : [])])], back: BACK[spec.zone], entry: { L: { tx: 1, gy: floor }, R: { tx: W - 2, gy: spec.exitLow ? floor : top } }, must: [], items: [] };          // (exitLow: the way on to the right is along the FLOOR, not off the top landing)
  if (spec.topLeft) { b.plat(0, W - 14, top); b.def.spurExit = { tx: 1, gy: top }; meta.entry.R = null; meta.must.push({ tx: 1, gy: top, name: 'the way out at the top' }); }          // (the Belfry: the top landing runs on to the left edge of the room, and out of it)
  if (spec.topRight) meta.entry.R = { tx: W - 2, gy: top };          // (...and on to the right edge: out onto the Parapets)
  if (spec.doorL) { b.door(W - 9, floor, spec.doorL.to, 0, 0, spec.doorL.kind); patchDoor(b, spec.doorL); }                       // the door from the previous area
  if (spec.doorR) { b.door(W - 11, top, spec.doorR.to, 3, 12, spec.doorR.kind || 'crypt'); patchDoor(b, spec.doorR); meta.entry.R = null; }          // a door on the top landing: the way back to a crossroads
  if (spec.doorT) {          // a door on the top landing that is a way ON, not a way back (the Restless Tower's: up to the Moonlit Chapel), with its sigils and a signpost beside it
    const dx = W - 11, dT = spec.doorT; b.door(dx, top, dT.to, 3, 12, dT.kind || 'crypt'); patchDoor(b, dT); if (dT.lock) b.d('sigils', dx, top, { flags: dT.lock });
    meta.must.push({ tx: dx, gy: top, name: 'door ' + dT.tag }); if (dT.label) { b.tablet(W - 4, top, signText(dT), 'sign_' + id + '_0', dT.tag); meta.must.push({ tx: W - 4, gy: top, name: 'sign' }); }
  }
  if (spec.bell) { const LEN = 5, LX = Math.max(1, W - 28), bx = LX + 2; b.plat(LX, LEN, top); b.e('bell', bx, top, { id: 'page5', secret: true }); meta.items.push({ id: 'page5', tx: bx, gy: top, needs: ['djump', 'dash'] }); }          // (the BELL of the bell tower: hidden on a ledge at the far side of the top from the way out, across a gulf nine tiles wide that only the double jump and the dash together can cross)
  if (spec.topItem) { b.e('upgrade', W - 7, top, { kind: spec.topItem.kind, id: spec.topItem.id }); meta.must.push({ tx: W - 7, gy: top, name: 'top item' }); }
  b.def.meta = meta; b.def.entries = { L: meta.entry.L, R: meta.entry.R };
  if (spec.chase) { b.def.chase = true; b.def.chaseTop = top; }          // (the Bell Tower is on fire: see Game.beginChase)
  const tabAvoid = [];          // (the ground a tablet stands on: nothing else is put there)
  for (const t of (spec.mods || []).filter(m => m.t === 'tablet')) {          // (a tablet is up on the top landing - unless it is marked near: 'start': then it stands on the ground by the way in, just past the foot of the first step, so it is read before the climb.  No random numbers are drawn here)
    const p0 = plats[0], tx = t.near === 'start' ? Math.min(W - 12, p0.x + p0.len + 1) : W - 4, gy = t.near === 'start' ? floor : top;
    b.tablet(tx, gy, t.text, t.id); meta.must.push({ tx, gy, name: 'tablet' }); if (gy === floor) tabAvoid.push([tx - 2, tx + 2]);
  }
  const v = validateMoving(b.def, movers); if (!v.ok) return { ok: false, errs: v.errs, def: b.def };
  const g = new Array(W).fill(floor);
  populate(b, W, H, spec, r, v.S, v.seen, g, true, [1, W - 2], tabAvoid);
  const torchRows = [floor - 6, floor - 14, floor - 22]; if (spec.tall) for (let rr = floor - 30; rr > top; rr -= 8) torchRows.push(rr);          // (a tall shaft gets a row of torches every eight rows all the way up)
  for (const rr of torchRows.filter(y => y > top)) b.torches([2, W - 3], rr);
  b.d('brazier', 4, floor).d('brazier', W - 5, floor);
  if (spec.falls) for (let i = 0, n = r.i(spec.falls[0], spec.falls[1]), used = []; i < n; i++) { const x = r.i(3, W - 4); if (used.some(u => Math.abs(u - x) < 8)) continue; used.push(x); b.d('waterfall', x, floor, { top: -80, w: 18 }); }          // water pours down the shaft
  if (spec.midDoor && !ledgeDoor(b, spec.midDoor, movers, floor, top)) return { ok: false, errs: ['no place for the ledge half way up'] };
  if (spec.secretDoor && !lateDoor(b, spec.secretDoor, v.S, v.seen, Array.from({ length: (W >> 1) - 4 }, (_, i) => [W - 5 - i, floor]))) return { ok: false, errs: ['no wall for the hidden door'] };          // (on the ground floor, as far to the right as it fits)
  const sp = checkSpawns(b.def); if (sp.length) return { ok: false, errs: sp, def: b.def };
  return { ok: true, def: b.def };
}

// ------------------------------------------------------------------------------------------------ BOSS ARENA
function genArena(id, spec, r) {
  const outdoor = !!spec.outdoor, H = spec.h || 14, BASE = H - 2, W = r.i(spec.w[0], spec.w[1]), rise = spec.rise || 3;
  const b = new B(id, spec.name, spec.zone, W, H, { ...spec.opts, theme: spec.theme });
  b.floor(0, W, BASE); if (!outdoor) b.ceil(0, W, 2);
  const mirror = !!spec.mirror, mc = W - 12;                                                       // the mirror room: a great mirror 12 tiles wide hangs on the back wall, its middle at column mc, and stands on the floor
  const L = r.i(5, 9), len1 = r.i(4, 5), Rr = W - r.i(9, 13) - len1;
  const bare = spec.plats === 0;          // (a bare floor: nothing to climb)
  if (!bare) { b.plat(L, len1, BASE - rise); b.plat(Rr, len1, BASE - rise); }
  if (mirror) {
    const band = 7, fx = (mc - 6) * 16, fx1 = (mc + 6) * 16, fy = 36, gy1 = BASE * 16;            // the frame (its foot is hidden by the floor), the glass inside it, and the middle line the reflection is mirrored across
    b.def.mirror = { fx, fy, fw: fx1 - fx, fh: gy1 + band - fy, band, x0: fx + band, x1: fx1 - band, y0: fy + band, y1: gy1, axis: (fx + fx1) / 2 };
  }
  const must = bare ? [] : [{ tx: L + 1, gy: BASE - rise, name: 'left platform' }, { tx: Rr + 1, gy: BASE - rise, name: 'right platform' }];
  if (spec.plats >= 3) { const ml = r.i(5, 7), mx = Math.round(W / 2 - ml / 2) + r.i(-2, 2), mr = BASE - rise - 2; b.plat(mx, ml, mr); must.push({ tx: mx + 2, gy: mr, name: 'middle platform' }); }
  const bossX = mirror ? mc : Math.round(W * (spec.bossAt || 0.7)) + r.i(-3, 2), flying = FLYING_BOSS.has(spec.boss), brow = flying ? BASE - (spec.flyRow || 6) : BASE;
  b.e(BOSS_TYPE[spec.boss], bossX, brow, { reward: spec.reward, ...(spec.reward2 ? { reward2: spec.reward2 } : {}), ...(spec.page ? { page: spec.page } : {}) });          // (reward2: a second gift that falls beside the first - the Librarian leaves the Key of Gold AND the Ouroboros)
  const lair = !!spec.lair, gated = lair || !!spec.doorL, closedR = lair || spec.seal === 'left' || !!spec.doorR;                    // a lair is entered by a door (at x=3), has no other way out, and needs no seals
  const seals = gated ? [] : [{ x: 0, y0: BASE - 3, y1: BASE - 1 }];
  if (!gated && spec.seal === 'both' && !spec.doorR) seals.push({ x: spec.exitGate ? W - 2 : W - 1, y0: BASE - 3, y1: BASE - 1 });
  b.bossSeals(...seals);
  if (spec.jets) {                                                                                       // STEAM JETS in the boss's room: on the floor, out from under the platforms, away from the doors and the boss's own ground; they stop when it dies
    const gap = spec.jetGap || 9, pm = spec.jetGap ? 1 : 3, bn = spec.jetGap ? 3 : 7, cols = [], busyC = cx => (cx >= L - pm && cx <= L + len1 + pm - 1) || (cx >= Rr - pm && cx <= Rr + len1 + pm - 1) || Math.abs(cx - bossX) < bn || cx < 8 || cx > W - 8 || (spec.plats >= 3 && b.def.tiles[(BASE - rise - 2) * W + cx] === TILE.PLAT);
    for (const cx of r.shuffle(Array.from({ length: W }, (_, i) => i).filter(cx => !busyC(cx)))) { if (cols.length >= spec.jets) break; if (cols.some(q => Math.abs(q - cx) < gap)) continue; cols.push(cx); }
    if (cols.length < Math.min(2, spec.jets)) return { ok: false, errs: ['no room for the steam jets'] };
    b.def.jets = cols.map(cx => ({ x: cx * 16 + 8, y: BASE * 16, h: 88, ph: r.f(), period: 240 + r.i(0, 40) })); b.def.jetsBoss = true;
  }
  if (lair) b.door(3, BASE, spec.parent, 0, BASE, 'crypt');
  if (spec.doorL) { b.door(3, BASE, spec.doorL.to, 3, BASE, spec.doorL.kind || 'crypt'); patchDoor(b, spec.doorL); }          // (a room entered by a door from the area before it)
  if (spec.doorR) { b.door(W - 5, BASE, spec.doorR.to, 3, BASE, spec.doorR.kind || 'crypt'); patchDoor(b, spec.doorR); if (spec.doorR.lock) b.d('sigils', W - 5, BASE, { flags: spec.doorR.lock }); }          // the way on (usable once the boss is down: doors do not work during a fight); sealed by a sigil if the boss's death is what it waits for
  if (spec.exitGate) b.rect(W - 1, BASE - 3, 1, 3, GATE[spec.exitGate]);
  const g = new Array(W).fill(BASE), meta = { abilities: spec.abilities || [], back: BACK[spec.zone], entry: { L: { tx: 1, gy: BASE }, R: closedR ? null : { tx: spec.exitGate ? W - 4 : W - 2, gy: BASE } }, must, items: [], start: { tx: 3, gy: BASE } };
  b.def.meta = meta; b.def.entries = { L: meta.entry.L, R: closedR ? null : { tx: W - 2, gy: BASE } };
  if (spec.candles) { const n = spec.candles[0];                                                                          // (a boss room has candelabras only: no treasure statues)
    const span = (mirror ? mc - 9 : W - 8) - 8; for (let k = 0; k < n; k++) { const cx = Math.round(8 + span * (k + 0.5) / n) + r.i(-2, 2); b.candle(cx, BASE); } }
  if (ZONES[spec.zone].theme === 'cistern') { b.put(6, BASE - 1, TILE.SOLID); b.put(W - 7, BASE - 1, TILE.SOLID); }          // (the flood is held in a trough: a stone sill at each end of it, so the water never just stops in mid-room; see the currents below)
  const v = validateRoom(b.def); if (!v.ok) return { ok: false, errs: v.errs, def: b.def };
  // decor
  const flat = []; for (let cx = 3; cx < W - 3; cx++) flat.push(cx);
  const th = ZONES[spec.zone].theme, spread0 = (n, gap, fn) => { const used = []; for (let i = 0; i < n * 4 && used.length < n; i++) { const x = r.i(4, W - 5); if (used.some(u => Math.abs(u - x) < gap)) continue; used.push(x); fn(x); } };
  if (th === 'graveyard') { b.d('brazier', 4, BASE).d('brazier', W - 5, BASE).d('img', Math.round(W / 2), BASE, { img: 'cemetery_statue', back: true }); for (const k of ['cemetery_stone-4', 'cemetery_stone-1']) b.d('img', r.i(8, W - 9), BASE, { img: k }); }
  else if (th === 'village' || th === 'swamp') { decorate(b, W, spec, r, g, 0, flat); b.d('brazier', 4, BASE).d('brazier', W - 5, BASE); }
  else if (th === 'parapet') {          // on the open wall: the battlement behind him and a brazier at each end
    for (let x = 0; x < W; x++) battlement(b, x, BASE, i => i >= 0 && i < W); b.d('brazier', 4, BASE).d('brazier', W - 5, BASE);
  }
  else if (th === 'library') { b.torches([4, 12, Math.round(W / 2), W - 13, W - 5], 6); b.d('bookcase', 9, BASE, { back: true }).d('bookcase', W - 10, BASE, { back: true }).d('cdl', 5, BASE).d('cdl', W - 6, BASE); for (const bx of [12, W - 13]) b.d('banner', bx, 2, { len: 7, color: '#5a1a22' }); }
  else if (th === 'ice') {                                                                          // a cavern of blue ice: crystals along the floor, icicles hanging from the roof (the wisps and the boss light it)
    spread0(r.i(4, 6), 6, x => b.d('icicles', x, 2, { n: r.i(2, 3) })); spread0(r.i(3, 4), 9, x => b.d('crystals', x, BASE, { n: r.i(2, 4) }));
  }
  else if (th === 'cistern') {                                                                      // falls pour down the back wall, and the whole floor is awash (shallow water the hero wades through, slowly): still until the Drowned Warden heaves the tide one way or the other (BossDrowned 'tide')
    b.d('brazier', 4, BASE).d('brazier', W - 5, BASE); b.d('waterfall', 10, BASE, { top: -80, w: 26 }).d('waterfall', W - 12, BASE, { top: -80, w: 26 });
    b.def.currents = [{ x0: 7 * 16, x1: (W - 7) * 16, y: BASE * 16, vx: 0 }];
  }
  else if (spec.loft) {          // the Boiler Loft: the clock's great cogs turn behind the fight, and braziers light it
    b.d('cog', Math.round(W * 0.3), 5.5, { r: 36, n: 13, spin: 0.012, a: 0.75 }).d('cog', Math.round(W * 0.58), 6.5, { r: 26, n: 9, spin: -0.016, phase: 0.5, a: 0.75 }).d('cog', W - 9, 5, { r: 20, n: 8, spin: 0.022, a: 0.75 }).d('brazier', 4, BASE).d('brazier', W - 12, BASE);
  }
  else { b.torches([4, 12, Math.round(W / 2), W - 13, W - 5].concat(mirror ? [mc - 8, mc + 8] : []).filter(cx => cx > 2 && cx < W - 2 && !(mirror && Math.abs(cx - mc) <= 7)), 6); if (spec.decor === 'column') { b.d('column', 4, BASE).d('column', W - 5, BASE); b.d('cdl', r.i(10, 16), BASE).d('cdl', W - r.i(12, 18), BASE); } else if (spec.decor === 'brazier') { b.d('brazier', 4, BASE).d('brazier', W - 5, BASE); } else if (spec.decor === 'banner') { b.d('column', 4, BASE).d('column', W - 5, BASE).d('brazier', 11, BASE).d('brazier', W - 12, BASE); for (const bx of [8, 14, W - 15, W - 9]) b.d('banner', bx, 2, { len: 8, color: '#6a1020' }); } else for (const bx of mirror ? [10, mc - 10] : [10, W - 11]) b.d('banner', bx, 2, { len: 6, color: mirror ? '#3a1a5a' : '#7a1e2a' }); }
  const sp = checkSpawns(b.def); if (sp.length) return { ok: false, errs: sp, def: b.def };
  return { ok: true, def: b.def };
}

// ------------------------------------------------------------------------------------------------ SANCTUARY (save room)
function genSanctuary(id, spec, r) {
  const b = new B(id, spec.name, spec.zone, 22, 14, { theme: 'chapel', music: 'save', ambient: 0.35, save: true, weather: 'wisps', horizon: 12, map: spec.map });
  b.floor(0, 22, 12).ceil(0, 22, 2).torches([4, 18], 7); const flip = r.chance(0.5);
  b.d('cdl', flip ? 15 : 7, 12, { keep: true }).d('cdl', flip ? 7 : 15, 12, { keep: true }).e('altar', 11, 12); if (!spec.openL) b.door(3, 12, spec.parent, 0, 12, 'wood'); else if (!spec.openR) b.rect(20, 2, 2, 10);          // (openL: no door - he walks in from the left, and the other end is stone, unless openR: then he can walk on through)
  const col = r.pick(['#5a2a6a', '#2a3a6a', '#6a2a3a']); b.d('banner', 9, 2, { len: 5, color: col }).d('banner', 13, 2, { len: 5, color: col });
  const way = spec.openL ? { tx: 1, gy: 12 } : null, on = spec.openR ? { tx: 20, gy: 12 } : null, ends = () => ({ ...(way ? { L: way } : {}), ...(on ? { R: on } : {}) });
  b.def.meta = { abilities: [], entry: ends(), start: { tx: 3, gy: 12 }, must: [{ tx: 11, gy: 12, name: 'altar' }], items: [] }; b.def.entries = ends();
  const v = validateRoom(b.def); if (!v.ok) return { ok: false, errs: v.errs, def: b.def };
  return { ok: true, def: b.def };
}

// ------------------------------------------------------------------------------------------------ SHAFTS (the ways DOWN: the Pier Falls, the Bell Tower Descent, the Lower Road, the Ossuary, the Freezing Deep, the Black Ice Falls)
// A descent nobody can short-cut by finding a wall and dropping past everything: the shaft is cut into levels, ledges that each leave ONE way down - an opening at the left, at the right, or a gap in the MIDDLE
// of the floor - and no opening lies under the one above it, so every drop lands you on the next level with some way to walk to the next one.  Some levels are an S-BEND: a hump of rock stands between where
// you land and the way down, so you drop, climb, and drop again.  In each opening a plank step hangs (two, in a tall one) to climb back up by, and against the wall a stub of rock juts out under a side
// opening (spiked, where spec.spikes), so hugging the wall is no short cut either.  Ledges are ragged: rubble on them, rock hanging beneath them, snags on the walls.
// Optional: pools with water pouring into them (spec.water); RUNNING WATER on every floor that carries the hero along toward the way down and falls from each opening to the floor below, into a deep pool at
// the bottom (spec.flow: the freezing ways down to the Frozen Caverns); icicles (dress 'ice'); heaps of bone for walls and planks (spec.boneWalls); a HATCH in the middle of the top walkway (spec.hatch: the
// Ossuary, whose top is the passage between two rooms).  The room is as tall as spec.levels x S whatever the levels do inside it (the map depends on it), and the validator proves it both ways.
function shaftDrop(b, top, floor) {          // the longest stretch of open air in any column between the way in (the top level) and the floor
  const W = b.w; let best = 0;
  for (let x = 0; x < W; x++) { let run = 0; for (let y = top; y < floor; y++) { if (b.def.tiles[y * W + x] === TILE.EMPTY) best = Math.max(best, ++run); else run = 0; } }
  return best;
}
// A DOOR ON ONE LEVEL OF A SHAFT (spec.sideDoor: { to, raise }), as near half way down as will do, near a wall.  raise: rows over the floor for a ledge of its own (clear of running water); 0 stands the door on the floor.
// right: by the RIGHT-hand wall if any level near half way will take it there (the map draws the room beyond on that side).  only: never left of the middle, and well over to the right even if that means further from half way.  apart: well clear of the doors already there.
// Added after the shaft is made, with no random numbers, and proved: the door can be reached, and from it both the way back up and the way on down.
function shaftDoor(b, sd, meta, down, rows) {
  const W = b.w, n = rows.length - 1, LEN = 6, raise = sd.raise || 0, tile = (x, y) => (x < 0 || x >= W || y < 0 || y >= b.h ? TILE.SOLID : b.def.tiles[y * W + x]);
  const fits = (x0, floor) => { if ((b.def.pools || []).some(p => p.y === floor * 16 && p.x0 < (x0 + LEN) * 16 && p.x1 > x0 * 16)) return false; for (let x = x0; x < x0 + LEN; x++) { if (tile(x, floor) !== TILE.SOLID) return false; for (let y = floor - raise - 3; y < floor; y++) if (tile(x, y) !== TILE.EMPTY) return false; } return true; };
  const mid = n >> 1, starts = Array.from({ length: W - LEN - 1 }, (_, i) => i + 1).sort((p, q) => Math.min(p, W - LEN - p) - Math.min(q, W - LEN - q));
  const wall = starts.filter(x => x >= W - LEN - 6), outer = starts.filter(x => x + (LEN >> 1) >= W * 0.7), half = starts.filter(x => x + (LEN >> 1) > W / 2);          // (by the right-hand wall; well over to the right; anywhere right of the middle)
  const passes = !sd.right ? [[starts, n]] : sd.only ? [[wall, 4], [outer, 4], [wall, 6], [outer, n], [half, n]] : [[wall, 4], [starts, n]];
  for (const [xs, far] of passes) for (let d = 0; d < far; d++) for (const k of d ? [mid - d, mid + d] : [mid]) if (k >= 1 && k < n) for (const x0 of xs) {
    const floor = rows[k], row = floor - raise, x = x0 + (LEN >> 1); if (!fits(x0, floor)) continue;
    if (sd.apart && b.def.doors.some(d => Math.abs(d.x - x) < 14 && Math.abs(d.gy - row) < 10)) continue;
    const before = Uint8Array.from(b.def.tiles); if (raise) b.plat(x0, LEN, row);
    const def = { ...b.def, doors: [...b.def.doors, { x, gy: row, room: sd.to }] };
    if (!validateRoom(def).ok || !validateRoom({ ...def, meta: { ...meta, entry: {}, start: { tx: x, gy: row }, must: [{ ...meta.start, name: 'back up from the side door' }, { ...down, name: 'on down from the side door' }] } }).ok) { b.def.tiles.set(before); continue; }
    const close = (px, py) => px >= x0 - 1 && px <= x0 + LEN && py > row - 4 && py <= floor;
    b.def.spawns = b.def.spawns.filter(s => !close(s.x, s.y)); b.def.decos = b.def.decos.filter(q => q.t === 'spill' || q.t === 'waterfall' || !close((q.x - 8) / 16, q.y / 16));
    if (b.def.icicleTraps) b.def.icicleTraps = b.def.icicleTraps.filter(q => !(q.x > x0 * 16 - 8 && q.x < (x0 + LEN) * 16 + 8 && q.y > rows[k - 1] * 16 && q.y < floor * 16));          // (nothing to fall on him at the door)
    b.door(x, row, sd.to, 3, 12, sd.kind || 'wood'); return true;
  }
  return false;
}
function genShaft(id, spec, r) {
  const S = spec.S || 5, G = spec.G || 6, W = r.i(spec.w[0], spec.w[1]);
  let T, floor, H;
  if (spec.sameHeightAs) { H = spec.h[0]; floor = H - 2; T = spec.top[0]; }          // (the Bell Tower Descent: exactly as tall as the Bell Tower)
  else { T = spec.T || 7; floor = T + r.i(spec.levels[0], spec.levels[1]) * S; H = floor + 2; }
  // the levels, and which of them are S-bends (those need two more rows of air above them, for the hump)
  const D = floor - T, nBends = spec.sameHeightAs || spec.flow ? 0 : r.i(...(spec.bends || [1, 2]));
  const n = Math.max(3, Math.round((D - 2 * nBends) / S)), bends = new Set();
  for (const k of r.shuffle(Array.from({ length: n - 2 }, (_, i) => i + 2))) { if (bends.size >= nBends) break; if (!bends.has(k - 1) && !bends.has(k + 1)) bends.add(k); }
  const rows = [T]; { const base = (D - 2 * bends.size) / n; let at = T; for (let k = 1; k <= n; k++) { at += base + (bends.has(k) ? 2 : 0); rows.push(k === n ? floor : Math.round(at)); } }
  // where each level lets you down: L, R or M (a gap in the middle).  Never under the opening above.
  const lx = W >> 1, mx = ((W - G) >> 1) + r.i(-1, 1), COLS = { L: [0, G - 1], R: [W - G, W - 1], M: [mx, mx + G - 1] };          // (lx: where a faller from above lands, spec.fallIn)
  const clear = (a, b) => !a || COLS[a][1] + 2 < COLS[b][0] || COLS[b][1] + 2 < COLS[a][0], centre = o => (COLS[o][0] + COLS[o][1]) / 2;
  const opens = [];
  const lastAt = spec.lastOpen || (spec.bottomEdge ? 'L' : null);          // (where the last drop must be)
  for (let k = 0; k < n; k++) {
    const prev = opens[k - 1];
    let can = ['L', 'R', 'M'].filter(o => clear(prev, o));
    if (k === 0) can = can.filter(o => o !== (spec.fallIn ? 'M' : 'L'));          // (the way in is at the top left - or from above, into the middle)
    if (k === n - 1 && lastAt) can = [lastAt];          // (the way out is along the floor to the right: the last drop is on the left; or, with a way out each side, in the middle)
    if (k === n - 2 && lastAt) can = can.filter(o => o !== lastAt && clear(o, lastAt));
    if (bends.has(k)) can = can.filter(o => Math.abs(centre(o) - centre(prev)) >= 9);          // (room for the hump between)
    if (!can.length || (k === n - 1 && lastAt && !clear(prev, lastAt))) return { ok: false, errs: ['no way to lay the openings'], def: { tiles: [], w: 0, h: 0 } };
    opens.push(can.includes('M') && r.chance(0.45) ? 'M' : r.pick(can.filter(o => o !== 'M').length ? can.filter(o => o !== 'M') : can));
  }
  let side = -1;          // (spec.sideRoom: the level, as near half way as will do, whose floor reaches the LEFT wall with nothing in the way of a way out there)
  if (spec.sideRoom) {
    const fit = k => k >= 2 && k < n && opens[k] !== 'L' && opens[k - 1] !== 'L' && !bends.has(k) && rows[k] - rows[k - 1] >= 5;
    for (let d = 0; d <= 2 && side < 0; d++) for (const k of [Math.floor(n / 2) - d, Math.ceil(n / 2) + d]) if (side < 0 && fit(k)) side = k;
    if (side < 0) return { ok: false, errs: ['no level for the way out to the side'], def: { tiles: [], w: 0, h: 0 } };
  }
  const b = new B(id, spec.name, spec.zone, W, H, { ...spec.opts, horizon: floor, ...(spec.theme ? { theme: spec.theme } : {}) }); b.def.interior = true; b.def.descent = true;          // (descent: the camera looks down the way he is going - Game.lookAhead)
  const set = (x, y, v) => b.put(x, y, v), at = (x, y) => (x < 0 || x >= W || y < 0 || y >= H ? TILE.SOLID : b.def.tiles[y * W + x]);
  b.floor(0, W, floor).ceil(0, W, 2);
  const spans = k => k === n ? [[0, W - 1]] : [[0, COLS[opens[k]][0] - 1], [COLS[opens[k]][1] + 1, W - 1]].filter(([a, z]) => z >= a);
  for (let k = 0; k < n; k++) for (const [x0, x1] of spans(k)) b.rect(x0, rows[k], x1 - x0 + 1, 1);
  // the openings: the plank step(s), and the stub of rock against the wall under a side opening
  for (let k = 0; k < n; k++) {
    const o = opens[k], gap = rows[k + 1] - rows[k], steps = gap <= (hasDJ(spec) ? S + 1 : Math.min(S + 1, 6)) ?          // (without the double jump one step serves a drop of six rows at most: three up to it, three on)
       [rows[k] + Math.floor(gap / 2)] : [rows[k] + Math.floor(gap / 3), rows[k] + Math.floor(2 * gap / 3)];
    const px = o === 'L' ? G - 3 : o === 'R' ? W - G : mx + 1;
    steps.forEach((y, i) => b.plat(px + (o === 'M' ? i : 0), 3, y));
    if ((o === 'L' || o === 'R') && rows[k + 1] - (steps[0] + 1) >= 2) for (const x of o === 'R' ? [W - 2, W - 1] : [0, 1]) { set(x, steps[0] + 1, TILE.SOLID); if (spec.spikes) set(x, steps[0], TILE.SPIKE); }          // (not in a low shaft: the stub would stop the way along the level below)
  }
  // the humps of the S-bends: between the landing and the way down, three high in the middle with a step either side
  const humps = [];
  for (const k of bends) { const x = Math.round((centre(opens[k - 1]) + centre(opens[k])) / 2) - 2; [1, 2, 3, 3, 2].forEach((h, i) => { for (let j = 1; j <= h; j++) set(x + i, rows[k] - j, TILE.SOLID); }); humps.push([x, x + 4, k]); }
  const inHump = (x, k, m = 0) => humps.some(([a, z, q]) => q === k && x >= a - m && x <= z + m);
  // the doors and the ways in and out
  const topDoor = spec.doorL ? { x: 4, gy: T } : null, bottomSpec = spec.doorB || spec.doorR || null, last = opens[n - 1];
  const doorLeft = !spec.footLeft && (last === 'R' || (last === 'M' && r.chance(0.5)));          // (the door at the foot stands away from the last drop; with a second door in the left corner it stands on the right)
  const bottom = bottomSpec ? { x: doorLeft ? 4 : W - 5, gy: floor } : null;
  const foot = spec.footLeft ? { x: 4, gy: floor } : null;          // (a second way out at the foot, in the left corner: the Ossuary's door to the Drowned Vault)
  const keep = [];          // [x0, x1, level]: columns left level and plain (doors, entries, signs)
  keep.push([0, 7, 0]); if (bottom) keep.push([bottom.x - 6, bottom.x + 5, n]); if (spec.bottomEdge) keep.push([W - 7, W - 1, n]); if (spec.fallIn) keep.push([lx - 3, lx + 3, 0]); if (side >= 0) keep.push([0, 8, side]); if (spec.bottomSpur) keep.push([0, 7, n]); if (foot) keep.push([0, 9, n]);
  const hx0 = (W >> 1) - 2; if (spec.trapFloor) keep.push([hx0 - 3, hx0 + 8, n]);          // (the stretch of floor that will give way, and where the door back from below sets him down, stay level and bare)
  if (spec.dress === 'books' && spec.signpost) keep.push([(W >> 1) - 4, (W >> 1) + 4, n]);          // (the Deep Shelves: its signpost stands on open floor)
  const plain = (x, k) => !keep.some(([a, z, q]) => q === k && x >= a && x <= z);
  // the pools (a one-tile hollow with a floor under it) and the water falling into them
  const pools = [], poolAt = [];
  const dig = (px, pw, k) => { const y = rows[k]; for (let x = px - 1; x <= px + pw; x++) { if (y + 1 < H) set(x, y + 1, TILE.SOLID); set(x, y, x >= px && x < px + pw ? TILE.EMPTY : TILE.SOLID); } pools.push({ x0: px * 16, x1: (px + pw) * 16, y: y * 16, yb: (y + 1) * 16 }); poolAt.push([px, px + pw - 1, k]); };
  if (spec.water) {
    const order = r.shuffle(Array.from({ length: n - 1 }, (_, i) => i + 1)); order.unshift(n);
    for (const k of order) {
      if (pools.length >= spec.water.pools) break;
      const pw = r.i(4, 5), cand = [];
      for (const [x0, x1] of spans(k)) for (let x = x0 + (x0 === 0 ? 2 : 3); x + pw <= x1 - (x1 === W - 1 ? 1 : 2); x++) if (Array.from({ length: pw + 2 }, (_, i) => x - 1 + i).every(c => plain(c, k) && !inHump(c, k, 1))) cand.push(x);
      if (cand.length) dig(r.pick(cand), pw, k);
    }
  }
  if (spec.flow) dig(1, W - 9, n);          // (the deep pool at the foot, where all the water ends)
  if (spec.floorPools) { const mid = W >> 1; dig(7, Math.min(6, mid - 9), n); dig(mid + 3, Math.min(6, W - 9 - (mid + 2)), n); }          // (a pool on each side of the signpost)
  if (pools.length) b.def.pools = pools;
  if (spec.flow) pools[pools.length - 1].depth = 15;
  const inPool = (x, k, m = 0) => poolAt.some(([a, z, q]) => q === k && x >= a - m && x <= z + m);
  // ragged ledges: rubble lying on them (never in running water), rock hanging beneath them, snags on the walls.  (None of it in an open descent: spec.open)
  for (let k = 1; k <= n; k++) for (let tries = 0, made = 0; !spec.flow && !spec.open && rows[k] - rows[k - 1] >= 5 && tries < 12 && made < 2; tries++) {          // (rubble only where there is headroom over it)
    const [x0, x1] = r.pick(spans(k)), len = r.i(2, 3), x = r.i(x0 + 2, Math.max(x0 + 2, x1 - len - 2));
    if (x + len > x1 - 2 || !Array.from({ length: len + 4 }, (_, i) => x - 2 + i).every(c => plain(c, k) && !inPool(c, k, 1) && !inHump(c, k, 1))) continue;
    for (let i = 0; i < len; i++) set(x + i, rows[k] - 1, TILE.SOLID); made++;
  }
  for (let k = 0; k < n && !spec.open; k++) for (const [x0, x1] of spans(k)) for (let x = x0 + 1; x < x1 - 1; x += r.i(3, 6)) if (r.chance(0.45) && rows[k + 1] - rows[k] >= 6 && !inPool(x, k, 1) && !inHump(x, k + 1, 1) && !(topDoor && k === 0 && x < 6)) { set(x, rows[k] + 1, TILE.SOLID); if (r.chance(0.5)) set(x + 1, rows[k] + 1, TILE.SOLID); }
  for (let k = 1; k < n; k++) { const x = opens[k] === 'R' ? 0 : W - 1, y = rows[k] - r.i(1, 2); if (!spec.flow && !spec.open && !(k === side && x === 0) && at(x, y) === TILE.EMPTY) set(x, y, TILE.SOLID); }
  // headroom: wherever rubble below and rock above would leave less than three rows to walk in, clear them
  for (let k = 1; k <= n; k++) for (let x = 0; x < W; x++) {
    if (at(x, rows[k]) !== TILE.SOLID || inHump(x, k, 1)) continue;
    const air = () => { const top = at(x, rows[k] - 1) === TILE.SOLID ? rows[k] - 1 : rows[k]; let m = 0; while (m < 3 && at(x, top - 1 - m) !== TILE.SOLID) m++; return m; };
    if (air() >= 3) continue;
    if (at(x, rows[k - 1]) === TILE.SOLID) set(x, rows[k - 1] + 1, TILE.EMPTY); else set(x, rows[k - 1], TILE.EMPTY);
    if (air() < 3 && x > 1 && x < W - 2) set(x, rows[k] - 1, TILE.EMPTY);
  }
  if (!spec.fallIn) for (const x of [0, W - 1]) { for (let y = T - 3; y < T; y++) set(x, y, TILE.EMPTY); }          // (the doorways at the top)
  else { for (let x = lx - 1; x <= lx + 1; x++) for (const y of [0, 1]) set(x, y, TILE.EMPTY); b.d('vaultback', lx, 0, { w: 48, h: 32 }); b.def.fallIn = { tx: lx, gy: 3 }; }          // (the shaft he falls in by)
  if (side >= 0) { for (let y = rows[side] - 3; y < rows[side]; y++) { set(0, y, TILE.EMPTY); set(1, y, TILE.EMPTY); } b.def.spurExit = { tx: 1, gy: rows[side] }; }          // (the way out to the side)
  if (spec.bottomSpur) { for (let y = floor - 3; y < floor; y++) { set(0, y, TILE.EMPTY); set(1, y, TILE.EMPTY); } b.def.spurExit = { tx: 1, gy: floor }; }          // (the way out to the left, along the floor)
  if (spec.footSpur) { for (let y = floor - 3; y < floor; y++) { set(0, y, TILE.EMPTY); set(1, y, TILE.EMPTY); } b.def.footExit = { tx: 1, gy: floor }; }          // (a second way out to the side, at the very foot: the Bone Hall)
  if (spec.bottomEdge) for (let y = floor - 3; y < floor; y++) { set(W - 1, y, TILE.EMPTY); set(W - 2, y, TILE.EMPTY); }
  if (spec.trapFloor) {          // CRACKED FLOOR at the foot (the Alembic Strike breaks it): whoever drops through falls out of the bottom of the room into the one named (Game.checkExits: def.dropTo)
    b.rect(hx0, floor, 4, 2, TILE.FLOOR); b.def.dropTo = { ...spec.trapFloor, needs: 'alembic' }; b.def.hoardReturn = { tx: hx0 + 6, gy: floor };
  }
  if (spec.flow) {
    // the water runs along every level toward its way down, and pours from each lip to the floor below
    const currents = [];
    for (let k = 0; k < n; k++) for (const [x0, x1] of spans(k)) {
      const toRight = x1 < COLS[opens[k]][0];          // (this ledge lies left of its opening: the water runs to the right)
      currents.push({ x0: x0 * 16, x1: (x1 + 1) * 16, y: rows[k] * 16, vx: toRight ? spec.flow : -spec.flow, spill: true });
      // over the lip, curving down to the water below: the running water of the next level (13 px above its floor), or the deep pool at the foot
      b.d('spill', toRight ? x1 + 1 : x0 - 1, rows[k], { lip: (toRight ? x1 + 1 : x0) * 16, dir: toRight ? 1 : -1, from: rows[k] * 16, to: k + 1 === n ? floor * 16 + 2 : rows[k + 1] * 16 - 11 });
    }
    b.def.currents = currents;
  } else for (const [a, z, k] of poolAt.slice(0, 5)) { const fx = (a + z + 1) >> 1; let ty = rows[k] - 2; while (ty > 1 && at(fx, ty) !== TILE.SOLID) ty--; if (rows[k] - ty >= 3) b.d('waterfall', fx, rows[k] + 1, { top: (ty + 1) * 16, w: 14 }); }          // (the water falling into each pool from whatever hangs over it)
  if (topDoor) { b.door(topDoor.x, topDoor.gy, spec.doorL.to, 3, 12, spec.doorL.kind || 'crypt'); patchDoor(b, spec.doorL); }
  if (bottom) {
    b.door(bottom.x, bottom.gy, bottomSpec.to, 3, 12, bottomSpec.kind || 'crypt'); patchDoor(b, bottomSpec);
    if (bottomSpec.lock) b.d('sigils', bottom.x, bottom.gy, { flags: bottomSpec.lock });
  }
  if (foot) { b.door(foot.x, foot.gy, spec.footLeft.to, 3, 12, spec.footLeft.kind || 'crypt'); patchDoor(b, spec.footLeft); }
  const sign = bottom && bottomSpec.label ? { tx: bottom.x + (doorLeft ? 4 : -4), gy: floor } : null;
  const meta = { abilities: [...new Set([...(spec.abilities || []), ...(hasDJ(spec) ? ['djump'] : [])])], back: BACK[spec.zone], must: [], items: [],
    entry: { L: topDoor || spec.fallIn ? null : { tx: 1, gy: T }, R: spec.bottomEdge ? { tx: W - 2, gy: floor } : null } };
  meta.start = topDoor ? { tx: topDoor.x, gy: topDoor.gy } : spec.fallIn ? { tx: lx, gy: T } : { tx: 1, gy: T };
  const down = bottom ? { tx: bottom.x, gy: bottom.gy } : spec.bottomEdge ? { tx: W - 2, gy: floor } : { tx: W >> 1, gy: floor };
  const aside = side >= 0 ? [{ tx: 1, gy: rows[side], name: 'the way out to the side' }] : spec.bottomSpur ? [{ tx: 1, gy: floor, name: 'the way out to the left' }] : [];
  if (spec.footSpur) aside.push({ tx: 1, gy: floor, name: 'the way out at the foot' });
  meta.must.push({ ...down, name: 'the way out below' }, ...aside); if (foot) meta.must.push({ tx: foot.x, gy: foot.gy, name: 'the door in the corner' }); if (sign) meta.must.push({ ...sign, name: 'sign' });
  b.def.meta = meta; b.def.entries = { L: meta.entry.L, R: meta.entry.R };
  if (sign) b.tablet(sign.tx, sign.gy, signText(bottomSpec), 'sign_' + id + '_0', bottomSpec.tag);
  if (spec.signpost) { const tx = W >> 1; b.tablet(tx, floor, spec.signText || 'TO THE LEFT - THE WAYSTONE.  TO THE RIGHT - THE SHRINE.', 'sign_' + id + '_0', spec.signpost); meta.must.push({ tx, gy: floor, name: 'signpost' }); }          // (the words: [sign falls] in dialogue.txt)
  if (spec.cascades) {          // falls everywhere: through every opening onto the level below, down both walls from ledge to ledge, and from the roof
    for (let k = 0; k < n; k++) { const [a, z] = COLS[opens[k]], x = opens[k] === 'L' ? a + 1 : opens[k] === 'R' ? z - 2 : a + (r.chance(0.5) ? 0 : z - a - 1); b.d('waterfall', x, rows[k + 1], { top: rows[k] * 16, w: 40 + r.i(0, 14) }); }
    for (let k = 0; k < n; k++) { const x = k % 2 ? W - 3 : 2, top = k ? rows[k - 1] + 1 : 2; b.d('waterfall', x, rows[k], { top: top * 16, w: 22 }); }
    for (const x of [9 + r.i(0, 3), W - 11 + r.i(0, 3)]) b.d('waterfall', x, rows[0], { top: 32, w: 20 });
    for (let k = 1; k < n; k++) { const x = k % 2 ? 9 + r.i(0, 4) : W - 12 + r.i(0, 3); b.d('waterfall', x, rows[k + 1] > rows[k] ? rows[k + 1] : rows[n], { top: (rows[k] + 1) * 16, w: 26 + r.i(0, 10) }); }          // (and broad curtains seeping through the ledges)
  }
  for (const t of (spec.mods || []).filter(m => m.t === 'tablet')) { const tx = topDoor ? 8 : 5; b.tablet(tx, T, t.text, t.id); meta.must.push({ tx, gy: T, name: 'tablet' }); }
  if (spec.boneWalls) b.def.boneWalls = true;
  if (spec.freezing) b.def.freezing = true;
  const widest = Math.max(...rows.slice(1).map((y, i) => y - rows[i]));
  if (shaftDrop(b, T, floor) > 2 * widest + 2) return { ok: false, errs: ['a column of the shaft can be fallen too far'], def: b.def };
  const v = validateRoom(b.def); if (!v.ok) return { ok: false, errs: v.errs, def: b.def };
  const back = validateRoom({ ...b.def, meta: { ...meta, entry: {}, start: down, must: [{ ...meta.start, name: 'the way back up' }, ...aside] } }); if (!back.ok) return { ok: false, errs: back.errs, def: b.def };
  if (foot) {          // whoever comes up from the Vault can climb out and cross to the other door - and there is nowhere in the whole drop he can get into and not out of
    const from = validateRoom({ ...b.def, meta: { ...meta, entry: {}, start: { tx: foot.x, gy: foot.gy }, must: [{ ...meta.start, name: 'up from the corner door' }, { ...down, name: 'across to the other door' }, ...aside] } }); if (!from.ok) return { ok: false, errs: from.errs, def: b.def };
    if (findTraps(b.def, [meta.start, down, { tx: foot.x, gy: foot.gy }, ...aside], meta.abilities).length) return { ok: false, errs: ['a place with no way out'], def: b.def };
  }
  // the haunts: spread over the levels from the second down, never beside a door, never in a pool
  const spots = [];
  for (let k = 2; k <= n; k++) for (const [x0, x1] of spans(k)) for (let x = x0 + 2; x <= x1 - 2; x++) if (plain(x, k) && !inPool(x, k, 1) && !inHump(x, k, 1) && at(x, rows[k]) === TILE.SOLID && [1, 2, 3].every(q => at(x, rows[k] - q) === TILE.EMPTY)) spots.push({ x, y: rows[k], k });
  const used = [], take = () => { for (let t = 0; t < 80 && spots.length; t++) { const s = r.pick(spots); if (used.some(u => u.k === s.k && Math.abs(u.x - s.x) < 5)) continue; used.push(s); return s; } return null; };
  let hoard = null;
  if (spec.chest) {          // A CHEST (spec.chest): on a ledge near the foot, as far along it as can be from that ledge's way down
    const k = [n - 2, n - 3, n - 1, n].find(q => spots.some(s => s.k === q)), far = s => Math.abs(s.x - centre(opens[Math.min(s.k, n - 1)]));
    hoard = spots.filter(s => s.k === k).sort((p, q) => far(q) - far(p))[0]; if (!hoard) return { ok: false, errs: ['no ledge for the chest'], def: b.def };
    used.push(hoard); b.e('chest', hoard.x, hoard.y, { contents: spec.chest.kind, id: spec.chest.id }); meta.must.push({ tx: hoard.x, gy: hoard.y, name: 'the chest' });
    const got = validateRoom(b.def); if (!got.ok) return { ok: false, errs: got.errs, def: b.def };
  }
  for (const [type, count] of spec.foes || []) for (let i = 0; i < count; i++) { const s = take(); if (!s) break; b.e(type, s.x, FLYERS.has(type) ? s.y - 2 : s.y); }
  for (let i = 0, m = spec.barrels ? r.i(spec.barrels[0], spec.barrels[1]) : 0; i < m; i++) { const s = take(); if (s) b.e('barrel', s.x, s.y, { drop: 'coin' }); }
  // light and furniture
  for (let k = 1; k <= n; k++) { const x = k === n ? (doorLeft ? W - 2 : 1) : opens[k] === 'L' ? W - 2 : 1, y = rows[k] - 3; if (at(x, y) === TILE.EMPTY && k % (spec.torchEvery || 1) === 0 && !(spec.footSpur && k === n)) b.torches([x], y); }
  if (bottom) b.d('brazier', bottom.x + (doorLeft ? 8 : -8), floor);
  if (spec.dress === 'ice') {
    const traps = [];
    for (let k = 0; k < n; k++) for (const [x0, x1] of spans(k)) for (let x = x0 + 2; x < x1 - 1; x += r.i(5, 9)) {
      if (at(x, rows[k] + 1) !== TILE.EMPTY) continue;
      if (r.chance(0.55)) b.d('icicles', x, rows[k] + 1, { n: r.i(2, 3) });
      else if (traps.length < 5 && k > 0 && [2, 3, 4].every(q => at(x, rows[k] + q) === TILE.EMPTY)) traps.push({ x: x * 16 + 8, y: (rows[k] + 1) * 16, len: r.i(18, 26), w: r.i(6, 8) });
    }
    if (traps.length) b.def.icicleTraps = traps;
    for (const s of spots) if (r.chance(0.05)) b.d('crystals', s.x, s.y, { n: r.i(2, 4) });
  } else if (spec.dress === 'books') {          // the Deep Shelves: bookcases along every ledge, two or three together, with a candelabrum here and there (the foot of the signpost is left clear)
    const room = (x, y) => [-1, 0, 1].every(dx => at(x + dx, y) === TILE.SOLID && [1, 2, 3].every(q => at(x + dx, y - q) === TILE.EMPTY));
    for (let k = 0; k <= n; k++) for (const [x0, x1] of spans(k)) for (let x = x0 + 1 + r.i(0, 2), run = r.i(2, 3); x <= x1 - 1; x += 2) {
      if (!room(x, rows[k]) || (spec.signpost && k === n && Math.abs(x - (W >> 1)) < 4)) continue;
      if (run-- > 0) b.d('bookcase', x, rows[k], { back: true }); else { if (r.chance(0.7)) b.d('cdl', x, rows[k]); run = r.i(2, 3); x += r.i(1, 3); }
    }
  } else for (const s of spots) if (r.chance(spec.dress === 'bones' ? 0.07 : 0.04) && !(hoard && s.k === hoard.k && Math.abs(s.x - hoard.x) < 3)) b.d('img', s.x, s.y, { img: 'dg_urn_' + r.i(1, 3), back: true });
  if (spec.sideDoor && !shaftDoor(b, spec.sideDoor, meta, down, rows)) return { ok: false, errs: ['no place for the side door'], def: b.def };
  const sp = checkSpawns(b.def); if (sp.length) return { ok: false, errs: sp, def: b.def };
  return { ok: true, def: b.def };
}

// HEAD-CATCHING ROCK.  The hero is 36 px tall: two rows and a quarter.  Where he stands, three rows of air over him; but if the column beside him has rock in that third row, he cannot step, walk or drop that way -
// his head meets it by four pixels, though two rows of the three look open.  (The checker was fooled by it: its walk off an edge began past the rock.  A player was stopped dead on a hump in the Pier Falls.)
// In the descents that rock is cut away - only where more rock stands over it, so nothing anybody stands on is lost.  Where it is the floor of something above (a pool) and cannot go, the bump he stands on beside it
// is cut down instead.  Only stone is removed and no random numbers are drawn: a castle is otherwise as it was.
export function mendHeads(def) {
  const W = def.w, t = def.tiles, at = (x, y) => (x < 0 || x >= W || y < 0 || y >= def.h ? TILE.SOLID : t[y * W + x]), cut = [];
  const wet = (x, y) => (def.pools || []).some(p => (p.y === y * 16 && (x === p.x0 / 16 - 1 || x === p.x1 / 16)) || (p.yb === y * 16 && x >= p.x0 / 16 && x < p.x1 / 16));          // (a pool's two sides and its bed hold the water: never touched)
  for (let again = true; again;) {          // (taking one block away can uncover another)
    again = false;
    for (let y = 4; y < def.h; y++) for (let x = 1; x < W - 1; x++) {
      const floor = at(x, y); if ((floor !== TILE.SOLID && floor !== TILE.PLAT) || [1, 2, 3].some(k => at(x, y - k) !== TILE.EMPTY)) continue;          // (somewhere he can stand)
      for (const n of [x - 1, x + 1]) {
        if (n < 1 || n > W - 2 || at(n, y - 1) !== TILE.EMPTY || at(n, y - 2) !== TILE.EMPTY || at(n, y - 3) !== TILE.SOLID) continue;
        if (at(n, y - 4) === TILE.SOLID && !wet(n, y - 3)) { t[(y - 3) * W + n] = TILE.EMPTY; cut.push([n, y - 3]); again = true; }
        else if (floor === TILE.SOLID && y + 1 < def.h && at(x, y + 1) === TILE.SOLID && !wet(x, y)) { t[y * W + x] = TILE.EMPTY; cut.push([x, y]); again = true; break; }          // (a bump with stone under it: nothing is holed)
      }
    }
  }
  for (const [x, y] of cut) {          // (what hung from a block that is gone)
    def.decos = (def.decos || []).filter(d => !(d.t === 'icicles' && Math.round((d.x - 8) / 16) === x && Math.round(d.y / 16) === y + 1));
    if (def.icicleTraps) def.icicleTraps = def.icicleTraps.filter(q => !(Math.floor(q.x / 16) === x && Math.round(q.y / 16) === y + 1));
    for (const d of def.decos || []) if (d.t === 'waterfall' && Math.floor(d.x / 16) === x && d.top === (y + 1) * 16) d.top = y * 16;
  }
  return cut.length;
}

// FROZEN MID-FALL (spec.blackIce: the Black Ice Falls).  The shaft is made like the Freezing Deep, running water and all, and then stopped dead: nothing carries him along (def.currents goes), every fall over a lip
// stands as a curtain of ice ('frozenfall', decor.js), the rock is black glass (def.blackIce: world.js; he slides much further on it: player.js), and many more icicles hang over the way, ready to drop.
// (No random numbers: the shaft's layout is what it would have been.)
function freezeOver(def) {
  def.blackIce = true; def.currents = [];
  const W = def.w, at = (x, y) => (x < 0 || x >= W || y < 0 || y >= def.h ? TILE.SOLID : def.tiles[y * W + x]), traps = def.icicleTraps || [];
  for (const d of def.decos) if (d.t === 'spill') {          // (the water it fell into is gone: each stands on the floor itself - or, at the foot, on the pool)
    d.t = 'frozenfall';
    const px = d.lip + d.dir * 11, pool = (def.pools || []).find(p => px >= p.x0 && px < p.x1 && d.to > p.y - 16 && d.to <= p.yb + 2);
    if (pool) d.to = pool.y + 2; else { let row = Math.floor(d.to / 16); while (row < def.h - 1 && at(Math.floor(px / 16), row) !== TILE.SOLID && at(Math.floor(px / 16), row) !== TILE.PLAT) row++; d.to = row * 16; }
  }
  for (let y = 3; y < def.h - 6 && traps.length < 16; y++) for (let x = 2; x < W - 2 && traps.length < 16; x++) {
    const h = ((Math.imul(x * 2654435761 ^ y * 40503, 0x6D2B79F5)) >>> 0) / 4294967296;
    if (h > 0.4 || at(x, y) !== TILE.SOLID || [1, 2, 3, 4].some(k => at(x, y + k) !== TILE.EMPTY)) continue;          // (hanging from the underside of a ledge, with room to fall)
    const px = x * 16 + 8, py = (y + 1) * 16;
    if (traps.some(q => Math.abs(q.x - px) < 80 && Math.abs(q.y - py) < 48) || def.doors.some(d => Math.abs(d.x - x) < 5 && d.gy > y && d.gy - y < 8) || (def.spurExit && x < 6 && Math.abs(def.spurExit.gy - y) < 7)) continue;
    traps.push({ x: px, y: py, len: 18 + Math.round(h * 20), w: 6 + (x % 3) });
  }
  def.icicleTraps = traps;
}

// WATER AND FLAME, once the castle is joined up (decoration only: nothing here moves a stone).  No candelabra or brazier is left standing in water; and the Cistern, which is where the water comes down to, is
// given falls all along it: one every four to seven columns, each from whatever hangs over that column to whatever lies under it, thin trickles and broad curtains.  No fall where it would hang over a door, a
// thing to use, a flame or another fall.  (No random numbers: where they come is worked out from the room's name and the column.)
const FALL_KEEP = new Set(['tablet', 'waystone', 'altar', 'chest', 'upgrade', 'lever', 'skull', 'itemspawn', 'statue', 'barrel']);
export function waterAndFlame(def) {
  if (def.watered) return; def.watered = true;
  def.decos = def.decos.filter(d => !((d.t === 'cdl' || d.t === 'brazier') && inWater(def, d.x, d.y)));
  if (def.zone !== 9 || def.theme !== 'cistern' || def.save) return;
  let h = 2166136261; for (const ch of def.id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const hash = n => { let t = Math.imul(h ^ (n * 2654435761), 0x6D2B79F5); t = Math.imul(t ^ (t >>> 15), 1 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const at = (x, y) => def.tiles[y * def.w + x], used = def.decos.filter(d => d.t === 'waterfall').map(d => d.x / 16);
  for (let x = 2, next = 2 + Math.floor(hash(1) * 3); x < def.w - 2; x++) {          // (a column that will not do hands its turn to the next one)
    if (x < next) continue;
    const gaps = [];          // [first row of air, the floor's row]: every drop of five rows or more in this column
    for (let y = 1, top = -1; y < def.h; y++) { const v = at(x, y); if (v === TILE.SOLID || v === TILE.PLAT) { if (top >= 0 && y - top >= 5) gaps.push([top, y]); top = -1; } else if (top < 0 && v === TILE.EMPTY && at(x, y - 1) === TILE.SOLID) top = y; }
    if (!gaps.length) continue;
    const [a, z] = gaps[Math.floor(hash(x + 91) * gaps.length)], cx = x + 0.5, over = (px, row, m) => Math.abs(px - cx) < m && row > a - 1 && row <= z + 1;
    if (used.some(u => Math.abs(u - cx) < 3) || def.doors.some(d => over(d.x + 0.5, d.gy, 2.5)) || def.spawns.some(s => FALL_KEEP.has(s.type) && over(s.x + 0.5, s.y, 1.5)) || def.decos.some(d => (d.t === 'cdl' || d.t === 'brazier') && over(d.x / 16, d.y / 16, 1.2))) continue;
    next = x + 4 + Math.floor(hash(x) * 4);
    const broad = hash(x + 17) < 0.28;
    def.decos.push({ t: 'waterfall', x: x * 16 + 8, y: z * 16, top: a * 16, w: Math.round(broad ? 22 + hash(x + 5) * 12 : 7 + hash(x + 5) * 8) }); used.push(cx);
  }
}

// THE CROWN OF THE ORLOJ TOWER (spec.crown: { h: how high up the tower's picture, in px; id }): a short plank on the cornice under the tower's roof, as the tower stands over Smouldering Lane, and on it a chest that
// holds a TEMPORAL SEAL.  It is twenty-six rows above the door's balcony: only the Ouroboros gets a hero there (jump, double jump, dash, jump, again and again).  Laid after the street is made, with no random
// numbers, so the street is what it would have been.
function towerCrown(def, crown) {
  const tower = def.decos.find(d => d.t === 'orlojtower'); if (!tower) return;
  const x = Math.floor(tower.x / 16), row = Math.round((tower.y - crown.h) / 16);
  for (let tx = x - 2; tx <= x + 2; tx++) def.tiles[row * def.w + tx] = TILE.PLAT;
  def.spawns.push({ type: 'chest', x, y: row, o: { contents: 'seal', id: crown.id, secret: true } });
}

// ------------------------------------------------------------------------------------------------ THE OPEN DESCENT (the Lower Road): wide, and made of unlike sections - see cavern.js for the rock.  Here go the doors,
// the pools, the light and the haunts, and the proof: walked down AND back up with the real physics, and no single leap more than MAX_FALL tiles (a shelf is set in the way of one that is; if that will not do,
// the shape is thrown out and another made).
function genCavern(id, spec, r) {
  const W = r.i(spec.w[0], spec.w[1]), T = spec.T || 7, floor = T + spec.deep, H = floor + 2, bad = e => ({ ok: false, errs: [e], def: b.def });
  const b = new B(id, spec.name, spec.zone, W, H, { ...spec.opts, horizon: floor, ...(spec.theme ? { theme: spec.theme } : {}) }); b.def.interior = true; b.def.descent = true;
  const at = (x, y) => (x < 0 || x >= W || y < 0 || y >= H ? TILE.SOLID : b.def.tiles[y * W + x]), air = (x, y) => at(x, y) === TILE.EMPTY;
  b.floor(0, W, floor).ceil(0, W, 2);
  const rock = layCavern(b, r, { T, floor }); if (!rock) return bad('no way to lay the sections');
  b.def.sections = rock.marks.map(m => m.kind + ' ' + m.top + '-' + m.bottom);          // (for the tools and for tuning)
  for (const x of [0, W - 1]) for (let y = T - 3; y < T; y++) b.put(x, y, TILE.EMPTY);          // (the doorways at the top)
  // the doors: in at the top left, out at the foot, on the side away from the last way down
  const topDoor = spec.doorL ? { x: 4, gy: T } : null, bottomSpec = spec.doorB || spec.doorR || null, lastGap = rock.gaps[rock.gaps.length - 1], doorLeft = lastGap.x0 > W / 2;
  const bottom = bottomSpec ? { x: doorLeft ? 4 : W - 5, gy: floor } : null;
  if (bottom) for (let x = bottom.x - 3; x <= bottom.x + 3; x++) for (let y = floor - 4; y < floor; y++) if (x > 0 && x < W - 1) b.put(x, y, TILE.EMPTY);
  // the pools: one-tile hollows in flat stretches of rock, nowhere a door or a way through
  const pools = [], nearDoor = (x, y, m) => (topDoor && y === T && x < topDoor.x + m) || (bottom && y === floor && Math.abs(x - bottom.x) < m) || (y === floor && Math.abs(x - (W >> 1)) < 3);
  if (spec.water) {
    const flats = [];
    for (let y = T + 5; y <= floor; y++) for (let x = 3; x < W - 9; x++) {
      const fits = Array.from({ length: 6 }, (_, i) => x + i).every(c => at(c, y) === TILE.SOLID && [1, 2, 3].every(k => air(c, y - k)) && !nearDoor(c, y, 8) && (y + 1 >= H || at(c, y + 1) === TILE.SOLID || [2, 3, 4].every(k => air(c, y + k)))) && !rock.gaps.some(g => Math.abs(g.y - y) <= 2 && x + 6 > g.x0 - 2 && x < g.x1 + 2);
      if (fits) flats.push({ x, y });
    }
    for (const f of r.shuffle(flats)) {
      if (pools.length >= spec.water.pools) break;
      if (pools.some(p => Math.abs(p.row - f.y) < 7)) continue;
      const px = f.x + 1, pw = 4, y = f.y;
      for (let x = px - 1; x <= px + pw; x++) { if (y + 1 < H) b.put(x, y + 1, TILE.SOLID); b.put(x, y, x >= px && x < px + pw ? TILE.EMPTY : TILE.SOLID); }
      pools.push({ x0: px * 16, x1: (px + pw) * 16, y: y * 16, yb: (y + 1) * 16, row: y });
    }
    if (pools.length) b.def.pools = pools.map(({ row, ...p }) => p);
  }
  if (topDoor) { b.door(topDoor.x, topDoor.gy, spec.doorL.to, 3, 12, spec.doorL.kind || 'crypt'); patchDoor(b, spec.doorL); }
  if (bottom) { b.door(bottom.x, bottom.gy, bottomSpec.to, 3, 12, bottomSpec.kind || 'crypt'); patchDoor(b, bottomSpec); if (bottomSpec.lock) b.d('sigils', bottom.x, bottom.gy, { flags: bottomSpec.lock }); }
  const sign = bottom && bottomSpec.label ? { tx: bottom.x + (doorLeft ? 4 : -4), gy: floor } : null;
  const meta = { abilities: [...new Set([...(spec.abilities || []), ...(hasDJ(spec) ? ['djump'] : [])])], back: BACK[spec.zone], must: [], items: [], entry: { L: topDoor ? null : { tx: 1, gy: T }, R: null } };
  meta.start = topDoor ? { tx: topDoor.x, gy: topDoor.gy } : { tx: 1, gy: T };
  const down = bottom ? { tx: bottom.x, gy: bottom.gy } : { tx: W >> 1, gy: floor };
  meta.must.push({ ...down, name: 'the way out below' }); if (sign) meta.must.push({ ...sign, name: 'sign' });
  b.def.meta = meta; b.def.entries = { L: meta.entry.L, R: null };
  // proof: no single leap too far (set a shelf in the way of one that is), then the way down and the way back
  let fall = deepestFall(b.def, meta.abilities, MAX_FALL);
  for (let mend = 0; fall.rows > MAX_FALL && mend < 16; mend++) {
    // fly the very leap again, and set a shelf somewhere on its way down that really does stop it
    const path = [], from = fall.from[1], tried = new Set(); let stopped = false; simulate(roomOf(b.def), { ...fall.o, trace: path });
    for (let i = 1; i < path.length && !stopped; i++) {
      const [px, py] = path[i], x = Math.floor(px / 16), y = Math.ceil(py / 16);
      if (py <= path[i - 1][1] || y < from + 5 || y > from + MAX_FALL - 1 || tried.has(x + ',' + y)) continue; tried.add(x + ',' + y);
      for (const [l, rt] of [[2, 2], [3, 1], [1, 3], [1, 1]]) {
        const undo = rock.shelf(x - l, x + rt, y); if (!undo) continue;
        const q = simulate(roomOf(b.def), fall.o); if (q && Math.round(q.y / 16) - from <= MAX_FALL) { stopped = true; break; }
        undo();
      }
    }
    if (!stopped) break;
    fall = deepestFall(b.def, meta.abilities, MAX_FALL);
  }
  if (fall.rows > MAX_FALL) return bad('a single leap drops ' + fall.rows + ' tiles');
  // ...and nowhere he can get to and not get out of (a pocket under a hanging stub of rock, say): take away the shaping rock round such a place - never a floor - and if that does not free it, try another shape
  const ways = [meta.start, down], traps = findTraps(b.def, ways, meta.abilities);
  if (traps.length) {
    const inPool = (x, y) => pools.some(p => (y === p.row || y === p.row + 1) && x >= p.x0 / 16 - 1 && x <= p.x1 / 16);
    for (const s of traps) for (let y = s.ty - 7; y < s.ty; y++) for (let x = Math.max(0, s.x0 - 3); x <= Math.min(W - 1, s.x1 + 3); x++) if (rock.loose.has(y * W + x) && !inPool(x, y)) b.put(x, y, TILE.EMPTY);
    if (findTraps(b.def, ways, meta.abilities).length) return bad('a place with no way out');
    if (deepestFall(b.def, meta.abilities, MAX_FALL).rows > MAX_FALL) return bad('freeing a trap opened too long a drop');
  }
  const v = validateRoom(b.def); if (!v.ok) return { ok: false, errs: v.errs, def: b.def };
  const back = validateRoom({ ...b.def, meta: { ...meta, entry: {}, start: down, must: [{ ...meta.start, name: 'the way back up' }] } }); if (!back.ok) return { ok: false, errs: back.errs, def: b.def };
  if (sign) b.tablet(sign.tx, sign.gy, signText(bottomSpec), 'sign_' + id + '_0', bottomSpec.tag);
  for (const t of (spec.mods || []).filter(m => m.t === 'tablet')) { const tx = topDoor ? 8 : 5; b.tablet(tx, T, t.text, t.id); meta.must.push({ tx, gy: T, name: 'tablet' }); }
  // the haunts: spread over everything below the way in
  const wet = (x, y, m) => pools.some(p => p.row === y && x >= p.x0 / 16 - m && x < p.x1 / 16 + m);
  const spots = [];
  for (let y = T + 4; y <= floor; y++) for (let x = 2; x < W - 2; x++) if ([-1, 0, 1].every(i => at(x + i, y) === TILE.SOLID && [1, 2, 3].every(k => air(x + i, y - k))) && !wet(x, y, 2) && !nearDoor(x, y, 8)) spots.push({ x, y });
  const used = [], take = () => { for (let t = 0; t < 120 && spots.length; t++) { const s = r.pick(spots); if (used.some(u => Math.abs(u.y - s.y) < 4 && Math.abs(u.x - s.x) < 7)) continue; used.push(s); return s; } return null; };
  for (const p of r.shuffle(rock.prizes.slice()).slice(0, 3)) {          // something down the side of the split way that does not lead on
    const s = spots.find(q => q.y === p.y && Math.abs(q.x - p.x) <= 3); if (!s || used.some(u => u.y === s.y && Math.abs(u.x - s.x) < 7)) continue;
    used.push(s); if (!b.def.spawns.some(q => q.type === 'statue')) b.e('statue', s.x, s.y, { drop: r.pick(['potion', 'heart', 'mana', 'coin']) }); else b.e('barrel', s.x, s.y, { drop: 'coin' }); b.candle(s.x + (s.x < W / 2 ? 2 : -2), s.y);
  }
  for (const [type, count] of spec.foes || []) for (let i = 0; i < count; i++) { const s = take(); if (!s) break; b.e(type, s.x, FLYERS.has(type) ? s.y - 2 : s.y); }
  for (let i = 0, m = spec.barrels ? r.i(spec.barrels[0], spec.barrels[1]) : 0; i < m; i++) { const s = take(); if (s) b.e('barrel', s.x, s.y, { drop: 'coin' }); }
  // light and furniture
  for (let y = T - 3, k = 0; y < floor - 2; y += 6, k++) for (const x of [k % 2 ? 3 : 14, k % 2 ? W - 16 : W - 4]) if (air(x, y) && air(x, y - 1)) b.torches([x], y);
  if (bottom) b.d('brazier', bottom.x + (doorLeft ? 8 : -8), floor);
  for (const p of pools) { const fx = ((p.x0 + p.x1) >> 5); let ty = p.row - 2; while (ty > 1 && at(fx, ty) !== TILE.SOLID) ty--; if (p.row - ty >= 3) b.d('waterfall', fx, p.row + 1, { top: (ty + 1) * 16, w: 14 }); }
  for (const m of rock.marks) if (m.kind === 'cavern' || m.kind === 'terrace') for (let n = 0, t = 0; n < 2 && t < 30; t++) {          // long thin falls through the open chambers, from whatever hangs over them
    const x = r.i(4, W - 5); let y0 = m.top + 1; while (y0 < m.bottom && !air(x, y0)) y0++; let y1 = y0; while (y1 < floor && air(x, y1)) y1++;
    if (y1 - y0 >= 6 && !wet(x, y1, 1)) { b.d('waterfall', x, y1, { top: y0 * 16, w: 12 + r.i(0, 8) }); n++; }
  }
  for (const s of spots) if (r.chance(0.025)) b.d('img', s.x, s.y, { img: r.pick(['swamp_props', 'cemetery_stone-1', 'cemetery_stone-2', 'cemetery_stone-3', 'dg_urn_1', 'dg_urn_2']), back: true });
  for (const s of spots) if (r.chance(0.04)) b.d('img', s.x, s.y, { img: r.pick(['gy_lily', 'gy_posy']) });
  if (spec.sideDoor && !shaftDoor(b, spec.sideDoor, meta, down, rock.rows)) return bad('no place for the side door');
  // THE KEEPER'S DOOR (spec.stallDoor): on the right-hand side of the road, with its sign and a brazier
  if (spec.stallDoor) {
    if (!shaftDoor(b, { ...spec.stallDoor, apart: true, right: true, only: true }, meta, down, rock.rows)) return bad('no place for the stall door');
    const d = b.def.doors.find(q => q.room === spec.stallDoor.to), free = x => at(x, d.gy) === TILE.SOLID && air(x, d.gy - 1) && air(x, d.gy - 2) && !b.def.spawns.some(s => Math.abs(s.x - x) < 2 && Math.abs(s.y - d.gy) < 2);
    const sx = [-3, -2, 3, 2].map(k => d.x + k).find(free); if (sx !== undefined) b.tablet(sx, d.gy, 'THE KEEPER - SOMETHING IN THE DARK SELLS WHAT THE DEAD NO LONGER NEED.', 'sign_' + id + '_stall', spec.stallDoor.to);          // (the words: [sign shr] in dialogue.txt)
    const cx = [3, 4, -4, -5].map(k => d.x + k).find(x => x !== sx && free(x)); if (cx !== undefined) b.d('brazier', cx, d.gy);          // (three tiles off, or it counts as hiding the door.  Not a candelabrum: the swamp keeps none)
  }
  const sp = checkSpawns(b.def); if (sp.length) return { ok: false, errs: sp, def: b.def };
  return { ok: true, def: b.def };
}

// ------------------------------------------------------------------------------------------------ THE BLACK WATER: a bank at each end and a raft between (ferry.js)
// The ride IS the way across, so what is proved is the two banks, with the river filled in as though the raft were under him all the way.  def.ferry: the raft's two moorings (the middle of its deck, in pixels), its deck,
// width and speed; and what comes for him, by how far along the ride it comes (0..1, from whichever bank he left).
function genRiver(id, spec, r) {
  const W = r.i(162, 168), H = 14, BASE = 12, J = 12, RAFT = 104;
  const b = new B(id, spec.name, spec.zone, W, H, { ...spec.opts, theme: spec.theme });
  b.floor(0, J, BASE).floor(W - J, W, BASE);
  const x0 = J * 16 + RAFT / 2 + 1, x1 = (W - J) * 16 - RAFT / 2 - 1;
  const boarders = [[0.07, 'bats'], [0.13, 'spider'], [0.23, 'thing'], [0.29, 'bats'], [0.34, 'spider'], [0.4, 'ghost'], [0.45, 'thing'], [0.51, 'bats'], [0.57, 'spider'], [0.62, 'spider'], [0.68, 'ghost'], [0.73, 'thing'], [0.79, 'bats'], [0.84, 'spider']].map(([at, kind]) => ({ at, kind }));
  b.def.ferry = { x0, x1, y: BASE * 16, w: RAFT, speed: 0.56, boarders };
  b.def.rivers = [{ x0: J * 16, x1: (W - J) * 16, y: BASE * 16 + 9, vx: -0.35 }];
  for (let x = 20; x < W - 20; x += r.i(9, 15)) b.d('img', x, BASE + 1, { img: 'swamp_trees', back: true, sink: 3, scale: 0.42 + 0.3 * r.f() });          // (drowned trees standing out of the water behind)
  const g = new Array(W).fill(BASE), flat = []; for (let x = 3; x < J - 3; x++) flat.push(x, W - 1 - x);
  decorate(b, W, spec, r, g, 0, flat);
  const meta = { abilities: [...(spec.abilities || [])], back: BACK[spec.zone], entry: { L: { tx: 1, gy: BASE }, R: { tx: W - 2, gy: BASE } }, start: { tx: 3, gy: BASE }, must: [], items: [] };
  b.def.meta = meta; b.def.entries = { L: meta.entry.L, R: meta.entry.R };
  const rafted = Uint8Array.from(b.def.tiles); for (let x = J; x < W - J; x++) rafted[BASE * W + x] = TILE.SOLID;
  const v = validateRoom({ ...b.def, tiles: rafted }); if (!v.ok) return { ok: false, errs: v.errs, def: b.def };
  return { ok: true, def: b.def };
}

// ------------------------------------------------------------------------------------------------ WAYSTONE CHAMBER (the teleport room that opens every zone)
// A calm, enemy-free room in the zone's own look (open sky in the outdoor zones) with the waystone in the middle.  Walking up to it attunes it; UP opens the travel map.
function genTeleport(id, spec, r) {
  const W = r.i(...(spec.w || [26, 32])), H = 14, BASE = 12, outdoor = !!spec.outdoor, cx = W >> 1;
  const b = new B(id, spec.name, spec.zone, W, H, { ...spec.opts, music: 'save', theme: spec.theme });
  b.floor(0, W, BASE); if (!outdoor) b.ceil(0, W, 2);
  b.e('waystone', cx, BASE, { id: 'tp_' + id }); if (ZONES[spec.zone].theme !== 'ice') b.d('brazier', cx - 7, BASE).d('brazier', cx + 7, BASE);          // (no fires in the wilderness of the Frozen Caverns: ghostly wisps light it)
  if (spec.deadLeft) b.rect(0, 2, 2, BASE - 2);          // (a chamber with one way in: stone at its other end)
  if (spec.deadRight) b.rect(W - 2, 2, 2, BASE - 2);
  if (spec.find) b.e('chest', W - 5, BASE, { contents: spec.find.kind, id: spec.find.id });          // (a chest past the stone: the reward for the way here)
  const meta = { abilities: [...(spec.abilities || [])], back: BACK[spec.zone], entry: { L: spec.doorL || spec.deadLeft ? null : { tx: 1, gy: BASE }, R: spec.deadRight ? null : { tx: spec.exitGate ? W - 4 : W - 2, gy: BASE } }, must: [{ tx: cx, gy: BASE, name: 'waystone' }], items: [], start: { tx: 3, gy: BASE } };
  if (spec.exitGate) b.rect(W - 1, BASE - 3, 1, 3, GATE[spec.exitGate]);                                                              // (a wall across the way on - ice, that only fire melts - at the far end)
  if (spec.doorL) { b.door(4, BASE, spec.doorL.to, 3, BASE, spec.doorL.kind || 'crypt'); patchDoor(b, spec.doorL); }                   // (a branch's first room is entered by a door from the crossroads)
  b.def.meta = meta; b.def.entries = { L: meta.entry.L, R: meta.entry.R };
  const g = new Array(W).fill(BASE), flatCols = []; for (let x = 3; x < W - 3; x++) if (Math.abs(x - cx) > 6 && !(spec.find && Math.abs(x - (W - 5)) < 3)) flatCols.push(x);
  if (spec.boneWalls) { b.def.boneWalls = true; b.def.interior = true; for (const x of [4, W - 5]) b.d('img', x, BASE, { img: 'dg_urn_' + r.i(1, 3), back: true }); }          // (off the Ossuary: walls of bone, and none of the hall's furnishings)
  else decorate(b, W, spec, r, g, outdoor ? 0 : 2, flatCols);
  const v = validateRoom(b.def); if (!v.ok) return { ok: false, errs: v.errs, def: b.def };
  const sp = checkSpawns(b.def); if (sp.length) return { ok: false, errs: sp, def: b.def };
  return { ok: true, def: b.def };
}

// ------------------------------------------------------------------------------------------------ INTERIOR (a house, a hut, a crypt: one calm room behind a door)
// People stand about or amble slowly; each gives you something for listening (UP).  A few barrels, a thing on the floor, and the room is furnished from the same props the castle uses.
function genInterior(id, spec, r) {
  const W = r.i(spec.w ? spec.w[0] : 22, spec.w ? spec.w[1] : 28), H = 14, look = spec.look || 'cottage';
  const b = new B(id, spec.name, spec.zone, W, H, { theme: spec.theme || 'hall', ambient: spec.ambient === undefined ? 0.4 : spec.ambient, tint: spec.tint || [0.14, 0.06, 0.01], vig: 0.6, horizon: 12, weather: spec.weather || null, indoor: true, fog: spec.fog || 0 });
  const nook = look === 'nook', bare = nook || !!spec.puzzle;          // (bare: no wall torches, barred windows or loose candelabras - the Nook is lit by its fire, and in a puzzle room the only candelabras are the puzzle's)
  b.floor(0, W, 12).ceil(0, W, 2).door(3, 12, spec.parent, 0, 12, 'wood'); if (!bare) b.torches([7, W - 5], 6); if (look === 'cottage' || nook) b.def.house = true;          // (a cottage - and the Book Nook - has wooden walls: see drawHouse in world.js)
  // A SECRET FLOOR (spec.trapdoor): three tiles of the floor are CRACKED (TILE.FLOOR): the Alembic Strike breaks them, for good.  A hero who drops into the hole falls out of the bottom of the room and lands in the room named
  // (Game.checkExits reads def.dropTo).
  const trap = spec.trapdoor ? Math.floor(W * 0.62) : -99;
  if (spec.trapdoor) {
    b.rect(trap, 12, 3, 2, TILE.FLOOR);
    b.def.dropTo = { room: spec.trapdoor.room, tx: spec.trapdoor.tx, gy: spec.trapdoor.gy, needs: 'alembic' };
  }
  const slots = r.shuffle(Array.from({ length: Math.floor((W - 13) / 3) + 1 }, (_, i) => 8 + i * 3).filter(x => Math.abs(x - (trap + 1)) > 2)), take = () => slots.pop();
  const furnish = {
    cottage: [['bookcase', null, true], ['bookcase', null, true], ['img', 'town_crates'], ['img', 'dg_crates'], ['img', 'dg_urn_' + r.i(1, 3)], ['img', 'dg_urn_' + r.i(1, 3)]],
    hut: [['img', 'dg_crates'], ['img', 'town_crates'], ['img', 'dg_urn_' + r.i(1, 3)], ['img', 'dg_urn_' + r.i(1, 3)]],
    crypt: [['img', 'dg_urn_' + r.i(1, 3)], ['column', null, true], ['img', 'dg_urn_' + r.i(1, 3)], ['column', null, true], ['img', 'dg_crates']],
    study: [['bookcase', null, true], ['bookcase', null, true], ['bookcase', null, true], ['column', null, true], ['img', 'dg_urn_' + r.i(1, 3)]],
    vault: [['column', null, true], ['img', 'dg_urn_' + r.i(1, 3)], ['img', 'dg_crates'], ['column', null, true], ['img', 'dg_urn_' + r.i(1, 3)], ['img', 'dg_crates']],
    archive: [['bookcase', null, true], ['bookcase', null, true], ['bookcase', null, true], ['column', null, true], ['img', 'dg_urn_2']],          // (no random numbers in a new entry: every interior draws all of this table's)
  }[look] || [];
  for (const [t, img, back, scale] of furnish) { const x = take(); if (x === undefined) break; if (t === 'img') b.d('img', x, 12, { img, back: !!back, ...(scale ? { scale } : {}) }); else b.d(t, x, 12, { back: !!back }); }
  for (const x of [Math.floor(W * 0.35), Math.floor(W * 0.7)]) if (r.chance(0.8) && look !== 'cottage' && !bare) b.d('barwin', x, 8, { back: true });          // (a cottage's windows are part of its wooden wall)
  if (!bare) for (let i = 0; i < 3; i++) b.candle(8, 12);                                            // (set properly by arrangeCandelabras: beside the door and about the room)
  if (nook) {          // THE BOOK NOOK: shelves, a rug, an armchair drawn up to a fire, a cat asleep on the rug, a table with a candle - and, by the far shelf, a lever
    b.def.music = 'save';
    b.d('rug', 12, 12, { w: 128 }).d('bookcase', 6, 12, { back: true }).d('bookcase', 8, 12, { back: true }).d('hearth', 13.5, 12).d('armchair', 10, 12).d('cat', 11.5, 12).d('table', 17, 12, { tome: true }).d('bookcase', 21.25, 12, { back: true });
    b.e('lever', 19, 12, { id: spec.lever });
    b.e('tablet', 16, 12, { id: 'tabgreatwork', narr: true, text: 'A book lies open on the table, much thumbed. The Great Work, it says, has four colours, and their order may never be changed. ~ First Nigredo, the black of decomposition. Then Albedo, the white of purification. Then Citrinitas, the golden yellow of awakening. Last of all Rubedo, the red of integration.' });          // (the book open on the table: the order of the four colours - see colorstones.js; the words: [tablet tabgreatwork] in dialogue.txt)
  }
  const PZ = spec.puzzle ? PUZZLE_ROOMS[spec.puzzle.look || 'candelabra'] : null;
  if (PZ) {          // A PUZZLE ROOM: the levers on the floor, what they light, the chest at the far end - and the dressing that goes with it (and tells what is wanted)
    const pz = { id, ...makePuzzle(spec.puzzle, r) };
    if (pz.look === 'candelabra') b.d('cog', 5, 5, { r: 24, n: 10, spin: 0.008, a: 0.45 }).d('cog', 19, 4, { r: 34, n: 13, spin: -0.006, a: 0.4 }).d('cog', 22, 7.5, { r: 18, n: 8, spin: 0.012, a: 0.4 });          // (the works turning behind)
    if (pz.look === 'altar') { const mid = (PZ.at[0] + PZ.at[PZ.at.length - 1]) / 2; b.d('altarledge', mid, 12, { w: 184, marks: PZ.at.filter((_, i) => (pz.goal >> i) & 1).map(x => (x - mid) * 16) }); }          // (soot on the wall where a candle should burn)
    if (pz.look === 'vent') b.d('bog', 11.5, 12, { w: 192 });
    if (pz.look === 'lens') b.e('pzdress', 13, 12, { kind: 'beam', pz, src: 6, g1: PZ.at[0], g2: PZ.at[1], node: 18 }).d('crystals', 2, 12, { n: 3 }).d('crystals', 23, 12, { n: 4 });
    PZ.at.forEach((x, i) => b.e('pzcandle', x, 12, { i, pz })); PZ.levers.forEach((x, i) => b.e('pzlever', x, 12, { i, pz }));
    b.e('chest', PZ.chest, 12, { contents: spec.puzzle.chest.kind, id: spec.puzzle.chest.id, lock: 'pzs_' + id });
    if (pz.look === 'vent') b.e('pzdress', 19, 12, { kind: 'carving', pz, chest: PZ.chest, at: PZ.at });          // (the wall carving behind the vents; after the chest, for the sludge is drawn over it)
  }
  const used = [];
  const spot = () => { for (let k = 0; k < 40; k++) { const x = r.i(7, W - 4); if (used.every(u => Math.abs(u - x) >= 3)) { used.push(x); return x; } } return null; };
  if (spec.chest) { const x = Math.floor(W * 0.6); used.push(x); b.e('chest', x, 12, { contents: spec.chest.kind, id: spec.chest.id }); }          // (a vault: the treasure behind the locked door)
  if (spec.tablet) { const x = Math.floor(W * 0.35); used.push(x); b.tablet(x, 12, spec.tablet.text, spec.tablet.id); }
  if (spec.reserve) used.push(Math.floor(W * spec.reserve));          // (a place left bare: a stone stood there once, and every later draw of the room keeps its way)
  if (spec.page) { const x = Math.floor(W * 0.6); used.push(x); b.e('upgrade', x, 12, { kind: 'page', n: spec.page, id: 'page' + spec.page, secret: true }); }          // (a page of the story on a stone, waiting)
  if (spec.item) { const x = Math.floor(W * 0.6); used.push(x); b.e('upgrade', x, 12, { kind: spec.item.kind, id: spec.item.id, secret: true }); }
  if (spec.empty) { /* (nobody lives here now: no people, no barrels, nothing on the floor) */ }
  else if (spec.npc) { const x = Math.floor(W * 0.55); used.push(x); b.e('villager', x, 12, { kind: spec.npc.kind, calm: true, stand: true, title: spec.npc.title, text: spec.npc.text, gifts: spec.npc.gifts, again: spec.npc.again, ...(spec.npc.sells ? { sells: offerOf(spec.npc.sells.item, spec.npc.sells) } : {}) }); }
  else {
    const n = r.i(spec.npcs ? spec.npcs[0] : 1, spec.npcs ? spec.npcs[1] : 2), kinds = r.shuffle(['woman', 'bearded', 'hatman', 'oldman']), shops = r.shuffle(Array.from({ length: n }, (_, i) => i)).slice(0, spec.sellers === undefined ? (r.chance(0.55) ? 1 : 0) : spec.sellers);       // some of them sell
    for (let i = 0; i < n; i++) { const x = spot(); if (x !== null) b.e('villager', x, 12, { kind: kinds[i % 4], calm: true, stand: r.chance(0.4), ...(shops.includes(i) ? { sells: offerOf(r.wpick(ITEM_ORDER.map(k => [k, ITEMS[k].weight + 1]))) } : {}) }); }
  }
  for (let i = 0, n = spec.empty ? 0 : r.i(1, 2); i < n; i++) { const x = spot(); if (x !== null) b.e('barrel', x, 12, { drop: r.pick(['coin', 'coin', 'heart', 'mana', 'heart']) }); }
  if (!spec.empty && r.chance(0.5)) { const x = spot(); if (x !== null) { const item = r.wpick(ITEM_ORDER.map(k => [k, ITEMS[k].weight])); b.e('itemspawn', x, 12, { item, qty: ITEMS[item].pack, id: 'ip_' + id + '_' + x }); } }
  b.def.meta = { abilities: [], entry: {}, start: { tx: 3, gy: 12 }, must: [...(spec.page || spec.item ? [{ tx: Math.floor(W * 0.6), gy: 12, name: spec.page ? 'page' : 'item' }] : []), ...(spec.lever ? [{ tx: 19, gy: 12, name: 'lever' }] : []), ...(PZ ? [...PZ.levers, PZ.chest].map(x => ({ tx: x, gy: 12, name: 'puzzle' })) : [])], items: [] }; b.def.entries = {};
  const v = validateRoom(b.def); if (!v.ok) return { ok: false, errs: v.errs, def: b.def };
  const sp = checkSpawns(b.def); if (sp.length) return { ok: false, errs: sp, def: b.def };
  return { ok: true, def: b.def };
}

// what stands where in each kind of puzzle room (tile columns): the lights, the levers, the chest
const PUZZLE_ROOMS = { beacon: { at: [7, 10, 13, 16], levers: [7, 10, 13, 16], chest: 21 }, candelabra: { at: [8, 12, 16], levers: [8, 12, 16], chest: 20 }, altar: { at: [8, 11, 14, 17], levers: [8, 12, 16], chest: 20 }, vent: { at: [7, 10, 13, 16], levers: [7, 10, 13, 16], chest: 21 }, lens: { at: [9, 13, 13], levers: [8, 11, 16], chest: 21 } };

// ------------------------------------------------------------------------------------------------ DISCO (a joke room: enter by the door at one end, the Magic Shoes wait at the other)
function genDisco(id, spec, r) {
  const W = r.i(spec.w[0], spec.w[1]), H = 14, BASE = 12;
  const b = new B(id, spec.name, spec.zone, W, H, { theme: 'hall', ambient: 0.2, tint: [0.05, 0.0, 0.09], vig: 0.7, horizon: 12, indoor: false, music: 'disco' });
  b.def.disco = true;
  b.floor(0, W, BASE).ceil(0, W, 2).door(3, BASE, spec.parent, 0, BASE, 'wood');
  b.e('upgrade', W - 6, BASE, { kind: 'shoes', id: 'got_shoes' });
  b.def.meta = { abilities: [], entry: {}, start: { tx: 3, gy: BASE }, must: [{ tx: W - 6, gy: BASE, name: 'shoes' }], items: [] }; b.def.entries = {};
  const v = validateRoom(b.def); if (!v.ok) return { ok: false, errs: v.errs, def: b.def };
  return { ok: true, def: b.def };
}

// ------------------------------------------------------------------------------------------------ GEARS (the gear room: a great pit crossed on moving brass platforms)
// Five brass slabs, each five tiles wide, glide over a pit lined with spikes: the 1st, 3rd and 5th shuttle sideways, the 2nd and 4th rise and fall (see movers.js).  Each runs on a visible
// rail, eases to a near stop at each end, and carries whoever stands on it.  Hop from slab to slab.
// The validator cannot follow moving platforms, so it is shown frozen snapshots: every slab at one end of its track, at the other, alternating, and at the middle.  Those cover every
// adjacent pair of slabs at its two extremes (the widest gap, the biggest climb), so the room is only accepted if the far side can be reached in all of them - whenever you jump, the
// platforms are somewhere between those extremes, never worse.
function genGears(id, spec, r) {
  const W = r.i(spec.w[0], spec.w[1]), H = 22, BASE = 18, PADL = 13, PADR = 14, pitW = W - PADL - PADR, n = 5, SW = 4, EDGE = 4.5, gap = (pitW - 2 * EDGE) / (n - 1), AMP = 2.2;          // (the slabs are far apart: the hero arrives with the double jump AND the dash)
  const b = new B(id, spec.name, spec.zone, W, H, { ...spec.opts, theme: spec.theme, horizon: BASE });
  b.floor(0, PADL, BASE).floor(W - PADR, W, BASE).ceil(0, W, 2);
  for (let x = PADL; x < W - PADR; x++) b.put(x, H - 1, TILE.SPIKE);
  const movers = [], rowH = [BASE - 1, BASE - r.i(2, 3), BASE - 1];          // (the sideways slabs' rows)
  for (let i = 0; i < n; i++) {
    const c = PADL + EDGE + i * gap, ph = r.f(), period = 250 + r.i(0, 50);
    if (i % 2 === 0) { const row = rowH[i >> 1]; movers.push({ x0: Math.round((c - AMP) * 16), y0: row * 16, x1: Math.round((c + AMP) * 16), y1: row * 16, w: SW * 16, period, ph, style: 'brass', ...(i === 2 ? { vent: true } : {}) }); }
    else movers.push({ x0: Math.round(c * 16), y0: (BASE - 1) * 16, x1: Math.round(c * 16), y1: Math.round((BASE - 3.5) * 16), w: SW * 16, period: period - 30, ph, style: 'brass', ...(i === 3 ? { crumble: true } : {}) });
  }
  b.def.movers = movers;
  for (const x of [6, W - 7]) b.d('brazier', x, BASE);
  b.e('skeleton', 8, BASE).e('zealot', W - 10, BASE).e('sorcerer', W - 6, BASE);
  for (const i of [1, 2, 3]) b.e('fireskull', Math.round(PADL + EDGE + i * gap) + (i === 2 ? 0 : i === 1 ? -2 : 2), BASE - r.i(8, 9));
  b.candle(4, BASE); b.candle(W - 5, BASE);
  const meta = { abilities: [...(spec.abilities || [])], back: spec.bridge ? ['djump'] : BACK[spec.zone], entry: { L: { tx: 1, gy: BASE }, R: { tx: W - 2, gy: BASE } }, must: [], items: [], start: { tx: 4, gy: BASE } };
  b.def.meta = meta; b.def.entries = { L: meta.entry.L, R: meta.entry.R };
  const v = validateMoving(b.def, movers, true); if (!v.ok) return { ok: false, errs: v.errs, def: b.def };          // (the room's own snapshots also include every slab at the middle of its track)
  const sp = checkSpawns(b.def); if (sp.length) return { ok: false, errs: sp, def: b.def };
  return { ok: true, def: b.def };
}

// ------------------------------------------------------------------------------------------------ THE FROZEN WELL
// Where the hero lands when the floor of the Rimewyrm's arena gives way: a deep shaft of ice with waterfalls pouring down its walls, and at the bottom a cave with a stream running over its floor, the wyrm's treasure
// in chests (the Key of Antimony, a hoard of gold, and one gem of each blade), and a passage out to the right, to a chamber with a waystone ('tic').
function genWell(id, spec, r) {
  const W = 30, H = 46, BASE = H - 3, b = new B(id, spec.name, spec.zone, W, H, { ...spec.opts, theme: spec.theme, horizon: BASE, interior: true });
  b.floor(0, W, BASE).ceil(0, W, 2); b.rect(0, 2, 8, 29).rect(W - 8, 2, 8, 29);          // the shaft runs down between two masses of rock (columns 8..21), into a cave that spans the whole width
  b.put(6, BASE - 1, TILE.SOLID); b.put(W - 7, BASE - 1, TILE.SOLID);                     // (stone sills hold the stream in)
  b.def.currents = [{ x0: 7 * 16, x1: (W - 7) * 16, y: BASE * 16, vx: 0.42 }];
  b.d('waterfall', 9, BASE, { top: -80, w: 20 }).d('waterfall', 20, BASE, { top: -80, w: 20 });
  for (const x of [10, 14, 18]) b.d('icicles', x, 2, { n: 3 }); for (const x of [4, 12, 17, 25]) b.d('crystals', x, BASE, { n: r.i(2, 4) });
  const chests = [[4, 'frostkey'], [8, 'hoard'], [11, 'e_ice'], [19, 'vas_torch'], [22, 'e_sun']]; for (const [x, c] of chests) b.e('chest', x, BASE, { contents: c, id: 'well_' + c });
  b.rect(W - 2, 31, 2, BASE - 34);          // (the way out: along the floor of the cave to the right - rock above it, down to a passage three tiles high)
  const out = { tx: W - 2, gy: BASE };
  b.def.meta = { abilities: [], entry: { R: out }, start: { tx: 15, gy: BASE }, must: [{ tx: 4, gy: BASE, name: 'chest' }, { tx: 22, gy: BASE, name: 'chest' }, { ...out, name: 'the way out' }], items: [] }; b.def.entries = { R: out };
  const v = validateRoom(b.def); if (!v.ok) return { ok: false, errs: v.errs, def: b.def };
  const sp = checkSpawns(b.def); if (sp.length) return { ok: false, errs: sp, def: b.def };
  return { ok: true, def: b.def };
}

// ------------------------------------------------------------------------------------------------ THE PIT OF DESPAIR (a short room after Baelphegaz)
function genDespair(id, spec, r) {
  const W = r.i(34, 38), H = 20, BASE = 12, P0 = 7, P1 = W - 8, n = 5, span = P1 - P0 + 1;          // (H: eight rows of nothing under the banks, so the pit looks deep: the darkness hides that it ends)
  const b = new B(id, spec.name, spec.zone, W, H, { ...spec.opts, theme: spec.theme });
  b.floor(0, P0, BASE).floor(P1 + 1, W, BASE);                                                         // two banks and, between them, a pit with nothing at the bottom of it (no spikes: it just goes on)
  for (let k = 0; k < n; k++) { const len = 3, cx = P0 + Math.round((k + 0.5) * span / n) - 1 + r.i(0, 1), row = BASE - (k % 2 ? 3 : 1) - r.i(0, 1); b.plat(Math.max(P0 + 1, Math.min(P1 - len, cx)), len, row); }
  b.d('brazier', 4, BASE).d('brazier', W - 5, BASE).d('voidpit', (P0 + P1 + 1) / 2 - 0.5, BASE, { w: span * 16 });
  for (const [x, y] of [[P0 + 4, 4], [P0 + Math.round(span / 2), 6], [P1 - 4, 4]]) b.e('bat', x + r.i(-1, 1), y + r.i(0, 1));          // (a few bats)
  const meta = { abilities: ['djump'], back: ['djump'], entry: { L: { tx: 1, gy: BASE }, R: { tx: W - 2, gy: BASE } }, must: [], items: [], start: { tx: 3, gy: BASE } };
  b.def.meta = meta; b.def.entries = { L: meta.entry.L, R: meta.entry.R };
  const g = new Array(W).fill(BASE), flatCols = []; for (let x = 0; x < W; x++) if (x >= P0 && x <= P1) g[x] = -1; else if (x >= 3 && x < W - 3 && Math.abs(x - 4) > 1 && Math.abs(x - (W - 5)) > 1 && (x < P0 - 1 || x > P1 + 1)) flatCols.push(x);
  decorate(b, W, spec, r, g, 0, flatCols);
  const v = validateRoom(b.def); if (!v.ok) return { ok: false, errs: v.errs, def: b.def };
  const sp = checkSpawns(b.def); if (sp.length) return { ok: false, errs: sp, def: b.def };
  return { ok: true, def: b.def };
}

// ------------------------------------------------------------------------------------------------ LETOSNIK ABYSS (the fall beneath the Pit of Despair)
// THE LITTLE LEDGES OF THE ABYSS: the ragged faces of the shaft leave steps a tile or so wide.  -> { x, y }: the left tile of a ledge two tiles wide that can be come down on from the fall (a one-tile step is
// widened by one to take a chest), or null.  "Can be come down on" is proved with the hero's own physics: fall from where he enters, steering harder or softer, with the double jump spent sooner, later or not at all.
function abyssLedge(b, W, TOP, CX) {
  const falls = () => { const room = roomOf(b.def), S = surfaces(room), n = new Map();
    for (const dir of [-1, 1]) for (const scale of [0.2, 0.35, 0.5, 0.65, 0.8, 1]) for (const dj of [undefined, 10, 20, 30, 40]) {
      const q = simulate(room, { x: CX * 16 + 8, y: 3 * 16, dir, scale, dj }); if (!q) continue; const ty = Math.round(q.y / 16);
      for (const tx of [Math.floor(q.x / 16), Math.floor((q.x - 6) / 16), Math.floor((q.x + 6) / 16)]) { const s = S.id[ty * W + tx]; if (s >= 0) { n.set(s, (n.get(s) || 0) + 1); break; } } }
    return { S, n }; };
  const open = (x, y) => [1, 2, 3].every(k => b.def.tiles[(y - k) * W + x] === TILE.EMPTY);
  const first = falls(), found = first.S.list.filter(s => s.ty >= 20 && s.ty <= TOP - 8 && (s.x1 < CX - 2 || s.x0 > CX + 2) && first.n.get(s.id) >= 3)
    .sort((p, q) => (q.x0 > CX) - (p.x0 > CX) || (q.x1 > q.x0) - (p.x1 > p.x0) || Math.abs(p.ty - 38) - Math.abs(q.ty - 38));          // (the right-hand wall if it will do, a step already wide enough, about half way down)
  for (const s of found) {
    const right = s.x0 > CX, wide = s.x1 > s.x0, x = right ? (wide ? s.x0 : s.x0 - 1) : (wide ? s.x1 - 1 : s.x0), before = Uint8Array.from(b.def.tiles);
    if (!open(x, s.ty) || !open(x + 1, s.ty)) continue;
    b.put(x, s.ty, TILE.SOLID); b.put(x + 1, s.ty, TILE.SOLID);
    const now = falls(), at = now.S.id[s.ty * W + x]; if (at >= 0 && now.n.get(at) >= 3) return { x, y: s.ty };
    b.def.tiles.set(before);
  }
  return null;
}
function genAbyss(id, spec, r) {
  const W = 34, H = 82, BASE = H - 3, TOP = 58, CX = 17;
  const b = new B(id, spec.name, spec.zone, W, H, { ...spec.opts, theme: spec.theme, horizon: BASE, interior: true });
  b.floor(0, W, BASE).ceil(0, W, 2);
  const ph = r.f() * 6;                                                                                // the shaft: two masses of rock with ragged faces (the middle of it, columns 12..21, is always open)
  for (let y = 2; y < TOP; y++) { const jl = Math.round(Math.sin(y * 0.37 + ph) * 1.2 + Math.sin(y * 0.11 + 1) * 1.5), jr = Math.round(Math.sin(y * 0.29 + 2 + ph) * 1.2 + Math.sin(y * 0.13) * 1.5); b.rect(0, y, 9 + jl, 1); b.rect(W - 9 + jr, y, 9 - jr, 1); }
  b.rect(0, TOP, 1, BASE - TOP).rect(W - 1, TOP, 1, BASE - TOP);                                       // the cave beneath the shaft spreads right across the room
  b.rect(W - 9, BASE - 5, 8, 5);                                                                       // the raised ground on the right, where the way out is
  b.plat(21, 3, BASE - 3);                                                                             // and a plank to get up to it
  b.rect(1, BASE - 5, 8, 5); b.plat(10, 3, BASE - 3);                                                  // the same on the LEFT, where the way into the Hoarfrost Plunge goes off
  for (let y = BASE - 8; y < BASE - 5; y++) b.put(0, y, TILE.EMPTY); b.def.spurExit = { tx: 1, gy: BASE - 5 };
  const DX = W - 5; b.door(DX, BASE - 5, spec.doorR.to, 3, 12, spec.doorR.kind || 'crypt'); patchDoor(b, spec.doorR);       // the way back up (to the start of the Pit of Despair), dry above the pool
  const chests = [10, 13, 16, 19]; chests.forEach((x, i) => b.e('chest', x, BASE, { contents: 'hoard', id: 'abyss_c' + (i + 1), secret: true }));
  const ledge = abyssLedge(b, W, TOP, CX); if (!ledge) return { ok: false, errs: ['no little ledge for the chest'], def: b.def };
  b.e('chest', ledge.x, ledge.y, { contents: 'page4', id: 'abyss_page', secret: true, dx: 8 });          // PAGE 4, in a chest on a little ledge of the wall: only the fall brings him to it (dx: it stands across the ledge's two tiles)
  b.d('waterfall', 12, BASE, { top: -80, w: 18 }).d('waterfall', 21, BASE, { top: -80, w: 18 }).d('waterfall', 4, BASE - 5, { top: TOP * 16, w: 16 }).d('waterfall', 26, BASE - 5, { top: TOP * 16, w: 16 });
  b.d('torch', 6, BASE - 9).d('torch', 25, BASE - 9);
  b.def.rivers = [{ x0: 16, x1: (W - 1) * 16, y: (BASE - 3) * 16, vx: 0.25 }];                        // the pool: three tiles deep
  const out = { tx: 1, gy: BASE - 5 };
  b.def.meta = { abilities: ['djump'], entry: {}, start: { tx: CX, gy: BASE }, must: [...chests.map(x => ({ tx: x, gy: BASE, name: 'chest' })), { tx: DX, gy: BASE - 5, name: 'door' }, { ...out, name: 'the way out to the left' }], items: [] }; b.def.entries = {};
  const v = validateRoom(b.def); if (!v.ok) return { ok: false, errs: v.errs, def: b.def };
  const back = validateRoom({ ...b.def, meta: { ...b.def.meta, start: out, must: [{ tx: DX, gy: BASE - 5, name: 'the door from the left shelf' }] } }); if (!back.ok) return { ok: false, errs: back.errs, def: b.def };
  const sp = checkSpawns(b.def); if (sp.length) return { ok: false, errs: sp, def: b.def };
  return { ok: true, def: b.def };
}

// ------------------------------------------------------------------------------------------------ THE HOARFROST PLUNGE (from the foot of Letosnik Abyss down to the top of the Icefall)
// Two screens wide and three deep.  The Abyss's water comes in with him at the top right and falls ledge by ledge - brown cave rock that turns to ice as it goes down (def.iceFrom: world.js) - into pools that chill, in a gallery at
// the foot.  There a portcullis stands before the door to the Icefall, its lever on the Icefall's side: the Abyss is reached early, with the double jump and no more, so from above the way is shut until somebody has come to it from
// below.  So the whole of it must be climbable back with the double jump alone, from anywhere in it: proved with the gate shut, and no single fall longer than the Lower Road's.
const PLUNGE = { w: 48, h: 42, floor: 39, roof: 29, shelf: 10, gate: 33, lever: 38, door: 43, sign: 28, gap: 11 };          // (shelf: where he comes in; roof: of the gallery, open only left of column `gap`)
function genPlunge(id, spec, r) {
  const { w: W, h: H, floor: F, roof: R, shelf: IN, gate: GX, lever: LX, door: DX, sign: SX, gap: GAP } = PLUNGE, j = () => r.i(-1, 1);
  const b = new B(id, spec.name, spec.zone, W, H, { ...spec.opts, theme: spec.theme, horizon: F });
  Object.assign(b.def, { interior: true, descent: true, freezing: true, iceFrom: 13, iceSpan: 14 });          // (descent: the camera looks down; freezing: standing water chills)
  b.floor(0, W, F).ceil(0, W, 2).rect(0, 2, 2, F - 2).rect(W - 2, 2, 2, F - 2);
  for (let y = IN - 3; y < IN; y++) { b.put(W - 2, y, TILE.EMPTY); b.put(W - 1, y, TILE.EMPTY); }          // (the way in from the Abyss)
  for (let x = 2; x < 34;) { const len = r.i(2, 5), deep = r.i(0, 2); if (deep) b.rect(x, 2, Math.min(len, 34 - x), deep); x += len; }          // (a ragged roof)
  // the ledges, from the shelf he comes in on down to the gallery's roof: each within a double jump of the next, up as well as down
  // (the ledges overlap one another's ends, so that no column of open air is left to fall the whole way down)
  const lip = 36 + j(), A = { x: 21 + j(), len: 0, y: 15 }, C = { x: lip, len: W - 2 - lip, y: 19 }, D = { x: A.x - 4, len: 16, y: 24 }, Bl = { x: 2, len: D.x, y: 18 };          // (Bl, the side ledge, laps two columns over D from six rows up: no slipping between them in the air, and room to climb up past it)
  A.len = lip - A.x;
  b.rect(lip, IN, W - lip, 2);
  for (const L of [A, Bl, C, D]) { b.rect(L.x, L.y, L.len, 2); for (let x = L.x + 1; x < L.x + L.len - 2; x += r.i(3, 6)) if (r.chance(0.5)) b.rect(x, L.y + 2, r.i(1, 2), 1); }          // (rock and ice hanging under them)
  b.rect(GAP, R, W - GAP, 2);          // the gallery's roof
  b.plat(2, GAP - 2, F - 5);          // and a plank right across the gap beside it: it catches whoever drops through, and is the step back up
  const gate = []; for (const dx of [0, 1]) for (let y = R + 2; y < F; y++) { b.put(GX + dx, y, TILE.GATE); gate.push([GX + dx, y]); }
  const lever = id + '_gate';
  b.e('lever', LX, F, { id: lever }); b.def.levers = [{ id: lever, x: LX, gy: F, gate, farText: 'BARRED FROM THE OTHER SIDE', farLeft: true }];
  b.door(DX, F, 'i2', 3, 12, 'crypt'); b.def.doors[0].tag = 'icefall';
  b.tablet(SX, F, 'THE GATE IS WORKED FROM THE OTHER SIDE.', 'tabplunge');          // (the words: [tablet tabplunge] in dialogue.txt)
  // the water: the stream he comes in on, its falls from ledge to ledge, and the pools at the foot
  b.def.currents = [{ x0: lip * 16, x1: W * 16, y: IN * 16, vx: -0.3, spill: true }];          // (it pours over the lip: the spill carries on from the stream's own surface down to the gallery's roof)
  b.d('spill', lip - 1, IN, { lip: lip * 16, dir: -1, from: IN * 16, to: R * 16 + 2 });
  b.d('waterfall', 42, IN, { top: -80, w: 22 }).d('waterfall', 6, F, { top: (Bl.y + 2) * 16, w: 22 }).d('waterfall', 17, R, { top: 32, w: 16 });
  const pools = []; for (const x0 of [13 + j(), 21 + j()]) { for (let x = x0; x < x0 + 5; x++) b.put(x, F, TILE.EMPTY); pools.push({ x0: x0 * 16, x1: (x0 + 5) * 16, y: F * 16, yb: (F + 1) * 16 }); b.d('waterfall', x0 + 2, F + 1, { top: (R + 2) * 16, w: 14 + r.i(0, 8) }); }
  b.def.pools = pools;
  // ice growing on all of it lower down; light
  for (const L of [Bl, D]) for (let x = L.x + 2; x < L.x + L.len - 1; x += r.i(4, 6)) b.d('icicles', x, L.y + 2, { n: r.i(2, 3) });
  for (let x = GAP + 2; x < W - 3; x += r.i(4, 7)) if (x < GX - 1 || x > GX + 3) b.d('icicles', x, R + 2, { n: r.i(2, 3) });
  for (const [x, y] of [[4, Bl.y], [D.x + 11, D.y], [W - 5, R], [19, R], [9, F], [31, F], [W - 3, F]]) b.d('crystals', x, y, { n: r.i(2, 4) });
  b.torches([W - 4], 6).torches([A.x + 3], A.y - 3).torches([6], Bl.y - 3).torches([C.x + 4], C.y - 3).torches([D.x + 6], R - 3).torches([DX - 3, 30, 11], F - 4);
  // what lives here (weak: the Abyss's own company), and a little to find on the side ledge
  b.e('bat', 26, 12).e('bat', 12, 26).e('ghost', 32, 22);
  b.e('statue', 5, Bl.y, { drop: r.pick(['mana', 'heart', 'coin']) }); b.e('chest', 9, Bl.y, { contents: 'tinctura', id: 'hp_tinct' }); b.e('barrel', D.x + 2, D.y, { drop: 'coin' });
  // ---- proof.  From the Abyss, the gate shut: down to the pools and the gate, never to the lever, no trap anywhere and no long fall.  From the Icefall's door: the lever.  The gate raised: through, both ways.
  const top = { tx: W - 2, gy: IN }, foot = { tx: DX, gy: F }, near = { tx: SX, gy: F }, side = { tx: 8, gy: Bl.y };
  const meta = { abilities: ['djump'], back: BACK[spec.zone], entry: { L: null, R: top }, start: top, must: [{ ...foot, name: 'the door to the Icefall' }, { ...near, name: 'the gate' }, { ...side, name: 'the side ledge' }, { tx: 9, gy: Bl.y, name: 'the chest' }], items: [] };
  b.def.meta = meta; b.def.entries = { L: null, R: top };
  const bad = e => ({ ok: false, errs: [e], def: b.def });
  const v = validateRoom(b.def); if (!v.ok) return { ok: false, errs: v.errs, def: b.def };
  const back = validateRoom({ ...b.def, meta: { ...meta, entry: {}, start: foot, must: [{ ...top, name: 'the climb back' }] } }); if (!back.ok) return { ok: false, errs: back.errs, def: b.def };
  const shut = { ...b.def, tiles: b.def.tiles.map(t => (t === TILE.GATE ? TILE.SOLID : t)) };
  { const room = roomOf(shut), S = surfaces(room), at = p => S.id[p.gy * W + p.tx], lv = at({ tx: LX, gy: F }), from = reach(room, S, [at(top)], ['djump']);
    for (const [name, p] of [['the pools\' end of the gallery', near], ['the side ledge', side]]) if (!from.has(at(p))) return bad(name + ' cannot be reached');
    if (from.has(lv)) return bad('the lever can be reached from the Abyss');
    const east = reach(room, S, [at(foot)], ['djump', 'dash']); if (!east.has(lv) || east.has(at(near))) return bad('the gate does not stand between the Abyss and the lever'); }
  if (findTraps(shut, [top], ['djump']).length) return bad('a place with no way back up while the gate is shut');
  if (deepestFall(shut, ['djump'], MAX_FALL).rows > MAX_FALL) return bad('too long a fall');
  const sp = checkSpawns(b.def); if (sp.length) return { ok: false, errs: sp, def: b.def };
  return { ok: true, def: b.def };
}
// THE ICEFALL'S DOOR to the Plunge: at the top of the climb, on the LEFT.  The top landing is carried on to the left wall (planks: nothing below is shut off by them) and the door stands on it; no random number is drawn, so
// the Icefall is otherwise stone for stone what it was.  -> a list of what could not be done (it should be empty)
function joinPlunge(rooms) {
  const hp = rooms.hp, i2 = rooms.i2; if (!hp || !i2) return ['the Hoarfrost Plunge has nothing to join'];
  const top = i2.meta.entry.R.gy, X = 4, W = i2.w;
  for (let x = 0; x < W; x++) if (i2.tiles[top * W + x] === TILE.EMPTY && x < W - 14) i2.tiles[top * W + x] = TILE.PLAT;
  const clear = (px, py) => Math.abs(px - X) < 3.5 && py > top - 5 && py <= top;
  i2.spawns = i2.spawns.filter(s => !clear(s.x, s.y)); i2.decos = i2.decos.filter(d => d.t === 'torch' || d.t === 'waterfall' || !clear((d.x - 8) / 16, d.y / 16));
  const b = Object.assign(Object.create(B.prototype), { def: i2, w: W, h: i2.h }), down = hp.doors.find(d => d.room === 'i2');
  b.door(X, top, 'hp', down.x, down.gy, 'crypt'); i2.doors[i2.doors.length - 1].tag = 'plunge'; down.tx = X; down.tgy = top;
  const v = validateMoving({ ...i2, meta: { ...i2.meta, must: [...i2.meta.must, { tx: X, gy: top, name: 'the door to the Plunge' }] } }, i2.movers || []);
  return v.ok ? [] : ['the Icefall: ' + v.errs[0]];
}

// ------------------------------------------------------------------------------------------------ SHOP (the Keeper's stall)
function genShop(id, spec, r) {
  const W = 26, H = 14, b = new B(id, spec.name, spec.zone, W, H, { theme: 'chapel', ambient: 0.3, tint: [0.07, 0.0, 0.1], vig: 0.7, horizon: 12, indoor: true, music: 'shop', weather: 'dust' });          // (the Keeper's own theme: music/shop_keeper.mp3; the sanctuary's track plays if it is missing)
  b.floor(0, W, 12).ceil(0, W, 2).door(3, 12, spec.parent, 0, 12, 'wood');
  b.d('brazier', 8, 12).d('brazier', W - 6, 12); b.d('banner', 12, 2, { len: 6, color: '#3a1450' }).d('banner', 18, 2, { len: 6, color: '#3a1450' });
  b.e('shopkeeper', 15, 12, { id, tier: spec.tier || 0, ...(spec.wares ? { wares: spec.wares } : {}) });
  b.def.meta = { abilities: [], entry: {}, start: { tx: 3, gy: 12 }, must: [{ tx: 15, gy: 12, name: 'shopkeeper' }], items: [] }; b.def.entries = {};
  const v = validateRoom(b.def); if (!v.ok) return { ok: false, errs: v.errs, def: b.def };
  return { ok: true, def: b.def };
}

// ------------------------------------------------------------------------------------------------ THE CACHE UNDER A CRACKED FLOOR (the Bellfounder's Cache, below the foot of the Bell Tower Descent)
// The hero falls in at the top, between two shoulders of rock, and lands among a founder's leavings: a HOARD, and a door that puts him back beside the hole he made.  Fixed size (the floor above names the tile he lands on).
function genHoardWell(id, spec, r) {
  const W = 26, H = 18, BASE = H - 2;
  const b = new B(id, spec.name, spec.zone, W, H, { theme: 'chapel', ambient: 0.3, tint: [0.12, 0.05, 0.01], vig: 0.7, horizon: BASE, indoor: true, weather: 'dust' });
  b.floor(0, W, BASE).ceil(0, W, 2).rect(0, 2, 9, 5).rect(W - 9, 2, 9, 5).torches([7, 14, W - 4], 11);
  b.door(4, BASE, spec.back.room, spec.back.tx, spec.back.gy, 'wood'); patchDoor(b, { tag: 'out' });          // (a one-way door)
  b.e('chest', 18, BASE, { contents: 'hoard', id: 'vdh_hoard', secret: true });
  b.e('barrel', 9, BASE, { drop: r.pick(['coin', 'mana', 'heart']) });
  b.d('img', 11, BASE, { img: 'dg_crates', back: true }).d('img', 21, BASE, { img: 'dg_urn_' + r.i(1, 3), back: true }).d('img', 23, BASE, { img: 'town_crates', back: true }).d('img', 1, BASE, { img: 'dg_urn_' + r.i(1, 3), back: true });
  b.def.meta = { abilities: [], entry: {}, start: { tx: 13, gy: BASE }, must: [{ tx: 4, gy: BASE, name: 'door' }, { tx: 18, gy: BASE, name: 'chest' }], items: [] }; b.def.entries = {};
  const v = validateRoom(b.def); if (!v.ok) return { ok: false, errs: v.errs, def: b.def };
  const sp = checkSpawns(b.def); if (sp.length) return { ok: false, errs: sp, def: b.def };
  return { ok: true, def: b.def };
}

// ------------------------------------------------------------------------------------------------ THE DROWNED VAULT (under the Ossuary, over the Weeping Hollow)
// Two screens by one, so the map draws it two cells wide.  From the LEFT (the door up to the Ossuary): a hall heaped with bone and choked with roots, a lever, and a portcullis from the floor to the roof.  Past the gate the mire
// has the upper hand: mud, water lying in the hollows and falling from above, and the door down into the Weeping Hollow.  The lever is out of reach from that side, so the way opens from the Ossuary only - and then stays open.
// Made here without its doors and pools: joinVault adds them once the map is drawn, so that each door stands over or under the one it leads to.
const VAULT = { w: 48, h: 14, base: 12, lever: 14, gate: 19, sign: 23, doorX: 36 };          // (gate: the first of its two columns; doorX: where the door down would stand if the Hollow could take its door anywhere)
function genDrowned(id, spec, r) {
  const { w: W, h: H, base: BASE, lever: LX, gate: GX, sign: SX } = VAULT;
  const b = new B(id, spec.name, spec.zone, W, H, { ...spec.opts, theme: spec.theme, horizon: BASE });
  b.def.interior = true; b.def.boneWalls = true; b.def.boneEnd = GX + 4; b.def.overgrown = true;          // (bone up to a little past the gate, thinning into mud; roots and vines over all of it: world.js)
  b.floor(0, W, BASE).ceil(0, W, 2).rect(0, 2, 2, BASE - 2).rect(W - 2, 2, 2, BASE - 2);
  for (let x = 2; x < W - 2;) { const len = r.i(2, 5), deep = r.i(0, 2); if (deep) b.rect(x, 2, Math.min(len, W - 2 - x), deep); x += len; }          // (a ragged roof)
  b.rect(8, BASE - 1, 3, 1); b.plat(10, 4, BASE - 5); b.e('barrel', 13, BASE - 5, { drop: 'coin' }); b.e('chest', 11, BASE - 5, { contents: 'vas_salt', id: 'dv_vas' });          // (a mound of bone, and a shelf of lashed bones over it)
  const lever = id + '_gate', gate = []; for (const dx of [0, 1]) for (let y = 2; y < BASE; y++) { b.put(GX + dx, y, TILE.GATE); gate.push([GX + dx, y]); }
  b.e('lever', LX, BASE, { id: lever }); b.def.levers = [{ id: lever, x: LX, gy: BASE, gate, farText: 'BARRED FROM THE OTHER SIDE' }];
  b.tablet(SX, BASE, 'THE GATE IS WORKED FROM THE OTHER SIDE.', 'tabdrowned');          // (the words: [tablet tabdrowned] in dialogue.txt)
  b.torches([6, 17], 6); b.d('img', 17.5, BASE, { img: 'dg_urn_' + r.i(1, 3), back: true });
  b.e('skeleton', 9, BASE - 1); b.e('skeleton', 17, BASE);
  const meta = { abilities: ['djump'], back: BACK[spec.zone], entry: { L: null, R: null }, start: { tx: 4, gy: BASE }, must: [{ tx: LX, gy: BASE, name: 'lever' }, { tx: SX, gy: BASE, name: 'sign' }, { tx: 11, gy: BASE - 5, name: 'the chest on the shelf' }], items: [], levers: [{ id: lever, tx: LX, gy: BASE, gate, beyond: { tx: SX, gy: BASE } }] };
  b.def.meta = meta; b.def.entries = { L: null, R: null };
  const v = validateRoom(b.def); if (!v.ok) return { ok: false, errs: v.errs, def: b.def };
  { const shut = roomOf(b.def), S = surfaces(shut); if (reach(shut, S, [S.id[BASE * W + SX]], ['djump', 'dash']).has(S.id[BASE * W + LX])) return { ok: false, errs: ['the lever can be reached from the far side of its gate'], def: b.def }; }
  return { ok: true, def: b.def };
}
// THE VAULT'S DOORS AND POOLS, AND THE DOOR IN THE WEEPING HOLLOW.  Done after layoutMap: where the map has put the three rooms decides where the doors go.  The Hollow's door is added to its upper floor without drawing a single
// random number of its own (lateDoor), so the Hollow is stone for stone what it was.  -> a list of what could not be done (it should be empty)
function joinVault(rooms, seed) {
  const dv = rooms.dv, h5 = rooms.h5, w2 = rooms.w2, up = h5 && h5.doors.find(d => d.room === 'dv'); if (!dv || !up || !w2) return ['the Drowned Vault has nothing to join'];
  const { base: BASE, w: W, sign: SX } = VAULT, r = makeRng(seed, 'dv-join', 0), as = def => Object.assign(Object.create(B.prototype), { def, w: def.w, h: def.h });
  const mapX = (R, x) => R.map.x + clamp((x + 0.5) / R.w, 0.04, 0.96) * mapCells(R).cw;          // (where the map draws a door, in cells: see MapScreen)
  const colAt = (R, m) => Math.round((m - R.map.x) / mapCells(R).cw * R.w - 0.5);          // ...and the column of a room that is drawn there
  // the door up, under the Ossuary's
  const lx = clamp(colAt(dv, mapX(h5, up.x)), 3, 6);
  // the Hollow's door: on its upper floor, as near under the Vault's right-hand part as there is room for one
  const room = roomOf(w2), S = surfaces(room), seen = reach(room, S, [S.id[w2.meta.start.gy * w2.w + w2.meta.start.tx]], ['djump']), target = colAt(w2, mapX(dv, VAULT.doorX));
  const wet = (x, gy) => (w2.currents || []).some(c => x * 16 + 8 > c.x0 - 40 && x * 16 + 8 < c.x1 + 40 && Math.abs(gy * 16 - c.y) < 20);
  const spots = []; for (let x = 4; x < w2.w - 4; x++) for (const gy of [13, 12, 14, 11, 15, 10]) if (!wet(x, gy)) spots.push([x, gy]);
  spots.sort((p, q) => Math.abs(p[0] - target) - Math.abs(q[0] - target) || Math.abs(p[1] - 13) - Math.abs(q[1] - 13));
  // (nearest first: anywhere the Vault's own door can be set to match - columns lo..hi - and only then further off.  lateDoor would sooner take a roomy spot far away than a narrow one close by, so it is offered them in turn)
  const lo = colAt(w2, mapX(dv, SX + 5)), hi = colAt(w2, mapX(dv, W - 5));
  if (![0, 3, 8, w2.w].some(slack => lateDoor(as(w2), { to: 'dv', kind: 'crypt' }, S, seen, spots.filter(p => p[0] >= lo - slack && p[0] <= hi + slack)))) return ['no place in the Weeping Hollow for the door to the Drowned Vault'];
  const low = w2.doors[w2.doors.length - 1]; low.tag = 'vault';
  // the door down, over the Hollow's
  const vx = clamp(colAt(dv, mapX(w2, low.x)), SX + 5, W - 5), b = as(dv);
  b.door(lx, BASE, 'h5', up.x, up.gy, 'crypt'); dv.doors[dv.doors.length - 1].tag = 'up';
  b.door(vx, BASE, 'w2', low.x, low.gy, 'crypt'); dv.doors[dv.doors.length - 1].tag = 'down';
  up.tx = lx; up.tgy = BASE; low.tx = vx; low.tgy = BASE;
  // water in the hollows past the gate (never at a door), falls into two of them, the mire's green about, and what lives in it
  const pools = [];
  for (const x0 of [26, 31, 36, 41]) { if (x0 + 4 > vx - 3 && x0 < vx + 4) continue; for (let x = x0; x < x0 + 4; x++) dv.tiles[BASE * W + x] = TILE.EMPTY; pools.push({ x0: x0 * 16, x1: (x0 + 4) * 16, y: BASE * 16, yb: (BASE + 1) * 16 }); }
  dv.pools = pools;
  for (const p of [pools[0], pools[pools.length - 1]]) { if (!p) continue; const fx = (p.x0 + p.x1) >> 5; let ty = 2; while (dv.tiles[ty * W + fx] !== TILE.EMPTY) ty++; b.d('waterfall', fx, BASE + 1, { top: ty * 16, w: 14 + r.i(0, 8) }); }
  const dry = []; for (let x = SX + 2; x < W - 3; x++) if ([-1, 0, 1].every(k => dv.tiles[BASE * W + x + k] === TILE.SOLID) && Math.abs(x - vx) > 3) dry.push(x);
  for (const x of dry) if (r.chance(0.3)) b.d('img', x, BASE, { img: 'swamp_props', back: false, sink: 4 });
  for (const x of [29, 40]) { const at = Math.abs(x - vx) > 6 ? x : x < vx ? vx - 8 : vx + 6; b.d('img', at, BASE, { img: 'swamp_trees', back: true, sink: 3, scale: 0.55 + 0.2 * r.f() }); }
  for (const type of ['swampthing', 'swampspider']) { if (!dry.length) break; const x = r.pick(dry); b.e(type, x, BASE); for (let i = dry.length - 1; i >= 0; i--) if (Math.abs(dry[i] - x) < 5) dry.splice(i, 1); }
  // walked both ways, the gate raised
  const door = { tx: lx, gy: BASE }, down = { tx: vx, gy: BASE }, errs = [];
  for (const [from, to, what] of [[door, down, 'down to the Hollow'], [down, door, 'up to the Ossuary']]) { const v = validateRoom({ ...dv, meta: { ...dv.meta, start: from, levers: from === door ? dv.meta.levers : [], must: [{ ...to, name: what }] } }); if (!v.ok) errs.push('Drowned Vault: ' + v.errs[0]); }          // (the lever is asked for from the door up only: from the other side it is meant to be out of reach)
  return [...errs, ...checkSpawns(dv).map(e => 'Drowned Vault: ' + e)];
}

// ------------------------------------------------------------------------------------------------ THE CHARNEL STACKS (the way between the Library and the Crypts)
// Four screens long, under The Stacks and over the Catacombs.  At the left the Library's end, high, with its door; at the right the Crypts' end, lower, walled off by a thin wall whose only way through is full of CRYSTAL (the
// Vitriol Rune breaks it: the Crimson Count's gift).  Between the two ends a chasm far too long for a double jump and a dash: only the Ouroboros crosses it (the Librarian's gift).  So both must be dead before anyone can go
// through - and nothing stops anyone looking.  The Library's boards and panelling give way to the Crypts' own mossy stone along the room (def.cryptFrom: world.js).  joinCharnel, once the map is drawn, gives its two doors their other ends.
const CHARNEL = { w: 96, h: 28, edgeL: 22, edgeR: 68, wall: 76, lib: [8, 14], crypt: [86, 22] };          // (edgeL: the first column of the chasm; edgeR: the first of the far bank; lib, crypt: [column, standing row] of the two doors)
function genCharnel(id, spec, r) {
  const { w: W, h: H, edgeL: EL, edgeR: ER, wall: CX, lib: [DL, HI], crypt: [DR, LO] } = CHARNEL;
  const b = new B(id, spec.name, spec.zone, W, H, { ...spec.opts, theme: spec.theme, horizon: LO });
  b.def.interior = true; b.def.cryptFrom = 56; b.def.cryptWalls = [[CX, 2, LO - 3, true], [W - 2, 2, LO, false]];          // (the wall with the crystal in it, and the far end of the room: [first column, how wide, down to this row, a slab at its foot])
  b.def.charnel = { dust: [[2, EL, HI]], piles: [[2.8, HI, 9], [10.7, HI, 6], [13.4, HI, 3], [20.3, HI, 8], [69.6, LO, 5], [73.8, LO, 4], [83.4, LO, 3], [89.2, LO, 4]] };          // (its own backdrop, and the books heaped on its banks - [column, floor row, books high], clear of the doors, the chest and the stone: charnelvault.js)
  b.ceil(0, W, 2).rect(0, 2, 2, H - 2).rect(W - 2, 2, 2, H - 2).floor(2, EL, HI).floor(ER, W - 2, LO).pit(EL, ER);
  for (let x = EL + 1; x < ER - 4;) { const len = r.i(3, 6), deep = r.i(0, 1); if (deep) b.rect(x, 2, Math.min(len, ER - 4 - x), deep); x += len; }          // (a ragged roof over the chasm: never low enough to be in the way)
  b.rect(CX, 2, 2, LO - 5).rect(CX, LO - 3, 2, 3, TILE.CRYSTAL);
  b.d('voidpit', (EL + ER) / 2 - 0.5, LO, { w: (ER - EL) * 16 });
  // the Library's end: shelves, candles, and what was left on them
  for (const x of [4, 12, 18]) b.d('bookcase', x, HI, { back: true });
  b.d('cdl', 15, HI); b.e('chest', 17, HI, { contents: 'hoard', id: id + '_hoard' });
  b.torches([3, 20], HI - 5);
  // the Crypts' end: urns, a sign, and one who has not lain down
  for (const x of [79, 92]) b.d('img', x, LO, { img: 'dg_urn_' + r.i(1, 3), back: true });
  b.torches([ER + 2, CX + 5, W - 4], LO - 6);
  b.tablet(81, LO, 'WHAT THE SHELVES COULD NOT HOLD, THE DEAD HAVE KEPT.', 'tabcharnel');          // (the words: [tablet tabcharnel] in dialogue.txt)
  b.e('skeleton', 91, LO); b.e('tome', 14, HI - 6);
  // its two doors (where they lead to is filled in by joinCharnel).  reqs: what it takes to get from one of them to the other - for the tests that walk the castle
  for (const [x, gy, to, tag] of [[DL, HI, 'l1', 'charnel_library_back'], [DR, LO, 'u4', 'charnel_crypts_back']]) { b.door(x, gy, to, 3, 12, 'crypt'); patchDoor(b, { tag, reqs: ['thunder', 'ouroboros'] }); }
  b.def.meta = { abilities: ['djump'], back: BACK[spec.zone], entry: { L: null, R: null }, start: { tx: DR, gy: LO }, must: [{ tx: 81, gy: LO, name: 'tablet' }], items: [] };
  b.def.entries = { L: null, R: null };
  const v = validateRoom(b.def); if (!v.ok) return { ok: false, errs: v.errs, def: b.def };
  // PROVED: with the crystal gone, no double jump and dash crosses the chasm either way; with it standing, the wall cannot be passed; and the Ouroboros carries a hero over it both ways
  const fail = why => ({ ok: false, errs: [why], def: b.def });
  const tiles = Uint8Array.from(b.def.tiles); for (let i = 0; i < tiles.length; i++) if (tiles[i] === TILE.CRYSTAL) tiles[i] = TILE.EMPTY;
  const open = roomOf({ ...b.def, tiles }), S = surfaces(open), at = (x, gy) => S.id[gy * W + x], from = (x, gy) => reach(open, S, [at(x, gy)], ['djump', 'dash']);
  const left = from(DL, HI), right = from(DR, LO);
  if (!right.has(at(ER + 2, LO))) return fail('the far bank cannot be walked to from the Crypts door with the crystal broken');
  if (left.has(at(ER + 2, LO)) || right.has(at(DL, HI))) return fail('the chasm can be crossed without the Ouroboros');
  { const shut = roomOf(b.def), T = surfaces(shut); if (reach(shut, T, [T.id[LO * W + DR]], ['djump', 'dash']).has(T.id[LO * W + ER + 2])) return fail('the crystal can be got round'); }
  for (const hold of [false, true]) {
    for (const x of [EL - 2, EL - 6]) { const q = simulateChain(open, { x: x * 16 + 8, y: HI * 16, dir: 1, hold, stopX: (ER + 1) * 16, stopY: LO * 16 - 8 }); if (!q || !q.over) return fail('the Ouroboros does not carry a hero over from the Library end'); }
    for (const x of [ER + 3, ER + 6]) { const q = simulateChain(open, { x: x * 16 + 8, y: LO * 16, dir: -1, hold, stopX: (EL - 1) * 16, stopY: HI * 16 - 8 }); if (!q || !q.over) return fail('the Ouroboros does not carry a hero back from the Crypts end'); }
  }
  const sp = checkSpawns(b.def); if (sp.length) return fail(sp[0]);
  return { ok: true, def: b.def };
}
// ITS PLACE ON THE MAP, AND THE TWO DOORS THAT LEAD INTO IT (after layoutMap and the other joins, so that every other room is where it will stay).  The map leaves two rows free under The Stacks (whose two small rooms are upstairs): the room is
// hung there with its left end under The Stacks and its right end over the Catacombs, and the door in each of those is set as nearly over or under its fellow as there is room for.  No random numbers: both rooms are stone for
// stone what they were.  -> a list of what could not be done (it should be empty)
function joinCharnel(rooms) {
  const { cs, l1, u4 } = rooms; if (!cs || !l1 || !u4) return ['the Charnel Stacks have nothing to join'];
  const { lib: [DL, HI], crypt: [DR, LO] } = CHARNEL, cw = R => mapCells(R).cw, ch = R => mapCells(R).ch, W = cw(cs), H = ch(cs);
  const y = l1.map.y + ch(l1); if (u4.map.y - y !== H) return ['the map does not leave room for the Charnel Stacks between The Stacks and the Catacombs'];
  const taken = new Set(); for (const o of Object.values(rooms)) if (o !== cs && !o.hidden && o.map) for (let j = 0; j < ch(o); j++) for (let i = 0; i < cw(o); i++) taken.add((o.map.x + i) + ',' + (o.map.y + j));
  const colAt = (R, m) => Math.round((m - R.map.x) / cw(R) * R.w - 0.5), inside = (R, m) => m >= R.map.x && m < R.map.x + cw(R);
  // a door of room p, on one of the floors `rows`, as near the map column m as there is clear ground that can be walked to
  const doorIn = (p, rows, m) => {
    const walk = roomOf(p), S = surfaces(walk), seen = reach(walk, S, [S.id[p.meta.start.gy * p.w + p.meta.start.tx]], p.meta.abilities), target = colAt(p, m);
    const spots = []; for (let x = 6; x < p.w - 6; x++) for (const gy of rows) spots.push([x, gy]);
    spots.sort((a, z) => Math.abs(a[0] - target) - Math.abs(z[0] - target));
    const trial = { ...p, doors: [...p.doors], decos: [...p.decos], spawns: [...p.spawns] }, as = Object.assign(Object.create(B.prototype), { def: trial, w: p.w, h: p.h });
    if (![2, 5, 10, p.w].some(far => lateDoor(as, { to: 'cs', kind: 'crypt' }, S, seen, spots.filter(s => Math.abs(s[0] - target) <= far)))) return null;
    const door = trial.doors[trial.doors.length - 1]; return { trial, door, off: Math.abs(p.map.x + (door.x + 0.5) / p.w * cw(p) - m) };
  };
  let best = null;
  for (let x = l1.map.x - W + 1; x < l1.map.x + cw(l1); x++) {
    if (Array.from({ length: W * H }, (_, k) => (x + k % W) + ',' + (y + Math.floor(k / W))).some(k => taken.has(k))) continue;
    const a = x + (DL + 0.5) / cs.w * W, z = x + (DR + 0.5) / cs.w * W; if (!inside(l1, a) || !inside(u4, z)) continue;
    const up = doorIn(l1, [24], a), low = doorIn(u4, [13, 12, 14], z); if (!up || !low) continue;
    const cost = up.off + low.off; if (!best || cost < best.cost) best = { x, up, low, cost };
  }
  if (!best) return ['no place on the map, or no floor for its doors, for the Charnel Stacks'];
  cs.map = { x: best.x, y };
  for (const [R, side, tag, mine, gy] of [[l1, best.up, 'charnel_library', DL, HI], [u4, best.low, 'charnel_crypts', DR, LO]]) {
    R.doors = side.trial.doors; R.decos = side.trial.decos; R.spawns = side.trial.spawns;
    Object.assign(side.door, { tag, tx: mine, tgy: gy });
    Object.assign(cs.doors.find(d => d.room === R.id), { tx: side.door.x, tgy: side.door.gy });
  }
  return [];
}

// one column of the crenellated wall that runs behind the walk: two columns of tooth to one of gap (same: is column i of this stretch too?)
function battlement(b, x, gy, same) {
  const tooth = x % 3 !== 2;
  b.d('battlement', x, gy, { back: true, tooth, col: x % 2, l: tooth && (x % 3 === 0 || !same(x - 1)), r: tooth && (x % 3 === 1 || !same(x + 1)), endL: !same(x - 1), endR: !same(x + 1) });
}

// ------------------------------------------------------------------------------------------------ THE GATEHOUSE (the Parapets' first room, at the top of the Belfry Stairs)
// An open terrace over the drop, a stone gatehouse with a low passage through it, the open wall again beyond.  A portcullis closes the passage near its western mouth; its lever is further in, on the Black Stair's side of it,
// so it is worked from that side only.  West of the gate there is nothing that bites: whoever finds it early only looks.
const GATEHOUSE = { w: 48, from: 16, to: 36, roof: 7, gate: 21, lever: 29, sign: 13 };          // (roof: the first row of the passage; above it, solid to the top of the room: there is no way over)
function genGatehouse(id, spec, r) {
  const { w: W, from: A, to: Z, roof: RF, gate: GX, lever: LX, sign: SX } = GATEHOUSE, H = 14, BASE = 12;
  const b = new B(id, spec.name, spec.zone, W, H, { ...spec.opts, theme: spec.theme, horizon: BASE });
  b.floor(0, W, BASE).rect(A, 0, Z - A, RF);
  const gate = []; for (const dx of [0, 1]) for (let y = RF; y < BASE; y++) { b.put(GX + dx, y, TILE.GATE); gate.push([GX + dx, y]); }
  const lever = id + '_gate';
  b.e('lever', LX, BASE, { id: lever }); b.def.levers = [{ id: lever, x: LX, gy: BASE, gate, farText: 'BARRED FROM THE OTHER SIDE', farLeft: true }];
  b.tablet(SX, BASE, 'THE GATE IS WORKED FROM THE OTHER SIDE.', 'tabparapet');          // (the words: [tablet tabparapet] in dialogue.txt)
  for (let x = 0; x < W; x++) if (x < A || x >= Z) battlement(b, x, BASE, i => (i >= 0 && i < A) || (i >= Z && i < W));
  b.d('gatehouse', A, BASE, { w: (Z - A) * 16, h: (BASE - RF) * 16, back: true });          // (inside the passage: its back wall, the arches at its mouths and the ledge over it - see decor.js)
  b.d('gatefront', A, BASE, { w: (Z - A) * 16, h: (BASE - RF) * 16, up: RF * 16 });          // (and on its face: the corner stones and the sill)
  for (const x of [A + 3, Z - 4]) b.d('cut', x, 2, { img: 'ba_castle', sx: 392, sy: 15, sw: 38, sh: 62, hang: true });          // (banners hung on the face)
  for (const x of [A + 6.5, Z - 7.5]) b.d('cut', x, 6, { img: 'ba_castle', sx: 190, sy: 90, sw: 44, sh: 64 });          // (round windows between them)
  b.torches([A + 7, Z - 6], BASE - 3).d('brazier', A - 2, BASE).d('brazier', Z + 1, BASE);
  b.e('zealot', Z + 6, BASE); b.e('bat', Z + 4, 5);
  const west = { tx: 1, gy: BASE }, east = { tx: W - 2, gy: BASE };
  b.def.meta = { abilities: [], back: [], entry: { L: west, R: east }, start: west, must: [{ tx: SX, gy: BASE, name: 'sign' }], items: [] }; b.def.entries = { L: west, R: east };
  const v = validateRoom(b.def); if (!v.ok) return { ok: false, errs: v.errs, def: b.def };
  { const room = roomOf(b.def), S = surfaces(room), at = x => S.id[BASE * W + x]; if (reach(room, S, [at(1)], ['djump', 'dash']).has(at(LX))) return { ok: false, errs: ['the lever can be reached from the Belfry'], def: b.def };
    const e = reach(room, S, [at(W - 2)], ['djump', 'dash']); if (!e.has(at(LX)) || e.has(at(1))) return { ok: false, errs: ['the gate does not stand between the Belfry and the lever'], def: b.def }; }
  const sp = checkSpawns(b.def); if (sp.length) return { ok: false, errs: sp, def: b.def };
  return { ok: true, def: b.def };
}
// THE WATCH STONE: her words about how small it all looks from up here, on the wall walk itself (the Watch Walk), on the first level ground a little way in from the west.  It is set after the rooms are made and no random number
// is drawn, so nothing else in the room moves.  -> a list of what could not be done (it should be empty)
function addWatchStone(rooms) {
  const p = rooms.p2; if (!p || !p.entries || !p.entries.L) return ['the Watch Walk has no way in for her stone'];
  const W = p.w, H = p.h, at = (x, y) => p.tiles[y * W + x], row0 = p.entries.L.gy;
  const top = x => { for (let y = 2; y < H - 1; y++) if (at(x, y) === TILE.SOLID && [1, 2, 3].every(k => at(x, y - k) === TILE.EMPTY)) return y; return -1; };          // (the ground there: the first solid with air over it)
  const busy = x => (p.doors || []).some(d => Math.abs(d.x - x) < 5) || p.spawns.some(s => Math.abs(s.x - x) < 4);
  for (let x = p.entries.L.tx + 3; x < W - 4; x++) {          // (the first that will do, going east from the way in)
    const y = top(x); if (y < 0 || Math.abs(y - row0) > 3 || busy(x)) continue;
    if ([-1, 1].some(k => top(x + k) !== y)) continue;
    p.spawns.push({ type: 'tablet', x, y, o: { text: 'The Lady: Look how small it all is from here. I used to think nothing could reach anyone this high.', id: 'tabwatch' } });
    return [];
  }
  return ['no level ground on the Watch Walk for her stone'];
}
// THE BLACK STAIR'S LANDING ONTO THE PARAPETS (after layoutMap: the landing is cut level, on the map, with wherever the walls arrive).  A step of the climb on that screen of the Stair is carried on to its left wall, and the way
// opens off it.  No random number is drawn: the Stair is otherwise stone for stone what it was.  -> a list of what could not be done (it should be empty)
function joinParapets(rooms) {
  const p = rooms.p2, xt = rooms.xt; if (!p || !xt) return ['the Parapets have nothing to join'];
  const W = xt.w, at = (x, y) => xt.tiles[y * W + x], tall = mapCells(xt).ch, cell = p.map.y - xt.map.y;
  if (xt.map.x !== p.map.x + mapCells(p).cw || cell < 0 || cell >= tall) return ['the Black Stair does not stand where the Parapets end'];
  // the rows whose doorway the map draws in that cell, and the step in them that reaches furthest left under open air
  const lo = Math.max(5, Math.ceil(cell * xt.h / tall) + 2), hi = Math.min(xt.h - 3, Math.floor((cell + 1) * xt.h / tall) + 1), mid = (lo + hi) >> 1;
  const clearTo = (x, y) => [1, 2, 3].every(k => { for (let i = 0; i <= x; i++) if (at(i, y - k) === TILE.SOLID) return false; return true; });
  let best = null;
  for (let y = lo; y <= hi; y++) { let x = 0; while (x < W && at(x, y) !== TILE.PLAT && at(x, y) !== TILE.SOLID) x++; if (x < W && at(x, y) === TILE.PLAT && clearTo(x, y) && (!best || x < best.x)) best = { x, y }; }
  if (!best && clearTo(8, mid)) best = { x: 9, y: mid };          // (no step there at all: a ledge of its own)
  if (!best) return ['nowhere on the Black Stair to make a landing'];
  const R = best.y;
  for (let x = 0; x < best.x; x++) if (at(x, R) === TILE.EMPTY) xt.tiles[R * W + x] = TILE.PLAT;
  const near = (px, py) => px < 4 && py > R - 5 && py <= R;
  xt.spawns = xt.spawns.filter(s => !near(s.x, s.y)); xt.decos = xt.decos.filter(d => d.t === 'torch' || !near((d.x - 8) / 16, d.y / 16));
  xt.exits.push({ side: 'L', from: R - 3, to: R - 1, room: 'p2', tx: p.w - 2, gy: p.entries.R.gy });
  p.exits.push({ side: 'R', from: p.entries.R.gy - 3, to: p.entries.R.gy - 1, room: 'xt', tx: 1, gy: R });
  const v = validateMoving({ ...xt, meta: { ...xt.meta, must: [...xt.meta.must, { tx: 1, gy: R, name: 'the way onto the Parapets' }] } }, xt.movers || []);
  return v.ok ? [] : ['the Black Stair: ' + v.errs[0]];
}

// ------------------------------------------------------------------------------------------------ THE WARDER'S CHAMBER (one screen of the Great Hall, over the Ossuary)
// Where the Ossuary's keeper lived: his cot, his table and stool, a stand of arms - and in the middle of the floor an iron GRATE with a LEVER beside it.  The lever draws the grate back for good (Game.openGrate), and
// whoever drops through the hole falls into the Ossuary (def.dropTo).  The road through the room is clear either way: the hole is an easy jump.
function genWarder(id, spec, r) {
  const W = 24, H = 14, BASE = 12, GX = 11;
  const b = new B(id, spec.name, spec.zone, W, H, { ...spec.opts, theme: spec.theme });
  b.floor(0, W, BASE).ceil(0, W, 2);
  const lever = id + '_grate', gate = []; for (let k = 0; k < 3; k++) for (const ty of [BASE, BASE + 1]) gate.push([GX + k, ty]);
  b.d('grate', GX + 1, BASE, { w: 48, lever }); b.e('lever', GX + 5, BASE, { id: lever }); b.def.levers = [{ id: lever, kind: 'grate', gate, hx: GX }];
  b.def.dropTo = { room: spec.fall.room, tx: spec.fall.tx, gy: spec.fall.gy };
  b.d('img', 1, BASE, { img: 'dg_urn_' + r.i(1, 3), back: true }).d('cot', 5, BASE).d('table', 8, BASE).d('stool', 9.7, BASE).d('img', 18, BASE, { img: 'dg_crates', back: true }).d('rack', 20.5, BASE).d('brazier', 14, BASE - 0).d('cdl', 2, BASE).d('cdl', 22, BASE);
  for (const t of spec.mods || []) if (t.t === 'tablet') b.tablet(3, BASE, t.text, t.id);
  b.def.meta = { abilities: ['djump'], back: BACK[spec.zone], entry: { L: { tx: 1, gy: BASE }, R: { tx: W - 2, gy: BASE } }, must: [{ tx: GX + 5, gy: BASE, name: 'lever' }, { tx: 3, gy: BASE, name: 'tablet' }], items: [], start: { tx: 1, gy: BASE } };
  b.def.entries = { L: b.def.meta.entry.L, R: b.def.meta.entry.R };
  const v = validateRoom(b.def); if (!v.ok) return { ok: false, errs: v.errs, def: b.def };
  const sp = checkSpawns(b.def); if (sp.length) return { ok: false, errs: sp, def: b.def };
  return { ok: true, def: b.def };
}

// ------------------------------------------------------------------------------------------------ THE STONE BRIDGE TOWER (the calm gate at the Prague end of the bridge, after the Cinder Warden: an altar to save at)
// A chain room like a waystone chamber (the road runs through it, left to right).  The Gothic gate tower (src/bridgetower.js) stands behind the road and the altar stands in its gateway: UP at the altar saves the game and
// restores health and mana.  A mason's scaffold of planks zig-zags up the front of the tower, past the statues, to a gallery under the rose window, where a hoard waits (a secret).  A tablet by the road tells the tower's story
// (nothing later than 1541: the game's own year).  The room is tall (39 rows), the ground at row 37.
// And at the very TOP of the tower, with nothing at all leading to it, a second hoard on a short plank: twelve rows above the gallery, far past any double jump.  Only the Ouroboros reaches it - jump, double jump, dash, jump, again and
// again, flying up.  (The generator checks that the double jump and the dash alone do not.)
function genGateTower(id, spec, r) {
  const W = 32, H = 39, BASE = 37, cx = W >> 1;
  const b = new B(id, spec.name, spec.zone, W, H, { ...spec.opts, music: 'save', save: true, horizon: BASE });
  b.floor(0, W, BASE);
  b.d('bridgetower', cx, BASE);
  b.d('cdl', cx - 2, BASE, { keep: true }).d('cdl', cx + 2, BASE, { keep: true }).e('altar', cx, BASE);
  b.d('brazier', cx - 7, BASE).d('brazier', cx + 7, BASE).d('img', 3, BASE, { img: 'town_lamp' }).d('img', W - 4, BASE, { img: 'town_lamp' }).d('img', cx - 11, BASE, { img: 'town_crates' }).d('img', cx + 11, BASE, { img: 'town_cart' });
  b.tablet(6, BASE, 'Charles the Fourth began this tower in 1357. Peter Parler drew it, and his masons carved its face. The kings of Bohemia rode under this arch on their way to be crowned. Saint Vitus stands between two of them, and I always thought he looked the most tired. Rest a while. The fire has not come into the passage.', 'tab23');
  // the scaffold: planks three rows apart, zig-zagging up the front of the tower to the gallery (row 8), where the hoard stands in the middle
  const steps = [[8, 3, BASE - 3], [12, 3, BASE - 6], [16, 3, BASE - 9], [19, 3, BASE - 12], [14, 3, BASE - 15]], GAL = BASE - 18;
  for (const [x, len, gy] of steps) b.plat(x, len, gy);
  b.plat(cx - 4, 9, GAL); b.e('chest', cx, GAL, { contents: 'hoard', id: 'vs_hoard', secret: true });
  const TOP = BASE - 30; b.plat(cx - 2, 4, TOP); b.e('chest', cx, TOP, { contents: 'hoard', id: 'vs_summit', secret: true });
  const meta = { abilities: [], back: BACK[spec.zone], entry: { L: { tx: 1, gy: BASE }, R: { tx: W - 2, gy: BASE } }, must: [{ tx: cx, gy: BASE, name: 'altar' }, { tx: 6, gy: BASE, name: 'tablet' }, { tx: cx, gy: GAL, name: 'chest' }], items: [], start: { tx: 3, gy: BASE } };
  b.def.meta = meta; b.def.entries = { L: meta.entry.L, R: meta.entry.R };
  const v = validateRoom(b.def); if (!v.ok) return { ok: false, errs: v.errs, def: b.def };
  { const room = roomOf(b.def), S = surfaces(room), high = S.id[TOP * W + cx], ground = S.id[BASE * W + 3];
    if (high < 0 || reach(room, S, [ground], ['djump', 'dash']).has(high)) return { ok: false, errs: ['the plank at the top of the tower is not out of reach'], def: b.def }; }
  const sp = checkSpawns(b.def); if (sp.length) return { ok: false, errs: sp, def: b.def };
  return { ok: true, def: b.def };
}

// ------------------------------------------------------------------------------------------------ THE COOPER'S CELLAR (a secret room under a house: a way in from above, and two doors)
// The cracked floor of the Cooper's House, broken by the Alembic Strike, drops the hero into the middle of this room (see genInterior: def.dropTo).  On the left, the way out - a door back to the street, the one the house stands at - with a sign
// that says EXIT; on the right, a door to the Keeper's stall, with the same sign as every other Keeper's door.  Fixed size (the house names the tile he lands on).
function genCellar(id, spec, r) {
  const W = 28, H = 14, BASE = 12, XD = 4, SD = W - 5;
  const b = new B(id, spec.name, spec.zone, W, H, { theme: 'chapel', ambient: 0.32, tint: [0.12, 0.05, 0.01], vig: 0.7, horizon: 12, indoor: true, music: 'save', weather: 'dust' });
  b.floor(0, W, BASE).ceil(0, W, 2).torches([10, 19], 6);
  b.door(XD, BASE, spec.exitTo, 0, BASE, 'wood'); patchDoor(b, { tag: 'out', destTag: spec.exitTag });          // (a one-way door, like the ones that bring a branch back to its crossroads: it arrives at the street door of the house above, the door with that tag)
  b.door(SD, BASE, spec.shop, 3, BASE, 'wood');
  b.tablet(XD + 3, BASE, 'EXIT', 'sign_' + id + '_exit', 'cellarexit');
  b.tablet(SD - 3, BASE, 'THE KEEPER - SOMETHING IN THE DARK SELLS WHAT THE DEAD NO LONGER NEED.', 'sign_' + id + '_shop', spec.shop);
  b.e('barrel', 10, BASE, { drop: r.pick(['coin', 'coin', 'heart']) }).e('barrel', 17, BASE, { drop: r.pick(['coin', 'mana', 'heart']) });          // (a cooper's cellar: barrels)
  b.d('img', 11, BASE, { img: 'dg_crates', back: true }).d('img', 18, BASE, { img: 'town_crates', back: true }).d('img', 1, BASE, { img: 'dg_urn_' + r.i(1, 3), back: true }).d('img', 26, BASE, { img: 'dg_urn_' + r.i(1, 3), back: true });
  b.def.meta = { abilities: [], entry: {}, start: { tx: 14, gy: BASE }, must: [{ tx: XD, gy: BASE, name: 'door' }, { tx: SD, gy: BASE, name: 'door' }, { tx: XD + 3, gy: BASE, name: 'sign' }, { tx: SD - 3, gy: BASE, name: 'sign' }], items: [] }; b.def.entries = {};
  const v = validateRoom(b.def); if (!v.ok) return { ok: false, errs: v.errs, def: b.def };
  const sp = checkSpawns(b.def); if (sp.length) return { ok: false, errs: sp, def: b.def };
  return { ok: true, def: b.def };
}

// ------------------------------------------------------------------------------------------------ THE LAST DARK (the room before the Shadow Lord's: a pit that only the Ouroboros crosses)
// Rooms like this one are proved differently: the two platforms are checked as they are, and the crossing by simulateChain (a bot that chains jump, double jump and dash for ever) from several places on the first platform, with the jump button tapped and held.
function genChasm(id, spec, r) {
  const L0 = r.i(15, 18), PW = r.i(spec.pit[0], spec.pit[1]), R0 = r.i(14, 16), W = L0 + PW + R0, H = 30, BASE = 12, P0 = L0, P1 = L0 + PW - 1;
  const b = new B(id, spec.name, spec.zone, W, H, { ...spec.opts, theme: spec.theme, horizon: BASE });
  b.floor(0, P0, BASE).floor(P1 + 1, W, BASE).ceil(0, W, 2).pit(P0, P1 + 1);                           // two cliffs, and between them a pit with spikes at the bottom of it (unseen: the dark hides them)
  b.d('voidpit', (P0 + P1 + 1) / 2 - 0.5, BASE, { w: PW * 16 });                                       // (the scenery fades into black below the banks: see decor voidpit)
  b.d('brazier', 4, BASE).d('brazier', P0 - 4, BASE); b.torches([2, 8, P0 - 2], 6);
  b.tablet(10, BASE, 'There is no floor in the dark ahead, and no wall to lean on. Only the serpent that eats its own tail can cross it: strike, and leap, and leap again, and do not come down. I left it with the Librarian, among the books he never lends. I will be your light.', 'tabdark');                                                           // (her voice: it tells him what will carry him over, and where she left it)
  if (spec.doorR) { b.door(W - 5, BASE, spec.doorR.to, 3, BASE, spec.doorR.kind || 'crypt'); patchDoor(b, { ...spec.doorR, needs: 'ouroboros' }); }          // the way on to the Throne (the validator knows the door needs the Ouroboros)
  const meta = { abilities: ['djump', 'dash'], back: ['djump', 'dash'], entry: { L: { tx: 1, gy: BASE }, R: null }, must: [{ tx: 10, gy: BASE, name: 'tablet' }], items: [], start: { tx: 3, gy: BASE } };
  b.def.meta = meta; b.def.entries = { L: meta.entry.L, R: null };
  b.def.pitFade = { x0: P0 * 16, xm: Math.round((P0 + PW * 0.3) * 16), xd: Math.round((P0 + PW * 0.55) * 16) };
  const room = roomOf(b.def);
  for (const sx of [P0 - 1, P0 - 4, P0 - 9]) for (const hold of [false, true]) {
    const res = simulateChain(room, { x: sx * 16 + 8, y: BASE * 16, dir: 1, hold, stopX: (P1 + 3) * 16, stopY: BASE * 16 - 8 });
    if (!res || !res.over) return { ok: false, errs: ['the Ouroboros does not carry a hero across the pit (from ' + sx + ', ' + (hold ? 'held' : 'tapped') + ')'], def: b.def };
  }
  const sp = checkSpawns(b.def); if (sp.length) return { ok: false, errs: sp, def: b.def };
  return { ok: true, def: b.def };
}

// ------------------------------------------------------------------------------------------------ THE BALLROOM (over the far end of the Portrait Gallery)
// Five screens wide and three high.  The hero comes in on the dance floor at the right, from the Gallery's balcony below; the way out, down to the Anteroom, is only a few paces further right - behind a great wall shaped like a T.
// So he goes left, under its bar, climbs the balconies at the far side, comes back along the top of the bar and drops down beyond its stem.  (Balconies lead back up on that side too: the way can be walked both ways, with the
// double jump and nothing more.)  Nothing to find here: the Phantom Dancers (src/dancers.js) have the floor.
// A third door stands high on the left (BALL_UPPER), from the Upper Hall: whoever first comes in that way is met by the music just the same (ballroom.js takes her wherever he stands).
const BALL_UPPER = [5, 14];          // [column, standing row] of that door
function genBallroom(id, spec, r) {
  const W = 120, H = 42, BASE = 40, BAR = 22, BX0 = 40, BX1 = 104, SX = 96, IN = 88, OUT = 109;
  const b = new B(id, spec.name, spec.zone, W, H, { theme: 'hall', weather: 'dust', ambient: 0.42, tint: [0.06, 0.0, 0.09], vig: 0.55, horizon: BASE, music: 'ballroom' });
  b.def.ballroom = true;          // (its own backdrop: world.js drawBallroom)
  b.floor(0, W, BASE).ceil(0, W, 2).rect(0, 0, 2, H).rect(W - 2, 0, 2, H);
  b.rect(BX0, BAR, BX1 - BX0, 2).rect(SX, BAR + 2, 3, BASE - BAR - 2);          // THE WALL: the bar of the T, and its stem down to the floor between the two doors
  const nudge = () => r.i(-1, 1);
  for (const [x, len, row] of [[29, 7, 35], [18, 7, 31], [6, 7, 27], [17, 7, 23], [29, 7, 21]]) b.plat(x + (row > 21 ? nudge() : 0), len, row);          // up the far (left) side, on to the top of the bar
  for (const [x, w, h] of [[55, 3, 2], [71, 3, 3], [86, 3, 2]]) b.block(x + nudge(), BAR - h, w, h);          // stumps of columns along the top of the bar, to be jumped
  b.plat(45 + nudge(), 6, 14).plat(61 + nudge(), 7, 12).plat(78 + nudge(), 6, 14).plat(106, 6, 14);          // the upper galleries
  b.plat(50 + nudge(), 6, 35).plat(68 + nudge(), 6, 33).plat(80 + nudge(), 5, 36);          // and little ones over the dance floor, under the bar
  for (const [x, len, row] of [[111, 6, 35], [105, 5, 31], [112, 6, 27], [106, 5, 23]]) b.plat(x, len, row);          // the right-hand side: down, and back up
  // SHORT STEPS, no more than three rows from where he stands, so that not every leap in the room wants the double jump (fixed places, no random numbers: the rest of the room is as it was)
  for (const [x, row, len = 3] of [[37, 38], [75, 38], [105, 37],          // off the floor
    [15, 29], [110, 29],          // half way up either side
    [50, 17], [84, 17],          // from the stumps on the wall up to the galleries
    [101, 19], [104, 16], [54, 13, 4]]) b.plat(x, len, row);          // and on to the two high galleries
  b.door(IN, BASE, 'h2', 3, 12, 'wood'); b.door(OUT, BASE, 'an', 3, 12, 'wood');
  const [UX, UY] = BALL_UPPER; b.plat(10, 4, UY + 4).ledge(2, 8, UY).door(UX, UY, 'uh', 3, 12, 'wood').d('cdl', UX - 2, UY, { keep: true });          // (its candles on the wall side: the Lady appears on the open side of him)  THE WAY IN FROM THE HIGH TOWER: a stone ledge high on the left-hand wall with a door to the Upper Hall, and one step up to it from the balconies
  for (const [x, row] of [[20, 2], [50, 2], [76, 2], [111, 2], [56, 24], [74, 24], [90, 24]]) b.d('chandelier', x, row, { len: row > 2 ? 2 : 3 + (x % 3) });
  const col = '#4a1c52'; for (const x of [9, 35, 63, 91]) b.d('banner', x, 2, { len: 6, color: col });
  for (const x of [5, 45, 63, 82, 101, 115]) b.d('cdl', x, BASE, { keep: true });
  for (const [x, y] of [[47, BAR], [67, BAR], [94, BAR], [12, 27]]) b.d('cdl', x, y, { keep: true });
  // the dancers: couples on the floor, up the far side, above the wall and over beyond its stem - none within half a screen of the doors.  (One struck down comes back after a while: ballroom.js)
  for (const [x, y] of [[56, 31], [70, 28], [44, 34], [22, 15], [11, 35], [34, 10], [66, 8], [92, 8], [54, 16], [104, 12], [24, 28], [80, 16], [113, 24]]) b.e('dancers', x + r.i(-2, 2), y + r.i(-1, 1));          // (13 couples; the last three are added after the rest, which stand where they stood)
  const meta = { abilities: ['djump'], back: BACK[spec.zone], entry: {}, start: { tx: IN, gy: BASE }, must: [{ tx: OUT, gy: BASE, name: 'the way out' }, { tx: 50, gy: BAR, name: 'the top of the wall' }, { tx: UX, gy: UY, name: 'the upper door' }], items: [] };
  b.def.meta = meta; b.def.entries = {};
  const ways = [{ tx: IN, gy: BASE }, { tx: OUT, gy: BASE }, { tx: UX, gy: UY }];
  for (const from of ways) { const v = validateRoom({ ...b.def, meta: { ...meta, start: from, must: [...ways.filter(w => w !== from).map(w => ({ ...w, name: 'another door' })), meta.must[1]] } }); if (!v.ok) return { ok: false, errs: v.errs, def: b.def }; }          // (proved from each of its doors to the others)
  const sp = checkSpawns(b.def); if (sp.length) return { ok: false, errs: sp, def: b.def };
  return { ok: true, def: b.def };
}

// ------------------------------------------------------------------------------------------------ THE ANTEROOM (one screen of the Great Hall, before the Phantom Stable)
// Down from the Ballroom into a quiet room: an altar to save at, candles, and the way on to the Stable.  Nothing to fight and nothing to find.  Stone shuts it off from the Gallery behind.
function genAnteroom(id, spec, r) {
  const W = 28, H = 14, BASE = 12;
  const b = new B(id, spec.name, spec.zone, W, H, { theme: 'hall', music: 'save', save: true, weather: 'dust', ambient: 0.42, tint: [0.07, 0.03, 0.02], vig: 0.6, horizon: BASE });
  b.floor(0, W, BASE).ceil(0, W, 2).rect(0, 0, 2, BASE);
  b.door(5, BASE, 'bl', 3, 12, 'wood'); b.e('altar', 15, BASE);
  b.d('cdl', 12, BASE, { keep: true }).d('cdl', 18, BASE, { keep: true }).d('banner', 12, 2, { len: 5, color: '#4a1c52' }).d('banner', 19, 2, { len: 5, color: '#4a1c52' }).d('img', 24, BASE, { img: 'dg_urn_' + r.i(1, 3), back: true });
  const meta = { abilities: [], back: BACK[spec.zone], entry: { R: { tx: W - 2, gy: BASE } }, start: { tx: 5, gy: BASE }, must: [{ tx: 15, gy: BASE, name: 'altar' }, { tx: W - 2, gy: BASE, name: 'the way on' }], items: [] };
  b.def.meta = meta; b.def.entries = { R: meta.entry.R };
  const v = validateRoom(b.def); if (!v.ok) return { ok: false, errs: v.errs, def: b.def };
  const sp = checkSpawns(b.def); if (sp.length) return { ok: false, errs: sp, def: b.def };
  return { ok: true, def: b.def };
}

// ------------------------------------------------------------------------------------------------ THE HIGH TOWER (out of the Entrance Hall's upper floor, at its right)
// One screen wide and five high, all of it climbing.  He walks in off the Hall's upper floor at the foot; half way up a landing runs out to the right, to the Upper Hall (and so to the top of the Ballroom); and at the top a
// door lets him out on to the roof of it all, the Pinnacle.  Planks three rows apart, working from side to side, so a single jump will do and the double jump takes them two at a time.
const TOWER_AT = { w: 24, h: 70, floor: 68, mid: 40, top: 10 };
function genKeepTower(id, spec, r) {
  const { w: W, h: H, floor: F, mid: M, top: TP } = TOWER_AT;
  const b = new B(id, spec.name, spec.zone, W, H, { ...spec.opts, horizon: F }); b.def.interior = true;
  b.floor(0, W, F).ceil(0, W, 2);
  const LANES = { L: [1, 3], C: [8, 10], R: [16, 17] }, steps = [];
  const flight = (lanes, from) => [...lanes].forEach((lane, i) => { const len = r.i(5, 6), x = Math.min(W - 1 - len, r.i(LANES[lane][0], LANES[lane][1])), row = from - 3 * i; steps.push({ x, len, row }); b.plat(x, len, row); });
  flight('CRCLCRCC', F - 3);          // up to the middle landing...
  flight('CLCRCLCRC', M - 3);          // ... and on to the top
  b.plat(11, W - 11, M).plat(9, W - 9, TP);          // the two landings
  b.def.sideExit = { tx: W - 2, gy: M };
  b.door(W - 8, TP, 'pn', 3, 12, 'crypt');
  for (const row of [F - 7, F - 16, F - 25, M - 6, M - 15, M - 24]) { b.d('dgtorch', 2, row); b.d('dgtorch', W - 3, row); }
  for (const [x, row] of [[5, F - 11], [18, F - 20], [5, M - 8], [18, M - 19]]) b.d('portrait', x + r.i(-1, 1), row, { ci: r.i(0, PORTRAIT_PEOPLE - 1), emo: r.pick([0, 0, 1, 4, 2, 3]), frame: r.i(0, 4) });
  b.d('brazier', 6, F).d('brazier', W - 5, F).d('brazier', 11, TP).d('banner', 5, 2, { len: 6, color: '#7a1e2a' }).d('img', 13, M, { img: 'gy_st5', back: true }).d('cdl', W - 5, M, { keep: true }).d('cdl', W - 3, TP, { keep: true });
  for (const k of [2, 6, 12]) { const s = steps[k]; b.e('zealot', s.x + (s.len >> 1), s.row); }
  b.e('bat', 5, F - 14).e('bat', 18, M + 6).e('bat', 6, M - 16).e('ghost', 12, M - 7);
  const meta = { abilities: ['djump'], back: BACK[spec.zone], entry: { L: { tx: 1, gy: F }, R: { tx: W - 2, gy: M } }, start: { tx: 3, gy: F }, must: [{ tx: W - 8, gy: TP, name: 'the door to the Pinnacle' }], items: [] };
  b.def.meta = meta; b.def.entries = { L: meta.entry.L, R: meta.entry.R };
  const v = validateRoom(b.def); if (!v.ok) return { ok: false, errs: v.errs, def: b.def };
  const sp = checkSpawns(b.def); if (sp.length) return { ok: false, errs: sp, def: b.def };
  return { ok: true, def: b.def };
}

// ------------------------------------------------------------------------------------------------ THE WALLED STUDY (behind the Reading Gallery's sliding case)
// Two screens of a reader's room that was bricked up with the books still awake: a gallery of planks down the middle, with a chest on it, and another chest by the desk at the far end.
function genStudy(id, spec, r) {
  const W = 48, H = 14, BASE = 12, GY = 6;
  const b = new B(id, spec.name, spec.zone, W, H, { ...spec.opts, horizon: BASE });
  b.floor(0, W, BASE).ceil(0, W, 2).rect(W - 2, 0, 2, H);
  b.door(3, BASE, spec.parent, 0, 12, 'wood');
  b.plat(11, 4, BASE - 3).plat(16, 16, GY).plat(33, 4, BASE - 3);          // (the gallery, and the two steps up to it)
  b.e('chest', 24, GY, { contents: 'vas_salt', id: 'wst_vas' });
  b.e('chest', 42, BASE, { contents: 'tinctura', id: 'wst_tinct', secret: true });
  for (const x of [7, 10, 18, 21, 27, 30, 44]) b.d('bookcase', x, BASE, { back: true });
  for (const x of [18, 21, 27, 30]) b.d('bookcase', x, GY, { back: true });
  b.d('rug', 38, BASE, { w: 128 }).d('armchair', 35.5, BASE).d('table', 38.5, BASE);
  for (const x of [14, 34]) b.d('dgtorch', x, 5);
  for (const [x, row] of [[6, BASE], [17, GY], [31, GY], [45, BASE]]) b.d('cdl', x, row, { keep: true });
  b.e('tome', 14, 4).e('tome', 34, 5).e(r.chance(0.5) ? 'grimoire' : 'tome', 25, 9);
  const meta = { abilities: [...spec.abilities], back: BACK[spec.zone], entry: {}, start: { tx: 3, gy: BASE }, must: [{ tx: 24, gy: GY, name: 'the chest on the gallery' }, { tx: 42, gy: BASE, name: 'the chest by the desk' }], items: [] };
  b.def.meta = meta; b.def.entries = {};
  const v = validateRoom(b.def); if (!v.ok) return { ok: false, errs: v.errs, def: b.def };
  const sp = checkSpawns(b.def); if (sp.length) return { ok: false, errs: sp, def: b.def };
  return { ok: true, def: b.def };
}

// ------------------------------------------------------------------------------------------------ THE SITTERS' ROOM (behind a portrait in the gallery: sitters.js)
// Three screens, flat, every lamp lit: five great pictures along the back wall, a bell-rope at each end, and two chests between the pictures that the two bells unlock.
function genSitters(id, spec, r) {
  const W = 72, H = 14, BASE = 12, FR = [17, 27, 37, 47, 57];
  const b = new B(id, spec.name, spec.zone, W, H, { ...spec.opts, horizon: BASE });
  b.floor(0, W, BASE).ceil(0, W, 2).rect(W - 2, 0, 2, H);
  b.door(3, BASE, spec.parent, 0, 12, 'wood');
  FR.forEach((x, n) => { b.d('sitframe', x, BASE, { n }); b.e('sitter', x, BASE, { n }); });
  b.e('bellpull', 9, BASE, { i: 0 }).e('bellpull', W - 7, BASE, { i: 1 });
  b.e('chest', 32, BASE, { contents: 'tinctura', id: 'sit_tinct', lock: 'sit_done', secret: true }).e('chest', 42, BASE, { contents: 'vas_torch', id: 'sit_vas', lock: 'sit_done' });
  for (const x of [13, 22, 32, 42, 52, 61]) b.d('dgtorch', x, 6);
  for (const x of [22, 37, 52]) b.d('chandelier', x, 2, { len: 1 });
  b.d('rug', 37, BASE, { w: 720 });
  for (const x of [13, 61]) b.d('banner', x, 2, { len: 4, color: '#4a1c52' });
  b.d('img', W - 4, BASE, { img: 'dg_urn_' + r.i(1, 3), back: true });
  const meta = { abilities: ['djump'], back: BACK[spec.zone], entry: {}, start: { tx: 3, gy: BASE }, must: [{ tx: W - 7, gy: BASE, name: 'the far rope' }, { tx: 42, gy: BASE, name: 'the chest' }], items: [] };
  b.def.meta = meta; b.def.entries = {};
  const v = validateRoom(b.def); if (!v.ok) return { ok: false, errs: v.errs, def: b.def };
  const sp = checkSpawns(b.def); if (sp.length) return { ok: false, errs: sp, def: b.def };
  return { ok: true, def: b.def };
}

// ------------------------------------------------------------------------------------------------ THE BONE HALL (out of the Ossuary's foot, to the left)
// Six screens of bone, walked from the right.  Skeletons on the floor, bone wyrms in the air, two gaps full of spikes, and a high shelf (a double jump) with a chest.  Past a spur of bone hanging from the roof
// the last two screens are the great wyrm's: its heap at the far end holds two chests that stay shut while it lives.
function genBoneHall(id, spec, r) {
  const W = 144, H = 14, BASE = 12, PITS = [[58 + r.i(0, 2), 4], [96 + r.i(0, 2), 5]], LAIR = [2, 39];
  const b = new B(id, spec.name, spec.zone, W, H, { ...spec.opts, horizon: BASE });
  b.floor(0, PITS[0][0], BASE).pit(PITS[0][0], PITS[0][0] + PITS[0][1]).floor(PITS[0][0] + PITS[0][1], PITS[1][0], BASE).pit(PITS[1][0], PITS[1][0] + PITS[1][1]).floor(PITS[1][0] + PITS[1][1], W, BASE).ceil(0, W, 2).rect(0, 0, 2, H);
  for (let y = BASE - 3; y < BASE; y++) { b.put(W - 1, y, TILE.EMPTY); b.put(W - 2, y, TILE.EMPTY); }          // (the way back to the Ossuary)
  b.rect(2, BASE - 2, 10, 2).plat(17, 4, BASE - 4).plat(30, 4, BASE - 4);          // (the heap the chests stand on, and two shelves to fight it from)
  b.rect(LAIR[1], 2, 2, 4);          // (the spur of bone at the lair's mouth)
  b.e('chest', 4, BASE - 2, { contents: 'tinctura', id: 'bh_tinct', lock: 'bh_wyrm', secret: true }).e('chest', 8, BASE - 2, { contents: 'vas_dagger', id: 'bh_vas1', lock: 'bh_wyrm' });
  b.e('greatwyrm', 21, 5, { lair: LAIR, flag: 'bh_wyrm' });
  b.rect(50, BASE - 2, 3, 2).rect(114, BASE - 2, 4, 2);          // (mounds)
  b.plat(72, 4, BASE - 3).plat(79, 7, BASE - 7).plat(105, 4, BASE - 3).plat(PITS[1][0] + 1, 3, BASE - 3);          // (shelves; the high one is a double jump from the one beside it)
  b.e('chest', 83, BASE - 7, { contents: 'vas_marrow', id: 'bh_vas2' });
  const jit = () => r.i(-1, 1);
  for (const x of [47, 55, 69, 77, 88, 91, 110, 120, 126]) b.e('skeleton', x + jit(), BASE);
  b.e('skeleton', 106, BASE - 3).e('wyrm', 54, 5).e('wyrm', 89 + jit(), 5).e('wyrm', 123 + jit(), 5).e('fireskull', 68, 7).e('fireskull', 109, 7);
  for (const x of [65, 94, 132]) b.e('barrel', x + jit(), BASE, { drop: 'coin' });
  for (const x of [6, 25, 44, 62, 81, 100, 118, 136]) b.torches([x], 5);
  for (const x of [2, 11, 13, 36, 43, 57 - 2, 75, 94, 111, 129, 138]) if (r.chance(0.8)) b.d('img', x, x < 12 ? BASE - 2 : BASE, { img: 'dg_urn_' + r.i(1, 3), back: true });
  for (const x of [3, 10]) b.d('cdl', x, BASE - 2, { keep: true });
  const t = spec.mods.find(m => m.t === 'tablet'); b.tablet(W - 8, BASE, t.text, t.id);
  b.def.interior = true; b.def.boneWalls = true;
  const meta = { abilities: [...spec.abilities], back: BACK[spec.zone], must: [{ tx: 8, gy: BASE - 2, name: 'the hoard' }, { tx: 83, gy: BASE - 7, name: 'the chest on the high shelf' }, { tx: W - 8, gy: BASE, name: 'tablet' }], items: [], entry: { R: { tx: W - 2, gy: BASE } } };
  meta.start = meta.entry.R; b.def.meta = meta; b.def.entries = { R: meta.entry.R };
  const v = validateRoom(b.def); if (!v.ok) return { ok: false, errs: v.errs, def: b.def };
  const back = validateRoom({ ...b.def, meta: { ...meta, entry: {}, start: { tx: 8, gy: BASE - 2 }, must: [{ ...meta.entry.R, name: 'the way back' }] } }); if (!back.ok) return { ok: false, errs: back.errs, def: b.def };
  const sp = checkSpawns(b.def); if (sp.length) return { ok: false, errs: sp, def: b.def };
  return { ok: true, def: b.def };
}

// ------------------------------------------------------------------------------------------------ THE UPPER HALL (from the High Tower's middle landing to the top of the Ballroom)
// Two screens of quiet gallery with a shelf of stone high on its wall (a double jump from a plank), where a Vas Multiplicationis stands: the first of the two for daggers.
function genUpperHall(id, spec, r) {
  const W = 48, H = 14, BASE = 12, DX = W - 6, SX = 22 + r.i(-2, 2);
  const b = new B(id, spec.name, spec.zone, W, H, { ...spec.opts, horizon: BASE });
  b.floor(0, W, BASE).ceil(0, W, 2).rect(W - 2, 0, 2, H);
  b.plat(SX - 5, 3, BASE - 3).ledge(SX, 7, BASE - 7);
  b.e('chest', SX + 3, BASE - 7, { contents: 'vas_dagger', id: 'uh_vas' });
  b.d('cdl', SX + 1, BASE - 7, { keep: true }).d('cdl', SX + 5, BASE - 7, { keep: true });
  b.door(DX, BASE, 'bl', 3, 12, 'wood');
  for (const x of [6, 17, 33, 39]) b.d('dgtorch', x, 7);
  for (const x of [10, 36]) b.d('chandelier', x, 2, { len: 1 });
  for (const x of [8, 31]) b.d('portrait', x, BASE - 3, { ci: r.i(0, PORTRAIT_PEOPLE - 1), emo: r.pick([0, 1, 1, 4, 2]), frame: r.i(0, 4) });
  b.d('banner', 14, 2, { len: 5, color: '#4a1c52' }).d('img', 3, BASE, { img: 'dg_urn_' + r.i(1, 3), back: true }).d('img', SX + 3, BASE, { img: 'dg_pillar_' + r.i(1, 4), back: true }).d('img', DX - 5, BASE, { img: 'gy_st3', back: true });
  b.d('cdl', DX - 3, BASE, { keep: true }).d('cdl', DX + 3, BASE, { keep: true });
  b.e('ghost', 14, 7).e('zealot', 33, BASE).e('bat', 38, 3);
  const meta = { abilities: ['djump'], back: BACK[spec.zone], entry: { L: { tx: 1, gy: BASE } }, start: { tx: 3, gy: BASE }, must: [{ tx: DX, gy: BASE, name: 'the door to the Ballroom' }], items: [{ id: 'uh_vas', tx: SX + 3, gy: BASE - 7, needs: 'djump' }] };          // (in a chest)
  b.def.meta = meta; b.def.entries = { L: meta.entry.L };
  const v = validateRoom(b.def); if (!v.ok) return { ok: false, errs: v.errs, def: b.def };
  const sp = checkSpawns(b.def); if (sp.length) return { ok: false, errs: sp, def: b.def };
  return { ok: true, def: b.def };
}

// ------------------------------------------------------------------------------------------------ THE PINNACLE (on the roof of the High Tower: the highest place in the castle)
// Two screens wide and three high, open to the storm, in the Parapets' look and with their music.  A spire stands in the middle of the roof, and planks go up round it and out over the drop to the little floor at its head,
// where a Tinctura Exaltationis waits.  The double jump is all it asks.  A fall lands him on the roof again: only the climb is lost.  The view behind sinks as he goes up (world.js drawVista, def.aloft), and cloud drifts across him (skyclouds.js).
const PIN = { w: 48, h: 42, floor: 40, spire: 22, door: 40, top: 7 };
const PIN_STEPS = [[29, 5, 36], [36, 5, 32], [28, 4, 28], [18, 4, 25], [8, 4, 21], [2, 4, 17], [11, 4, 14], [20, 4, 11], [29, 4, 9]];          // [column, length, row], from the roof up
function genPinnacle(id, spec, r) {
  const { w: W, h: H, floor: F, spire: SX, door: DX, top: TP } = PIN;
  const b = new B(id, spec.name, spec.zone, W, H, { ...spec.opts, theme: 'parapet', horizon: F }); b.def.aloft = true;
  b.floor(0, W, F);
  for (const [x, len, row] of PIN_STEPS) b.plat(Math.max(1, x + r.i(-1, 1)), len, row);
  b.plat(SX - 2, 5, TP);
  b.e('chest', SX, TP, { contents: 'tinctura', id: 'pn_tinct' });
  for (let x = 0; x < W; x++) battlement(b, x, F, i => i >= 0 && i < W);
  b.d('spire', SX, F, { tall: (F - 2) * 16, back: true });
  b.door(DX, F, 'kt', 3, 12, 'crypt');
  b.d('brazier', 6, F).d('brazier', W - 4, F);
  for (const [x, row, pole, len] of [[3, F, 62, 40], [W - 2.5, F, 50, 30], [SX - 3.1, 18, 16, 30], [SX + 3.1, 27, 16, 34]]) b.d('pennant', x, row, { pole, len, back: true });
  b.e('bat', 6, 11).e('bat', 41, 21);
  const meta = { abilities: ['djump'], back: BACK[spec.zone], entry: {}, start: { tx: DX, gy: F }, must: [{ tx: SX, gy: TP, name: 'the head of the spire' }], items: [] };
  b.def.meta = meta; b.def.entries = {};
  const v = validateRoom(b.def); if (!v.ok) return { ok: false, errs: v.errs, def: b.def };
  const sp = checkSpawns(b.def); if (sp.length) return { ok: false, errs: sp, def: b.def };
  return { ok: true, def: b.def };
}
// (the map: the tower, the hall and the Pinnacle must have come out where the doorways say they are)
function joinHigh(rooms) {
  const { h1, kt, uh, pn, bl } = rooms; if (!kt || !uh || !pn || !bl) return ['the High Tower is missing a room'];
  const at = (a, dx, dy) => a.map.x === dx && a.map.y === dy, errs = [];
  if (!at(kt, h1.map.x + mapCells(h1).cw, h1.map.y - 4)) errs.push('the High Tower does not stand off the upper floor of the Entrance Hall');
  if (!at(uh, kt.map.x + 1, kt.map.y + 2)) errs.push('the Upper Hall does not leave the middle of the High Tower');
  if (!at(bl, uh.map.x + mapCells(uh).cw, uh.map.y)) errs.push('the Upper Hall does not reach the Ballroom');
  if (!at(pn, kt.map.x - 1, kt.map.y - mapCells(pn).ch)) errs.push('the Pinnacle is not on top of the High Tower');
  return errs;
}

// ------------------------------------------------------------------------------------------------ THE DEEP GRAVES (under the Quiet Corner, over the far end of the Bone Hall)
// A late short cut, two cells by three, all of it under the ground.  TOP: rock under the churchyard, coffin ends and roots through its roof, and a hole in the floor at the far end.  MIDDLE: the buried dead, a bed of
// spikes to leap, and the door to THE GREAT WORK, which opens only to the Sulphur (as the Alchemist's door waits for the Athanor): a chamber of its own where four turning stones hold BRIMSTONE.  BOTTOM: the stone
// turns to bone (def.boneFrom, row by row); a second bed of spikes, too wide for anything but a double jump and a dash, lies between the foot of the way down and the door to the Bone Hall.  Walked either way.
// joinBarrow, once the map is drawn, hangs the doors to the Quiet Corner and the Bone Hall.
export const BARROW = { w: 48, h: 42, a: 12, b: 26, c: 39, hole: [38, 44], spikes: [17, 24], gap: [17, 26], up: [5, 12], down: [40, 39], vault: [28, 26] };          // (a, b, c: the standing rows of the three floors; hole, spikes, gap: [first column, last + 1]; up, down, vault: [column, standing row] of the three doors)
export const WORK = { w: 30, door: 3, stones: [11, 14, 17, 20], chest: 25 };
function genBarrow(id, spec, r) {
  const { w: W, h: H, a: A, b: Bf, c: C, hole: [LX, LR], spikes: [S0, S1], gap: [G0, G1], up: [UX, UY], down: [NX, NY], vault: [VX, VY] } = BARROW;
  const b = new B(id, spec.name, spec.zone, W, H, { ...spec.opts, theme: 'cave', horizon: C });
  Object.assign(b.def, { barrow: true, rockWalls: true, graves: true, boneWalls: true, boneFrom: Bf + 2, boneFull: C + 3, interior: true });
  b.rect(0, 0, 2, H).rect(W - 2, 0, 2, H).rect(2, 0, W - 4, 4);          // (the walls, and the ground of the churchyard overhead)
  b.rect(2, A, LX - 2, 2).rect(LR, A, W - 2 - LR, 2);          // (the first floor, with a hole in it)
  b.rect(8, Bf, S0 - 8, 2).rect(S0, Bf + 1, S1 - S0, 1, TILE.SPIKE).rect(S0, Bf + 2, S1 - S0, 1).rect(S1, Bf, W - 2 - S1, 2);          // (the second floor: open at its left end, down to the bone)
  b.floor(2, G0, C).floor(G1, W - 2, C).rect(G0, C + 1, G1 - G0, 1, TILE.SPIKE).rect(G0, C + 2, G1 - G0, 1);          // (the bone floor, and a bed of spikes across it)
  // the planks: back up through the hole, and up the left-hand shaft from the bone
  b.plat(42, 4, A + 10).plat(38, 3, A + 6).plat(40, 4, A + 3);
  b.plat(2, 4, C - 4).plat(5, 3, C - 8).plat(2, 4, C - 11);
  b.d('cdl', UX - 2, A, { keep: true }).d('img', 13, A, { img: 'dg_urn_1', back: true }).d('cdl', 20, A, { keep: true }).d('img', 33, A, { img: 'dg_urn_3', back: true }).d('cdl', 36, A, { keep: true });
  b.d('brazier', 34, Bf).d('brazier', 12, Bf).d('img', 40, Bf, { img: 'dg_urn_2', back: true });
  b.d('cdl', 8, C, { keep: true }).d('img', 11, C, { img: 'dg_urn_' + r.i(1, 3), back: true }).d('brazier', 14, C).d('brazier', 31, C).d('cdl', NX - 3, C, { keep: true }).d('cdl', NX + 3, C, { keep: true });
  b.e('ghoul', 30, A); b.e('bat', 17, 6);
  b.e('skeleton', 34, Bf); b.e('skeleton', 35, C); b.e('fireskull', 9, C - 6);
  // its three doors (where the first two lead is filled in by joinBarrow).  reqs: what it takes to get from one of them to the others - for the tests that walk the castle
  for (const [x, gy, to, tag, tx, tgy, reqs] of [[UX, UY, 'hr', 'barrow_up_back', 3, 12, ['djump', 'dash']], [NX, NY, 'bh', 'barrow_down_back', 3, 12, ['djump', 'dash']], [VX, VY, 'gw', 'barrow_vault', WORK.door, 12, null]]) { b.door(x, gy, to, tx, tgy, 'crypt'); patchDoor(b, { tag, reqs: reqs || undefined, lock: reqs ? undefined : ['got_ember'] }); }
  b.d('sigils', VX, VY, { flags: ['got_ember'] });          // (the Sulphur's sign over the door of the Great Work: it opens to whoever has the Sulphur)
  b.def.meta = { abilities: ['djump'], back: ['djump', 'dash'], entry: { L: null, R: null }, start: { tx: UX, gy: UY }, must: [], items: [] };
  b.def.entries = { L: null, R: null };
  const v = validateRoom(b.def); if (!v.ok) return { ok: false, errs: v.errs, def: b.def };
  // PROVED, each with the hero's own leaps: with a double jump and a dash every door can be reached from every other, both ways; with the double jump alone the bed of spikes at the bottom is not to be crossed
  const fail = why => ({ ok: false, errs: [why], def: b.def });
  const look = abil => { const room = roomOf(b.def), S = surfaces(room), at = (x, gy) => S.id[gy * W + x]; return { at, from: (x, gy) => reach(room, S, [at(x, gy)], abil) }; };
  const up = [UX, UY], down = [NX, NY], vault = [VX, VY], bone = [10, C];
  { const o = look(['djump', 'dash']), top = o.from(...up), foot = o.from(...down), crypt = o.from(...vault);
    if (!top.has(o.at(...down)) || !top.has(o.at(...vault))) return fail('the churchyard does not lead down to the two lower doors');
    if (!foot.has(o.at(...up)) || !foot.has(o.at(...vault))) return fail('there is no climbing up from the Bone Hall door');
    if (!crypt.has(o.at(...up)) || !crypt.has(o.at(...down))) return fail('there is no getting away from the door of the Great Work'); }
  { const o = look(['djump']); if (!o.from(...up).has(o.at(...vault))) return fail('the door of the Great Work wants more than a double jump');
    if (o.from(...bone).has(o.at(...down)) || o.from(...down).has(o.at(...bone))) return fail('the bed of spikes at the bottom can be crossed without the dash'); }
  const sp = checkSpawns(b.def); if (sp.length) return fail(sp[0]);
  return { ok: true, def: b.def };
}
// THE GREAT WORK: a small crypt in the rock.  Four stones, each with a jewel that a blow turns; set black, white, golden yellow and red from the left, they open the chest (see colorstones.js).
function genGreatWork(id, spec, r) {
  const Q = WORK, H = 14, BASE = 12;
  const b = new B(id, spec.name, spec.zone, Q.w, H, { ...spec.opts, theme: 'cave', horizon: BASE });
  Object.assign(b.def, { barrow: true, rockWalls: true, interior: true });
  b.floor(0, Q.w, BASE).ceil(0, Q.w, 3).rect(0, 0, 1, H).rect(Q.w - 1, 0, 1, H);
  b.door(Q.door, BASE, 'dg', BARROW.vault[0], BARROW.vault[1], 'crypt');
  b.e('chest', Q.chest, BASE, { contents: 'brimstone', id: 'dg_chest', lock: 'dg_stones' });
  const goal = [0, 2, 4, 5];          // (black, white, golden yellow, red)
  Q.stones.forEach((x, i) => { let c = r.i(0, 5); if (c === goal[i]) c = (c + 1 + r.i(0, 4)) % 6; b.e('colorstone', x, BASE, { i, c, flag: 'dg_stones' }); });
  for (const x of [8, 23]) b.d('cdl', x, BASE, { keep: true });
  b.d('img', 27.5, BASE, { img: 'dg_urn_2', back: true });
  b.def.meta = { abilities: [], entry: {}, start: { tx: Q.door, gy: BASE }, must: [{ tx: Q.chest, gy: BASE, name: 'chest' }], items: [] }; b.def.entries = {};
  const v = validateRoom(b.def); if (!v.ok) return { ok: false, errs: v.errs, def: b.def };
  const sp = checkSpawns(b.def); if (sp.length) return { ok: false, errs: sp, def: b.def };
  return { ok: true, def: b.def };
}
// THE PIT IN THE QUIET CORNER (the gravedigger's): the room is made two rows deeper than the ground it had, so that nothing above it moves and it takes no more of the map; near its right-hand end a pit is cut, five
// tiles wide and three deep (one leap gets the hero out), with the door to the Deep Graves standing in its floor.  The dug earth and the spade are to its left, where he comes from, and the spade has a note on it.
// def.camFloor keeps the view where it always was; def.dip lets it sink while he is near the pit, so that he can see down into it.
const PIT_W = 5, PIT_D = 3;
function digPit(R, mine) {
  const W = R.w, H = R.h, gy = H - 2, KEPT = new Set(['tablet', 'statue', 'skull', 'chest', 'altar', 'lever', 'upgrade', 'waystone']);
  const near = (x, P) => x >= P - 3 && x <= P + PIT_W + 1;
  let P = W - PIT_W - 2;
  while (P >= 6 && (R.spawns.some(s => KEPT.has(s.type) && near(s.x, P)) || R.doors.some(d => Math.abs(d.x - (P + 1)) < 9))) P--;
  if (P < 6) return false;
  const HH = gy + PIT_D + 1, tiles = new Uint8Array(W * HH).fill(TILE.SOLID); tiles.set(R.tiles);          // (one row under the pit's floor, no more)
  for (let x = P - 3; x <= P + PIT_W + 1; x++) for (let y = gy - 5; y < gy; y++) tiles[y * W + x] = TILE.EMPTY;          // (a low rock or two may stand there)
  for (let x = P; x < P + PIT_W; x++) for (let y = gy; y < gy + PIT_D; y++) tiles[y * W + x] = TILE.EMPTY;
  const trial = { ...R, tiles, h: HH, doors: [...R.doors], decos: R.decos.filter(d => d.t === 'door' || d.t === 'sigils' || d.x < (P - 3) * 16 - 12 || d.x > (P + PIT_W + 2) * 16 + 12), spawns: R.spawns.filter(s => KEPT.has(s.type) || !near(s.x, P)) };
  const b = Object.assign(Object.create(B.prototype), { def: trial, w: W, h: HH });
  b.door(P + 1, gy + PIT_D, 'dg', mine[0], mine[1], 'pit'); Object.assign(trial.doors[trial.doors.length - 1], { tag: 'barrow_up' });
  b.d('gravepit', P, gy, { x: P * 16, w: PIT_W * 16, d: PIT_D * 16 }).d('gravedig', P, gy, { x: P * 16, w: PIT_W * 16 });
  b.e('tablet', P - 1, gy, { id: 'tabundertaker', narr: true, text: 'A note is tied to the handle of the spade, written in haste. ~ I dig no further. My spade has broken into a passage older than any grave here, and in it, a door. A chill comes up from below that is not of this earth.  - the Undertaker' });
  // PROVED: he can get to the door at the bottom, and from there back to where he came in
  const walk = roomOf(trial), S = surfaces(walk), at = (x, y) => S.id[y * W + x], start = at(R.meta.start.tx, R.meta.start.gy), foot = at(P + 1, gy + PIT_D);
  if (foot < 0 || !reach(walk, S, [start], R.meta.abilities).has(foot) || !reach(walk, S, [foot], R.meta.abilities).has(start)) return false;
  Object.assign(R, { tiles, h: HH, doors: trial.doors, decos: trial.decos, spawns: trial.spawns, horizon: R.horizon ?? gy * 16, camFloor: H * 16, rockWalls: true, rockFrom: gy + 1, dip: [P * 16 - 112, W * 16] });
  return true;
}

// ITS PLACE ON THE MAP, AND THE TWO DOORS THAT LEAD INTO IT (after layoutMap and the other joins, so that every other room stays where it is).  It hangs under the Quiet Corner with the Bone Hall's far end under it.  No random
// numbers: both rooms are stone for stone what they were.  -> a list of what could not be done (it should be empty)
function joinBarrow(rooms) {
  const { dg, hr, bh } = rooms; if (!dg || !hr || !bh) return ['the Deep Graves have nothing to join'];
  const cw = R => mapCells(R).cw, ch = R => mapCells(R).ch, W = cw(dg), H = ch(dg), top = hr.map.y + ch(hr);
  const taken = new Set(); for (const o of Object.values(rooms)) if (o !== dg && !o.hidden && o.map) for (let j = 0; j < ch(o); j++) for (let i = 0; i < cw(o); i++) taken.add((o.map.x + i) + ',' + (o.map.y + j));
  const free = ([x, y]) => x >= 0 && !Array.from({ length: W * H }, (_, k) => (x + k % W) + ',' + (y + Math.floor(k / W))).some(k => taken.has(k));
  // right under the Quiet Corner if it can be, sliding sideways as far as it must, and only then further down
  const spots = []; for (let down = 0; down < 6; down++) for (const x of [hr.map.x + 1, bh.map.x, hr.map.x, bh.map.x - 1, hr.map.x + 2, hr.map.x - 1, hr.map.x + 3, hr.map.x - 2, hr.map.x + 4, hr.map.x - 3]) spots.push([x, top + down]);
  const at = spots.find(free);
  if (!at) return ['no place on the map for the Deep Graves'];
  dg.map = { x: at[0], y: at[1] };
  const set = (R, rows, order, kind, tag, mine) => {
    const walk = roomOf(R), S = surfaces(walk), seen = reach(walk, S, [S.id[R.meta.start.gy * R.w + R.meta.start.tx]], R.meta.abilities);
    const spots = []; for (let c = 2; c < R.w - 1; c++) for (const gy of rows) spots.push([c, gy]); spots.sort(order);
    const trial = { ...R, doors: [...R.doors], decos: [...R.decos], spawns: [...R.spawns] }, as = Object.assign(Object.create(B.prototype), { def: trial, w: R.w, h: R.h });
    if (!lateDoor(as, { to: 'dg', kind }, S, seen, spots)) return false;
    R.doors = trial.doors; R.decos = trial.decos; R.spawns = trial.spawns;
    const door = R.doors[R.doors.length - 1]; Object.assign(door, { tag, tx: mine[0], tgy: mine[1] });
    Object.assign(dg.doors.find(d => d.room === R.id), { tx: door.x, tgy: door.gy });
    return true;
  };
  const errs = [];
  if (!digPit(hr, BARROW.up)) errs.push('no ground in the Quiet Corner for the pit');
  else { const d = hr.doors.find(q => q.tag === 'barrow_up'); Object.assign(dg.doors.find(q => q.room === 'hr'), { tx: d.x, tgy: d.gy }); }
  if (!set(bh, [12], (p, q) => p[0] - q[0], 'crypt', 'barrow_down', BARROW.down)) errs.push('no floor in the Bone Hall for its door');
  // the Great Work beside the middle of the Deep Graves (its door is there), or as near it as there is a free cell
  const gw = rooms.gw; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) taken.add((dg.map.x + i) + ',' + (dg.map.y + j));
  const near = [[W, 1], [-1, 1], [W, 0], [W, 2], [-1, 2], [-1, 0], [W + 1, 1], [W + 1, 0], [W + 1, 2], [1, H], [0, H], [1, H + 1], [0, H + 1]].map(([x, y]) => [dg.map.x + x, dg.map.y + y]).find(([x, y]) => x >= 0 && !taken.has(x + ',' + y));
  if (!gw || !near) errs.push('no place on the map for the Great Work'); else gw.map = { x: near[0], y: near[1] };
  return errs;
}

// ------------------------------------------------------------------------------------------------ THE HOUSEHOLD VAULTS, AND THE RIDDLE ROOMS
// Four rooms that each keep a Tinctura Exaltationis behind a riddle (the words are in dialogue.txt):
//   the Hall of Years, at the end of the Household Vaults under the Catacombs (riddles.js): a statue that has forgotten the year, and four slabs to carve a numeral into;
//   the Belfry, over the two bell towers, its door at the head of the Bell Tower Descent (belfry.js): four bells, to be answered bell for bell;
//   the Steam Manifold, off the Escapement (steampipes.js): three wheels that turn the pipes over the wall, and steam to bring through;
//   the Limner's Room, off the Portrait Gallery (limner.js): five painted faces to be set as a letter in the Lady's hand says they were.
// Late rooms: the map places them after everything else (joinVaults, joinNear), so no other room is moved by them, and the door each gets in an old room is set on clear floor with no random number drawn.
export const VAULTS = { w: 72, at: [66], rooms: ['yr'] };          // (the hall's doors, and the room each one leads to)
const LATE = { cr: { parents: ['vd'], top: true, right: true, over: ['v3', 'vd'], kind: 'wood' }, kq: { parents: ['k1', 'k3', 'k2'], kind: 'wood' }, lk: { parents: ['h2', 'h1'], kind: 'wood' } };          // (where the others hang: the room they are off, and the door's look.  top: by the way in at the top of a shaft)
const RIDDLES = { year: { w: 34, lock: 'yr_set' }, carillon: { w: 48, lock: 'cr_set' }, pipes: { w: 38, lock: 'pp_set' }, likeness: { w: 52, lock: 'lk_set' } };
function genVaults(id, spec, r) {
  const V = VAULTS, W = V.w, H = 14, BASE = 12;
  const b = new B(id, spec.name, spec.zone, W, H, { ...spec.opts, horizon: BASE, indoor: true });
  b.floor(0, W, BASE).ceil(0, W, 2).door(3, BASE, 'u4', 3, BASE, 'crypt');          // (the way back up; its place in the Catacombs is set by joinVaults)
  V.at.forEach((x, i) => b.door(x, BASE, V.rooms[i], 3, BASE, 'crypt'));
  b.torches([10, 24, 44, 60], 6);
  b.e('watcher', 34, BASE, { spots: [130, 362, 570, 746, 944] });          // (something in the dark of the back wall, between the pillars: watcher.js)
  for (const x of [14, 30, 40, 52]) b.d('column', x, BASE, { back: true });
  for (const x of [19, 35, 56]) b.d('img', x, BASE, { img: 'dg_urn_' + r.i(1, 3), back: true });
  b.e('skeleton', 20, BASE).e('skeleton', 47, BASE).e('ghost', 34, 8).e('bat', 66, 6);
  b.def.meta = { abilities: [...(spec.abilities || [])], entry: {}, start: { tx: 3, gy: BASE }, must: V.at.map(x => ({ tx: x, gy: BASE, name: 'door' })), items: [] }; b.def.entries = {};
  const v = validateRoom(b.def); if (!v.ok) return { ok: false, errs: v.errs, def: b.def };
  const sp = checkSpawns(b.def); if (sp.length) return { ok: false, errs: sp, def: b.def };
  return { ok: true, def: b.def };
}
const ORDINAL = ['first', 'second', 'third', 'fourth', 'fifth'];
const MOOD_WORDS = [['laughed aloud', 'smiled, for the limner told a jest', 'was glad, and did not hide it'], ['sat grave and still', 'kept a calm face that told nothing', 'looked on without a flicker'], ['wept, and would not hide it', 'wore a look of such sorrow', 'grieved, though none would say why'], ['glared at the limner', 'was in a black rage', 'scowled through the whole sitting']];
function genRiddle(id, spec, r) {
  const K = spec.riddle, W = RIDDLES[K].w, H = 14, BASE = 12, chest = W - 4, lock = RIDDLES[K].lock;
  const b = new B(id, spec.name, spec.zone, W, H, { ...spec.opts, horizon: BASE, indoor: true });
  b.floor(0, W, BASE).ceil(0, W, 2).door(3, BASE, spec.parent, K === 'year' ? VAULTS.at[spec.slot] : 0, BASE, K === 'year' ? 'crypt' : LATE[id].kind);          // (its place in the old room it is off is set by joinNear)
  b.torches(K === 'likeness' ? [6, 45] : [7, chest - 3], 6);
  if (K !== 'likeness' && K !== 'carillon') b.d('column', 5.5, BASE, { back: true });
  if (K === 'year') {
    b.e('riddlestatue', 10, BASE, { flag: lock });
    const v = [0, 1, 2, 3].map(() => r.i(0, 9)); if (v.join('') === '1541') v[0] = 2;          // (the slabs start at some other year)
    v.forEach((n, i) => b.e('yearslab', 15 + i * 3, BASE, { i, v: n, flag: lock }));
    b.d('img', 27, BASE, { img: 'dg_urn_' + r.i(1, 3), back: true });
  } else if (K === 'carillon') {
    const seq = []; for (let i = 0; i < 6; i++) { let n = r.i(0, 3); if (n === seq[i - 1] && r.chance(0.7)) n = (n + 1 + r.i(0, 2)) % 4; seq.push(n); }
    const AT = [15, 21, 27, 33];          // (four arches, and a bell in each: near enough together to be seen at once)
    b.e('belfrywall', 24, BASE, { w: W * 16, arches: AT });
    b.e('carillon', 24, BASE, { seq, flag: lock });
    AT.forEach((x, i) => b.e('carillonbell', x, BASE, { i }));
    b.e('tablet', 7, BASE, { id: 'tabknell', narr: true, plate: true, text: 'A brass plate: STRIKE A BELL, AND THE HOUSEHOLD RINGS ITS KNELL. ~ Answer it, bell for bell. It rings a little longer each time.' });
  } else if (K === 'pipes') {
    const P = makePipes(r); if (!P) return { ok: false, errs: ['no pipes could be laid'], def: b.def };
    b.e('pipeworks', 19, BASE, { cells: P.cells, inRow: P.inRow, outRow: P.outRow, flag: lock });
    [14, 19, 24].forEach((x, i) => b.e('pipegear', x, BASE, { i }));
    b.e('tablet', 7, BASE, { id: 'tabpipes', narr: true, plate: true, text: 'A brass plate, green with age: LET THE STEAM THROUGH, FROM THE BOILER TO THE VENT. ~ The wheels on the floor turn the pipes above. Strike one, and see which it moves.' });
  } else {
    const who = r.shuffle([1, 2, 4, 7, 8, 9, 10]).slice(0, 5), goal = who.map(() => r.i(0, 3)), start = goal.map(g => (g + r.i(1, 3)) % 4);          // (five of the castle's painted people; every face starts wrong)
    who.forEach((ci, i) => b.e('limnerframe', 13 + i * 7, BASE, { i, ci, frame: r.i(0, 4), m: start[i], goal: goal[i], flag: lock }));
    const says = goal.map((g, i) => 'The ' + ORDINAL[i] + ' ' + MOOD_WORDS[g][r.i(0, 2)] + '.');
    const text = ['A journal lies open on the desk. No name is written in it.', 'The limner came at the end of that summer, and had the five of them sit for him, one by one.', 'The faces have slipped since. Here is how each one looked, from the left.',
      says[0] + ' ' + says[1], says[2] + ' ' + says[3], says[4], 'Set them as they were painted, and the house may remember itself.'].join(' ~ ');
    b.d('table', 8, BASE, { tome: true }); b.e('limnerletter', 8, BASE, { id: 'tablimner', text });
  }
  b.e('chest', chest, BASE, { contents: 'tinctura', id: spec.tinct, lock });
  b.def.meta = { abilities: [], entry: {}, start: { tx: 3, gy: BASE }, must: [{ tx: chest, gy: BASE, name: 'chest' }], items: [] }; b.def.entries = {};
  const v = validateRoom(b.def); if (!v.ok) return { ok: false, errs: v.errs, def: b.def };
  const sp = checkSpawns(b.def); if (sp.length) return { ok: false, errs: sp, def: b.def };
  return { ok: true, def: b.def };
}
// ITS PLACE ON THE MAP, AND THE DOOR DOWN TO IT.  Under the Catacombs, as the free cells allow: the hall (three cells across) one row below them, the Hall of Years a row below its door.  The door in the Catacombs is set on their lower floor as
// nearly over the hall's own end as there is clear ground that can be walked to.  No random numbers.  -> a list of what could not be done (it should be empty)
function joinVaults(rooms) {
  const { cv, u4 } = rooms; if (!cv || !u4 || VAULTS.rooms.some(k => !rooms[k])) return ['the Household Vaults have nothing to join'];
  const cw = R => mapCells(R).cw, ch = R => mapCells(R).ch, CW = cw(cv), kin = [cv, ...VAULTS.rooms.map(k => rooms[k])], taken = new Set();
  for (const o of Object.values(rooms)) if (!kin.includes(o) && !o.hidden && o.map) for (let j = 0; j < ch(o); j++) for (let i = 0; i < cw(o); i++) taken.add((o.map.x + i) + ',' + (o.map.y + j));
  const colOf = i => Math.floor(VAULTS.at[i] / cv.w * CW), colAt = (R, m) => Math.round((m - R.map.x) / cw(R) * R.w - 0.5);
  const walk = roomOf(u4), S = surfaces(walk), seen = reach(walk, S, [S.id[u4.meta.start.gy * u4.w + u4.meta.start.tx]], u4.meta.abilities);
  let best = null;
  for (let y = u4.map.y + ch(u4); y < u4.map.y + ch(u4) + 4 && !best; y++) for (let x = u4.map.x - 2; x < u4.map.x + cw(u4); x++) {
    const cells = [[0, 0, cv], ...VAULTS.rooms.map((k, i) => [colOf(i), 1, rooms[k]])];
    if (cells.some(([dx, dy, R]) => Array.from({ length: cw(R) * ch(R) }, (_, k) => (x + dx + k % cw(R)) + ',' + (y + dy + Math.floor(k / cw(R)))).some(k => taken.has(k)))) continue;
    if (x + 0.15 < u4.map.x || x + 0.15 >= u4.map.x + cw(u4)) continue;          // (the hall's left end lies under the Catacombs)
    const target = colAt(u4, x + (3.5 / cv.w) * CW), spots = []; for (let tx = 6; tx < u4.w - 6; tx++) for (const gy of [24, 23, 25]) spots.push([tx, gy]);
    spots.sort((a, z) => Math.abs(a[0] - target) - Math.abs(z[0] - target));
    const trial = { ...u4, doors: [...u4.doors], decos: [...u4.decos], spawns: [...u4.spawns] }, as = Object.assign(Object.create(B.prototype), { def: trial, w: u4.w, h: u4.h });
    if (![2, 5, 10, u4.w].some(far => lateDoor(as, { to: 'cv', kind: 'crypt' }, S, seen, spots.filter(s => Math.abs(s[0] - target) <= far)))) continue;
    const door = trial.doors[trial.doors.length - 1], off = Math.abs(u4.map.x + (door.x + 0.5) / u4.w * cw(u4) - (x + 0.15)); if (!best || off < best.off) best = { x, y, trial, door, off };
    if (best.off < 0.6) break;
  }
  if (!best) return ['no place on the map, or no floor for its door, for the Household Vaults'];
  cv.map = { x: best.x, y: best.y }; VAULTS.rooms.forEach((k, i) => { rooms[k].map = { x: best.x + colOf(i), y: best.y + 1 }; });
  u4.doors = best.trial.doors; u4.decos = best.trial.decos; u4.spawns = best.trial.spawns;
  Object.assign(best.door, { tag: 'vaults', tx: 3, tgy: 12 }); Object.assign(cv.doors.find(d => d.room === 'u4'), { tx: best.door.x, tgy: best.door.gy });
  return [];
}
// THE LEDGE ON THE RIGHT at the head of the Bell Tower Descent lies across the shaft from the way in, and in some castles out of a jump's reach: a short plank half way (the first place that serves) sets that right
function bridgeRight(P, st, ground) {
  const reached = def => { const { S, seen } = ground(def); for (let x = P.w - 9; x < P.w - 1; x++) if (def.tiles[st.gy * P.w + x] === TILE.SOLID && seen.has(S.id[st.gy * P.w + x])) return true; return false; };
  if (reached(P)) return;
  for (const [len, dy] of [[2, 1], [3, 1], [2, 2], [3, 2], [3, 0], [4, 0], [6, 0]]) for (let px = 13; px <= P.w - 12 - len; px++) {
    const tiles = Uint8Array.from(P.tiles); let free = true;
    for (let i = 0; i < len; i++) { const at = (st.gy + dy) * P.w + px + i; if (tiles[at] !== TILE.EMPTY) free = false; tiles[at] = TILE.PLAT; }
    if (free && reached({ ...P, tiles }) && validateRoom({ ...P, tiles }).ok) { P.tiles = tiles; return; }
  }
}

// A RIDDLE ROOM OFF AN OLD ROOM (LATE): the nearest free cells of the map to that room (beside it, over it, under it), and a door on clear floor of its own, near the cells it lies in (or at the top of a shaft, by the way in).  No random
// numbers.  If the first room has no floor to spare (a lever or a tablet crowding the stretch he can walk to), the next in the list is tried.
function joinNear(rooms, id) {
  const R = rooms[id], L = LATE[id]; if (!R) return [id + ' has nothing to join'];
  const cw = X => mapCells(X).cw, ch = X => mapCells(X).ch, taken = new Set();
  for (const o of Object.values(rooms)) if (o !== R && !o.hidden && o.map) for (let j = 0; j < ch(o); j++) for (let i = 0; i < cw(o); i++) taken.add((o.map.x + i) + ',' + (o.map.y + j));
  for (const pid of L.parents) {
    const P = rooms[pid]; if (!P || !P.map) continue;
    const st = (P.meta && P.meta.start) || { tx: 3, gy: P.h - 2 }, ab = (P.meta && P.meta.abilities) || [], cands = [];
    const ground = def => { const walk = roomOf(def), S = surfaces(walk); return { S, seen: reach(walk, S, [S.id[st.gy * P.w + st.tx]], ab) }; };
    if (L.right) bridgeRight(P, st, ground);
    const ways = [ground(P)]; if (P.tiles.includes(TILE.GATE)) ways.push(ground(openGates(P)));          // (the floor he can walk to as it is: and, failing that, with every lever's gate in the room opened)
    for (let dy = -5; dy <= ch(P) + 4; dy++) for (let dx = -4; dx <= cw(P) + 3; dx++) {
      const x = P.map.x + dx, y = P.map.y + dy; let free = x >= 0 && y >= 0;          // (the map has no cells above or left of its first)
      for (let j = 0; j < ch(R) && free; j++) for (let i = 0; i < cw(R); i++) if (taken.has((x + i) + ',' + (y + j))) { free = false; break; }
      if (!free) continue;
      const gap = Math.max(P.map.x - (x + cw(R)), x - (P.map.x + cw(P)), 0) + Math.max(P.map.y - (y + ch(R)), y - (P.map.y + ch(P)), 0);
      cands.push({ x, y, score: gap * 10 + (L.top ? Math.abs(y - P.map.y) * 3 : 0) + Math.abs(dx - (cw(P) - 1) / 2) * 0.1 });
    }
    cands.sort((a, z) => a.score - z.score);
    if (L.over && L.over.every(o => rooms[o] && rooms[o].map)) {          // (first choice: lying across the top of these)
      const x = Math.min(...L.over.map(o => rooms[o].map.x)), y = Math.min(...L.over.map(o => rooms[o].map.y)) - ch(R); let free = y >= 0;
      for (let j = 0; j < ch(R) && free; j++) for (let i = 0; i < cw(R); i++) if (taken.has((x + i) + ',' + (y + j))) { free = false; break; }
      if (free) cands.unshift({ x, y });
    }
    for (const { S, seen } of ways) for (const c of cands.slice(0, 40)) {
      const target = L.right ? P.w - 5 : Math.round(clamp((c.x + cw(R) / 2 - P.map.x) / cw(P), 0, 1) * P.w), spots = [];
      for (const gy of L.top ? [st.gy, st.gy + 1, st.gy - 1] : Array.from({ length: P.h - 4 }, (_, k) => P.h - 2 - k)) for (let tx = 6; tx < P.w - 6; tx++) spots.push([tx, gy]);
      spots.sort((a, z) => Math.abs(a[0] - target) - Math.abs(z[0] - target));
      const trial = { ...P, doors: [...P.doors], decos: [...P.decos], spawns: [...P.spawns] }, as = Object.assign(Object.create(B.prototype), { def: trial, w: P.w, h: P.h });
      if (!lateDoor(as, { to: id, kind: L.kind }, S, seen, spots)) continue;
      const door = trial.doors[trial.doors.length - 1]; R.map = { x: c.x, y: c.y }; P.doors = trial.doors; P.decos = trial.decos; P.spawns = trial.spawns;
      Object.assign(door, { tx: 3, tgy: 12 }); Object.assign(R.doors.find(d => d.room === L.parents[0]), { room: pid, tx: door.x, tgy: door.gy });
      return [];
    }
  }
  return ['no place on the map, or no floor for its door, for ' + id];
}

// ------------------------------------------------------------------------------------------------ THE ALCHEMIST'S QUARTERS, AND THE CHAMBER OF SEVEN FURNACES UNDER THEM
// The Quarters: a house's wooden room, the alchemist's bench and his glassware, and the door down.  That door waits for the Athanor (the Boiler Golem's), for the relic below doubles what the Athanor does.
export const QUARTERS = { w: 30, door: 3, note: 13, down: 26 };
// The Chamber: seven athanors, high and low and far apart, for the Ouroboros to chain between.  at: [the furnace's column, standing row, its ledge from, to] - Lead, Tin, Iron, Copper, Quicksilver, Silver, Gold.
// Nothing else is in there: no ice, no crystal, nothing to strike for mana.  Seven bolts of Sulphur are 84 mana, and a furnace burns a minute.
export const HALL = { w: 64, h: 40, door: 4, chest: 32, at: [[15, 38], [55, 31, 50, 57], [5, 27, 2, 9], [32, 23, 28, 37], [58, 17, 53, 61], [14, 13, 10, 18], [40, 7, 36, 45]] };
function genQuarters(id, spec, r) {
  const Q = QUARTERS, H = 14, BASE = 12;
  const b = new B(id, spec.name, spec.zone, Q.w, H, { theme: 'hall', ambient: 0.46, tint: [0.1, 0.05, 0.02], vig: 0.6, horizon: 12, indoor: true, music: 'save' });
  b.def.house = true;
  b.floor(0, Q.w, BASE).ceil(0, Q.w, 2).torches([23], 6).door(Q.door, BASE, 'v2', 0, BASE, 'wood');          // (one torch, by the way down: another by the door would push the bookcase out)
  b.d('bookcase', 6, BASE, { back: true }).d('alchbench', 10, BASE, { back: true }).d('jarshelf', 10, 7, { back: true }).d('table', Q.note, BASE, { tome: true }).d('jarshelf', 14, 8, { back: true, v: 1 }).d('img', 15.5, BASE, { img: 'dg_urn_2', back: true });
  b.e('tablet', Q.note, BASE, { id: 'tabfurnace', narr: true, text: "A page lies under the candle, written small and close. ~ Seven metals, seven fires, and below them the eighth. The work is lost if one goes cold before the last is woken. Only sulphur will wake them. Each takes its price of the spirit: come with a full measure, or do not come." });
  b.d('cdl', 17.5, BASE, { keep: true }).d('jarshelf', 20, 7, { back: true, v: 2 }).d('carboys', 20, BASE, { back: true });
  b.door(Q.down, BASE, 'af', HALL.door, HALL.h - 2, 'crypt'); Object.assign(b.def.doors[b.def.doors.length - 1], { lock: ['got_athanor'] }); b.d('sigils', Q.down, BASE, { flags: ['got_athanor'] });
  b.def.meta = { abilities: [], entry: {}, start: { tx: Q.door, gy: BASE }, must: [{ tx: Q.note, gy: BASE, name: 'note' }], items: [] }; b.def.entries = {};
  const v = validateRoom(b.def); if (!v.ok) return { ok: false, errs: v.errs, def: b.def };
  const sp = checkSpawns(b.def); if (sp.length) return { ok: false, errs: sp, def: b.def };
  return { ok: true, def: b.def };
}
function genFurnaces(id, spec, r) {
  const C = HALL, BASE = C.h - 2;
  const b = new B(id, spec.name, spec.zone, C.w, C.h, { theme: 'chapel', ambient: 0.3, tint: [0.08, 0.03, 0.02], vig: 0.66, horizon: BASE, indoor: true, music: 'zone4', weather: 'dust' });
  b.def.furnaceHall = true;
  b.floor(0, C.w, BASE).ceil(0, C.w, 2).door(C.door, BASE, 'aq', QUARTERS.down, 12, 'wood');
  for (const [, gy, from, to] of C.at) if (from !== undefined) b.rect(from, gy, to - from + 1, 2, TILE.SOLID);
  b.torches([9, 55], BASE - 6);
  b.d('img', 22, BASE, { img: 'dg_urn_1', back: true }).d('img', 46, BASE, { img: 'dg_crates', back: true }).d('img', 60, BASE, { img: 'dg_urn_3', back: true });
  C.at.forEach(([x, gy], i) => b.e('furnace', x, gy, { i, flag: 'furnaces_lit' }));
  b.e('furnacetally', C.chest, BASE).e('chest', C.chest, BASE, { contents: 'ignis', id: 'af_chest', lock: 'furnaces_lit' });
  b.def.meta = { abilities: [], entry: {}, start: { tx: C.door, gy: BASE }, must: [{ tx: C.chest, gy: BASE, name: 'chest' }], items: [] }; b.def.entries = {};
  // PROVED: with the Ouroboros he can go wherever there is air to go, so every furnace must be joined to the door by open air
  const open = (x, y) => x >= 0 && x < C.w && y >= 1 && y < C.h && b.def.tiles[y * C.w + x] !== TILE.SOLID && b.def.tiles[(y - 1) * C.w + x] !== TILE.SOLID;
  const seen = new Set(), q = [[C.door, BASE - 1]];
  while (q.length) { const [x, y] = q.pop(), k = x + y * C.w; if (seen.has(k) || !open(x, y)) continue; seen.add(k); q.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]); }
  if (C.at.some(([x, gy]) => !seen.has(x - 2 + (gy - 1) * C.w) && !seen.has(x + 2 + (gy - 1) * C.w))) return { ok: false, errs: ['a furnace is shut away'], def: b.def };
  const v = validateRoom(b.def); if (!v.ok) return { ok: false, errs: v.errs, def: b.def };
  const sp = checkSpawns(b.def); if (sp.length) return { ok: false, errs: sp, def: b.def };
  return { ok: true, def: b.def };
}
// THE DOOR ON THE LANE, AND THEIR PLACE ON THE MAP.  One of the burning houses on Smouldering Lane that nobody lives in gets a door that opens, with a sign beside it that has a flask on it (where every house is
// taken, a plain wooden door with the same sign stands on an open stretch of the street instead); the Quarters go under the Lane on the map and the Chamber under them.  No random numbers, and not a tile of the
// Lane changes.  -> a list of what could not be done (it should be empty)
function joinFurnaces(rooms) {
  const { v2, aq, af } = rooms; if (!v2 || !aq || !af) return ['the furnaces have nothing to join'];
  const gy = v2.h - 2, at = (x, y) => v2.tiles[y * v2.w + x], READ = new Set(['tablet', 'waystone', 'altar', 'chest', 'upgrade', 'lever', 'skull']);          // (things UP works: a door beside one could not be opened)
  const room = c => c > 3 && c < v2.w - 4 && [-1, 0, 1].every(k => at(c + k, gy) === TILE.SOLID && [1, 2, 3].every(j => at(c + k, gy - j) !== TILE.SOLID));
  const clear = c => room(c) && !v2.spawns.some(s => READ.has(s.type) && Math.abs(s.x - c) < 3 && Math.abs(s.y - gy) < 4);
  const apart = c => Math.min(99, ...v2.doors.filter(q => Math.abs(q.gy - gy) < 6).map(q => Math.abs(q.x - c)));
  const best = list => list.filter(h => clear(h.c) && apart(h.c) >= 7).sort((a, b) => apart(b.c) - apart(a.c) || a.c - b.c)[0];
  const house = best(v2.decos.filter(d => d.t === 'img' && DOORS[d.img]).map(d => ({ d, c: Math.round((d.x - 8 + DOORS[d.img][0]) / 16) })));
  const spot = house || best(Array.from({ length: v2.w }, (_, c) => ({ c })));
  if (!spot) return ['nowhere on the Lane for the alchemist'];
  const col = spot.c, px = col * 16 + 8;
  v2.spawns = v2.spawns.filter(s => READ.has(s.type) || !(Math.abs(s.x - col) < 4 && Math.abs(s.y - gy) < 4));          // (nothing stands in his doorway)
  v2.decos = v2.decos.filter(d => !(d.t === 'img' && !/^town_(house|sign)/.test(d.img) && d.y === gy * 16 && Math.abs(d.x - px) < 30));
  v2.doors.push({ x: col, gy, room: 'aq', tx: QUARTERS.door, tgy: 12, house: !!house });
  if (!house) v2.decos.push({ t: 'door', x: px, y: gy * 16, kind: 'wood' });
  // the sign: where the house would hang its own, or beside the plain door
  const [dx, up] = house ? DOORS[house.d.img] : [0, 0], sx = house ? house.d.x + dx + 8 : px + 26, sy = house ? house.d.y - up - 5 : gy * 16 - 30;
  if (!v2.decos.some(d => d.t === 'img' && d.img === 'town_sign' && Math.abs(d.x - sx) < 24)) v2.decos.push({ t: 'img', x: sx, y: sy, img: 'town_sign', back: true });
  const sign = v2.decos.find(d => d.t === 'img' && d.img === 'town_sign' && Math.abs(d.x - sx) < 24); v2.decos.push({ t: 'alchsign', x: sign.x, y: sign.y, back: true });
  Object.assign(aq.doors.find(d => d.room === 'v2'), { tx: col, tgy: gy });
  // on the map: under the Lane, as near its door as there is room for the pair
  const cw = R => mapCells(R).cw, ch = R => mapCells(R).ch, taken = new Set();
  for (const o of Object.values(rooms)) if (o !== aq && o !== af && !o.hidden && o.map) for (let j = 0; j < ch(o); j++) for (let i = 0; i < cw(o); i++) taken.add((o.map.x + i) + ',' + (o.map.y + j));
  const free = (x, y, R) => x >= 0 && !Array.from({ length: cw(R) * ch(R) }, (_, k) => (x + k % cw(R)) + ',' + (y + Math.floor(k / cw(R)))).some(k => taken.has(k));
  const cell = v2.map.x + Math.floor((col / v2.w) * cw(v2)), top = v2.map.y + ch(v2);
  for (let down = 0; down < 8; down++) for (const off of [0, -1, 1, -2, 2, -3, 3, -4, 4]) {
    const x = cell + off, y = top + down; if (!free(x, y, aq)) continue;
    for (const under of [-1, 0, -2]) if (free(x + under, y + ch(aq), af)) { aq.map = { x, y }; af.map = { x: x + under, y: y + ch(aq) }; return []; }
  }
  return ['no place on the map for the furnaces'];
}

const GEN = { vaults: genVaults, riddle: genRiddle, quarters: genQuarters, furnaces: genFurnaces, barrow: genBarrow, greatwork: genGreatWork, bonehall: genBoneHall, study: genStudy, sitters: genSitters, river: genRiver, keeptower: genKeepTower, upperhall: genUpperHall, pinnacle: genPinnacle, ballroom: genBallroom, anteroom: genAnteroom, gatehouse: genGatehouse, charnel: genCharnel, plunge: genPlunge, drowned: genDrowned, warder: genWarder, hoardwell: genHoardWell, shaft: genShaft, cavern: genCavern, chasm: genChasm, despair: genDespair, abyss: genAbyss, well: genWell, shop: genShop, gatetower: genGateTower, cellar: genCellar, gears: genGears, disco: genDisco, authored: id => ({ ok: true, def: authoredDef(id) }), corridor: genCorridor, tower: genTower, arena: genArena, sanctuary: genSanctuary, teleport: genTeleport, interior: genInterior };

// ------------------------------------------------------------------------------------------------ authored fallback + linking
function authoredDef(id) {
  const a = AUTHORED[id], def = { ...a, tiles: Uint8Array.from(a.tiles), spawns: JSON.parse(JSON.stringify(a.spawns)), decos: JSON.parse(JSON.stringify(a.decos)), doors: JSON.parse(JSON.stringify(a.doors)), seals: JSON.parse(JSON.stringify(a.seals)), exits: [] };
  // arrival pads = wherever the hand-built neighbours drop you; doorway rows = this room's own exits (the two can differ, e.g. the belfry's high exit)
  def.entries = {}; def.doorway = {}; for (const e of a.exits) def.doorway[e.side] = { from: e.from, to: e.to };
  for (const o of Object.values(AUTHORED)) for (const e of o.exits) if (e.room === id) def.entries[e.side === 'R' ? 'L' : 'R'] = { tx: e.tx, gy: e.gy };
  for (const e of a.exits) if (!def.entries[e.side]) def.entries[e.side] = { tx: e.side === 'L' ? 1 : a.w - 2, gy: e.to + 1 };
  return def;
}
function link(rooms, linked = new Set()) {
  for (const [a, sa, b, sb] of LINKS) {
    const A = rooms[a], Bd = rooms[b];
    if (linked.has(a + '>' + b)) { const da = A.doors.find(d => d.room === b), db = Bd.doors.find(d => d.room === a); da.tx = db.x; da.tgy = db.gy; db.tx = da.x; db.tgy = da.gy; continue; }     // joined by doors, not an open edge
    const ea = A.entries[sa], eb = Bd.entries[sb];
    const da = A.doorway?.[sa] || { from: ea.gy - 3, to: ea.gy - 1 }, db = Bd.doorway?.[sb] || { from: eb.gy - 3, to: eb.gy - 1 };
    A.exits.push({ side: sa, from: da.from, to: da.to, room: b, tx: eb.tx, gy: eb.gy });
    Bd.exits.push({ side: sb, from: db.from, to: db.to, room: a, tx: ea.tx, gy: ea.gy });
  }
  for (const s of SPURS) { const A = rooms[s.of], Bd = rooms[s.id], side = s.right ? 'R' : 'L', other = s.right ? 'L' : 'R', t = s.at ? A[s.at] : s.right ? A.sideExit : A.spurExit, e = Bd.entries[other];
    A.exits.push({ side, from: t.gy - 3, to: t.gy - 1, room: s.id, tx: e.tx, gy: e.gy });
    Bd.exits.push({ side: other, from: e.gy - 3, to: e.gy - 1, room: s.of, tx: t.tx, gy: t.gy }); }
  for (const id of ORDER) if (rooms[id] && SPEC[id].parent && (SPEC[id].kind === 'sanctuary' || SPEC[id].kind === 'interior' || SPEC[id].kind === 'shop' || SPEC[id].lair)) {
    const S = rooms[id], P = rooms[SPEC[id].parent], pd = P.doors.find(d => d.room === id) || P.doors[0];
    pd.room = id; pd.tx = 3; pd.tgy = 12; S.doors = [{ x: 3, gy: 12, room: P.id, tx: pd.x, tgy: pd.gy }];
  }
  for (const [a, b] of [['h2', 'bl'], ['bl', 'an'], ['uh', 'bl'], ['kt', 'pn']]) {          // the Ballroom's three doors, and the Pinnacle's, each arriving at its fellow
    const A = rooms[a], Bd = rooms[b]; if (!A || !Bd) continue; const da = A.doors.find(d => d.room === b), db = Bd.doors.find(d => d.room === a); if (da && db) { da.tx = db.x; da.tgy = db.gy; db.tx = da.x; db.tgy = da.gy; }
  }
  for (const id of ORDER) { const R = rooms[id]; if (!R) continue; for (const d of R.doors) if (d.destTag) { const T2 = rooms[d.room], t = T2 && T2.doors.find(q => q.tag === d.destTag); if (t) { d.tx = t.arrive ? t.arrive.x : t.x; d.tgy = t.arrive ? t.arrive.gy : t.gy; } } }          // doors that arrive at a named door (the crossroads and the ways back to them)
}

// every transition must be walkable: the doorway rows are open on the leaving side, and the arrival spot is real standable ground
const GATES = new Set([TILE.SEAL, TILE.BARRICADE, TILE.CRYSTAL, TILE.CRACK, TILE.ICE, TILE.FLOOR]);
function checkLinks(rooms) {
  const errs = [], open = {};
  const ids = ORDER.filter(id => rooms[id]);
  for (const id of ids) { const d = rooms[id], t = Uint8Array.from(d.tiles); for (let i = 0; i < t.length; i++) if (GATES.has(t[i])) t[i] = 0; open[id] = surfaces(roomOf({ ...d, tiles: t })); }
  for (const id of ids) for (const e of rooms[id].exits) {
    const A = rooms[id], col = e.side === 'L' ? 0 : A.w - 1;
    for (let y = e.from; y <= e.to; y++) { const v = A.tiles[y * A.w + col]; if (v !== 0 && !GATES.has(v)) errs.push(`${id} ${e.side} doorway blocked at row ${y}`); }
    const S = open[e.room], T2 = rooms[e.room];
    if (S.id[e.gy * T2.w + e.tx] < 0) errs.push(`${id} -> ${e.room}: arrival (${e.tx},${e.gy}) is not standable`);
    const back = rooms[e.room].exits.find(x => x.room === id); if (!back) errs.push(`${e.room} has no way back to ${id}`);
  }
  for (const id of ids) for (const d of rooms[id].doors) { const T2 = rooms[d.room]; if (!T2 || open[d.room].id[d.tgy * T2.w + d.tx] < 0) errs.push(`${id} door -> ${d.room}: arrival not standable`); }
  return errs;
}

// ------------------------------------------------------------------------------------------------ the map
// The map is PACKED: rooms are blocks of cells that touch, with no space and no line between areas.  Every chain of rooms is a strip hung from the room its first room is entered from, on the side it prefers;
// side rooms (sanctuaries, houses, lairs) sit against their parent.  The packing itself is in maplayout.js; the map screen (MapScreen, ui.js) draws what it is given.
const MAP_SIDES = [null, 'below', 'beside', 'beside', 'below', 'above', 'above', 'above', 'below'];          // (where each chain, in the order of CHAINS, sits against the room it is entered from: the Lower Road and the Mire under the Mire Road; the Great Hall beside the keep's gate; the Moonlit Chapel beside the FOOT of the Ossuary, down in the lower levels; the Crypts below their door; the Throne, the Library above; the Clockwork Dungeon on up from the Boiler Loft; the Pier Falls, the Cistern and (far down) the Frozen Caverns under the bridge)
const MAP_ORDER = [0, 8, 2, 3, 4, 1, 6, 7, 5];          // (the order the branches are placed in: those that must lie closest to their door first)
const MAP_ABOVE = ['ot', 'og'];          // (side rooms set ABOVE their parent: the Orloj Tower is a climb, and the Boiler Loft lies atop it)
function layoutMap(rooms) {
  const ids = ORDER.filter(id => rooms[id] && !rooms[id].hidden && !SPEC[id].late), size = {}, zone = {}, parent = {}, anchor = {};
  for (const id of ids) { if (SPEC[id].mapTall) rooms[id].mapTall = SPEC[id].mapTall; size[id] = mapCells(rooms[id]); zone[id] = rooms[id].zone; if (SPEC[id].parent) parent[id] = SPEC[id].parent; }
  CHAINS.forEach((c, ci) => { if (ci) { const p = PAIRS.find(q => q.b === c[0]); if (p) anchor[ci] = p.a; } });
  // every room is set level with the doorway before it: the cell row the map draws the way through in (MapScreen, ui.js) - an open edge, or, for rooms joined by a door, where the door stands
  const row = (r, to) => { const e = rooms[r].exits.find(q => q.room === to), d = e ? null : rooms[r].doors.find(q => q.room === to); return e || d ? Math.floor(Math.max(0, Math.min(0.999, (e ? (e.from + e.to) / 2 : d.gy - 2) / rooms[r].h)) * size[r].ch) : null; };
  const steps = {}, step = (prev, id) => { if (!rooms[prev] || !rooms[id]) return; const out = row(prev, id), into = row(id, prev); if (out !== null && into !== null) steps[id] = out - into; };
  CHAINS.forEach((c, ci) => { c.forEach((id, i) => { if (i) step(c[i - 1], id); }); if (ci && MAP_SIDES[ci] === 'beside') step(anchor[ci], c[0]); });
  const beside = [], doorIn = s => rooms[s.of].doors.find(q => q.room === s.id);
  for (const s of BESIDE.filter(s => rooms[s.id])) {
    const q = { ...s, right: !s.either || !doorIn(s) || doorIn(s).x > rooms[s.of].w / 2, dy: row(s.of, s.id) - row(s.id, s.of) };
    const twin = beside.find(o => o.of === q.of && o.right === q.right && o.dy === q.dy); if (twin) q.dy += doorIn(q).gy > doorIn(twin).gy ? 1 : -1;          // (two doors on one side that fall in the same cell: the lower door's room is drawn a cell down, the upper's a cell up)
    beside.push(q);
  }
  const spurs = [...UNDER.map(s => ({ ...s, below: true })), ...OVER.map(s => ({ ...s, above: true })), ...SPURS.map(s => ({ ...s, dy: row(s.of, s.id) - row(s.id, s.of) })), ...beside];
  // the rooms off a two-floor room stand on the map where their doors are: over it for a door on the upper floor, under it for one on the floor (or where the room's own mapSide says)
  const slots = ids.flatMap(id => { const P = parent[id]; if (!P || !SPEC[P].deck || !rooms[P]) return []; const d = rooms[P].doors.find(q => q.room === id); return d ? [{ id, of: P, side: SPEC[id].mapSide || (d.gy <= rooms[P].h / 2 + 1 ? 'above' : 'below'), at: (d.x + 0.5) / rooms[P].w }] : []; });
  for (const id of ids) { const P = parent[id]; if (!SPEC[id].underDoor || !rooms[P]) continue; const d = rooms[P].doors.find(q => q.room === id); if (d) slots.push({ id, of: P, side: 'below', at: (d.x + 0.5) / rooms[P].w }); }          // (and a small room marked underDoor, right under its door)
  for (const id of ids) { const P = parent[id]; if (!SPEC[id].mapUnder || !rooms[P]) continue; const d = rooms[P].doors.find(q => q.room === id); if (d) slots.push({ id, of: P, side: 'below', at: (d.x + 0.5) / rooms[P].w, exact: true }); }          // (mapUnder: under the very cell its door is in - the corridor is moved along the map, if need be, until that cell is free)
  for (const id of ids) if (SPEC[id].mapOver !== undefined && rooms[SPEC[id].parent]) slots.push({ id, of: SPEC[id].parent, side: 'above', at: 1, over: SPEC[id].mapOver, exact: true });          // (mapOver: right over its parent's far end, reaching that many cells past it)
  const pos = packMap({ ids, size, zone, chains: CHAINS, anchor, parent, sides: MAP_SIDES, order: MAP_ORDER, above: MAP_ABOVE, early: [...MAP_ABOVE, 'ls', 'ic'], steps, spurs, slots, cover: [{ id: 'w2', under: 'dv' }], pins: [{ id: 'q0', under: 'br', at: pierAt(rooms.br) }, { id: 'i2', right: 'hp', dy: 2 }, { id: 'xt', right: 'p2' }] });          // (the Weeping Hollow lies right under the Drowned Vault; the Icefall's top stands right of the Hoarfrost Plunge's foot, under the Abyss)
  for (const id of ORDER) if (rooms[id]) rooms[id].map = pos[id] || (SPEC[id].parent && pos[SPEC[id].parent]) || { x: 0, y: 0 };          // (a secret room is not on the map: it takes its parent's place)
}

// ------------------------------------------------------------------------------------------------ THE CISTERN'S ROW HAS TWO ENDS TO MEET
// On the map its first room (the Pier Falls) hangs right under the pier door of Karluv Bridge, and the Icefall stands right of the Hoarfrost Plunge's foot, under the Abyss.  What lies between is a rigid row of rooms, so some of
// them are cut to fit (spec.fit: map cells): the Frozen Gallery first, then the Drowned Aqueduct, then the Sluice, each keeping everything it holds.  Done before the rooms are linked.
const FIT = [['i1', 5], ['q3', 3], ['q1', 3]];          // [room, the fewest map cells it can be cut to]
const pierAt = br => (br.doors.find(d => d.room === 'q0').x + 0.5) / br.w;          // (how far along the bridge its pier door stands)
function cisternOver(rooms) {          // how many cells too long the row is (the main row is laid side by side, and the Abyss stands under the Pit of Despair)
  const cw = id => mapCells(rooms[id]).cw, before = id => CHAINS[0].slice(0, CHAINS[0].indexOf(id)).reduce((s, q) => s + cw(q), 0);
  const row = CHAINS.find(c => c.includes('q0'));
  return before('br') + Math.floor(pierAt(rooms.br) * cw('br')) + row.slice(0, row.indexOf('i2')).reduce((s, q) => s + cw(q), 0) - before('pd');
}
function fitCistern(rooms, specs, seed, report) {
  for (const [id, least] of FIT) {
    const over = cisternOver(rooms); if (!over) break;
    const now = mapCells(rooms[id]).cw, to = clamp(now - over, least, 7); if (to === now) continue;
    const k = Math.min(1, to * 24 / rooms[id].w), few = list => list && list.map(n => (n ? Math.max(1, Math.round(n * k)) : 0));          // (as many foes, pots and candles to the stretch as before: not the same number crowded into less)
    const spec = { ...specs[id], fit: to, mix: Object.fromEntries(Object.entries(specs[id].mix || {}).map(([type, range]) => [type, few(range)])), barrels: few(specs[id].barrels), candles: few(specs[id].candles) };
    for (let a = 0; a < MAX_TRY * 6; a++) {
      let res; try { res = GEN.corridor(id, spec, makeRng(seed, id + '-fit', a)); } catch (e) { (report.errors[id] ||= []).push('exception: ' + e.message); continue; }
      if (!res.ok) continue;
      res.def.id = id; tidyRoom(res.def); arrangeCandelabras(res.def); rooms[id] = res.def; report.attempts[id] = a + 1; break;
    }
  }
  return cisternOver(rooms) ? ['the Cistern row cannot be cut to fit (' + cisternOver(rooms) + ' cells out)'] : [];
}

// A SMALL ROOM DRAWN UNDER ITS DOOR (spec.underDoor): once the map has placed it, the door in the room above is moved to stand over the small room's own door, so the two line up on the map.  No random numbers are drawn.
function joinUnder(rooms) {
  const errs = [], cw = R => mapCells(R).cw;
  for (const id of ORDER) {
    if (!SPEC[id].underDoor || !rooms[id]) continue;
    const room = rooms[id], p = rooms[SPEC[id].parent], old = p.doors.find(d => d.room === id), own = room.doors.find(d => d.room === p.id), hidden = SPEC[SPEC[id].parent].secretDoor, how = hidden && hidden.to === id ? hidden : { to: id, kind: 'wood' };          // (a hidden door moves with all that hides it)
    if (!old || !own) { errs.push(id + ': no door to move'); continue; }
    if (room.map.y !== p.map.y + mapCells(p).ch || room.map.x < p.map.x || room.map.x >= p.map.x + cw(p)) { errs.push(room.name + ' is not drawn under ' + p.name); continue; }
    const spots = []; for (let x = 8; x < p.w - 8; x++) for (let gy = 4; gy < p.h; gy++) if (p.tiles[gy * p.w + x] === TILE.SOLID && [1, 2, 3].every(k => p.tiles[(gy - k) * p.w + x] === TILE.EMPTY)) spots.push([x, gy]);          // (not right by an end of the walk)
    // (which ground can be walked to: with the pit under every moving platform filled in, as the crossings are proved - see validateFerries)
    const tiles = Uint8Array.from(p.tiles); for (const m of p.movers || []) for (let x = Math.max(0, Math.floor((Math.min(m.x0, m.x1) - m.w / 2) / 16)); x < Math.min(p.w, Math.ceil((Math.max(m.x0, m.x1) + m.w / 2) / 16)); x++) for (let y = Math.round(m.y0 / 16); y < p.h; y++) tiles[y * p.w + x] = TILE.SOLID;
    const walk = roomOf({ ...p, tiles }), S = surfaces(walk), seen = reach(walk, S, [S.id[p.meta.start.gy * p.w + p.meta.start.tx]], p.meta.abilities);
    // (the small room may take any empty cell under its parent: each is tried, and the one whose door can be met most exactly is taken - the nearest to where it was, between equals)
    const taken = new Set(); for (const other of Object.values(rooms)) if (other !== room && !other.hidden && other.map) for (let j = 0; j < mapCells(other).ch; j++) for (let i = 0; i < cw(other); i++) taken.add((other.map.x + i) + ',' + (other.map.y + j));
    let best = null;
    for (let cell = p.map.x; cell + cw(room) <= p.map.x + cw(p); cell++) {
      if (Array.from({ length: cw(room) }, (_, i) => (cell + i) + ',' + room.map.y).some(k => taken.has(k))) continue;
      const mine = cell + (own.x + 0.5) / room.w * cw(room), target = Math.round((mine - p.map.x) / cw(p) * p.w - 0.5);
      const trial = { ...p, doors: p.doors.filter(d => d !== old), decos: p.decos.filter(d => !(d.t === 'door' && d.x === old.x * 16 + 8 && d.y === old.gy * 16)), spawns: p.spawns.filter(q => !((q.type === 'secretportrait' || q.type === 'bookpull') && q.x === old.x && q.y === old.gy)) };
      trial.decos = trial.decos.filter(d => !(d.t === 'shutcase' && d.x === old.x * 16 + 8 && d.y === old.gy * 16));
      const as = Object.assign(Object.create(B.prototype), { def: trial, w: p.w, h: p.h }), near = [...spots].sort((a, z) => Math.abs(a[0] - target) - Math.abs(z[0] - target));
      if (![2, 5, 10, p.w].some(far => lateDoor(as, how, S, seen, near.filter(s => Math.abs(s[0] - target) <= far)))) continue;
      const off = Math.abs(p.map.x + (trial.doors[trial.doors.length - 1].x + 0.5) / p.w * cw(p) - mine), cost = Math.max(0.15, off) + Math.abs(cell - room.map.x) * 0.02;
      if (!best || cost < best.cost) best = { cost, cell, trial };
    }
    if (!best) continue;          // (nowhere better: the door and the room stay where they were)
    room.map = { x: best.cell, y: room.map.y }; p.doors = best.trial.doors; p.decos = best.trial.decos; p.spawns = best.trial.spawns;
    const now = p.doors[p.doors.length - 1]; now.tx = own.x; now.tgy = own.gy; own.tx = now.x; own.tgy = now.gy;
  }
  return errs;
}

// THE PUZZLE CANDLES ARE SET FAR APART (the Nave).  Done when the room is finished and furnished, with random numbers of its own, so that nothing else in it changes.  Each stands on open ground that can be walked to from
// the way in and walked back from, clear of doors, foes, loot and furniture; no two within a screen of each other; and, where there are two floors, at least one upstairs and one on the ground.  false: no such places could be found.
function scatterCandles(def, r) {
  const three = def.spawns.filter(s => s.type === 'litcandle'); if (three.length !== 3) return true;
  const W = def.w, at = (x, y) => def.tiles[y * W + x], ground = def.meta.start.gy;
  const tiles = Uint8Array.from(def.tiles); for (const m of def.movers || []) for (let x = Math.max(0, Math.floor((Math.min(m.x0, m.x1) - m.w / 2) / 16)); x < Math.min(W, Math.ceil((Math.max(m.x0, m.x1) + m.w / 2) / 16)); x++) for (let y = Math.round(m.y0 / 16); y < def.h; y++) tiles[y * W + x] = TILE.SOLID;          // (a pit with a moving platform over it counts as crossed)
  const walk = roomOf({ ...def, tiles }), S = surfaces(walk), home = S.id[ground * W + def.meta.start.tx], from = id => reach(walk, S, [id], def.meta.abilities), seen = from(home);
  const stands = (x, gy) => seen.has(S.id[gy * W + x]) && [-1, 0, 1].every(dx => (at(x + dx, gy) === TILE.SOLID || at(x + dx, gy) === TILE.PLAT) && [1, 2, 3].every(k => at(x + dx, gy - k) === TILE.EMPTY));
  const crowded = (x, gy) => def.spawns.some(s => s.type !== 'litcandle' && Math.abs(s.x - x) < 4 && Math.abs(s.y - gy) < 3) || def.doors.some(d => Math.abs(d.x - x) < 5 && Math.abs(d.gy - gy) < 3) || def.decos.some(d => ['img', 'brazier', 'cdl', 'bookcase'].includes(d.t) && Math.abs(d.x / 16 - 0.5 - x) < 3 && Math.abs(d.y / 16 - gy) < 2);
  const spots = []; for (let gy = 4; gy < def.h; gy++) for (let x = 14; x < W - 14; x++) if (stands(x, gy) && !crowded(x, gy)) spots.push({ x, gy });
  const up = spots.filter(s => s.gy <= ground - 8), low = spots.filter(s => s.gy >= ground - 1);
  for (const apart of [34, 28, 22, 16]) for (let t = 0; t < 120 && spots.length; t++) {
    const pick = [r.pick(up.length ? up : spots), r.pick(low.length ? low : spots), r.pick(spots)];
    if (pick.some((p, i) => pick.some((q, j) => j > i && Math.abs(p.x - q.x) < apart)) || !pick.every(p => from(S.id[p.gy * W + p.x]).has(home))) continue;
    r.shuffle(pick).forEach((p, i) => { three[i].x = p.x; three[i].y = p.gy; });
    def.meta.must = def.meta.must.filter(m => m.name !== 'candle').concat(three.map(c => ({ tx: c.x, gy: c.y, name: 'candle' })));
    const last = three.find(c => c.o.i === c.o.order[2]); for (const l of def.meta.levers || []) if (l.id === last.o.id) { l.tx = last.x; l.gy = last.y; }
    return true;
  }
  return false;
}

// ------------------------------------------------------------------------------------------------ the world
const cache = new Map();
// The whole castle takes several seconds to make (every room is generated and then proved passable), so it is made in STEPS, one room at a time, each step saying how far along the castle is (0 to 1): buildWorld() runs
// them all at once (tools, tests, the worker thread), and buildWorldAsync() runs them in slices between frames, so the title screen keeps moving while the castle is made behind it (see Game.prebuild).
// How long the slower parts take, in hundredths of a second on a desktop computer - only so that the loading bar moves evenly.  (A room that is not named here is quick; a new one needs no entry.)
const COST = { bh: 4, sit: 2, wst: 2, u4: 26, lr: 85, k1: 50, t1: 37, i1: 35, c2: 32, l1: 29, c1: 28, w2: 24, xt: 21, u1: 20, w3: 20, l3: 19, k2: 17, fb: 14, h2: 13, g4: 12, q0: 12, h5: 12, g2: 10, fd: 10, v3: 10, hp: 9, k3: 8, i3: 8, br: 8, w1: 8, hub2: 7, g1: 7, xl: 4, q3: 4, bl: 4, q1: 4, h1: 4 };
const QUICK_COST = 0.5, FIT_COST = 30, JOIN_COST = 32;          // (any other room; cutting the Cistern's row to fit; joining the rooms up at the end)
function* buildSteps(seed, opts = {}) {
  seed = seed | 0; if (cache.has(seed) && !opts.fresh) return cache.get(seed);
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()), t0 = now();
  const rooms = {}, specs = {}, report = { seed, attempts: {}, fallbacks: [], errors: {}, version: GEN_VERSION };
  const isHand = () => false;                                // (there is no hand-built castle any more: every room but Market Street is generated, whatever the seed)
  const ends = {};                                           // the doors that join neighbouring areas
  for (const [k, kind] of Object.entries(DOOR_LINK)) { const [a, b2] = k.split('>'); (ends[a] ||= {}).doorR = { to: b2, kind }; (ends[b2] ||= {}).doorL = { to: a, kind }; }
  for (const p of PAIRS) { if (p.side === 'R') (ends[p.a] ||= {}).doorR = { to: p.b, tag: p.ta, destTag: p.tb, kind: p.kind, lock: p.lock, hint: p.hint }; else if (p.side === 'B') (ends[p.a] ||= {}).doorB = { to: p.b, tag: p.ta, destTag: p.tb, kind: p.kind, lock: p.lock, hint: p.hint, label: p.label }; else if (p.side === 'T') (ends[p.a] ||= {}).doorT = { to: p.b, tag: p.ta, destTag: p.tb, kind: p.kind, lock: p.lock, hint: p.hint, label: p.label }; else ((ends[p.a] ||= {}).mods ||= []).push({ t: p.mod, to: p.b, tag: p.ta, destTag: p.tb, kind: p.kind, label: p.label, hint: p.hint, lock: p.lock, gate: p.gate, key: p.key, wide: p.wide }); (ends[p.b] ||= {}).doorL = { to: p.a, tag: p.tb, destTag: p.ta, kind: p.kind }; }
  for (const [a, ta, b2, tb] of RETURNS) (ends[a] ||= {}).doorR = { to: b2, tag: ta, destTag: tb, kind: 'crypt' };
  for (const [a, b2] of ANNEXES) { (ends[a] ||= {}).doorR = { to: b2, tag: 'annex', destTag: 'back', kind: 'crypt' }; (ends[b2] ||= {}).doorL = { to: a, tag: 'back', destTag: 'annex', kind: 'crypt' }; }
  const cost = id => COST[id] || QUICK_COST, whole = ORDER.reduce((s, id) => s + cost(id), 0) + FIT_COST + JOIN_COST; let made = 0;
  for (const id of ORDER) {
    yield made / whole; made += cost(id);
    let def = null; const e = ends[id] || {}, spec = { ...SPEC[id], ...e, mods: [...(SPEC[id].mods || []), ...(e.mods || [])] }, hand = SPEC[id].kind === 'authored';
    if (spec.into && rooms[spec.into]) spec.fall = { room: spec.into, ...rooms[spec.into].fallIn };          // (the room under a grate is made first: the room above needs to know where its faller lands)
    if (spec.below && rooms[spec.below]) spec.back = { room: spec.below, ...rooms[spec.below].hoardReturn };          // (the door back up comes out beside the hole: the room above is made first)
    if (spec.sameHeightAs && rooms[spec.sameHeightAs]) { const o = rooms[spec.sameHeightAs]; spec.h = [o.h, o.h]; if (o.chaseTop) spec.top = [o.chaseTop, o.chaseTop]; }          // (the Bell Tower Descent is exactly as tall as the Bell Tower, and its landing is at the same height as the Bell Tower's: the rooms before it are made first, so their size is known)
    if ((spec.kind === 'interior' || spec.lair) && !(rooms[spec.parent] && rooms[spec.parent].doors.some(d => d.room === id))) continue;          // no door leads here in this world (a hand-built parent): no room
    specs[id] = spec;
    // seed 0 is the classic castle: every hand-built room as authored (the rooms that were added later have no hand-built version, so they use seed 1)
    const useHand = isHand(id), tries = hand ? MAX_TRY : MAX_TRY * 6;
    if (!useHand) for (let a = 0; a < tries && !def; a++) {
      try { const res = GEN[spec.kind](id, spec, makeRng(seed, id, a)); if (res.ok) { def = res.def; report.attempts[id] = a + 1; } else (report.errors[id] ||= []).push(res.errs[0]); }
      catch (e) { (report.errors[id] ||= []).push('exception: ' + e.message); }
    }
    if (!def) {
      if (!hand) throw new Error('level generator could not build room ' + id + ' for seed ' + seed + ': ' + (report.errors[id] || []).slice(0, 3).join(' | '));
      def = authoredDef(id); report.attempts[id] = MAX_TRY; report.fallbacks.push(id);
    }
    def.id = id; if (SPEC[id].hidden) def.hidden = true; if (SPEC[id].areaLabel) def.areaLabel = SPEC[id].areaLabel; if (spec.kind === 'shaft' || spec.kind === 'cavern') mendHeads(def); if (spec.blackIce) freezeOver(def); tidyRoom(def); arrangeCandelabras(def); if (spec.crown) towerCrown(def, spec.crown); if (spec.candleCell && !scatterCandles(def, makeRng(seed, id + '-candles', 0))) (report.errors[id] ||= []).push('the candles could not be set apart'); rooms[id] = def;          // (candelabras are scenery: set them once the room's doors and loot are known)
  }
  const linked = new Set();
  for (const k of Object.keys(DOOR_LINK)) {
    const [a, b2] = k.split('>'), A = rooms[a], Bd = rooms[b2], da = A.doors.find(d => d.room === b2), db = Bd.doors.find(d => d.room === a);
    if (da && db) linked.add(k);
    else for (const [R, d] of [[A, da], [Bd, db]]) if (d) { R.doors = R.doors.filter(q => q !== d); R.decos = R.decos.filter(q => !(q.t === 'door' && q.x === d.x * 16 + 8 && q.y === d.gy * 16)); }       // only one side got its door (a fallback room): back to an open edge
  }
  report.doorLinks = [...linked];
  yield made / whole; const cut = fitCistern(rooms, specs, seed, report); yield (made + FIT_COST) / whole;
  link(rooms, linked); layoutMap(rooms); const joins = [...cut, ...joinUnder(rooms), ...joinParapets(rooms), ...addWatchStone(rooms), ...joinVault(rooms, seed), ...joinPlunge(rooms), ...joinHigh(rooms), ...joinCharnel(rooms), ...joinBarrow(rooms), ...joinFurnaces(rooms), ...joinVaults(rooms), ...joinNear(rooms, 'cr'), ...joinNear(rooms, 'kq'), ...joinNear(rooms, 'lk')]; report.linkErrors = [...joins, ...checkLinks(rooms)];
  for (const id of ORDER) if (rooms[id]) { thinBanners(rooms[id]); waterAndFlame(rooms[id]); }
  const world = { seed, rooms, start: { room: 'v0', x: 12, gy: 12 }, order: ORDER.filter(id => rooms[id]), stones: ORDER.filter(id => rooms[id] && rooms[id].spawns.some(s => s.type === 'waystone')), report };
  report.ms = Math.round(now() - t0); cache.set(seed, world); if (cache.size > 6) cache.delete(cache.keys().next().value);
  return world;
}
export function buildWorld(seed, opts = {}) { const it = buildSteps(seed, opts); for (;;) { const r = it.next(); if (r.done) return r.value; if (opts.onProgress) opts.onProgress(r.value); } }
export const worldReady = seed => cache.has(seed | 0);
export function adoptWorld(seed, world) { cache.set(seed | 0, world); if (cache.size > 6) cache.delete(cache.keys().next().value); }          // (a castle made on the other thread)
export function buildWorldAsync(seed, onProgress, sliceMs = 6) {
  return new Promise((resolve, reject) => {
    const it = buildSteps(seed), tick = () => {
      try { const t0 = performance.now(); for (;;) { const r = it.next(); if (r.done) { if (onProgress) onProgress(1); return resolve(r.value); } if (onProgress) onProgress(r.value); if (performance.now() - t0 > sliceMs) break; } setTimeout(tick, 0); } catch (e) { reject(e); }
    };
    tick();
  });
}
// Where a hero who travels by waystone appears: beside the stone, on SOLID floor with room to stand - never over a pit.  [x in pixels] - tries the right side, then the left, then nearer and nearer, at last the stone itself.
export function arrivalBesideStone(def, w) {
  const at = (cx, ty) => (cx < 0 || cx >= def.w || ty < 0 || ty >= def.h ? 1 : def.tiles[ty * def.w + cx]);
  for (const off of [34, -34, 26, -26, 18, -18, 0]) {
    const x = w.x * 16 + 8 + off; let ok = true;
    for (const cx of [Math.floor((x - 6) / 16), Math.floor((x + 6) / 16)]) { if (at(cx, w.y) !== 1 || at(cx, w.y - 1) === 1 || at(cx, w.y - 1) === 3 || at(cx, w.y - 2) === 1 || at(cx, w.y - 3) === 1) ok = false; }
    if (ok) return x;
  }
  return w.x * 16 + 8;
}
export const randomSeed = () => 1 + Math.floor(Math.random() * 999999);

// ASCII picture of a room (for debugging / tests):  # solid  = one-way  ^ spikes  X gate  o entity  . air
export function ascii(def) {
  const ch = { 0: '.', 1: '#', 2: '=', 3: '^', 4: 'x', 5: 'X', 6: 'C', 7: '|', 8: 'I', 9: 'G', 10: 'F' }, rows = [];
  for (let y = 0; y < def.h; y++) { let s = ''; for (let x = 0; x < def.w; x++) s += ch[def.tiles[y * def.w + x]]; rows.push(s); }
  for (const sp of def.spawns) { const y = FLYERS.has(sp.type) ? sp.y : sp.y - 1; if (rows[y]) rows[y] = rows[y].slice(0, sp.x) + (sp.type === 'candle' ? 'i' : sp.type === 'upgrade' ? '*' : sp.type === 'tablet' ? 'T' : sp.type === 'lever' ? 'L' : 'o') + rows[y].slice(sp.x + 1); }
  for (const d of def.doors) if (rows[d.gy - 1]) rows[d.gy - 1] = rows[d.gy - 1].slice(0, d.x) + 'D' + rows[d.gy - 1].slice(d.x + 1);
  return rows.join('\n');
}
export const _dbg = { GEN, SPEC, makeRng, validateMoving, CHAINS, PAIRS, ORDER, MAP_SIDES, scatterCandles };
