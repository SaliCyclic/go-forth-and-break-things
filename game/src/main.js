// App shell: loading, screens, input, saving, loop (MIT)
import { W, DW, H, setW, MAX_LEVEL, CAMP, campCost, biomeOf, FACTIONS, HEROES, MASTERY_MAX, masteryCost, dailyInfo, ACHIEVEMENTS, SIDE_QUESTS, GATE_PERKS, CURSES, curseBonus } from './data.js';
import { Game, groundTexture } from './game.js';
import { STORY, storyDue } from './story.js';
import { campBackdrop, campProps, campFlame, campPot, campSpit, CAMP_FIRE } from './camp.js';
import { drawText, textWidth, wrapText } from './font.js';
import { initAudio, sfx, setSfx, setMusic, playMusic, setMusicChapter, loadSamples, setLoop, setHidden } from './audio.js';
import { UI, INK, INK_SOFT, PAL, setTheme, panel, smallTile, Button, ribbon, drawStar, drawTent, shortNum, hudChip } from './ui.js';

const params = new URLSearchParams(location.search);

// Art credits shown in-game (Title > Credits). Keep in sync with CREDITS.md.
const CREDITS = [
  { what: 'HEROES & ENEMIES: TINY RPG CHARACTERS 01-02', who: 'ZERIE', url: 'https://zerie.itch.io/tiny-rpg-character-asset-pack' },
  { what: 'BOSSES: EVIL WIZARDS, KING, HUNTRESS...', who: 'LUIZMELO', lic: 'CC0', url: 'https://luizmelo.itch.io/' },
  { what: 'CAMP VILLAGERS: MINIFOLKS VILLAGERS', who: 'LYASEEK', url: 'https://lyaseek.itch.io/minifvillagers' },
  { what: 'SPELL & HIT EFFECTS: PVFX FOUNDRY', who: 'NERIJS', lic: 'CC0', url: 'https://nerijs.itch.io/pvfx-foundry' },
  { what: 'HORDE BACKDROPS: MOUNTAIN DUSK, ROCKY PASS...', who: 'ANSIMUZ', lic: 'CC0', url: 'https://ansimuz.itch.io/' },
  { what: 'REALM BACKDROPS & SKILL / LOOT ICONS', who: 'CRAFTPIX.NET', url: 'https://craftpix.net/freebies/' },
  { what: 'CRATES, BARRELS & ROCKS: TOP DOWN BASIC', who: 'CAINOS', url: 'https://cainos.itch.io/pixel-art-top-down-basic' },
  { what: 'LIGHT THEME: PAPER UI SYSTEM', who: 'HUMBLE PIXEL', url: 'https://humblepixel.itch.io/pocket-inventory-series-5-player-status' },
  { what: 'DARK THEME: DARK AGES UI', who: 'HYPNOBIUS', url: 'https://hypnobius.itch.io/dark-ages-ui' },
  { what: 'VOID TYRANT: GHOST PIXEL ANIMATION (DARK)', who: 'TOFFEECRAFT', url: 'https://toffeecraft.itch.io/ghost-pixel-animation-dark' },
  { what: 'STORY MAP: PIXEL MAP CREATOR', who: 'PONETI', url: 'https://poneti.itch.io/pixel-map-creator' },
  { what: 'SOUND EFFECTS', who: 'ALKAKRAB', url: 'https://alkakrab.itch.io' },
  { what: 'SPIKE & FIRE TRAPS: ANIMATED TRAPS', who: 'STEALTHIX', lic: 'CC0', url: 'https://stealthix.itch.io/animated-traps' },
  { what: 'CODE, FONT, SOUND, MUSIC & CAMP SCENES', who: 'GO FORTH AND BREAK THINGS', lic: 'MIT', url: 'https://github.com/SaliCyclic/go-forth-and-break-things' },
];
// open an external link: new tab in browsers; in the Android app the WebView hands it to the system browser
function openLink(url) {
  if (location.protocol === 'file:') { location.href = url; return; }   // Android app: MainActivity sends it to the browser
  try { window.open(url, '_blank', 'noopener'); } catch (e) { /* popup blocked */ }
}

// ---------------- assets ----------------
const BUNDLE = window.__BUNDLE || null;
function loadImg(src) {
  if (BUNDLE && BUNDLE.files[src]) src = BUNDLE.files[src];
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('load ' + src)); i.src = src; });
}
function tintCanvas(img, mode) {
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height); const p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i + 3]) continue;
    const r = p[i], gr = p[i + 1], b = p[i + 2];
    if (mode === 'red') { p[i] = Math.min(255, gr * 1.15 + 20); p[i + 1] = r * 0.55; p[i + 2] = b * 0.6; }
    else if (mode === 'ghost') { const l = (r + gr + b) / 3; p[i] = l * 0.8 + 40; p[i + 1] = l * 0.95 + 50; p[i + 2] = Math.min(255, l * 1.1 + 80); p[i + 3] = p[i + 3] * 0.85; }
    else if (mode === 'dark') { p[i] = r * 0.5 + 20; p[i + 1] = gr * 0.4; p[i + 2] = b * 0.6 + 25; }
  }
  g.putImageData(d, 0, 0); return c;
}
async function loadAssets(onProgress) {
  const manifest = BUNDLE ? BUNDLE.manifest : await (await fetch('assets/manifest.json')).json();
  // sounds decode in the background once audio starts (first tap); missing ones fall back to generated sounds
  if (manifest.sfx) loadSamples(manifest.sfx, src => (BUNDLE && BUNDLE.files[src]) || src);
  const jobs = []; let done = 0;
  const L = (src, set) => jobs.push(loadImg(src).then(i => { set(i); onProgress(++done / jobs.length); }));
  const A = { manifest, chars: {}, props: {}, fx: {}, traps: {}, icons: {}, biomes: [], tints: {} };
  for (const [k, v] of Object.entries(manifest.chars)) L(v.src, i => A.chars[k] = i);
  for (const [k, v] of Object.entries(manifest.props)) L(v, i => A.props[k] = i);
  for (const [k, v] of Object.entries(manifest.fx)) L(v.src, i => A.fx[k] = i);
  for (const [k, v] of Object.entries(manifest.traps)) L(v.src, i => A.traps[k] = i);
  for (const [k, v] of Object.entries(manifest.icons)) L(v, i => A.icons[k] = i);
  A.ui = {}; for (const [k, v] of Object.entries(manifest.ui)) L(v, i => A.ui[k] = i);
  A.villagers = {}; for (const [k, v] of Object.entries(manifest.villagers)) L(v.src, i => A.villagers[k] = i);
  L(manifest.arrow, i => A.arrow = i);
  A.arrows = {}; for (const [k, v] of Object.entries(manifest.arrows)) L(v, i => A.arrows[k] = i);
  A.map = { marks: {} };
  if (manifest.map) {
    for (const f of ['us', 'them']) {
      L(manifest.map[f].src, i => A.map[f] = i);
      A.map['ruin_' + f] = []; (manifest.map[f].holds || []).forEach((h, r) => L(h.ruin, i => A.map['ruin_' + f][r] = i));
    }
    for (const [k, v] of Object.entries(manifest.map.marks)) L(v, i => A.map.marks[k] = i);
  }
  manifest.biomes.forEach((b, bi) => {
    A.biomes[bi] = { name: b.name, layers: b.layers.map(l => ({ speed: l.speed, img: null })) };
    b.layers.forEach((l, li) => L(l.src, i => A.biomes[bi].layers[li].img = i));
  });
  A.biomesH = [];
  manifest.biomesH.forEach((b, bi) => {
    A.biomesH[bi] = { name: b.name, ground: b.ground, layers: b.layers.map(l => ({ speed: l.speed, y: l.y, img: null })) };
    b.layers.forEach((l, li) => L(l.src, i => A.biomesH[bi].layers[li].img = i));
  });
  // biome sets per faction: the Realm fights through bright lands, the Horde through dusk lands
  A.biomeSet = f => (f === 'them' ? A.biomesH : A.biomes);
  await Promise.all(jobs);
  A.sheet = (name, tint) => {
    if (!tint) return A.chars[name];
    const k = name + ':' + tint; if (!A.tints[k]) A.tints[k] = tintCanvas(A.chars[name], tint);
    return A.tints[k];
  };
  return A;
}

// ---------------- saves: 3 slots + global settings ----------------
const SLOT_KEY = n => `ipp-slot-${n}`;
const SETTINGS_KEY = 'ipp-settings';
const emptyCamp = () => Object.fromEntries(Object.keys(CAMP).map(k => [k, 0]));
function newSave(faction) {
  const heroes = {};
  for (const id of FACTIONS[faction].heroes) heroes[id] = { u: HEROES[id].unlock === 0, m: 0 };
  return { v: 2, faction, hero: FACTIONS[faction].heroes[0], heroes, unlocked: 1, stars: {}, coins: 0, camp: emptyCamp(), bestEndless: 0, runs: 0, created: Date.now(), stats: {}, ach: {}, daily: {}, starReward: {}, endlessTop: {}, curses: {} };
}
function readJSON(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
function writeJSON(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } }
function loadSlot(n) {
  const s = readJSON(SLOT_KEY(n));
  if (!s || s.v !== 2) return null;
  const base = newSave(FACTIONS[s.faction] ? s.faction : 'us');
  const sv = { ...base, ...s, camp: { ...emptyCamp(), ...(s.camp || {}) }, heroes: { ...base.heroes, ...(s.heroes || {}) }, stats: { ...(s.stats || {}) }, ach: { ...(s.ach || {}) }, daily: { ...(s.daily || {}) } };
  // a damaged or hand-edited save must not break the game: clamp the numbers it relies on
  const num = (v, lo, hi, d) => (typeof v === 'number' && isFinite(v) ? Math.max(lo, Math.min(hi, Math.floor(v))) : d);
  sv.coins = num(sv.coins, 0, 1e12, 0); sv.unlocked = num(sv.unlocked, 1, 101, 1); sv.bestEndless = num(sv.bestEndless, 0, 1e6, 0);
  for (const k in sv.camp) sv.camp[k] = num(sv.camp[k], 0, 99, 0);
  if (!FACTIONS[sv.faction]) sv.faction = 'us';
  if (!HEROES[sv.hero] || HEROES[sv.hero].faction !== sv.faction) sv.hero = FACTIONS[sv.faction].heroes[0];
  for (const k of ['stars', 'sides', 'starReward', 'endlessTop', 'curses']) if (!sv[k] || typeof sv[k] !== 'object') sv[k] = {};
  if (!sv.story || !Array.isArray(sv.story.seen)) sv.story = { seen: [] };
  return sv;
}

// ---- save codes: copy a slot as text, paste it on another device ----
function encodeSave(save) {
  const json = JSON.stringify(save);
  const b64 = btoa(unescape(encodeURIComponent(json))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  let h = 0; for (const c of b64) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `GFBT1.${b64}.${h.toString(36)}`;
}
function decodeSave(code) {
  const m = String(code || '').replace(/\s+/g, '').match(/^GFBT1\.([A-Za-z0-9_-]+)\.([a-z0-9]+)$/);
  if (!m) return null;
  let h = 0; for (const c of m[1]) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  if (h.toString(36) !== m[2]) return null;
  try {
    const b64 = m[1].replace(/-/g, '+').replace(/_/g, '/');
    const s = JSON.parse(decodeURIComponent(escape(atob(b64 + '==='.slice((b64.length + 3) % 4)))));
    return s && s.v === 2 && FACTIONS[s.faction] && HEROES[s.hero] ? s : null;
  } catch (e) { return null; }
}
// small HTML dialog (works in browsers, iframes and the Android WebView, unlike prompt())
function codeDialog({ title, text = '', button, onOk, note = '' }) {
  const wrap = document.createElement('div');
  wrap.style.cssText = 'position:fixed;inset:0;background:rgba(10,6,16,.78);display:flex;align-items:center;justify-content:center;z-index:9;font:13px monospace;color:#ffe9c0';
  wrap.innerHTML = `<div style="background:#2a1d12;border:2px solid #c8963c;padding:12px;width:min(92vw,520px);box-sizing:border-box">
    <div style="font-weight:bold;margin-bottom:6px">${title}</div>
    <textarea style="width:100%;height:30vh;box-sizing:border-box;font:11px monospace;background:#120c08;color:#ffe9c0;border:1px solid #6a4a2a" spellcheck="false"></textarea>
    <div class="msg" style="min-height:16px;margin:4px 0;color:#9de39a">${note}</div>
    <div style="display:flex;gap:8px;justify-content:flex-end">
      <button class="ok" style="font:13px monospace;padding:6px 14px;background:#2f8a4a;color:#fff;border:0">${button}</button>
      <button class="cancel" style="font:13px monospace;padding:6px 14px;background:#5a3a24;color:#fff;border:0">CLOSE</button></div></div>`;
  const ta = wrap.querySelector('textarea'); ta.value = text; const msg = wrap.querySelector('.msg');
  const close = () => { wrap.remove(); if (window.__ipp) window.__ipp.dialog = null; };
  wrap.querySelector('.cancel').onclick = close;
  wrap.querySelector('.ok').onclick = () => { const r = onOk(ta.value, ta); if (r === true) close(); else if (r) { msg.textContent = r; } };
  document.body.appendChild(wrap); if (window.__ipp) window.__ipp.dialog = close;
  setTimeout(() => { ta.focus(); if (text) ta.select(); }, 30);
}
function migrateV1() {
  // the first preview stored one save; move it into slot 1 as a Realm archer
  const old = readJSON('infinite-pew-pew-save-v1');
  if (!old || readJSON(SLOT_KEY(1))) return;
  const s = newSave('us'); Object.assign(s, { unlocked: old.unlocked || 1, stars: old.stars || {}, coins: old.coins || 0, bestEndless: old.bestEndless || 0 });
  s.camp = { ...emptyCamp(), ...(old.camp || old.armory || {}) };
  writeJSON(SLOT_KEY(1), s);
}

// ---------------- App ----------------
class App {
  constructor(canvas) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;
    migrateV1();
    this.settings = { sfx: true, music: true, theme: 'auto', vibe: true, calm: false, hints: {}, ...(readJSON(SETTINGS_KEY) || {}) };
    if (!this.settings.hints || typeof this.settings.hints !== 'object') this.settings.hints = {};
    this.toasts = []; this.frameN = 0; this.debug = params.has('debug') ? { u: 0, d: 0, fps: 60 } : null;
    setSfx(this.settings.sfx); setMusic(this.settings.music);
    this.slot = 0; this.save = null;
    // test/debug hooks: ?faction=them&hero=imp&camp=N builds a throwaway save in memory
    if (params.has('faction') || params.has('level') || params.has('endless') || params.has('camp') || params.has('screen') || params.has('daily')) {
      const f = params.get('faction') === 'them' ? 'them' : 'us';
      this.save = newSave(f);
      if (params.has('hero') && HEROES[params.get('hero')]) { this.save.hero = params.get('hero'); this.save.heroes[this.save.hero].u = true; }
      if (params.has('camp')) { const v = +params.get('camp'); for (const k of Object.keys(CAMP)) this.save.camp[k] = Math.min(CAMP[k].max, k === 'quart' ? Math.floor(v / 8) : v); }
      if (params.has('coins')) this.save.coins = +params.get('coins');
    }
    this.input = { up: false, down: false, dragDy: 0, bot: params.has('bot') };
    this.speed = Math.max(1, Math.min(20, +params.get('speed') || 1));
    this.screen = 'loading'; this.progress = 0; this.buttons = []; this.t = 0;
    this.page = 0;
    this.bindInput();
    window.__ipp = this;
  }

  async start() {
    this.loop();
    try { this.assets = await loadAssets(p => this.progress = p); Object.assign(UI, this.assets.ui); }
    catch (e) { this.error = String(e); return; }
    const lvl = +params.get('level');
    if (params.has('daily')) this.startGame({ daily: true });
    else if (params.has('endless')) this.startGame({ endless: true });
    else if (lvl) this.startGame({ level: Math.max(1, Math.min(MAX_LEVEL, lvl)) });
    else if (params.has('screen')) this.go(params.get('screen'));
    else this.go('title');
  }

  applyTheme() {
    const t = this.settings.theme === 'auto' ? (this.save && this.save.faction === 'them' ? 'dark' : 'paper') : this.settings.theme;
    setTheme(t);
  }
  go(screen) {
    this.screen = screen; this.buttons = []; this.overlay = null; this.story = null;
    if (screen !== 'map') { this.mapAnim = null; this.mapCurses = false; }   // leaving mid-animation must not block story cards elsewhere
    this.confirmErase = this.confirmErase && screen === 'slots' ? this.confirmErase : 0;
    this.applyTheme();
    const b = {
      title: () => this.buildTitle(), slots: () => this.buildSlots(), faction: () => this.buildFaction(),
      heroes: () => this.buildHeroes(), camp: () => this.buildCamp(), levels: () => this.buildLevels(), credits: () => this.buildCredits(),
      options: () => this.buildOptions(), records: () => this.buildRecords(), map: () => this.buildMap(),
    }[screen];
    if (b) b();
    // background loops: a crackling fire around camp, the land's own sounds on the map
    const atCamp = screen === 'camp' || screen === 'heroes' || screen === 'records';
    setLoop('amb', atCamp ? 'campfire' : screen === 'map' ? (this.save && this.save.faction === 'them' ? 'night' : 'forest') : null);
    if (!this.mapAnim) setLoop('walk', null);
    if (this.save && screen === 'map') setMusicChapter(Math.floor((Math.min(this.save.unlocked, MAX_LEVEL) - 1) / 20), this.save.faction === 'them');
    if ((screen === 'camp' || screen === 'map') && this.save && !this.input.bot && !this.mapAnim) {
      const due = storyDue(this.save); if (due !== undefined) this.showStory(due, true);
    }
  }
  persist() { if (this.slot) writeJSON(SLOT_KEY(this.slot), this.save); }
  persistSettings() { writeJSON(SETTINGS_KEY, this.settings); }
  get fi() { return this.save && this.save.faction === 'them' ? 1 : 0; }
  hero() { return HEROES[this.save.hero]; }

  // ----- title -----
  buildTitle() {
    const cx = DW / 2;
    this.buttons = [
      new Button(cx - 70, 110, 140, 22, 'PLAY', () => this.go('slots'), { style: 'go', scale: 1 }),
      new Button(cx - 104, 138, 100, 22, 'OPTIONS', () => this.go('options')),
      new Button(cx + 4, 138, 100, 22, 'CREDITS', () => { this.creditPage = 0; this.go('credits'); }),
    ];
  }
  // ----- options -----
  buildOptions() {
    const S = this.settings; const cx = DW / 2;
    const row = (i, label, value, fn) => new Button(cx - 110, 34 + i * 20, 220, 18, `${label}: ${value}`, () => { fn(); this.persistSettings(); this.go('options'); }, { kind: 'tile' });
    this.buttons = [
      row(0, 'SOUND', S.sfx ? 'ON' : 'OFF', () => { S.sfx = !S.sfx; setSfx(S.sfx); }),
      row(1, 'MUSIC', S.music ? 'ON' : 'OFF', () => { S.music = !S.music; setMusic(S.music); }),
      row(2, 'THEME', { auto: 'AUTO', paper: 'LIGHT', dark: 'DARK' }[S.theme], () => { S.theme = { auto: 'paper', paper: 'dark', dark: 'auto' }[S.theme]; }),
      row(3, 'VIBRATION', S.vibe ? 'ON' : 'OFF', () => { S.vibe = !S.vibe; if (S.vibe) this.vibrate(30); }),
      row(4, 'SCREEN FLASH & SHAKE', S.calm ? 'REDUCED' : 'FULL', () => { S.calm = !S.calm; }),
      row(5, 'TUTORIAL HINTS', Object.keys(S.hints || {}).length ? 'SEEN' : 'READY', () => { S.hints = {}; }),
      row(6, 'STORY & HINT TEXT', S.bigText ? 'LARGE' : 'NORMAL', () => { S.bigText = !S.bigText; }),
      row(7, 'PERFORMANCE MODE', S.lite ? 'ON' : 'OFF', () => { S.lite = !S.lite; }),
      new Button(4, H - 26, 76, 22, '< BACK', () => this.go('title')),
    ];
  }
  vibrate(p) { if (this.settings.vibe && !this.input.bot && navigator.vibrate) try { navigator.vibrate(p); } catch (e) { /* unsupported */ } }
  // ----- story-mode world map -----
  mapData() { return this.assets.manifest.map && this.assets.manifest.map[this.save.faction]; }
  buildMap() {
    const md = this.mapData(); if (!md) { this.go('camp'); return; }
    // opening the map: select and centre your next level; after a win, walk there first
    const cur = Math.min(this.save.unlocked, MAX_LEVEL);
    this.mapVel = 0; this.mapAnim = null; this.mapSide = null;
    const w = this.save.mapWalk;
    if (w && !this.input.bot && w.to <= MAX_LEVEL) {
      this.save.mapWalk = null; this.persist();
      this.mapAnim = { t: 0, from: w.from, to: w.to, clear: w.clear ? Math.floor((w.from - 1) / 20) : -1, walk0: w.clear ? 1.5 : 0.15 };
      this.mapSel = w.from; this.centerMap(w.from);
      this.buttons = [new Button(4, H - 28, 76, 22, 'SKIP >', () => this.finishMapAnim())];
      return;
    }
    this.mapSel = cur; this.centerMap(cur);
    this.mapButtons(); this.checkStarRewards();
  }
  // every chapter has 60 stars (20 levels x 3); collecting them all pays out once
  chapterStars(r) { let n = 0; for (let L = r * 20 + 1; L <= r * 20 + 20; L++) n += this.save.stars[L] || 0; return n; }
  checkStarRewards() {
    const sv = this.save; sv.starReward = sv.starReward || {};
    for (let r = 0; r < 5; r++) if (!sv.starReward[r] && this.chapterStars(r) >= 60) {
      const c = 1000 * (r + 1); sv.starReward[r] = 1; sv.coins += c;
      this.toasts.push({ text: `CHAPTER ${r + 1}: ALL 60 STARS!`, sub: `+${c} COINS`, t: 0 }); sfx.coins();
    }
    this.persist();
  }
  finishMapAnim() {
    const a = this.mapAnim; if (!a) return;
    this.mapAnim = null; this.mapSel = a.to; this.centerMap(a.to); this.mapButtons(); setLoop('walk', null);
    const due = storyDue(this.save); if (due !== undefined) this.showStory(due, true);
  }
  updateMap(dt) {
    const md = this.mapData(); if (!md) return;
    const a = this.mapAnim;
    if (a) {
      a.t += dt;
      const walkT = 1.1, p = Math.max(0, Math.min(1, (a.t - a.walk0) / walkT));
      const [x0, y0] = md.nodes[a.from], [x1, y1] = md.nodes[a.to];
      a.x = x0 + (x1 - x0) * p; a.y = y0 + (y1 - y0) * p; a.flip = x1 < x0;
      if (a.clear >= 0 && a.t < a.walk0) {   // stronghold crumbling: shake, flashes, dust
        if (!a.boom) { a.boom = 1; sfx.crumble(); this.vibrate([60, 40, 90]); }
        if (Math.random() < dt * 6) sfx.crate(true);
      }
      if (a.t > a.walk0 && !a.stepped) { a.stepped = 1; setLoop('walk', this.save.faction === 'them' ? 'march_loop' : 'walk_loop'); }
      if (p >= 1 && a.stepped === 1) { a.stepped = 2; setLoop('walk', null); sfx.pickup(); }
      this.mapX = Math.max(0, Math.min(md.w - W, a.x - W / 2));
      if (a.t >= a.walk0 + walkT + 0.25) this.finishMapAnim();
      return;
    }
    // momentum after a flick
    if (!this.mapDrag && Math.abs(this.mapVel || 0) > 1) {
      this.mapX = Math.max(0, Math.min(md.w - W, this.mapX - this.mapVel * dt)); this.mapVel *= Math.pow(0.04, dt);
    }
  }
  // side quests: a marker off the road per chapter, opened once you clear that chapter's 10th level
  sideOpen(q) { return this.save.unlocked > q.opensAfter; }
  cycleHero() {
    const ids = FACTIONS[this.save.faction].heroes.filter(id => this.save.heroes[id] && this.save.heroes[id].u);
    if (ids.length < 2) { sfx.click(); return; }
    this.save.hero = ids[(ids.indexOf(this.save.hero) + 1) % ids.length]; this.persist(); sfx.armor();
  }
  mapButtons() {
    if (this.mapCurses) return this.curseButtons();
    if (this.mapSide !== undefined && this.mapSide !== null) return this.sideButtons();
    const L = this.mapSel; const locked = L > this.save.unlocked;
    this.buttons = [
      new Button(4, H - 28, 76, 22, '< CAMP', () => this.go('camp')),
      new Button(84, H - 28, 60, 22, 'STORY', () => this.showStory(Math.min(4, Math.floor((L - 1) / 20)), false)),
      new Button(DW - 88, H - 28, 84, 22, locked ? 'LOCKED' : 'PLAY >', () => this.startGame({ level: L }), { style: locked ? 'plain' : 'go', disabled: locked }),
      this.heroButton(),
      this.curseButton(),
    ];
  }
  curseButton() {
    const b = curseBonus(this.save.curses);
    return new Button(4, 28, 112, 16, b ? `CURSED: +${Math.round(b * 100)}% COINS` : 'CURSES: OFF', () => { this.mapCurses = true; this.mapButtons(); },
      { kind: 'tile', fill: b ? PAL.boss : PAL.fill, edgeC: b ? PAL.bossEdge : PAL.edge });
  }
  curseButtons() {   // optional handicaps for story levels, each worth extra coins
    const cs = this.save.curses || (this.save.curses = {}); const cx = DW / 2;
    this.buttons = CURSES.map((c, i) => new Button(cx - 120, 52 + i * 30, 240, 26, '', () => { cs[c.id] = !cs[c.id]; this.persist(); this.mapButtons(); }, {
      kind: 'tile', fill: cs[c.id] ? PAL.boss : PAL.fill, edgeC: cs[c.id] ? PAL.bossEdge : PAL.edge,
      extra: (ctx, bt, py) => {
        ctx.fillStyle = '#2a1c12'; ctx.fillRect(bt.x + 8, py + 8, 10, 10); ctx.fillStyle = cs[c.id] ? PAL.accent : PAL.off; ctx.fillRect(bt.x + 9, py + 9, 8, 8);
        drawText(ctx, c.name, bt.x + 26, py + 5, { color: INK, outline: null });
        drawText(ctx, c.desc, bt.x + 26, py + 15, { color: INK_SOFT, outline: null });
        drawText(ctx, `+${Math.round(c.bonus * 100)}% COINS`, bt.x + bt.w - 8, py + 10, { align: 'right', color: PAL.gold, outline: null });
      } }));
    this.buttons.push(new Button(cx - 50, 146, 100, 22, 'DONE', () => { this.mapCurses = false; this.mapButtons(); }, { style: 'go' }));
  }
  heroButton() {
    const h = this.hero();
    return new Button(4, 4, 112, 22, '', () => { this.cycleHero(); this.mapButtons(); }, { kind: 'tile',
      extra: (c, bt, py) => { this.drawChar(c, h.sheet, 'idle', bt.x + 12, py + 21, { speed: 6 });
        drawText(c, h.name.toUpperCase(), bt.x + 30, py + 4, { color: INK, outline: null });
        drawText(c, 'TAP: SWAP', bt.x + 30, py + 13, { color: INK_SOFT, outline: null }); } });
  }
  sideButtons() {
    const q = SIDE_QUESTS[this.mapSide]; const open = this.sideOpen(q);
    this.buttons = [
      new Button(4, H - 28, 76, 22, '< BACK', () => { this.mapSide = null; this.mapButtons(); }),
      new Button(DW - 88, H - 28, 84, 22, open ? 'GO >' : 'LOCKED', () => this.startGame({ level: q.level, side: q }), { style: open ? 'go' : 'plain', disabled: !open }),
      this.heroButton(),
    ];
  }
  centerMap(L) { const md = this.mapData(); this.mapX = Math.max(0, Math.min(md.w - W, md.nodes[L][0] - W / 2)); }
  mapSelect(L, center) {
    this.mapSide = null; this.mapSel = Math.max(1, Math.min(MAX_LEVEL, L)); if (center) this.centerMap(this.mapSel);
    sfx.nav(); this.mapButtons();
  }
  mapTap(rx, ry) {
    const md = this.mapData(); let best = 0, bd = 14 * 14;
    const sides = md.sides || [];
    for (let i = 0; i < sides.length; i++) {
      const [sx, sy] = sides[i]; if ((sx - this.mapX - rx) ** 2 + (sy - 6 - ry) ** 2 < 12 * 12) { this.mapSide = i; sfx.nav(); this.mapButtons(); return; }
    }
    this.mapSide = null;
    for (let L = 1; L <= MAX_LEVEL; L++) { const [nx, ny] = md.nodes[L]; const d = (nx - this.mapX - rx) ** 2 + (ny - ry) ** 2; if (d < bd) { bd = d; best = L; } }
    if (best) this.mapSelect(best, false);
  }
  drawMapWorld(ctx) {
    const md = this.mapData(); const f = this.save.faction; const img = this.assets.map[f];
    const mx = Math.round(this.mapX); ctx.drawImage(img, -mx, 0);
    const un = this.save.unlocked, M = this.assets.map.marks, t = this.t;
    // fog over regions not yet reached
    const reg = Math.min(4, Math.floor((Math.min(un, MAX_LEVEL) - 1) / 20));
    if (reg < 4) {
      const fx = md.regions[reg + 1][0] - mx;
      ctx.fillStyle = 'rgba(12,8,20,0.55)'; ctx.fillRect(fx, 0, W - fx + 2, H);
      ctx.fillStyle = 'rgba(12,8,20,0.25)'; for (let y = 0; y < H; y += 2) ctx.fillRect(fx - 6, y, 6, 1);
    }
    // strongholds you have broken: ruined sprite + drifting smoke; the one breaking right now shakes and puffs
    const a = this.mapAnim; const holds = md.holds || []; const ruins = this.assets.map['ruin_' + f] || [];
    holds.forEach((h, r) => {
      const broken = un > (r + 1) * 20; if (!broken || !ruins[r]) return;
      const anim = a && a.clear === r; const at = anim ? Math.min(1, a.t / a.walk0) : 1;
      let hx = h.x - mx, hy = h.y;
      if (anim && at < 1) { hx += Math.round((Math.random() - 0.5) * 4 * (1 - at)); hy += Math.round((Math.random() - 0.5) * 3 * (1 - at)); }
      if (!anim || at > 0.45) ctx.drawImage(ruins[r], hx, hy);
      else if (Math.floor(a.t * 12) % 2 === 0) { ctx.fillStyle = 'rgba(255,240,200,0.55)'; ctx.fillRect(hx, hy, h.w, h.h); }
      // smoke
      for (let k = 0; k < (anim ? (this.settings.lite ? 6 : 14) : (this.settings.lite ? 2 : 4)); k++) {
        const ph = (t * (anim ? 0.9 : 0.35) + k * 0.37) % 1; const sx = hx + h.w * (0.2 + 0.6 * ((k * 0.61) % 1)) + Math.sin(t * 2 + k) * 3 * ph;
        const sy = hy + h.h * 0.4 - ph * (anim ? 40 : 22); const sz = anim ? 3 + ph * 5 : 2 + ph * 3;
        ctx.fillStyle = `rgba(${anim ? '120,110,100' : '90,84,80'},${(1 - ph) * (anim ? 0.6 : 0.35)})`; ctx.fillRect(Math.round(sx - sz / 2), Math.round(sy - sz / 2), Math.round(sz), Math.round(sz));
      }
    });
    // side quests
    const sides = md.sides || [];
    sides.forEach(([sx, sy], i) => {
      const q = SIDE_QUESTS[i]; const open = this.sideOpen(q); const done = this.save.sides && this.save.sides[i];
      const k = (q.type === 'treasure' ? 'quest_' : 'alert_') + (done ? 'gold' : open ? 'red' : 'grey');
      const x = sx - mx, y = sy - (open && !done ? Math.round(Math.abs(Math.sin(t * 3 + i)) * 2) : 0);
      if (x < -12 || x > W + 12) return;
      const im = M[k]; if (im) ctx.drawImage(im, Math.round(x - im.width / 2), Math.round(y - im.height));
      if (this.mapSide === i) { ctx.strokeStyle = '#fff4dc'; ctx.strokeRect(x - 8.5, y - 15.5, 17, 19); }
    });
    // level stops along the road
    const icon = (k, x, y) => { const im = M[k]; if (im) ctx.drawImage(im, Math.round(x - im.width / 2), Math.round(y - im.height + 3)); };
    const [hx, hy] = md.nodes[0]; icon('house_white', hx - mx, hy);
    for (let L = 1; L <= MAX_LEVEL; L++) {
      const x = md.nodes[L][0] - mx, y = md.nodes[L][1]; if (x < -12 || x > W + 12) continue;
      const done = L < un, cur = L === un, col = done ? 'gold' : cur ? 'white' : 'grey';
      if (L % 20 === 0) icon('crown_' + (done ? 'gold' : cur ? 'red' : 'grey'), x, y - 2);
      else if (L % 5 === 0) icon('skull_' + (done ? 'gold' : cur ? 'red' : 'grey'), x, y - 1);
      else if (done) {   // cleared: a tick (white tick = all 3 stars)
        ctx.fillStyle = '#2a1c12'; ctx.fillRect(x - 4, y - 4, 9, 9); ctx.fillStyle = '#e8b030'; ctx.fillRect(x - 3, y - 3, 7, 7);
        ctx.fillStyle = (this.save.stars[L] || 0) >= 3 ? '#fff4dc' : '#5a3a10';
        ctx.fillRect(x - 2, y, 1, 1); ctx.fillRect(x - 1, y + 1, 1, 1); ctx.fillRect(x, y, 1, 1); ctx.fillRect(x + 1, y - 1, 1, 1); ctx.fillRect(x + 2, y - 2, 1, 1);
      } else if (cur) {
        ctx.fillStyle = '#2a1c12'; ctx.fillRect(x - 4, y - 4, 9, 9); ctx.fillStyle = '#fff4dc'; ctx.fillRect(x - 3, y - 3, 7, 7);
      } else {   // locked: a little padlock
        ctx.fillStyle = '#2a1c12'; ctx.fillRect(x - 3, y - 1, 7, 6); ctx.fillRect(x - 2, y - 4, 5, 1); ctx.fillRect(x - 2, y - 4, 1, 3); ctx.fillRect(x + 2, y - 4, 1, 3);
        ctx.fillStyle = '#8a8478'; ctx.fillRect(x - 2, y, 5, 4); ctx.fillStyle = '#2a1c12'; ctx.fillRect(x, y + 1, 1, 2);
      }
      if (cur && Math.floor(t * 3) % 2 === 0) { ctx.strokeStyle = '#fff4dc'; ctx.strokeRect(x - 6.5, y - 6.5, 13, 13); }
    }
    // your champion stands on the selected stop (or walks the road after a win)
    let [sx, sy] = this.mapSide !== null && this.mapSide !== undefined ? [sides[this.mapSide][0] - 13, sides[this.mapSide][1] + 2] : md.nodes[this.mapSel];
    const walking = a && a.t > a.walk0;
    if (a) { sx = a.x; sy = a.y; }
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(Math.round(sx - mx - 6), Math.round(sy - 1), 12, 3);
    this.drawChar(ctx, this.hero().sheet, walking ? 'walk' : 'idle', sx - mx, sy - 4 - (walking ? 0 : Math.round(Math.abs(Math.sin(t * 4)) * 2)), { speed: walking ? 10 : 6, flip: a ? a.flip : false });
    if (a && a.clear >= 0 && a.t < a.walk0 + 0.6) {
      const f2 = Math.min(1, a.t / 0.3) * Math.max(0, 1 - (a.t - a.walk0) / 0.6);
      ctx.globalAlpha = f2; drawText(ctx, 'STRONGHOLD BROKEN!', W / 2, 70, { align: 'center', scale: 2, color: '#ffd34d', outline: '#2a1206' }); ctx.globalAlpha = 1;
    }
  }
  drawMap(ctx) {
    const md = this.mapData(); if (!md) return;
    const L = this.mapSel; const reg = Math.min(4, Math.floor((L - 1) / 20));
    const names = this.assets.biomeSet(this.save.faction);
    if (!this.story) ribbon(ctx, `CHAPTER ${reg + 1}: ${names[reg].name.toUpperCase()}`, DW / 2, 4, 1);
    this.coinBadge(ctx, DW - 74, 4, this.save.coins);
    const cs = this.chapterStars(reg), full = this.save.starReward && this.save.starReward[reg];
    smallTile(ctx, DW - 74, 22, 70, 16, PAL.fill, PAL.edge); drawStar(ctx, DW - 71, 25, cs > 0, 1);
    drawText(ctx, full ? `${cs}/60 DONE` : `${cs}/60`, DW - 58, 27, { color: full ? PAL.good : INK, outline: null });
    // selected stop info, between the buttons
    if (this.mapAnim) return;
    if (this.mapCurses) {
      ctx.fillStyle = 'rgba(10,6,4,0.55)'; ctx.fillRect(-this.ox, 0, W, H);
      panel(ctx, DW / 2 - 132, 30, 264, 146, { ornate: false });
      drawText(ctx, 'CURSES  (STORY LEVELS ONLY)', DW / 2, 38, { align: 'center', color: PAL.accent, outline: null });
      return;
    }
    if (this.mapSide !== null && this.mapSide !== undefined) {
      const q = SIDE_QUESTS[this.mapSide]; const done = this.save.sides && this.save.sides[this.mapSide];
      smallTile(ctx, 84, H - 28, DW - 176, 22, PAL.fill, PAL.edge);
      drawText(ctx, q.name, 90, H - 24, { color: PAL.accent, outline: null });
      drawText(ctx, this.sideOpen(q) ? (done ? q.desc : `FIRST CLEAR: +${q.reward} COINS`) : `CLEAR LEVEL ${q.opensAfter} TO OPEN`, 90, H - 14, { color: INK_SOFT, outline: null });
      return;
    }
    const st = this.save.stars[L] || 0; const locked = L > this.save.unlocked;
    const kind = L % 20 === 0 ? 'CHAPTER BOSS' : L % 5 === 0 ? 'BOSS' : '3 WAVES';
    smallTile(ctx, 148, H - 28, DW - 240, 22, PAL.fill, PAL.edge);
    drawText(ctx, `LEVEL ${L}`, 154, H - 24, { color: INK, outline: null });
    drawText(ctx, locked ? 'LOCKED' : kind, 154, H - 14, { color: L % 5 === 0 ? PAL.accent : INK_SOFT, outline: null });
    if (!locked) for (let s = 0; s < 3; s++) drawStar(ctx, DW - 124 + s * 12, H - 22, s < st, 1);
  }

  // ----- story cards -----
  showStory(i, markSeen) {
    const big = !!this.settings.bigText;
    const lines = wrapText(STORY[this.save.faction][i].text, big ? 24 : 44), per = big ? 5 : 9;
    const pages = []; for (let k = 0; k < lines.length; k += per) pages.push(lines.slice(k, k + per));
    this.story = { i, pages, page: 0, big, mark: markSeen }; sfx.sting(this.save && this.save.faction === 'them');
    this.storyPrev = this.buttons; this.storyButtons();
  }
  storyButtons() {   // large text splits a card into pages
    const s = this.story; const last = s.page >= s.pages.length - 1;
    this.buttons = [new Button(DW / 2 - 60, 166, 120, 22, last ? 'CONTINUE' : 'NEXT >', () => {
      if (last) this.closeStory(); else { s.page++; this.storyButtons(); }
    }, { style: 'go' })];
    if (s.pages.length > 1) this.buttons.push(new Button(DW / 2 + 66, 168, 44, 18, `${s.page + 1}/${s.pages.length}`, () => {}, { kind: 'tile', disabled: true }));
  }
  closeStory() {
    const s = this.story; this.story = null;
    if (s && s.mark) { const sv = this.save; sv.story = sv.story || {}; if (!Array.isArray(sv.story.seen)) sv.story.seen = []; if (!sv.story.seen.includes(s.i)) sv.story.seen.push(s.i); this.persist(); }
    this.go(this.screen);
  }
  drawStory(ctx) {
    const s = this.story; const card = STORY[this.save.faction][s.i];
    ctx.fillStyle = 'rgba(10,6,4,0.6)'; ctx.fillRect(-this.ox, 0, W, H);
    panel(ctx, 40, 26, DW - 80, 168, { ornate: false });
    ribbon(ctx, card.title, DW / 2, 18, 1);
    const lines = s.pages[s.page] || [];
    if (s.big) lines.forEach((ln, k) => drawText(ctx, ln, DW / 2, 52 + k * 21, { align: 'center', scale: 2, color: INK, outline: null }));
    else lines.forEach((ln, k) => drawText(ctx, ln, DW / 2, 54 + k * 12, { align: 'center', color: INK, outline: null }));
  }

  // ----- credits -----
  buildCredits() {
    const per = 6, pages = Math.ceil(CREDITS.length / per), pg = this.creditPage || 0;
    const b = [new Button(4, H - 26, 76, 22, '< BACK', () => this.go('title'))];
    CREDITS.slice(pg * per, pg * per + per).forEach((c, i) => {
      if (c.url) b.push(new Button(DW - 64, 36 + i * 24, 50, 18, 'VISIT', () => openLink(c.url), { kind: 'tile' }));
    });
    if (pages > 1) b.push(new Button(DW - 80, H - 26, 76, 22, pg + 1 < pages ? 'MORE >' : '< FIRST', () => { this.creditPage = (pg + 1) % pages; this.go('credits'); }));
    this.buttons = b;
  }
  drawCredits(ctx) {
    const per = 6, pg = this.creditPage || 0;
    ribbon(ctx, 'CREDITS', DW / 2, 6, 2);
    panel(ctx, 6, 30, DW - 12, 152);
    CREDITS.slice(pg * per, pg * per + per).forEach((c, i) => {
      const y = 38 + i * 24;
      drawText(ctx, c.what, 22, y, { color: INK, outline: null });
      drawText(ctx, c.who + (c.lic ? '  (' + c.lic + ')' : ''), 22, y + 9, { color: c.url ? PAL.accent : INK_SOFT, outline: null });
      if (i < per - 1) { ctx.fillStyle = PAL.edge; ctx.globalAlpha = 0.25; ctx.fillRect(14, y + 19, DW - 28, 1); ctx.globalAlpha = 1; }
    });
    drawText(ctx, `${pg + 1}/${Math.ceil(CREDITS.length / per)}`, DW / 2, H - 17, { align: 'center', color: '#fff', outline: '#000' });
  }
  toggle(k) {
    this.settings[k] = !this.settings[k]; this.persistSettings();
    if (k === 'sfx') setSfx(this.settings.sfx); else setMusic(this.settings.music);
    this.go(this.screen);
  }

  // ----- save slots -----
  buildSlots() {
    const b = [];
    for (let n = 1; n <= 3; n++) {
      const s = loadSlot(n); const x = 22 + (n - 1) * 116;
      b.push(new Button(x, 40, 108, 126, '', () => {
        this.slot = n;
        if (s) { this.save = s; this.go('camp'); } else { this.save = null; this.go('faction'); }
      }, { kind: 'tile', extra: (ctx, bt, py) => this.drawSlotCard(ctx, bt, py, n, s) }));
      if (s) {
        b.push(new Button(x, 170, 52, 18, 'EXPORT', () => codeDialog({ title: `SAVE CODE - SLOT ${n}`, text: encodeSave(s), button: 'COPY',
          note: 'Copy this code, then use IMPORT on your other device.',
          onOk: (v, ta) => { ta.select(); try { navigator.clipboard.writeText(v).catch(() => document.execCommand('copy')); } catch (e) { try { document.execCommand('copy'); } catch (e2) { /* manual copy */ } } return 'Copied! (or select the text and copy it)'; } }), { kind: 'tile' }));
        b.push(new Button(x + 56, 170, 52, 18, this.confirmErase === n ? 'SURE?' : 'ERASE', () => {
          if (this.confirmErase === n) { try { localStorage.removeItem(SLOT_KEY(n)); } catch (e) { /* ignore */ } this.confirmErase = 0; sfx.gateBad(); }
          else this.confirmErase = n;
          this.go('slots');
        }, { kind: 'tile', ink: PAL.accent }));
      } else b.push(new Button(x + 24, 170, 60, 18, 'IMPORT', () => codeDialog({ title: `PASTE A SAVE CODE INTO SLOT ${n}`, button: 'LOAD',
        onOk: v => { const sv = decodeSave(v); if (!sv) return 'That code is not valid. Check it was copied completely.'; writeJSON(SLOT_KEY(n), sv); sfx.gateGood(); this.go('slots'); return true; } }), { kind: 'tile' }));
    }
    b.push(new Button(4, H - 26, 76, 22, '< BACK', () => this.go('title')));
    this.buttons = b;
  }
  drawSlotCard(ctx, bt, py, n, s) {
    const cx = bt.x + bt.w / 2;
    drawText(ctx, `SLOT ${n}`, cx, py + 6, { align: 'center', color: INK_SOFT, outline: null });
    if (!s) {
      drawText(ctx, 'NEW GAME', cx, py + 54, { align: 'center', scale: 1, color: INK, outline: null });
      drawText(ctx, '+', cx, py + 70, { align: 'center', scale: 3, color: PAL.good, outline: null });
      return;
    }
    const f = FACTIONS[s.faction]; const h = HEROES[s.hero];
    drawText(ctx, f.name, cx, py + 18, { align: 'center', color: PAL.accent, outline: null });
    this.drawChar(ctx, h.sheet, 'idle', cx, py + 70, { scale: 2 });
    drawText(ctx, h.name, cx, py + 76, { align: 'center', color: INK, outline: null });
    drawText(ctx, `LEVEL ${Math.min(s.unlocked, MAX_LEVEL)}/${MAX_LEVEL}`, cx, py + 90, { align: 'center', color: INK, outline: null });
    ctx.drawImage(this.assets.icons.coin, cx - 26, py + 101, 11, 11);
    drawText(ctx, shortNum(s.coins), cx - 12, py + 103, { color: PAL.gold, outline: null });
  }

  // ----- faction choice (new game) -----
  buildFaction() {
    const b = [];
    ['us', 'them'].forEach((f, i) => {
      b.push(new Button(26 + i * 174, 38, 158, 150, '', () => {
        this.save = newSave(f); this.persist(); sfx.gateGood(); this.go('camp');
      }, { kind: 'tile', extra: (ctx, bt, py) => {
        const F = FACTIONS[f]; const cx = bt.x + bt.w / 2;
        drawText(ctx, F.short, cx, py + 8, { align: 'center', scale: 3, color: f === 'us' ? '#2f5f9a' : PAL.accent, outline: null });
        drawText(ctx, F.name, cx, py + 34, { align: 'center', color: INK, outline: null });
        F.heroes.forEach((id, k) => this.drawChar(ctx, HEROES[id].sheet, 'walk', bt.x + 20 + k * 29, py + 98 - (k % 2) * 6, { flip: f === 'them', phase: k }));
        drawText(ctx, F.blurb, cx, py + 110, { align: 'center', color: INK_SOFT, outline: null });
        drawText(ctx, `FIGHT ${F.foes.toUpperCase()}`, cx, py + 124, { align: 'center', color: INK_SOFT, outline: null });
      } }));
    });
    b.push(new Button(4, H - 26, 76, 22, '< BACK', () => this.go('slots')));
    this.buttons = b;
  }

  // ----- champions: hero select, unlocks, mastery -----
  buildHeroes() {
    const b = []; const ids = FACTIONS[this.save.faction].heroes;
    ids.forEach((id, i) => {
      const h = HEROES[id]; const st = this.save.heroes[id]; const x = 4 + i * 76;
      b.push(new Button(x, 34, 72, 128, '', () => { if (st.u) { this.save.hero = id; this.persist(); this.go('heroes'); } }, {
        kind: 'tile', fill: this.save.hero === id ? PAL.fillHi : PAL.fill, edgeC: this.save.hero === id ? PAL.edgeHi : PAL.edge,
        extra: (ctx, bt, py) => {
          const cx = bt.x + bt.w / 2;
          drawText(ctx, h.name, cx, py + 6, { align: 'center', color: INK, outline: null });
          ctx.save(); ctx.beginPath(); ctx.rect(bt.x + 1, py + 14, bt.w - 2, 58); ctx.clip();
          this.drawChar(ctx, h.sheet, st.u ? h.atk : 'idle', cx - 4, py + 66, { scale: 2, speed: 9 });
          ctx.restore();
          if (!st.u) { ctx.drawImage(UI.lock, bt.x + bt.w - 18, py + 16, 14, 14); }
          drawText(ctx, h.tdesc, cx, py + 71, { align: 'center', color: PAL.accent, outline: null });
          drawText(ctx, GATE_PERKS[h.trait] || '', cx, py + 79, { align: 'center', color: INK_SOFT, outline: null });
          drawText(ctx, h.mastery, cx, py + 89, { align: 'center', color: INK, outline: null });
          drawText(ctx, `${st.m}/${MASTERY_MAX}`, cx, py + 97, { align: 'center', color: INK, outline: null });
          drawText(ctx, h.mdesc, cx, py + 106, { align: 'center', color: INK_SOFT, outline: null });
          if (this.save.hero === id) drawText(ctx, 'SELECTED', cx, py + 116, { align: 'center', color: PAL.good, outline: null });
          else if (st.u) drawText(ctx, 'TAP TO PICK', cx, py + 116, { align: 'center', color: INK_SOFT, outline: null });
        } }));
      const cost = st.u ? masteryCost(st.m) : h.unlock; const max = st.u && st.m >= MASTERY_MAX;
      b.push(new Button(x + 1, 166, 70, 18, max ? 'MASTERED' : `${st.u ? 'TRAIN' : 'UNLOCK'} ${shortNum(cost)}`, () => {
        if (max || this.save.coins < cost) { sfx.gateBad(); return; }
        this.save.coins -= cost; if (st.u) st.m++; else { st.u = true; this.save.hero = id; }
        this.checkAch(); this.persist(); sfx.unlock(); this.go('heroes');
      }, { kind: 'tile', disabled: max || this.save.coins < cost, fill: PAL.coinFill, edgeC: PAL.coinEdge, ink: PAL.gold }));
    });
    b.push(new Button(4, H - 26, 76, 22, '< CAMP', () => this.go('camp')));
    this.buttons = b;
  }

  buildLevels() {
    const b = []; const p = this.page; const start = p * 20 + 1;
    for (let i = 0; i < 20; i++) {
      const L = start + i; const col = i % 10, row = Math.floor(i / 10);
      const locked = L > this.save.unlocked; const boss = L % 5 === 0;
      b.push(new Button(38 + col * 31, 70 + row * 46, 27, 38, locked ? '' : String(L), () => this.startGame({ level: L }), {
        kind: 'tile', disabled: locked, fill: boss ? PAL.boss : PAL.fill, edgeC: boss ? PAL.bossEdge : PAL.edge,
        extra: (c, bt, py) => {
          if (locked) { c.drawImage(UI.lock, bt.x + 6, py + 11, 16, 16); return; }
          const st = this.save.stars[L] || 0;
          for (let s = 0; s < 3; s++) { c.fillStyle = s < st ? '#e8a020' : PAL.off; c.fillRect(bt.x + 4 + s * 7, py + 29, 5, 5); }
          if (boss) drawText(c, 'B', bt.x + 20, py + 3, { color: PAL.accent, outline: null });
        } }));
    }
    b.push(new Button(4, H - 26, 76, 22, '< CAMP', () => this.go('camp')));
    if (p > 0) b.push(new Button(DW / 2 - 100, H - 26, 64, 22, '< PREV', () => { this.page--; this.go('levels'); }));
    if (p < 4) b.push(new Button(DW / 2 + 36, H - 26, 64, 22, 'NEXT >', () => { this.page++; this.go('levels'); }, { disabled: (p + 1) * 20 + 1 > this.save.unlocked }));
    this.buttons = b;
  }

  buildCamp() {
    const b = []; const keys = Object.keys(CAMP);
    if (!this.campSel) this.campSel = keys[0];
    const PX = 190, PY = 6;
    keys.forEach((k, i) => {
      const def = CAMP[k]; const lv = this.save.camp[k]; const cost = campCost(k, lv); const max = lv >= def.max;
      const y = PY + 28 + i * 18;
      b.push(new Button(PX + 6, y, 128, 17, '', () => { this.campSel = k; this.go('camp'); }, {
        kind: 'tile', fill: this.campSel === k ? PAL.fillHi : PAL.fill, edgeC: this.campSel === k ? PAL.edgeHi : PAL.edge,
        extra: (ctx, bt, py) => {
          ctx.drawImage(this.assets.icons[def.icon], bt.x + 2, py + 1, 15, 15);
          drawText(ctx, def.name[this.fi], bt.x + 20, py + 5, { color: INK, outline: null });
          drawText(ctx, String(lv), bt.x + bt.w - 4, py + 5, { align: 'right', color: PAL.accent, outline: null });
        } }));
      b.push(new Button(PX + 137, y, 47, 17, max ? 'MAX' : shortNum(cost), () => {
        if (max || this.save.coins < cost) { sfx.gateBad(); this.campSel = k; this.go('camp'); return; }
        this.save.coins -= cost; this.save.camp[k]++; this.campSel = k; this.checkAch(); this.persist(); sfx.build(); this.campFlash = { k, t: this.t };
        if (!this.settings.hints.camp) { this.settings.hints.camp = 1; this.persistSettings(); }
        this.go('camp');
      }, { kind: 'tile', disabled: max || this.save.coins < cost, fill: PAL.coinFill, edgeC: PAL.coinEdge, ink: PAL.gold }));
    });
    // first visit with coins to spend: point at the cheapest upgrade you can afford (once per device)
    this.campTip = null;
    if (!this.settings.hints.camp && !this.input.bot) {
      let best = null;
      keys.forEach((k, i) => { const lv = this.save.camp[k]; const c = campCost(k, lv); if (lv < CAMP[k].max && c <= this.save.coins && (!best || c < best.c)) best = { k, c, i }; });
      if (best) this.campTip = { x: PX + 137 + 47, y: PY + 28 + best.i * 18 + 8 };
    }
    const next = Math.min(this.save.unlocked, MAX_LEVEL);
    b.push(new Button(4, 4, 150, 22, `MARCH! LV ${next}`, () => this.startGame({ level: next }), { style: 'go' }));
    b.push(new Button(4, 28, 74, 22, 'MAP', () => this.go('map')));
    b.push(new Button(80, 28, 74, 22, 'ENDLESS', () => this.startGame({ endless: true })));
    b.push(new Button(4, 52, 150, 22, 'CHAMPIONS', () => this.go('heroes'), { icon: this.assets.icons.u_men }));
    const dly = dailyInfo(); const doneToday = this.save.daily && this.save.daily.won === dly.key;
    b.push(new Button(4, 76, 74, 22, doneToday ? 'DAILY OK' : 'DAILY', () => this.startGame({ daily: true })));
    b.push(new Button(80, 76, 74, 22, 'RECORDS', () => { this.recHero = null; this.go('records'); }));
    b.push(new Button(4, 100, 74, 22, '< SAVES', () => { this.save = null; this.slot = 0; this.go('slots'); }));
    this.buttons = b;
  }

  startGame(opts) {
    if (this.save && this.save.mapWalk && !this.save.mapWalk.clear) this.save.mapWalk = null;
    if (opts.daily === true) { const d = dailyInfo(); opts = { level: Math.max(3, Math.min(this.save.unlocked, MAX_LEVEL)), daily: d }; }
    initAudio(); setLoop('amb', null); setLoop('walk', null);
    this.applyTheme();
    this.save.runs = (this.save.runs || 0) + 1;
    this.game = new Game(this, opts); this.screen = 'game'; this.overlay = null; this.lastOpts = opts;
    this.buttons = [];
    setMusicChapter(opts.endless ? 0 : Math.floor(((opts.level || 1) - 1) / 20), this.save.faction === 'them');
    playMusic(opts.endless ? 1 : 0);
  }

  onDraft(game) {
    this.overlay = 'draft';
    if (this.input.bot) { setTimeout(() => { if (this.game === game && game.draft) { game.takeCard(game.draft[0]); this.overlay = null; this.buttons = []; } }, 10); return; }
    this.buttons = game.draft.map((c, i) => new Button(32 + i * 110, 74, 100, 104, '', () => { game.takeCard(c); this.overlay = null; this.buttons = []; }, {
      kind: 'tile', extra: (ctx, bt, py) => {
        ctx.drawImage(this.assets.icons[c.icon], bt.x + 34, py + 10, 32, 32);
        drawText(ctx, c.name, bt.x + 50, py + 52, { align: 'center', color: INK, outline: null });
        const words = c.text.split(' '); let line = '', ly = py + 68;
        for (const w of words) { if ((line + ' ' + w).trim().length > 14) { drawText(ctx, line, bt.x + 50, ly, { align: 'center', color: INK_SOFT, outline: null }); ly += 10; line = w; } else line = (line + ' ' + w).trim(); }
        if (line) drawText(ctx, line, bt.x + 50, ly, { align: 'center', color: INK_SOFT, outline: null });
        drawText(ctx, String(i + 1), bt.x + 6, py + 5, { color: INK_SOFT, outline: null });
      } }));
  }

  onLevelEnd(game, won) {
    this.save.coins += game.coins; game.banked = true;   // HUD now shows the purse alone (no double count)
    const st = this.save.stats || (this.save.stats = {}); const add = (k, v) => { st[k] = (st[k] || 0) + v; };
    add('kills', game.kills); add(won ? 'wins' : 'losses', 1); add('gates', game.run.gates); add('crates', game.run.crates);
    add('bosses', game.run.bosses); add('dodges', game.run.dodges); add('coins', game.coins); add('time', Math.round(game.t));
    st.bestSquad = Math.max(st.bestSquad || 0, game.peak);
    let dailyBonus = 0, endlessRank = 0;
    if (game.side) {
      const i = game.side.r; this.save.sides = this.save.sides || {};
      if (won && !this.save.sides[i]) { dailyBonus = game.side.reward; this.save.coins += dailyBonus; this.save.sides[i] = Date.now(); }
    } else if (game.daily) {
      if (won) { add('dailyWins', 1); if (this.save.daily.won !== game.daily.key) { dailyBonus = 100 + game.level * 8; this.save.coins += dailyBonus; this.save.daily = { won: game.daily.key }; } }
    } else if (game.endless) {
      this.save.bestEndless = Math.max(this.save.bestEndless, game.endlessWave);
      // top-5 endless runs per champion
      const tops = this.save.endlessTop || (this.save.endlessTop = {}); const list = tops[game.heroId] || (tops[game.heroId] = []);
      const entry = { w: game.endlessWave, p: game.peak, b: (game.cardsTaken || []).length, d: Date.now() };
      list.push(entry); list.sort((a, b) => b.w - a.w || b.p - a.p); list.length = Math.min(list.length, 5);
      endlessRank = list.indexOf(entry) + 1;
    }
    else if (!won) { const rl = this.save.rally; this.save.rally = rl && rl.level === game.level ? { level: game.level, n: rl.n + 1 } : { level: game.level, n: 1 }; }
    else if (won) {
      this.save.rally = null;
      this.save.stars[game.level] = Math.max(this.save.stars[game.level] || 0, game.stars);
      const was = this.save.unlocked;
      this.save.unlocked = Math.max(this.save.unlocked, Math.min(MAX_LEVEL, game.level + 1));
      if (this.save.unlocked > was) this.save.mapWalk = { from: game.level, to: this.save.unlocked, clear: game.level % 20 === 0 };
      if (game.level >= MAX_LEVEL) this.save.beatGame = true;
    }
    this.checkAch();
    this.persist();
    this.result = { won, daily: !!game.daily, side: game.side, dailyBonus, coins: game.coins, picked: game.picked ?? game.coins, bonus: game.bonus || 0, purse: this.save.coins, level: game.level, endless: game.endless, wave: game.endlessWave, endlessRank, stars: game.stars, kills: game.kills, waveReached: game.wave };
    if (window.__ippResults) window.__ippResults.push({ ...this.result, count: game.count, t: game.t, cards: game.cardsTaken });
    setTimeout(() => this.showResults(), this.speed > 1 ? 50 : 1300);
  }
  showResults() {
    if (this.screen !== 'game') return;
    this.overlay = 'results'; const r = this.result; const cx = DW / 2;
    if (r.won && (r.coins > 0 || r.dailyBonus)) sfx.coins();
    const b = [];
    if (r.endless) b.push(new Button(cx - 112, 168, 104, 22, 'AGAIN', () => this.startGame({ endless: true }), { style: 'go' }));
    else if (r.side) b.push(new Button(cx - 112, 168, 104, 22, r.won ? 'MAP >' : 'RETRY', () => r.won ? this.go('map') : this.startGame(this.lastOpts), { style: 'go' }));
    else if (r.won && !r.daily && r.level % 20 === 0) b.push(new Button(cx - 112, 168, 104, 22, 'MAP >', () => this.go('map'), { style: 'go' }));
    else if (r.won && !r.daily && r.level < MAX_LEVEL) b.push(new Button(cx - 112, 168, 104, 22, 'NEXT', () => this.startGame({ level: r.level + 1 }), { style: 'go' }));
    else b.push(new Button(cx - 112, 168, 104, 22, 'RETRY', () => this.startGame(r.daily ? { daily: true } : this.lastOpts), { style: 'go' }));
    b.push(new Button(cx + 8, 168, 104, 22, 'CAMP', () => this.go('camp'), { icon: this.assets.icons.u_dmg }));
    this.buttons = b;
    if (this.input.bot && params.has('chain') && r.won && !r.endless && r.level < MAX_LEVEL) setTimeout(() => this.startGame({ level: r.level + 1 }), 30);
  }
  pause() {
    if (this.screen !== 'game' || this.overlay || !this.game || this.game.state !== 'play') return;
    this.overlay = 'pause'; const cx = DW / 2;
    this.buttons = [
      new Button(cx - 60, 82, 120, 22, 'RESUME', () => { this.overlay = null; this.buttons = []; }, { style: 'go' }),
      new Button(cx - 60, 108, 120, 22, 'RESTART', () => this.startGame(this.lastOpts)),
      new Button(cx - 60, 134, 120, 22, 'RETREAT', () => { this.game.lose(); this.overlay = null; }, { style: 'danger' }),
    ];
  }

  // ----- input -----
  toLogical(e) {
    const r = this.canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H;
    // menus and in-game overlays live in a DW-wide design space centred on the screen
    return [this.inDesignSpace() ? x - this.ox : x, y];
  }
  get ox() { return Math.floor((W - DW) / 2); }
  inDesignSpace() { return this.screen !== 'game' || !!this.overlay;
  }
  bindInput() {
    const c = this.canvas;
    c.addEventListener('pointerdown', e => {
      initAudio(); if (this.screen !== 'loading') playMusic(this.screen === 'game' ? 0 : 2);
      try { c.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      const [x, y] = this.toLogical(e);
      this.pressBtn = [...this.buttons].reverse().find(b => b.hit(x, y) && !b.disabled) || null;
      if (!this.pressBtn && this.screen === 'map' && !this.story && !this.mapAnim && !this.mapCurses) { this.mapVel = 0; this.mapDrag = { x: x + this.ox, y, moved: 0, id: e.pointerId }; }
      if (!this.pressBtn && this.screen === 'game' && !this.overlay) {
        if (x > DW - 22 && y < 16) { this.pause(); return; }
        this.drag = { y, id: e.pointerId };
      }
    });
    c.addEventListener('pointermove', e => {
      if (this.mapDrag && this.mapDrag.id === e.pointerId) {
        const [x] = this.toLogical(e); const rx = x + this.ox; const dx = rx - this.mapDrag.x; this.mapDrag.x = rx; this.mapDrag.moved += Math.abs(dx);
        const md = this.mapData(); if (md) this.mapX = Math.max(0, Math.min(md.w - W, this.mapX - dx));
        const now = performance.now(), dtm = Math.max(1, now - (this.mapDrag.tm || now - 16)) / 1000; this.mapDrag.tm = now;
        this.mapVel = this.mapVel * 0.5 + (dx / dtm) * 0.5;
      }
      if (this.drag && this.drag.id === e.pointerId) {
        const [, y] = this.toLogical(e);
        this.input.dragDy += (y - this.drag.y) * 1.25; this.drag.y = y;
      }
    });
    const up = e => {
      const [x, y] = this.toLogical(e);
      if (this.pressBtn && this.pressBtn.hit(x, y)) { sfx.click(); const b = this.pressBtn; this.pressBtn = null; b.onClick(); }
      if (this.mapDrag && this.mapDrag.moved < 6 && this.screen === 'map') { this.mapVel = 0; this.mapTap(x + this.ox, y); }
      else if (this.mapDrag && performance.now() - (this.mapDrag.tm || 0) > 90) this.mapVel = 0;   // held still before letting go: no flick
      this.pressBtn = null; this.drag = null; this.mapDrag = null;
    };
    c.addEventListener('wheel', e => {
      if (this.screen !== 'map' || this.story || this.mapCurses || this.mapAnim) return; e.preventDefault();
      const md = this.mapData(); if (md) this.mapX = Math.max(0, Math.min(md.w - W, this.mapX + (e.deltaY + e.deltaX) * 0.5));
    }, { passive: false });
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', () => { this.pressBtn = null; this.drag = null; });
    const key = (e, v) => {
      const k = e.key;
      if (k === 'ArrowUp' || k === 'w' || k === 'W') this.input.up = v;
      else if (k === 'ArrowDown' || k === 's' || k === 'S') this.input.down = v;
      else if (v && k === 'Escape') this.back();
      else if (v && this.screen === 'map' && !this.story && !this.mapCurses && (k === 'ArrowRight' || k === 'ArrowLeft' || k === 'd' || k === 'a')) this.mapSelect(this.mapSel + (k === 'ArrowRight' || k === 'd' ? 1 : -1), true);
      else if (v && this.screen === 'map' && !this.story && !this.mapCurses && k === 'Enter' && this.mapSel <= this.save.unlocked) this.startGame({ level: this.mapSel });
      else if (v && (k === 'p' || k === 'P')) { if (this.overlay === 'pause') { this.overlay = null; this.buttons = []; } else this.pause(); }
      else if (v && this.overlay === 'draft' && ['1', '2', '3'].includes(k)) { const b = this.buttons[+k - 1]; if (b) b.onClick(); }
      else return;
      e.preventDefault(); initAudio();
    };
    addEventListener('keydown', e => key(e, true)); addEventListener('keyup', e => key(e, false));
    if (!params.has('bot')) {
      addEventListener('blur', () => { this.input.up = this.input.down = false; this.pause(); });
      document.addEventListener('visibilitychange', () => { if (document.hidden) this.pause(); setHidden(document.hidden); });
    }
  }

  // ----- loop -----
  loop() {
    let last = performance.now();
    const frame = now => {
      const dt = Math.min(1 / 20, (now - last) / 1000); last = now;
      try {
        const t0 = performance.now(); this.update(dt); const t1 = performance.now();
        // menus barely move: redraw them at half rate to save battery; gameplay always draws every frame
        const menuIdle = this.screen !== 'game' && this.screen !== 'loading' && this.screen !== 'map' && !this.pressBtn && !this.toasts.length;
        if (!menuIdle || (this.frameN++ & 1) === 0) this.draw();
        if (this.debug) { const d = this.debug, t2 = performance.now(); d.u += (t1 - t0 - d.u) * 0.1; d.d += (t2 - t1 - d.d) * 0.1; d.fps += (1 / Math.max(dt, 1e-3) - d.fps) * 0.1; }
      } catch (err) { this.error = err.stack || String(err); console.error(err); }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
  update(dt) {
    this.t += dt;
    if (this.screen === 'map' && this.save) this.updateMap(dt);
    if (this.screen === 'game' && this.game && this.overlay !== 'pause' && this.overlay !== 'draft') {
      for (let i = 0; i < this.speed; i++) this.game.update(dt, this.input);
    }
  }

  draw() {
    const ctx = this.ctx; ctx.imageSmoothingEnabled = false;
    if (this.error) { ctx.fillStyle = '#300'; ctx.fillRect(0, 0, W, H); drawText(ctx, 'ERROR', 4, 4, { color: '#f88' });
      this.error.split('\n').slice(0, 20).forEach((l, i) => drawText(ctx, l.slice(0, 62), 4, 16 + i * 9, { color: '#fff', outline: null })); return; }
    if (this.screen === 'loading') {
      ctx.fillStyle = '#2a1d12'; ctx.fillRect(0, 0, W, H);
      drawText(ctx, 'LOADING...', W / 2, H / 2 - 12, { align: 'center', color: '#ead9b8', outline: null });
      ctx.fillStyle = '#4a3420'; ctx.fillRect(W / 2 - 60, H / 2 + 2, 120, 6); ctx.fillStyle = '#e8a020'; ctx.fillRect(W / 2 - 60, H / 2 + 2, 120 * this.progress, 6);
      return;
    }
    if (this.screen === 'game') this.game.draw(ctx); else if (this.screen === 'map' && this.save && this.mapData()) this.drawMapWorld(ctx); else if (this.screen === 'camp') ctx.drawImage(campBackdrop(W, this.save.faction === 'them'), 0, 0); else this.drawMenuBackdrop(ctx);
    ctx.save(); if (this.inDesignSpace()) ctx.translate(this.ox, 0);
    if (this.screen === 'game') {
      if (this.overlay === 'pause') {
        ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(-this.ox, 0, W, H);
        panel(ctx, DW / 2 - 84, 44, 168, 122);
        ribbon(ctx, 'PAUSED', DW / 2, 52, 1);
      } else if (this.overlay === 'results') this.drawResults(ctx);
      else if (this.overlay === 'draft') {
        ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(-this.ox, 0, W, H);
        ribbon(ctx, 'CHOOSE A BOON', DW / 2, 40, 2);
      }
    } else {
      const d = { title: () => this.drawTitle(ctx), slots: () => ribbon(ctx, 'CHOOSE A SAVE', DW / 2, 10, 2),
        faction: () => ribbon(ctx, 'CHOOSE YOUR SIDE', DW / 2, 8, 2), heroes: () => this.drawHeroesHead(ctx),
        levels: () => this.drawLevels(ctx), camp: () => this.drawCamp(ctx), credits: () => this.drawCredits(ctx),
        options: () => this.drawOptions(ctx), records: () => this.drawRecords(ctx), map: () => this.drawMap(ctx) }[this.screen];
      if (d) d();
    }
    if (this.story) this.drawStory(ctx);
    for (const b of this.buttons) b.draw(ctx, this);
    if (this.screen === 'camp' && this.campTip && !this.story) this.drawCampTip(ctx);
    ctx.restore();
    if (this.toasts.length) this.drawToasts(ctx);
    if (this.debug) {
      const g = this.game, dbg = this.debug;
      const t = `FPS ${dbg.fps.toFixed(0)} UPD ${dbg.u.toFixed(1)}MS DRAW ${dbg.d.toFixed(1)}MS` + (this.screen === 'game' && g ? ` E${g.enemies.length} S${g.shots.length} FX${g.fx.length} P${g.shotPool.length}` : '');
      ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(0, H - 10, t.length * 6 + 4, 10); drawText(ctx, t, 2, H - 9, { color: '#7dff7a', outline: null });
    }
  }

  // draw a character sheet frame with feet at (x, y)
  drawChar(ctx, key, anim, x, y, { flip = false, scale = 1, speed = 8, phase = 0 } = {}) {
    const m = this.assets.manifest.chars[key]; const img = this.assets.chars[key];
    const a = m.anims[anim] || m.anims.idle; const f = Math.floor(this.t * speed + phase) % a.n;
    ctx.save(); ctx.translate(Math.round(x), Math.round(y)); if (flip) ctx.scale(-1, 1);
    ctx.drawImage(img, f * m.fw, a.row * m.fh, m.fw, m.fh, -m.ax * scale, -m.ay * scale, m.fw * scale, m.fh * scale);
    ctx.restore();
  }
  drawCampTip(ctx) {
    const { x, y } = this.campTip; const bob = Math.round(Math.abs(Math.sin(this.t * 5)) * 4);
    const ax = Math.min(DW - 8, x + 2 + bob);
    ctx.fillStyle = '#2a1206'; for (let r = 0; r < 7; r++) ctx.fillRect(ax + r - 1, y - r - 1, 2, r * 2 + 3);
    ctx.fillStyle = '#ffd34d'; for (let r = 0; r < 6; r++) ctx.fillRect(ax + r, y - r, 1, r * 2 + 1);
    const tx = 86, ty = 128;   // over the camp scene, clear of the buttons
    hudChip(ctx, tx, ty, 100, 24);
    drawText(ctx, 'SPEND COINS ON', tx + 50, ty + 4, { align: 'center', color: INK, outline: null });
    drawText(ctx, 'UPGRADES >', tx + 50, ty + 13, { align: 'center', color: PAL.accent, outline: null });
  }
  coinBadge(ctx, x, y, n) {
    smallTile(ctx, x, y, 70, 16, PAL.coinFill, PAL.coinEdge);
    ctx.drawImage(this.assets.icons.coin, x + 3, y + 2, 12, 12);
    drawText(ctx, shortNum(n), x + 18, y + 5, { color: PAL.gold, outline: null });
  }
  drawMenuBackdrop(ctx) {
    const them = this.save && this.save.faction === 'them' && this.screen !== 'title' && this.screen !== 'slots';
    const set = this.assets.biomeSet(them ? 'them' : 'us');
    const bi = this.screen === 'levels' ? this.page : this.screen === 'camp' ? (them ? 4 : 3) : 0;
    const b = set[bi]; const s = this.t * 30;
    for (const L of b.layers) { const off = (s * L.speed) % L.img.width; for (let x = -Math.round(off); x < W; x += L.img.width) ctx.drawImage(L.img, x, L.y || 0); }
    if (b.ground) { const g = groundTexture((them ? 'them' : 'us') + bi, bi); for (let x = -Math.round(s) % g.width; x < W; x += g.width) ctx.drawImage(g, x, 122 - 20); }
    ctx.fillStyle = them ? 'rgba(10,6,20,0.3)' : 'rgba(30,18,8,0.25)'; ctx.fillRect(0, 0, W, H);
  }
  drawTitle(ctx) {
    this.applyTheme();
    for (let i = 0; i < 6; i++) this.drawChar(ctx, ['archer', 'lancer', 'wizard'][i % 3], 'walk', 22 + (i % 3) * 14 + (i > 2 ? 7 : 0), 186 + (i > 2 ? 12 : 0), { phase: i * 2 });
    for (let i = 0; i < 6; i++) this.drawChar(ctx, ['orc', 'skeleton_archer', 'necromancer'][i % 3], 'walk', DW - 26 - (i % 3) * 16 - (i > 2 ? 8 : 0), 186 + (i > 2 ? 12 : 0), { flip: true, phase: i * 3 });
    const bob = Math.round(Math.sin(this.t * 2) * 2);
    panel(ctx, DW / 2 - 122, 6 + bob, 244, 96, { ornate: true });
    drawText(ctx, 'GO FORTH', DW / 2, 16 + bob, { align: 'center', scale: 3, color: INK, outline: null });
    drawText(ctx, 'AND', DW / 2, 41 + bob, { align: 'center', scale: 2, color: INK_SOFT, outline: null });
    drawText(ctx, 'BREAK THINGS', DW / 2, 58 + bob, { align: 'center', scale: 3, color: PAL.accent, outline: null });
    drawText(ctx, 'US OR THEM? PICK A SIDE.', DW / 2, 84 + bob, { align: 'center', color: INK_SOFT, outline: null });
  }
  drawHeroesHead(ctx) {
    ribbon(ctx, 'CHAMPIONS', DW / 2, 6, 2);
    this.coinBadge(ctx, DW - 76, 8, this.save.coins);
  }
  drawLevels(ctx) {
    panel(ctx, 26, 30, DW - 52, 132);
    ribbon(ctx, this.assets.biomeSet(this.save.faction)[this.page].name.toUpperCase(), DW / 2, 12, 2);
    drawText(ctx, `LEVELS ${this.page * 20 + 1}-${this.page * 20 + 20}    B = BOSS LEVEL`, DW / 2, 50, { align: 'center', color: INK_SOFT, outline: null });
    drawText(ctx, `${this.page + 1}/5`, DW / 2, H - 17, { align: 'center', color: '#fff', outline: '#000' });
  }

  // soft fire glow: concentric dithered ellipses (pixel-art friendly), cached per colour/size/flicker step
  glow(ctx, cx, cy, rx, ry, rgb) {
    this.glowCache = this.glowCache || {};
    const f = Math.floor(this.t * 6) % 3; const k = `${rgb}|${rx}|${ry}|${f}`;
    let c = this.glowCache[k];
    if (!c) {
      const grow = [0, 1, -1][f]; const RX = rx + grow, RY = ry + grow;
      c = document.createElement('canvas'); c.width = RX * 2 + 2; c.height = RY * 2 + 2; const g = c.getContext('2d');
      for (let y = -RY; y <= RY; y++) for (let x = -RX; x <= RX; x++) {
        const d = (x * x) / (RX * RX) + (y * y) / (RY * RY); if (d > 1) continue;
        const band = d < 0.18 ? 3 : d < 0.45 ? 2 : d < 0.75 ? 1 : 0;
        if (band === 0 && (x + y) & 1) continue;        // outer ring dithered 50%
        if (band === 1 && ((x & 1) && (y & 1))) continue; // middle ring dithered 75%
        g.fillStyle = `rgba(${rgb},${[0.13, 0.18, 0.24, 0.30][band]})`; g.fillRect(x + RX + 1, y + RY + 1, 1, 1);
      }
      this.glowCache[k] = c;
    }
    ctx.drawImage(c, Math.round(cx - c.width / 2), Math.round(cy - c.height / 2));
  }
  drawCamp(ctx) {
    const A = this.assets; const t = this.t; const them = this.save.faction === 'them';
    const hero = this.hero();
    const F = CAMP_FIRE;
    // a walker pacing between two points, pausing at each end
    const pace = (k, x0, x1, y, i, sp = 0.12) => {
      const ph = (t * sp + i * 0.31) % 2; const leg = ph % 1; const walking = leg < 0.7; const p = Math.min(1, leg / 0.7);
      const fwd = ph < 1; const x = fwd ? x0 + (x1 - x0) * p : x1 + (x0 - x1) * p;
      this.drawChar(ctx, k, walking ? 'walk' : 'emote', x, y, { flip: (x1 > x0) !== fwd, phase: i, speed: walking ? 8 : 4 });
    };
    ctx.drawImage(campProps(them), 0, 0);
    if (!them) {
      // villagers going about camp life
      pace('v_villagerwoman', 46, 128, 186, 0);                                   // fetching water between the tents
      this.glow(ctx, F.x, F.y - 4, 30, 16, '255,180,80');
      campFlame(ctx, F.x, F.y, t); campPot(ctx);
      this.drawChar(ctx, 'v_oldwoman', 'emote', F.x + 15, F.y + 6, { flip: true, speed: 3 });   // stirring the pot
      this.drawChar(ctx, 'v_villagerman', 'idle', 70, 200, { speed: 4 });                      // resting on the log seat
      this.drawChar(ctx, 'v_peasant', 'atk1', 140, 206, { speed: 5 });                         // splitting wood at the stump
      this.drawChar(ctx, 'archer', 'atk1', 152, 214, { speed: 7, phase: 2 });                  // target practice
      this.drawChar(ctx, 'v_oldman', 'idle', 96, 214, { flip: true, speed: 3, phase: 1 });     // warming his hands
    } else {
      pace('armored_orc', 44, 124, 186, 0, 0.1);                                   // patrolling the palisade
      this.glow(ctx, F.x, F.y - 4, 30, 16, '255,110,50');
      campFlame(ctx, F.x, F.y, t); campSpit(ctx, t);
      this.drawChar(ctx, 'skeleton', 'idle', F.x + 21, F.y + 4, { flip: true, speed: 4 });     // minding the roast
      this.drawChar(ctx, 'orc', 'idle', 72, 202, { speed: 4, phase: 2 });                      // sat on the log, waiting for dinner
      this.drawChar(ctx, 'orc', 'atk1', 154, 213, { speed: 6 });                               // beating up the dummy
      this.drawChar(ctx, 'bat', 'idle', 108, 128 + Math.round(Math.sin(t * 3) * 2), { speed: 8 }); // roosting near the totem
    }
    this.drawChar(ctx, hero.sheet, 'idle', 22, 214, {});  // your current champion
    // ledger
    panel(ctx, 190, 6, 190, 204);
    drawText(ctx, them ? 'WAR CAMP' : 'BASE CAMP', 198, 17, { scale: 1, color: INK, outline: null });
    this.coinBadge(ctx, 304, 13, this.save.coins);
    const sel = CAMP[this.campSel]; const lv = this.save.camp[this.campSel];
    const y = 6 + 28 + 8 * 18 + 3;
    ctx.fillStyle = PAL.edge; ctx.fillRect(196, y, 178, 1);
    drawText(ctx, `${sel.name[this.fi]} ${lv}/${sel.max}`, 198, y + 4, { color: PAL.accent, outline: null });
    drawText(ctx, sel.desc + ' EACH', 198, y + 13, { color: INK_SOFT, outline: null });
    if (this.campFlash && this.t - this.campFlash.t < 0.6) {
      const i = Object.keys(CAMP).indexOf(this.campFlash.k);
      ctx.fillStyle = `rgba(255,240,150,${0.6 - (this.t - this.campFlash.t)})`; ctx.fillRect(196, 34 + i * 18, 178, 17);
    }
  }
  drawResults(ctx) {
    const r = this.result;
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(-this.ox, 0, W, H);
    panel(ctx, DW / 2 - 124, 30, 248, 166);
    const title = r.endless ? 'OVERRUN!' : r.won ? 'VICTORY!' : 'DEFEAT';
    ribbon(ctx, title, DW / 2, 20, 2);
    if (r.won && !r.endless) for (let s = 0; s < 3; s++) drawStar(ctx, DW / 2 - 34 + s * 24, 52, s < r.stars);
    let y = r.won && !r.endless ? 80 : 58;
    const line = (t, c = INK) => { drawText(ctx, t, DW / 2, y, { align: 'center', color: c, outline: null }); y += 12; };
    if (r.endless) { line(`WAVES SURVIVED: ${r.wave}`); line(`BEST: ${this.save.bestEndless}`, PAL.accent); if (r.endlessRank) line(`TOP 5 FOR THIS CHAMPION: #${r.endlessRank}`, PAL.good); }
    else line(`${r.side ? r.side.name : 'LEVEL ' + r.level}  ${r.won ? 'CLEARED' : `FELL ON WAVE ${Math.min(3, r.waveReached + 1)}/3`}`);
    line(`ENEMIES SLAIN: ${r.kills}`, INK_SOFT);
    // coin breakdown; the purse line matches the HUD counter exactly
    if (r.bonus) line(`PICKED UP ${shortNum(r.picked)}  +  ${r.won ? 'CLEAR' : 'WAVE'} BONUS ${shortNum(r.bonus)}`, INK_SOFT);
    else line(`PICKED UP ${shortNum(r.coins)}`, INK_SOFT);
    if (r.dailyBonus) line(`${r.side ? 'QUEST' : 'DAILY'} REWARD +${r.dailyBonus}`, PAL.good);
    { const txt = `COINS: ${this.save.coins}`; const tw = txt.length * 6; ctx.drawImage(this.assets.icons.coin, DW / 2 - tw / 2 - 8, y - 3, 12, 12);
      drawText(ctx, txt, DW / 2 + 7, y, { align: 'center', color: PAL.gold, outline: null }); y += 16; }
    if (!r.won) {
      const best = this.cheapestUpgrade();
      line('YOUR COINS ARE SAFE. UPGRADE AT CAMP', INK_SOFT);
      if (!r.daily && !r.endless && this.save.rally) line(`NEXT TRY: RALLY +${7 * Math.min(8, this.save.rally.n)}% DAMAGE`, PAL.good);
      if (best) line(`NEXT: ${best.name} FOR ${shortNum(best.cost)}`, best.cost <= this.save.coins ? PAL.good : INK_SOFT);
    }
  }
  // ----- achievements, records -----
  checkAch() {
    const sv = this.save; if (!sv) return; sv.ach = sv.ach || {}; sv.stats = sv.stats || {};
    for (const a of ACHIEVEMENTS) if (!sv.ach[a.id] && a.test(sv)) {
      sv.ach[a.id] = Date.now(); sv.coins += a.reward;
      this.toasts.push({ text: `ACHIEVEMENT: ${a.name}`, sub: a.reward ? `+${a.reward} COINS` : a.desc, t: 0 });
      this.vibrate([20, 30, 20]);
    }
  }
  drawToasts(ctx) {
    const tt = this.toasts[0]; if (!tt) return;
    tt.t += 1 / 60; if (tt.t > 2.6) { this.toasts.shift(); return; }
    const w = Math.max(tt.text.length, tt.sub.length) * 6 + 30, x = Math.round(W / 2 - w / 2), y = H - 40 + Math.round(Math.max(0, 0.25 - tt.t) * 80);
    hudChip(ctx, x, y, w, 26); ctx.drawImage(this.assets.icons.star, x + 4, y + 5, 16, 16);
    drawText(ctx, tt.text, x + 24, y + 4, { color: PAL.accent, outline: null });
    drawText(ctx, tt.sub, x + 24, y + 14, { color: INK, outline: null });
  }
  buildRecords() {
    this.buttons = [new Button(4, H - 26, 76, 22, '< CAMP', () => { this.recHero = null; this.go('camp'); })];
    const ids = FACTIONS[this.save.faction].heroes;
    if (!this.recHero) this.buttons.push(new Button(DW - 110, H - 26, 106, 22, 'ENDLESS TOP 5', () => { this.recHero = this.save.hero; this.go('records'); }));
    else {
      const i = ids.indexOf(this.recHero);
      this.buttons.push(new Button(DW - 110, H - 26, 106, 22, 'STATS', () => { this.recHero = null; this.go('records'); }));
      this.buttons.push(new Button(60, 60, 30, 22, '<', () => { this.recHero = ids[(i + ids.length - 1) % ids.length]; this.go('records'); }));
      this.buttons.push(new Button(DW - 90, 60, 30, 22, '>', () => { this.recHero = ids[(i + 1) % ids.length]; this.go('records'); }));
    }
  }
  drawEndlessTop(ctx) {
    const h = HEROES[this.recHero]; const list = (this.save.endlessTop && this.save.endlessTop[this.recHero]) || [];
    ribbon(ctx, 'ENDLESS TOP 5', DW / 2, 4, 2);
    panel(ctx, 50, 30, DW - 100, 158);
    this.drawChar(ctx, h.sheet, 'idle', DW / 2 - 40, 80, { speed: 6 });
    drawText(ctx, h.name, DW / 2 - 24, 66, { color: INK, outline: null });
    const cols = [76, 112, 160, 210, 258];
    ['#', 'WAVE', 'ARMY', 'BOONS', 'DATE'].forEach((t, k) => drawText(ctx, t, cols[k], 94, { color: PAL.accent, outline: null }));
    if (!list.length) drawText(ctx, 'NO ENDLESS RUNS YET', DW / 2, 124, { align: 'center', color: INK_SOFT, outline: null });
    list.forEach((e, k) => {
      const y = 108 + k * 14; const d = new Date(e.d);
      const row = [`${k + 1}`, `${e.w}`, shortNum(e.p), `${e.b}`, `${d.getDate()}/${d.getMonth() + 1}/${String(d.getFullYear()).slice(2)}`];
      row.forEach((t, c) => drawText(ctx, t, cols[c], y, { color: k === 0 ? PAL.gold : INK, outline: null }));
    });
  }
  drawRecords(ctx) {
    if (this.recHero) return this.drawEndlessTop(ctx);
    const sv = this.save; const st = sv.stats || {};
    ribbon(ctx, 'RECORDS', DW / 2, 4, 2);
    panel(ctx, 4, 28, 130, 160); panel(ctx, 138, 28, 242, 186);
    const mins = Math.round((st.time || 0) / 60);
    const rows = [['RUNS', sv.runs || 0], ['WINS', st.wins || 0], ['LOSSES', st.losses || 0], ['FOES SLAIN', st.kills || 0], ['BOSSES', st.bosses || 0],
      ['GATES', st.gates || 0], ['CRATES', st.crates || 0], ['DODGES', st.dodges || 0], ['BEST ARMY', st.bestSquad || 0], ['BEST ENDLESS', sv.bestEndless || 0],
      ['DAILY WINS', st.dailyWins || 0], ['COINS EARNED', st.coins || 0], ['PLAY TIME', mins >= 60 ? `${Math.floor(mins / 60)}H${mins % 60}M` : `${mins}M`]];
    rows.forEach(([k, v], i) => { const y = 41 + i * 11;
      drawText(ctx, k, 12, y, { color: INK_SOFT, outline: null }); drawText(ctx, shortNum(v), 126, y, { align: 'right', color: INK, outline: null }); });
    const got = ACHIEVEMENTS.filter(a => sv.ach && sv.ach[a.id]).length;
    drawText(ctx, `ACHIEVEMENTS ${got}/${ACHIEVEMENTS.length}`, 148, 36, { color: PAL.accent, outline: null });
    ACHIEVEMENTS.forEach((a, i) => {
      const y = 50 + i * 11; const done = sv.ach && sv.ach[a.id];
      ctx.fillStyle = done ? PAL.good : PAL.off; ctx.fillRect(148, y, 7, 7);
      if (done) { ctx.fillStyle = '#fff'; ctx.fillRect(150, y + 3, 1, 2); ctx.fillRect(151, y + 4, 1, 1); ctx.fillRect(152, y + 1, 1, 3); }
      drawText(ctx, a.name, 160, y, { color: done ? INK : INK_SOFT, outline: null });
      drawText(ctx, a.desc, 242, y, { color: INK_SOFT, outline: null });
    });
  }
  drawOptions(ctx) { ribbon(ctx, 'OPTIONS', DW / 2, 8, 2); }

  // Android back button / Escape: close dialog, pause, or go back one screen. Returns false only on the title screen.
  back() {
    if (this.dialog) { this.dialog(); return true; }
    if (this.story) { this.closeStory(); return true; }
    if (this.screen === 'map' && this.mapCurses) { this.mapCurses = false; this.mapButtons(); return true; }
    if (this.screen === 'game') {
      if (this.overlay === 'pause') { this.overlay = null; this.buttons = []; }
      else if (this.overlay === 'results') this.go('camp');
      else if (!this.overlay) this.pause();
      return true;
    }
    const to = { slots: 'title', faction: 'slots', options: 'title', credits: 'title', heroes: 'camp', levels: 'camp', records: 'camp', map: 'camp', camp: 'slots' }[this.screen];
    if (!to) return this.screen !== 'title';
    if (to === 'slots' && this.screen === 'camp') { this.save = null; this.slot = 0; }
    this.go(to); return true;
  }

  cheapestUpgrade() {
    let best = null;
    for (const [k, def] of Object.entries(CAMP)) { if (this.save.camp[k] >= def.max) continue; const c = campCost(k, this.save.camp[k]); if (!best || c < best.cost) best = { name: def.name[this.fi], cost: c }; }
    return best;
  }
}

// ---------------- boot ----------------
// Fill the screen: height is always 216 logical px; width follows the aspect ratio (clamped 384..520).
// Very tall/narrow screens (4:3 tablets, portrait phones) letterbox instead.
const canvas = document.getElementById('game');
let app = null;
function fit() {
  const aspect = innerWidth / innerHeight;
  const w = Math.max(DW, Math.min(520, Math.round(H * aspect / 2) * 2));
  if (w !== canvas.width || canvas.height !== H) {
    setW(w); canvas.width = w; canvas.height = H;
    if (app && app.ctx) { app.ctx.imageSmoothingEnabled = false; if (app.screen !== 'loading' && app.screen !== 'game') app.go(app.screen); }
  }
  const k = Math.min(innerWidth / w, innerHeight / H);
  canvas.style.width = Math.floor(w * k) + 'px'; canvas.style.height = Math.floor(H * k) + 'px';
  document.getElementById('rotate').style.display = innerHeight > innerWidth * 1.1 ? 'flex' : 'none';
}
addEventListener('resize', fit); fit();
app = new App(canvas); app.start();
