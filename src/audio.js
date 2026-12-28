// Music (user-supplied tracks listed in music/TRACKLIST.txt) + synthesized sound effects (WebAudio).
// Missing music files are skipped silently, so the game is playable before any track exists.
const EXTS = ['.mp3', '.ogg', '.wav', '.m4a', '.flac', '.opus'];
// A level whose own track has not been made yet plays one of these instead, chosen at random each time (never the same one twice in a row, if there is another).
// The final boss, and a second boss theme, fall back to the ordinary boss track first; the Keeper's shop falls back to the sanctuary's.  Short stings and the title / intro / ending never fall back.
const INDOOR_VOL = 0.4;          // the background music's volume inside a building: 60% quieter
const GENERAL = ['general_track_1', 'general_track_2', 'general_track_3', 'general_track_4'];
const FALLBACK_FIRST = { boss_final: ['boss'], boss2: ['boss'], boss_hierophant: ['boss'], boss_hierophant2: ['boss_hierophant', 'boss'], shop: ['save'], zone12: ['zone1'], ballroom: ['zone2'] };          // (the Parapets are meant to sound like the Graveyard Approach: its track plays until theirs is made; so does the Great Hall's until the Ballroom's waltz is)
const isLevelTrack = id => /^(zone\d+|save|shop|ballroom|boss\w*)$/.test(id);
// recorded sound effects (the synthesized ones are in S below).  name -> file in assets/sfx/.  A new one is one line here; Audio_.sample('name') plays it, Audio_.preload('name') fetches it ahead of time.
const SAMPLES = { record_scratch: 'assets/sfx/record_scratch.mp3' };

// the Graphics levels, lowest first (A.settings.gfx; see game.js, GRAPHICS)
export const GFX = ['low', 'medium', 'high'];
// The effects heard all the time (the hero, blows, pickups, menus): Audio_.ensureCommon keeps checking that their recordings are in
const COMMON_SFX = ['slash', 'jump', 'djump', 'land', 'step', 'dash', 'hit', 'hurt', 'block', 'break', 'coin', 'pickup', 'item', 'heal', 'mana', 'cast', 'fireball', 'door', 'save', 'click', 'back', 'select', 'page'];
// a recording that decoded to nothing would play as silence; throwing it out lets the built-in sound stand in until a later load works
const audible = buf => { for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i++) if (d[i] > 0.001 || d[i] < -0.001) return true; } return false; };
export const Audio_ = {
  ctx: null, master: null, sfxGain: null, noiseBuf: null,
  settings: { music: 0.7, sfx: 0.8, muted: false, cloak: true, buzz: true },     // buzz = the touch buttons vibrate (touch.js)
  tracks: {},          // id -> { file, type }
  available: null,     // Map (lowercase name -> real name) of the files in music/, when they can be listed (a local server, or music/files.json)
  cur: null, outgoing: [], want: null, failed: new Set(), duck: 1, duckTarget: 1, indoor: 1, indoorTarget: 1, hush: 1, stingEl: null, lastSfx: {}, unlocked: false, blurred: false,

  // While the game is being tested (the page opened with ?nopause, or ?mute) it makes no sound at all - unless the test is of the music (?music).  The player's own saved MUTE setting is left alone.
  forceMute: false,
  get silent() { return this.settings.muted || this.forceMute; },
  async init() {
    try { const q = new URLSearchParams(location.search); this.forceMute = (q.has('nopause') || q.has('mute')) && !q.has('music'); } catch {}
    try { Object.assign(this.settings, JSON.parse(localStorage.getItem('shadowkeep.audio') || '{}')); } catch {}
    const local = /^(localhost|127.|[::1]|::1)/.test(location.hostname);
    try {
      // the list of tracks is music/TRACKLIST.txt (the author's own file, with the Suno prompts: it is NOT published, so it is looked for on the author's own machine only - a published game would only be asking for a file that is not there);
      // a published copy of it holds just the lines the game needs, music/tracks.txt (made by tools/music-manifest.mjs)
      let res = local ? await fetch('music/TRACKLIST.txt', { cache: 'no-cache' }).catch(() => null) : null; if (!res || !res.ok) res = await fetch('music/tracks.txt', { cache: 'no-cache' });
      const txt = await res.text();
      for (const raw of txt.split(/\r?\n/)) {
        const line = raw.trim(); if (!line || line.startsWith('#') || !line.includes('|')) continue;
        const parts = line.split('|').map(s => s.trim()); if (parts.length < 3 || parts[0].toUpperCase() === 'ID' || !/\.\w+$/.test(parts[1])) continue;
        this.tracks[parts[0]] = { file: parts[1], type: (parts[2] || 'LOOP').toUpperCase() };
      }
    } catch (e) { console.warn('TRACKLIST.txt not readable', e); }
    for (const g of GENERAL) this.tracks[g] ||= { file: g + '.mp3', type: 'LOOP' };          // (listed in TRACKLIST.txt too, but the files are found even if the lines are removed)
    // Which music files exist.  A local server can list them live (__music); a plain static host (GitHub Pages) has music/files.json, made by tools/music-manifest.mjs.
    // With neither, the names in TRACKLIST.txt are simply tried, and a file that is not there is skipped.
    for (const src of local ? ['__music', 'music/files.json'] : ['music/files.json']) {
      try { const r = await fetch(src, { cache: 'no-cache' }); if (!r.ok) continue; const names = await r.json(); if (Array.isArray(names)) { this.available = new Map(names.map(s => [s.toLowerCase(), s])); break; } } catch {}
    }
    // Recorded sound effects: a file in assets/sfx/ named after a built-in sound (jump.mp3, slash.ogg, ...) REPLACES that sound; jump_2.mp3, jump_3.mp3 ... are variants, picked at random.  The list comes from the
    // local server (__sfx) or from assets/sfx/files.json (tools/sfx-manifest.mjs, for a static host).  Sounds without a file keep their built-in synthesized version.  See assets/sfx/SFX-LIST.txt.
    this.fxFiles = {};
    for (const src of local ? ['__sfx', 'assets/sfx/files.json'] : ['assets/sfx/files.json']) {
      try { const r = await fetch(src, { cache: 'no-cache' }); if (!r.ok) continue; const names = await r.json(); if (!Array.isArray(names)) continue; for (const n of names) { const m = /^([a-z0-9_]+?)(?:_(\d+))?\.(mp3|ogg|wav|m4a|flac|opus)$/i.exec(n); if (m && this.S[m[1].toLowerCase()]) (this.fxFiles[m[1].toLowerCase()] ||= []).push('assets/sfx/' + n); } break; } catch {}
    }
    for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(ev, () => this.unlock());          // (phones only let a touch RELEASE start the sound)
  },
  save() { try { localStorage.setItem('shadowkeep.audio', JSON.stringify(this.settings)); } catch {} },

  unlock() {
    if (this.unlocked && this.ctx && this.ctx.state === 'running') return;
    if (!this.ctx) {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      this.ctx = new C(); this.master = this.ctx.createGain(); this.master.connect(this.ctx.destination);
      this.sfxGain = this.ctx.createGain(); this.sfxGain.connect(this.master);
      const len = this.ctx.sampleRate * 2, b = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; this.noiseBuf = b;
    }
    this.ctx.resume(); this.unlocked = true; this.applyVolumes();
    if (!this.deferFx) this.loadFx();          // (src/loader.js loads them a stage at a time instead)
    this.ensureCommon();          // (the common ones first, without waiting for the loader's turn)
    if (this.wantSamples) { const w = [...this.wantSamples]; this.wantSamples.clear(); for (const n of w) this.loadSample(n); }          // (samples asked for before the first touch/key)
    if (this.cur && this.cur.el.paused) this.cur.el.play().catch(() => {});
  },
  // The window lost focus (or the tab was hidden): silence everything.  This is separate from the player's own MUTE setting -
  // music is paused (not just turned down) so it resumes from the same spot, and no new sounds start until focus returns.
  focusLost() {
    if (this.blurred) return; this.blurred = true;
    try { if (this.ctx) this.ctx.suspend(); } catch {}
    for (const o of [this.cur, ...this.outgoing]) if (o) o.el.pause();
    if (this.stingEl) this.stingEl.pause();
  },
  focusGained() {
    if (!this.blurred) return; this.blurred = false;
    try { if (this.ctx && this.unlocked) this.ctx.resume(); } catch {}
    for (const o of [this.cur, ...this.outgoing]) if (o) o.el.play().catch(() => {});
    if (this.stingEl) this.stingEl.play().catch(() => {});
  },
  applyVolumes() { if (this.sfxGain) this.sfxGain.gain.value = this.silent ? 0 : this.settings.sfx; },
  setVolume(kind, v) { this.settings[kind] = Math.max(0, Math.min(1, v)); this.applyVolumes(); this.save(); },
  toggleMute() { this.settings.muted = !this.settings.muted; this.applyVolumes(); this.save(); },

  // ---------------------------------------------------------------- music
  resolve(id) {
    const t = this.tracks[id]; if (!t) return null;
    if (this.available) {
      const base = t.file.replace(/\.\w+$/, '').toLowerCase();
      // try the listed name, then other audio extensions; also tolerate Windows' hidden-extension slip "name.mp3.mp3"
      for (const e of [t.file.match(/\.\w+$/)[0].toLowerCase(), ...EXTS]) for (const f of [base + e, base + e + e]) if (this.available.has(f)) return 'music/' + encodeURIComponent(this.available.get(f));
      return null;
    }
    return this.failed.has(id) ? null : 'music/' + encodeURIComponent(t.file);
  },

  // what actually plays for a track id: its own file, or - for a level / boss track that is missing - a stand-in (see GENERAL).  { real: the track that plays, url } or null.
  pick(id, avoid) {
    const own = this.resolve(id); if (own) return { real: id, url: own };
    if (!isLevelTrack(id)) return null;
    for (const f of FALLBACK_FIRST[id] || []) { const u = this.resolve(f); if (u) return { real: f, url: u }; }
    const have = GENERAL.map(g => ({ real: g, url: this.resolve(g) })).filter(c => c.url); if (!have.length) return null;
    const fresh = have.filter(c => c.real !== avoid); const from = fresh.length ? fresh : have; return from[Math.floor(Math.random() * from.length)];
  },
  // every file that could play for a track id: its own, or - for a level / boss track whose file has not been made - the stand-ins pick() chooses from.  What the background loader fetches ahead of time.
  urlsFor(id) {
    const own = this.resolve(id); if (own) return [own];
    if (!isLevelTrack(id)) return [];
    for (const f of FALLBACK_FIRST[id] || []) { const u = this.resolve(f); if (u) return [u]; }
    return GENERAL.map(g => this.resolve(g)).filter(Boolean);
  },
  play(id, { fade = 1.5 } = {}) {
    if (this.want === id) return; this.want = id;
    const prev = this.cur && this.cur.real;
    if (this.cur) { this.outgoing.push({ ...this.cur, fadeTime: fade }); this.cur = null; }
    const pk = this.pick(id, prev); if (!pk) return;
    const el = new window.Audio(this.urlHook ? this.urlHook(pk.url) : pk.url); el.loop = this.tracks[pk.real].type !== 'STING'; el.preload = 'auto'; el.volume = 0;
    el.addEventListener('error', () => {                                                  // the file would not load: remember it, and look for something else to play
      const first = !this.failed.has(pk.real); this.failed.add(pk.real);
      if (this.cur && this.cur.el === el) { this.cur = null; if (first && this.want === id) { this.want = null; this.play(id, { fade }); } }
    });
    this.cur = { id, real: pk.real, el, vol: 0, fadeTime: fade };
    if (!this.blurred) el.play().catch(() => { /* blocked until first gesture; unlock() retries */ });       // while unfocused it starts when focus returns
  },
  // Inside a building (a house, a shed, a hut...) the background music drops by 60%; stepping back outside lifts it to where it was.  It glides rather than jumps (instant = true at once, e.g. on the title screen).
  setIndoor(on, instant = false) { this.indoorTarget = on ? INDOOR_VOL : 1; if (instant) this.indoor = this.indoorTarget; },
  fxBuf: {},
  // fetch and decode the recorded replacements for the built-in sounds: all of them, or just the named ones (a sound that is not loaded yet plays its synthesized stand-in); resolves when they are ready
  fxLoaded: new Set(),
  loadFx(names) {
    if (!this.ctx || !this.fxFiles) return Promise.resolve();
    const jobs = [];
    for (const [name, urls] of Object.entries(this.fxFiles)) {
      if (names && !names.includes(name)) continue;
      for (const u of urls) { if (this.fxLoaded.has(u)) continue; this.fxLoaded.add(u); jobs.push(fetch(u).then(r => r.arrayBuffer()).then(b => new Promise((ok, no) => this.ctx.decodeAudioData(b, ok, no))).then(buf => { if (!audible(buf)) throw new Error('silent recording'); (this.fxBuf[name] ||= []).push(buf); }).catch(() => { this.fxLoaded.delete(u); })); }
    }
    return Promise.all(jobs);
  },
  // Are all the common effects' recordings in?  A load can fail or come back empty, and the loader does not try a sound twice: ask again for whatever is missing (loadFx leaves alone what is loaded or on its way)
  commonLeft: 0, commonMisses: 0,
  ensureCommon() {
    this.commonLeft = 300;          // (look again in about five seconds: see update)
    if (!this.ctx || !this.fxFiles) return;
    const missing = COMMON_SFX.filter(n => (this.fxFiles[n] || []).length > (this.fxBuf[n] || []).length);
    if (!missing.length) { this.commonMisses = 0; return; }
    this.commonLeft = 300 * Math.min(12, ++this.commonMisses);          // (a file that will not load is asked for less and less often, down to once a minute)
    this.loadFx(missing);
  },
  playFx(name, o) {
    const bufs = this.fxBuf[name]; if (!bufs || !bufs.length) return false;
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = bufs[Math.floor(Math.random() * bufs.length)]; s.playbackRate.value = name === 'toll' ? 1 : 0.93 + Math.random() * 0.14;          // (every recording is bent a little so repeats never sound the same - except the church bell, which must keep its pitch)
    g.gain.value = Math.min(1.2, 0.9 * (o && o.power ? Math.max(0.5, o.power) : 1));
    s.connect(g); g.connect(this.sfxGain); s.start(); return true;
  },
  // recorded sound effects: preload() fetches and decodes them (call it when a room that needs one is entered); sample() plays one (quietly skipping it if it is not ready or the game is silent)
  samples: {},
  preload(...names) { for (const n of names) this.loadSample(n); },
  loadSample(n) {
    if (this.samples[n] !== undefined || !SAMPLES[n]) return;
    if (!this.ctx) { (this.wantSamples ||= new Set()).add(n); return; }
    this.samples[n] = null;
    fetch(SAMPLES[n]).then(r => r.arrayBuffer()).then(b => new Promise((ok, no) => this.ctx.decodeAudioData(b, ok, no))).then(buf => { this.samples[n] = buf; }).catch(() => { this.samples[n] = false; });
  },
  sample(n, vol = 1) {
    if (!this.ctx || this.ctx.state !== 'running' || this.silent || this.blurred) return;
    const b = this.samples[n]; if (!b) { this.loadSample(n); return; }
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; g.gain.value = vol; s.connect(g); g.connect(this.sfxGain); s.start();
  },
  stop(fade = 1.0) { this.want = null; if (this.cur) { this.outgoing.push({ ...this.cur, fadeTime: fade }); this.cur = null; } },
  sting(id) {
    if (this.blurred) return;
    const url = this.resolve(id); if (!url) return;
    const el = new window.Audio(this.urlHook ? this.urlHook(url) : url); el.volume = this.silent ? 0 : this.settings.music; this.stingEl = el;
    this.duckTarget = 0.1; const done = () => { if (this.stingEl === el) { this.duckTarget = 1; this.stingEl = null; } };
    el.addEventListener('ended', done); el.addEventListener('error', done); el.play().catch(done);
  },
  // let a sting that is still ringing die away (the YOU DIED sting, when the player moves on before it ends): it joins the tracks fading out, and the music it was ducking comes back
  stopSting(fade = 0.5) { const el = this.stingEl; if (!el) return; this.stingEl = null; this.duckTarget = 1; this.outgoing.push({ el, vol: 1, fadeTime: fade }); },
  update(dt) {
    this.commonLeft -= dt; if (this.commonLeft <= 0) this.ensureCommon();
    const mv = this.silent ? 0 : this.settings.music; this.duck += (this.duckTarget - this.duck) * Math.min(1, dt * 0.08); this.indoor += (this.indoorTarget - this.indoor) * Math.min(1, dt * 0.05);
    const step = dt / 60;
    if (this.cur) { const c = this.cur; c.vol = Math.min(1, c.vol + step / Math.max(0.05, c.fadeTime)); c.el.volume = Math.max(0, Math.min(1, c.vol * mv * this.duck * this.indoor * this.hush)); }          // (hush: a room that takes the music away as you cross it - the Last Dark)
    for (let i = this.outgoing.length - 1; i >= 0; i--) {
      const o = this.outgoing[i]; o.vol -= step / Math.max(0.05, o.fadeTime); o.el.volume = Math.max(0, Math.min(1, o.vol * mv * this.indoor * this.hush));
      if (o.vol <= 0) { o.el.pause(); o.el.removeAttribute('src'); this.outgoing.splice(i, 1); }
    }
    if (this.stingEl) this.stingEl.volume = mv;
  },

  // ---------------------------------------------------------------- synthesized SFX
  _env(g, t0, a, d, v) { g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + a); g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d); },
  tone(f0, f1, dur, type = 'square', vol = 0.15, delay = 0, pan) {
    const c = this.ctx; if (!c) return; const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(Math.max(20, f0), t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    this._env(g, t, 0.004, dur, vol); o.connect(g); g.connect(this.sfxGain); o.start(t); o.stop(t + dur + 0.05);
  },
  noise(dur, f0, f1, vol = 0.2, type = 'bandpass', q = 1, delay = 0) {
    const c = this.ctx; if (!c) return; const t = c.currentTime + delay, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    this._env(g, t, Math.min(0.02, dur / 3), dur, vol); s.connect(f); f.connect(g); g.connect(this.sfxGain); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  },
  bell(f = 220, vol = 0.18, dur = 2.4, delay = 0) {
    for (const [m, v, d] of [[1, 1, 1], [2.01, 0.5, 0.7], [2.76, 0.4, 0.5], [5.4, 0.2, 0.3]]) this.tone(f * m, f * m * 0.998, dur * d, 'sine', vol * v, delay);
  },
  // the church bell recording (toll.mp3, from its second and clean stroke on) struck at any speed: a great bell at 1, a smaller one faster and higher
  peal(rate = 1, vol = 0.7, delay = 0) {
    if (!this.ctx || this.ctx.state !== 'running' || this.silent || this.blurred) return;
    const b = this.fxBuf.toll && this.fxBuf.toll[0]; if (!b) { this.bell(147 * rate, vol * 0.4, 3, delay); this.loadFx(['toll']); return; }
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g); g.connect(this.sfxGain); s.start(this.ctx.currentTime + delay, 0.505);
  },
  // a chisel biting stone: the dry snap of the edge, the mallet's weight in the block, and grit falling after it
  chisel(v = 1) {
    if (!this.ctx || this.ctx.state !== 'running' || this.silent || this.blurred) return;
    this.noise(0.028, 4200, 1700, 0.32 * v, 'bandpass', 1.6); this.tone(165, 68, 0.1, 'sine', 0.34 * v); this.noise(0.07, 950, 280, 0.36 * v, 'lowpass', 1, 0.004); this.noise(0.26, 2600, 650, 0.09 * v, 'bandpass', 0.8, 0.03);
    for (const d of [0.1, 0.165, 0.25]) this.noise(0.016, 2500, 1900, 0.075 * v, 'bandpass', 3, d + Math.random() * 0.025);
  },
  sfx(name, o = {}) {
    if (!this.ctx || this.ctx.state !== 'running' || this.silent || this.blurred) return;
    const now = performance.now(); const gap = { step: 90, hit: 30, coin: 30 }[name] ?? 24; if (now - (this.lastSfx[name] || 0) < gap) return; this.lastSfx[name] = now;
    if (this.playFx(name, o)) return;          // (a recorded file stands in for the built-in sound)
    const f = this.S[name]; if (f) f.call(this, o);
  },
  S: {
    jump() { this.tone(260, 560, 0.13, 'square', 0.07); },
    djump() { this.tone(420, 960, 0.16, 'triangle', 0.14); this.noise(0.18, 3000, 6000, 0.05, 'highpass', 1); },
    land() { this.noise(0.09, 500, 120, 0.12, 'lowpass', 0.7); },
    step() { this.noise(0.04, 400, 200, 0.03, 'lowpass', 0.7); },
    slash() { this.noise(0.14, 2200, 500, 0.16, 'bandpass', 1.2); this.tone(340, 110, 0.09, 'sawtooth', 0.05); },
    hit() { this.noise(0.1, 1600, 300, 0.2, 'bandpass', 1); this.tone(200, 60, 0.12, 'square', 0.14); },
    block() { this.tone(1000, 420, 0.1, 'square', 0.1); this.noise(0.08, 3600, 1800, 0.14, 'bandpass', 3); },
    hurt() { this.tone(340, 80, 0.3, 'sawtooth', 0.16); this.noise(0.18, 900, 200, 0.18, 'lowpass', 1); },
    kill_bone() { for (let i = 0; i < 5; i++) this.noise(0.05, 2800 - i * 300, 1400, 0.16, 'bandpass', 3, i * 0.055); this.noise(0.18, 500, 120, 0.2, 'lowpass', 1, 0.2); },          // a heap of bones coming down
    kill_ghost() { this.tone(820, 180, 0.7, 'sine', 0.13); this.tone(1240, 270, 0.7, 'sine', 0.05); this.noise(0.6, 4200, 900, 0.07, 'highpass', 1, 0.05); },          // a thin wail, fading
    kill_rot() { this.noise(0.5, 520, 110, 0.26, 'lowpass', 1); this.tone(150, 55, 0.45, 'sawtooth', 0.12); this.noise(0.2, 900, 300, 0.1, 'bandpass', 2, 0.25); },          // a wet groan and slump
    kill_beast() { this.tone(520, 120, 0.28, 'sawtooth', 0.12); this.tone(780, 200, 0.2, 'square', 0.05); this.noise(0.14, 2500, 700, 0.12, 'bandpass', 2); },          // a yelp cut short
    kill_fire() { this.noise(0.45, 500, 2600, 0.18, 'bandpass', 0.8); this.noise(0.3, 3000, 600, 0.1, 'highpass', 1, 0.2); this.tone(260, 70, 0.35, 'sawtooth', 0.06); },          // flame whooshing out
    kill_ice() { this.noise(0.3, 7500, 2500, 0.2, 'highpass', 0.7); [2600, 3300, 2100].forEach((f, i) => this.tone(f, f * 0.6, 0.2, 'triangle', 0.05, i * 0.04)); },          // glass-bright shattering
    kill_book() { for (let i = 0; i < 4; i++) this.noise(0.06, 4200 - i * 500, 1500, 0.07, 'bandpass', 2, i * 0.05); this.noise(0.14, 400, 130, 0.14, 'lowpass', 1, 0.22); },          // a flurry of pages, a soft thud
    kill_mage() { this.tone(900, 260, 0.32, 'sine', 0.12); this.noise(0.4, 1500, 5000, 0.08, 'bandpass', 2, 0.05); this.tone(1400, 500, 0.25, 'triangle', 0.05, 0.1); },          // a gasp and a fizzle of magic
    kill() { this.noise(0.28, 1800, 160, 0.2, 'lowpass', 1); this.tone(220, 40, 0.3, 'sawtooth', 0.12); },
    coin() { this.tone(988, 988, 0.07, 'square', 0.08); this.tone(1318, 1318, 0.16, 'square', 0.08, 0.06); },
    heal() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f, 0.14, 'triangle', 0.12, i * 0.07)); },
    mana() { [392, 523, 659, 784].forEach((f, i) => this.tone(f, f * 1.01, 0.14, 'sine', 0.13, i * 0.07)); },
    item() { [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, f, 0.2, 'triangle', 0.13, i * 0.08)); this.bell(1047, 0.06, 1.2, 0.3); },
    ability() { [262, 330, 392, 523, 659, 784, 1047, 1319, 1568].forEach((f, i) => { this.tone(f, f * 1.005, 0.5, 'sawtooth', 0.06, i * 0.1); this.tone(f * 2, f * 2, 0.5, 'sine', 0.08, i * 0.1); }); this.noise(1.6, 400, 4000, 0.1, 'bandpass', 0.8, 0.2); },
    door() { this.noise(0.8, 220, 70, 0.3, 'lowpass', 0.8); this.tone(90, 50, 0.7, 'sawtooth', 0.1); },
    knock() { for (const [d, v] of [[0, 1], [0.16, 0.22], [0.31, 0.08]]) { this.tone(150, 62, 0.13, 'sine', 0.5 * v, d); this.tone(410, 230, 0.05, 'triangle', 0.16 * v, d); this.noise(0.07, 700, 180, 0.3 * v, 'lowpass', 0.9, d); } },          // a hand on an oak door, and the stone passage answering (the Hierophant)
    seal() { this.tone(90, 400, 0.6, 'sawtooth', 0.12); this.noise(0.6, 300, 3000, 0.12, 'bandpass', 1.5); },
    unseal() { this.tone(500, 80, 0.7, 'sawtooth', 0.1); this.noise(0.7, 3000, 300, 0.1, 'bandpass', 1.5); },
    break() { this.noise(0.4, 1200, 120, 0.3, 'lowpass', 0.8); this.tone(120, 40, 0.3, 'square', 0.14); },
    salt() { this.noise(0.22, 6500, 3800, 0.16, 'highpass', 0.7); for (let i = 0; i < 9; i++) this.noise(0.025, 5200 + Math.random() * 3000, 3200, 0.1, 'bandpass', 4, 0.03 + i * 0.022 + Math.random() * 0.012); },          // a handful of grains pattering down
    sizzle() { this.noise(0.18, 7000, 2600, 0.09, 'bandpass', 1.4); },          // salt biting what stands in it
    page() { for (let i = 0; i < 4; i++) this.noise(0.07, 4200 - i * 500, 1500, 0.07, 'bandpass', 2.2, i * 0.045); },          // a flutter of paper (the haunted books)
    ink() { this.noise(0.16, 700, 160, 0.2, 'lowpass', 1); this.tone(220, 90, 0.12, 'sine', 0.12); this.noise(0.08, 3000, 1200, 0.05, 'bandpass', 2, 0.03); },          // a wet splat
    shatter() { this.noise(0.35, 7000, 2000, 0.3, 'highpass', 0.7); [2400, 3100, 1900].forEach((f, i) => this.tone(f, f * 0.55, 0.22, 'triangle', 0.06, i * 0.03)); this.noise(0.3, 1500, 200, 0.12, 'lowpass', 0.8, 0.04); },          // ice breaking: glassy
    crumble() { this.noise(0.55, 500, 90, 0.26, 'lowpass', 0.8); for (let i = 0; i < 4; i++) this.noise(0.05, 1800, 600, 0.1, 'bandpass', 2, 0.08 * i); },          // a slab giving way: gravel
    hum() {          // the blade Silberzahn, once, at the very end: a low note that swells out of the quiet and beats against itself, with a thin ring over it
      const c = this.ctx; if (!c) return; const t = c.currentTime, g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.7); g.gain.setValueAtTime(0.22, t + 1.2); g.gain.exponentialRampToValueAtTime(0.025, t + 3.3); g.gain.linearRampToValueAtTime(0, t + 3.8); g.connect(this.sfxGain);
      for (const [f, v, type] of [[73.4, 1, 'sine'], [74.7, 0.7, 'sine'], [146.8, 0.45, 'triangle'], [221.1, 0.14, 'sine'], [1318.5, 0.025, 'sine']]) { const o = c.createOscillator(), k = c.createGain(); o.type = type; o.frequency.value = f; k.gain.value = v; o.connect(k); k.connect(g); o.start(t); o.stop(t + 3.9); }
    },
    candle() { this.noise(0.12, 2500, 1200, 0.1, 'bandpass', 2); this.tone(1400, 900, 0.1, 'triangle', 0.07); },
    thunder(o) { const p = o.power || 1; this.noise(2.4, 700, 50, 0.5 * p, 'lowpass', 0.6, 0); this.noise(1.2, 300, 40, 0.4 * p, 'lowpass', 0.6, 0.35); this.tone(60, 28, 1.6, 'sine', 0.3 * p); },
    crack() { this.noise(0.3, 6000, 800, 0.35, 'highpass', 0.8); this.noise(0.5, 900, 80, 0.3, 'lowpass', 0.8, 0.05); },
    fire() { this.noise(0.5, 600, 1800, 0.14, 'bandpass', 0.8); },
    fireball() { this.tone(180, 900, 0.28, 'sawtooth', 0.09); this.noise(0.3, 500, 2500, 0.16, 'bandpass', 1); },
    cast() { this.tone(300, 1300, 0.3, 'sine', 0.14); this.tone(450, 1950, 0.3, 'triangle', 0.07); },
    zap() { this.tone(1500, 160, 0.25, 'sawtooth', 0.12); this.noise(0.25, 5000, 800, 0.2, 'highpass', 1); },
    roar() { this.tone(110, 50, 1.0, 'sawtooth', 0.22); this.tone(165, 70, 1.0, 'square', 0.08); this.noise(1.0, 800, 120, 0.25, 'lowpass', 1); },
    boom() { this.noise(0.6, 260, 40, 0.5, 'lowpass', 0.7); this.tone(80, 28, 0.6, 'sine', 0.5); },
    enchant() { [523, 659, 784, 1047, 1319].forEach((f, i) => { this.tone(f, f * 1.01, 0.22, 'triangle', 0.1, i * 0.05); this.tone(f * 2, f * 2, 0.3, 'sine', 0.05, i * 0.05); }); this.noise(0.6, 800, 5000, 0.08, 'bandpass', 1.2, 0.05); },    // sword imbued
    freeze() { this.tone(1800, 700, 0.18, 'triangle', 0.1); this.tone(2400, 1200, 0.25, 'sine', 0.08, 0.04); this.noise(0.25, 5000, 2500, 0.12, 'highpass', 1); },
    shield() { this.tone(300, 900, 0.3, 'sine', 0.12); this.tone(450, 1350, 0.3, 'triangle', 0.06, 0.04); },
    tell() { this.tone(520, 780, 0.09, 'square', 0.09); this.tone(780, 1040, 0.13, 'square', 0.09, 0.1); },      // boss is about to attack
    click() { this.tone(660, 600, 0.04, 'square', 0.06); },
    select() { this.tone(880, 1320, 0.09, 'square', 0.08); },
    back() { this.tone(500, 300, 0.08, 'square', 0.07); },
    save() { this.bell(523, 0.14, 2.2); this.bell(784, 0.1, 2.2, 0.15); this.bell(1047, 0.08, 2.2, 0.3); },
    toll() { this.bell(147, 0.4, 3.2); this.tone(73, 70, 2.6, 'sine', 0.3); },
    bone() { this.tone(520, 300, 0.07, 'square', 0.06); },
    steam() { this.noise(0.45, 3200, 1800, 0.14, 'highpass', 1); },
    gear() { this.tone(160, 120, 0.06, 'square', 0.07); this.noise(0.05, 1800, 900, 0.07, 'bandpass', 2); },
    dash() { this.noise(0.2, 700, 3200, 0.18, 'bandpass', 1.4); this.tone(200, 700, 0.15, 'sawtooth', 0.05); },
    tick() { this.tone(2100, 1500, 0.025, 'square', 0.06); this.noise(0.02, 5200, 3000, 0.06, 'bandpass', 3); },          // a great clock's escapement
    whoosh() { this.noise(0.42, 300, 1500, 0.22, 'bandpass', 1.2); this.tone(120, 70, 0.3, 'sine', 0.1); },          // something very heavy swinging past
    shriek() { this.tone(900, 1700, 0.7, 'sawtooth', 0.1); this.tone(1350, 2500, 0.7, 'square', 0.05); this.noise(0.7, 2500, 5000, 0.12, 'bandpass', 2); },
    flap() { this.noise(0.06, 500, 250, 0.05, 'bandpass', 1); },
    pickup() { this.tone(660, 990, 0.1, 'triangle', 0.1); },
    levelup() { [392, 494, 587, 784, 988].forEach((f, i) => this.tone(f, f, 0.18, 'square', 0.08, i * 0.07)); },
    ghost() { this.tone(300, 220, 0.5, 'sine', 0.07); this.tone(305, 215, 0.5, 'sine', 0.07); },
    splash() { this.noise(0.22, 2400, 700, 0.1, 'bandpass', 1.2); this.tone(520, 300, 0.1, 'sine', 0.04); },          // (the hero steps into water, or out of it)
  },
};
// each boss's own cry and death (boss_<id>, boss_<id>_die): until a recording is added to assets/sfx/, the shared roar or shriek stands in for it
for (const [id, base] of Object.entries({ beast: 'roar', nightmare: 'shriek', angel: 'shriek', librarian: 'ghost', rimewyrm: 'roar', colossus: 'roar', shadow: 'roar', cinder: 'roar', bramble: 'ghost', vampire: 'shriek', mirror: 'shriek', drowned: 'ghost', golem: 'roar', blackknight: 'roar' })) {
  Audio_.S['boss_' + id] = function (o) { this.S[base].call(this, o); };
  Audio_.S['boss_' + id + '_die'] = function (o) { this.S[base].call(this, o); };
}
