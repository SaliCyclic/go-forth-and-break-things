// App shell: screens, input, loop (MIT). Screen code lives in screens/*.js and is mixed into App.

import { W, H, DW, setW, MAX_LEVEL, HEROES, CAMP } from './data.js';
import { groundTexture } from './game.js';
import { storyDue } from './story.js';
import { campBackdrop } from './camp.js';
import { drawText } from './font.js';
import { initAudio, setHidden, setLoop, setSfx, setMusic, sfx, setMusicChapter, music } from './audio.js';
import { UI, PAL, setTheme, panel, smallTile, ribbon, shortNum } from './ui.js';
import { params, loadAssets } from './assets.js';
import { SLOT_KEY, SETTINGS_KEY, newSave, readJSON, writeJSON, migrateV1 } from './save.js';
import { MenuScreens } from './screens/menus.js';
import { MapScreen } from './screens/map.js';
import { HeroScreens } from './screens/heroes.js';
import { TownScreen } from './screens/town.js';
import { PlayFlow } from './screens/play.js';
import { RecordsScreen } from './screens/records.js';
import { ModesScreen } from './screens/modes.js';
import { ExpeditionScreen } from './screens/expedition.js';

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
      modes: () => this.buildModes(), expedition: () => this.buildExpedition(),
    }[screen];
    if (b) b();
    // background loops: a crackling fire around camp, the land's own sounds on the map
    const atCamp = screen === 'camp' || screen === 'heroes' || screen === 'records' || screen === 'modes';
    setLoop('amb', atCamp ? 'campfire' : screen === 'map' ? (this.save && this.save.faction === 'them' ? 'night' : 'forest') : null);
    if (!this.mapAnim) setLoop('walk', null);
    if (this.save && screen === 'map') setMusicChapter(Math.floor((Math.min(this.save.unlocked, MAX_LEVEL) - 1) / 20), this.save.faction === 'them');
    if (screen !== 'game') music(this.musicCue());
    if ((screen === 'camp' || screen === 'map') && this.save && !this.input.bot && !this.mapAnim) {
      const due = storyDue(this.save); if (due !== undefined) this.showStory(due, true);
    }
  }
  persist() { if (this.slot) writeJSON(SLOT_KEY(this.slot), this.save); }
  persistSettings() { writeJSON(SETTINGS_KEY, this.settings); }
  get fi() { return this.save && this.save.faction === 'them' ? 1 : 0; }
  hero() { return HEROES[this.save.hero]; }
  vibrate(p) { if (this.settings.vibe && !this.input.bot && navigator.vibrate) try { navigator.vibrate(p); } catch (e) { /* unsupported */ } }

  // ----- input -----
  toLogical(e) {
    const r = this.canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H;
    // menus and in-game overlays live in a DW-wide design space centred on the screen
    return [this.inDesignSpace() ? x - this.ox : x, y];
  }
  // which music fits where we are (audio.js maps cues to the pack's tracks, or to generated songs)
  musicCue() {
    const s = this.screen;
    if (s === 'game') return this.gameCue || 'ch0';
    if (s === 'map') return 'map';
    if (s === 'expedition') return 'road';
    if (['camp', 'heroes', 'levels', 'records', 'modes'].includes(s)) return this.save && this.save.faction === 'them' ? 'town_them' : 'town';
    return 'title';
  }
  get ox() { return Math.floor((W - DW) / 2); }
  inDesignSpace() { return this.screen !== 'game' || !!this.overlay;
  }
  bindInput() {
    const c = this.canvas;
    c.addEventListener('pointerdown', e => {
      initAudio(); if (this.screen !== 'loading') music(this.musicCue());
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
        options: () => this.drawOptions(ctx), records: () => this.drawRecords(ctx), map: () => this.drawMap(ctx),
        modes: () => this.drawModes(ctx), expedition: () => this.drawExpedition(ctx) }[this.screen];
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

  // Android back button / Escape: close dialog, pause, or go back one screen. Returns false only on the title screen.
  back() {
    if (this.dialog) { this.dialog(); return true; }
    if (this.story) { this.closeStory(); return true; }
    if (this.screen === 'expedition' && this.expEvent) return true;   // a stop must be answered
    if (this.screen === 'map' && this.mapCurses) { this.mapCurses = false; this.mapButtons(); return true; }
    if (this.screen === 'game') {
      if (this.overlay === 'pause') { this.overlay = null; this.buttons = []; }
      else if (this.overlay === 'results') this.go('camp');
      else if (!this.overlay) this.pause();
      return true;
    }
    const to = { slots: 'title', faction: 'slots', options: 'title', credits: 'title', heroes: 'camp', levels: 'camp', records: 'camp', map: 'camp', camp: 'slots', modes: 'camp', expedition: 'modes' }[this.screen];
    if (!to) return this.screen !== 'title';
    if (to === 'slots' && this.screen === 'camp') { this.save = null; this.slot = 0; }
    this.go(to); return true;
  }
}
Object.assign(App.prototype, MenuScreens, MapScreen, HeroScreens, TownScreen, PlayFlow, RecordsScreen, ModesScreen, ExpeditionScreen);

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
