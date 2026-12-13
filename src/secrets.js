// SECRETS: how many hidden things this castle holds, and how many the hero has found.  A secret is a chest or an upgrade made with { secret: true } (see levelgen's SECRETS: the hoards behind cracked
// walls, and the story pages).  The Astrolabe leaves them off the map; the map's footer and the end of the game count them.
// the rooms walked into, of all the castle's rooms (a secret room is in neither number: finding it counts among the secrets)
export function roomStats(g) {
  const R = g.world.rooms, total = Object.values(R).filter(r => !r.hidden).length, found = Object.keys(g.save.visited).filter(id => R[id] && !R[id].hidden).length;
  return { total, found, percent: Math.floor(100 * found / total) };          // (rounded down: 100% means every one)
}
export function secretStats(g) {
  const S = g.save, rooms = Object.values(g.world.rooms); let total = 0, found = 0;
  for (const r of rooms) for (const sp of r.spawns || []) { const o = sp.o || {}; if (!o.secret) continue; total++; if (S.flags[o.id] || S.flags[o.id + '_u']) found++; }
  return { total, found };
}
