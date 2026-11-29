// Disposable-item data and the pure helpers around it (no browser imports, so the level generator and the node tests can use it too).
export const ITEMS = {
  dagger: { name: 'THROWING DAGGER', short: 'DAGGER', price: 25, max: 30, pack: 5, icon: 'dagger', weight: 5, desc: 'FAST AND WEAK. ONE DAGGER PER THROW.' },
  marrow: { name: 'MAGIC ARROW', short: 'ARROW', price: 40, max: 20, pack: 4, icon: 'marrow', weight: 4, desc: 'LIKE A DAGGER, BUT IT SEEKS OUT THE NEAREST FOE, TRAILING WHITE SPARKS.' },
  torch: { name: 'TORCH', short: 'TORCH', price: 35, max: 10, pack: 2, icon: 'torchi', weight: 3, desc: 'THROW IT TO SET A FOE ABLAZE. IT ALSO BURNS WOODEN BARRICADES.' },
  salt: { name: 'SAL TERRAE', short: 'SAL TERRAE', price: 55, max: 6, pack: 1, icon: 'salt', weight: 2, desc: 'A HANDFUL OF SALT. WHAT STANDS IN IT SUFFERS, THE UNDEAD MOST.' },
  bandage: { name: 'PANACEA', short: 'PANACEA', price: 80, max: 5, pack: 1, icon: 'bandage', weight: 1, dropWeight: 14 / 11, desc: 'HEALS A THIRD OF YOUR LIFE. VERY FEW CAN BE CARRIED.' },          // (dropWeight: its share of a random DROP, 1 in 12 instead of 1 in 15 - weight still rules what lies about the castle and what folk sell)
};
// what a merchant asks for one pack of an item, in coins (gold): about two or three coin drops
export const ITEM_ORDER = ['dagger', 'marrow', 'torch', 'salt', 'bandage'];

export const itemCount = (S, id) => (S.items && S.items[id]) || 0;
// add n of an item (capped at its maximum); returns how many were actually added
export const itemFull = (S, id) => ((S.items && S.items[id]) || 0) >= ITEMS[id].max;          // (is the hero already carrying as many of this as they can?)
export function addItem(S, id, n) { const it = ITEMS[id]; S.items ||= {}; const have = S.items[id] || 0, add = Math.max(0, Math.min(n, it.max - have)); S.items[id] = have + add; return add; }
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
