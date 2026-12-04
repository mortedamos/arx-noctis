// CASTLES ONCE MADE ARE KEPT IN THE BROWSER (IndexedDB, about 0.4 MB each), so that Continue, and a castle made for a New Game that was never begun, need not be made again after the page is closed.  A castle belongs
// to the build of the game that made it: after a new build it is made afresh (so too if the scenery pictures change size, for the builder reads their sizes).  Nothing here may ever hold up the game: a look-up is given
// only a short while, and on any failure the castle is simply made.
// While the game is being worked on, its code changes without the build number changing: so on this computer (localhost, or any plain http address) nothing is kept unless the page's address says ?cache=1.
// The Android app keeps them; ?cache=0 turns it off anywhere.
import { BUILD } from './build.js';
import { GEN_VERSION, PATCH } from './levelgen.js';
import { isNative } from './native.js';

const q = new URLSearchParams(location.search), local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
const keeping = q.get('cache') !== '0' && (q.get('cache') === '1' || isNative() || (location.protocol === 'https:' && !local));

const DB = 'arx-noctis-castles', STORE = 'castles', NEXT = 'shadowkeep.next.v1';
const KEEP = 4;          // castles kept: the saved game's, the next New Game's, and a couple more
const WAIT = 1500;          // ms a look-up may take before the castle is made instead

// which code made a castle, as far as the page can tell
function tagOf(sizes) {
  let h = 2166136261; const text = Object.keys(sizes).sort().map(k => k + ':' + sizes[k].join('x')).join(' ');
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return [BUILD.n, BUILD.when, GEN_VERSION, PATCH.n, h >>> 0].join('/');
}

let opening = null;
const open = () => (opening ||= new Promise((resolve, reject) => {
  const rq = indexedDB.open(DB, 1);
  rq.onupgradeneeded = () => rq.result.createObjectStore(STORE, { keyPath: 'seed' }).createIndex('age', ['at', 'tag']);          // (by the index, old castles are found without being read)
  rq.onsuccess = () => resolve(rq.result); rq.onerror = () => reject(rq.error);
}));

// -> the castle kept for this seed, or null
export function loadCastle(seed, sizes) {
  if (!keeping) return Promise.resolve(null);
  const found = open().then(db => new Promise((resolve, reject) => {
    const store = db.transaction(STORE, 'readwrite').objectStore(STORE), rq = store.get(seed);
    rq.onerror = () => reject(rq.error);
    rq.onsuccess = () => {
      const r = rq.result; if (!r || r.tag !== tagOf(sizes) || !r.world || !r.world.rooms) { resolve(null); return; }
      store.put({ ...r, at: Date.now() });          // (used, so it is the newest again; the copy stored is taken now, before the game has the castle)
      resolve(r.world);
    };
  }));
  return Promise.race([found, new Promise(r => setTimeout(r, WAIT, null))]).catch(e => { console.warn('kept castle not read:', e && e.message); return null; });
}

// keeps a castle just made.  Call it before the game is given the castle: the copy to be stored is taken here and now.
export function keepCastle(seed, sizes, world) {
  if (!keeping) return;
  const failed = e => console.warn('castle not kept:', e && e.message);
  let record; try { record = { seed, tag: tagOf(sizes), at: Date.now(), world: structuredClone(world) }; } catch (e) { failed(e); return; }
  open().then(db => {
    const tx = db.transaction(STORE, 'readwrite'), store = tx.objectStore(STORE); tx.onabort = () => failed(tx.error);
    store.put(record);
    let n = 0; const walk = store.index('age').openKeyCursor(null, 'prev');          // (newest first: castles of another build go, and all past KEEP)
    walk.onsuccess = () => { const c = walk.result; if (!c) return; if (c.key[1] !== record.tag || ++n > KEEP) store.delete(c.primaryKey); c.continue(); };
  }).catch(failed);
}

// The castle a New Game will use is remembered until it is played, so that after the page is closed it is found ready, and not another one made.
export function keptNext() {
  if (!keeping) return null;
  try { const n = +localStorage.getItem(NEXT); return Number.isInteger(n) && n > 0 ? n : null; } catch { return null; }
}
export function keepNext(seed) {          // (null: it has been played)
  if (!keeping) return;
  try { if (seed === null) localStorage.removeItem(NEXT); else localStorage.setItem(NEXT, String(seed)); } catch {}
}
