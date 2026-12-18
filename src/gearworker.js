// Paints the great gears of the Clockwork off the game's own thread (see gearart.js).  A request is { key, web, R, n, style, phi }: a rim frame ({ key, S, data } comes back) or, when web is set, the hub and
// spokes of a wheel at one step ({ key, web: 1, W, data }); the pixels are handed over, not copied.
import { paintPixels, paintWebPixels } from './gearart.js';
self.onmessage = e => {
  const { key, web, R, n, style, phi } = e.data;
  if (web) { const r = paintWebPixels(R, style, phi); self.postMessage({ key, web: 1, W: r.W, data: r.data }, [r.data.buffer]); }
  else { const r = paintPixels(R, n, style, phi); self.postMessage({ key, S: r.S, data: r.data }, [r.data.buffer]); }
};
