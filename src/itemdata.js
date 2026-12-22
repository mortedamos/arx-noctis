// Disposable-item data and the pure helpers around it (no browser imports, so the level generator and the node tests can use it too).
export const ITEMS = {
  dagger: { name: 'THROWING DAGGER', short: 'DAGGER', price: 25, max: 30, pack: 5, icon: 'dagger', weight: 5, desc: 'FAST AND WEAK. ONE DAGGER PER THROW.' },
  marrow: { name: 'MAGIC ARROW', short: 'ARROW', price: 40, max: 20, pack: 4, icon: 'marrow', weight: 4, desc: 'LIKE A DAGGER, BUT IT SEEKS OUT THE NEAREST FOE, TRAILING WHITE SPARKS.' },
  torch: { name: 'TORCH', short: 'TORCH', price: 35, max: 10, pack: 2, icon: 'torchi', weight: 3, desc: 'THROW IT TO SET A FOE ABLAZE. IT ALSO BURNS WOODEN BARRICADES.' },
  salt: { name: 'SAL TERRAE', short: 'SAL TERRAE', price: 55, max: 6, pack: 1, icon: 'salt', weight: 2, desc: 'A HANDFUL OF SALT. WHAT STANDS IN IT SUFFERS.' },
  bandage: { name: 'PANACEA', short: 'PANACEA', price: 80, max: 5, pack: 1, icon: 'bandage', weight: 1, dropWeight: 14 / 11, desc: 'HEALS A THIRD OF YOUR LIFE. VERY FEW CAN BE CARRIED.' },          // (dropWeight: its share of a random DROP, 1 in 12 instead of 1 in 15 - weight still rules what lies about the castle and what folk sell)
};
// what a merchant asks for one pack of an item, in coins (gold): about two or three coin drops
export const ITEM_ORDER = ['dagger', 'marrow', 'torch', 'salt', 'bandage'];

// VAS MULTIPLICATIONIS: a find that raises how many of ONE item can be carried (two to be found for each item).  VAS[id] is the limit after the first and after the second; the save counts them in the flag 'vas_<id>'.
export const VAS = { dagger: [38, 45], marrow: [25, 30], torch: [13, 16], salt: [8, 10], bandage: [6, 7] };
export const VAS_NAME = { dagger: 'DAGGERS', marrow: 'MAGIC ARROWS', torch: 'TORCHES', salt: 'SAL TERRAE', bandage: 'PANACEA' };          // (as the find's own words name them)
export const itemMax = (S, id) => { const n = Math.min(VAS[id].length, (S && S.flags && S.flags['vas_' + id]) || 0); return n ? VAS[id][n - 1] : ITEMS[id].max; };
// take one such find: the limit goes up, and the new room comes filled.  -> the new limit
export function takeVas(S, id) { const was = itemMax(S, id); S.flags['vas_' + id] = Math.min(VAS[id].length, (S.flags['vas_' + id] || 0) + 1); const now = itemMax(S, id); addItem(S, id, now - was); return now; }
// TINCTURA EXALTATIONIS: a find that makes every thrown item (dagger, magic arrow, torch and its fire, Sal Terrae) strike this much harder.  Thirteen to be found; the save counts them in the flag 'tinct'.
export const TINCT = 0.03, TINCT_COUNT = 13;
// what a thrown item's damage v becomes with n of them: the fraction left over is thrown for, so that every one of them counts (6 points and 3% is 6, and now and then 7: 6.18 in the long run)
export const exalt = (v, n) => { if (!n) return v; const x = v * (1 + TINCT * n), f = Math.floor(x + 1e-6); return f + (Math.random() < x - f ? 1 : 0); };

export const itemCount = (S, id) => (S.items && S.items[id]) || 0;
// add n of an item (capped at its maximum); returns how many were actually added
export const itemFull = (S, id) => ((S.items && S.items[id]) || 0) >= itemMax(S, id);          // (is the hero already carrying as many of this as they can?)
export function addItem(S, id, n) { S.items ||= {}; const have = S.items[id] || 0, add = Math.max(0, Math.min(n, itemMax(S, id) - have)); S.items[id] = have + add; return add; }
export const randomItemId = () => { const w = k => ITEMS[k].dropWeight || ITEMS[k].weight; let x = Math.random() * ITEM_ORDER.reduce((s, k) => s + w(k), 0); for (const k of ITEM_ORDER) if ((x -= w(k)) < 0) return k; return 'dagger'; };          // (what a fallen foe, a broken thing or a beaten boss lets fall)

// the keys of the locked doors: id (the save flag 'has_<id>' says it is held, 'unlocked_<id>' that its door has been opened), what it is called, and the colour of its padlock
export const KEYS = [
  // (eight colours as far apart as they can be: red, orange, violet, cyan, green, pink, blue, yellow - the key, its padlock and its door's label all wear the same one)
  { id: 'key_grave', name: 'KEY OF LEAD', rgb: [235, 70, 70] },
  { id: 'key_hall', name: 'KEY OF IRON', rgb: [245, 150, 45] },
  { id: 'key_chapel', name: 'KEY OF SILVER', rgb: [175, 110, 245] },
  { id: 'key_crypt', name: 'KEY OF TIN', rgb: [60, 215, 235] },
  { id: 'key_mire', name: 'KEY OF COPPER', rgb: [90, 225, 85] },
  { id: 'key_gear', name: 'KEY OF MERCURY', rgb: [245, 100, 195] },
  { id: 'key_frost', name: 'KEY OF ANTIMONY', rgb: [80, 125, 255] },
  { id: 'key_gold', name: 'KEY OF GOLD', rgb: [250, 215, 60] },
];
