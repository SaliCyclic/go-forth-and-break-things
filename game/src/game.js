// Core gameplay (MIT). Side-scrolling: squad on the left moves up/down, fires right; world scrolls right->left.
// Coordinates: x = screen x (progress axis), y = feet line (lateral axis, inside LANE_T..LANE_B).
import { W, H, LANE_T, LANE_B, LANE_MID, SQUAD_X, SCROLL, WEAPONS, UPGRADES, HEROES, FACTIONS, TIERS, ROSTERS, BOSS_ROSTERS, E, MAX_SQUAD, CARDS, curseBonus, curseCount, curseOpen, CURSES, NGP, buildRush, buildExpFight, RUSH, TROOPS, TROOP_ORDER, TROOP_OF_OP, guardHits, heavyPower, healRate,
  buildLevel, buildChunk, mulberry32, biomeOf } from './data.js';
import { drawText, wrapText } from './font.js';
import { hudChip, ribbon, INK, PAL, FX } from './ui.js';
import { activeLook, skinTint, drawBanner } from './looks.js';
import { sfx, music } from './audio.js';

const PHI = 2.39996323;
const MAX_DRAWN = 90;
// Gate curtains: the dithered shimmer used to be ~600 single-pixel fillRects per frame.
// Each animation step is now rendered once into a small canvas and reused.
const CURTAINS = new Map();
function curtainFrame(kind, C, top, bot, cw, ph, flash) {
  const key = kind + C.a + C.b + '|' + top + '|' + bot + '|' + ph + (flash ? 'f' : '');
  let c = CURTAINS.get(key);
  if (c) return c;
  if (CURTAINS.size > 3000) CURTAINS.clear();
  c = document.createElement('canvas'); c.width = cw; c.height = Math.max(1, bot - top); const g = c.getContext('2d');
  for (let yy = top; yy < bot; yy++) for (let xx = 0; xx < cw; xx++) {
    // good: bright bands crawl UP; bad: diagonal hatching sliding DOWN; mystery: checker
    const band = kind === 'g' ? (yy + ph) % 6 : kind === 'o' ? ((xx >> 2) + (yy >> 2)) % 2 * 2 : (xx + yy - ph + 600) % 6;
    if (((xx + yy + ph) & 1) === 0 && band > 1) continue;
    const edge = xx === 0 || xx === cw - 1;
    const sparkle = ((yy * 7 + xx * 13 + ph * 3) % 23) === 0;
    g.fillStyle = flash || sparkle ? '#ffffff' : edge || band <= 1 ? C.a : C.b;
    g.fillRect(xx, yy - top, 1, 1);
  }
  CURTAINS.set(key, c); return c;
}
// colour-independent door markers drawn on every gate sign
// gate colours: blue = good, red = bad, purple = mystery; colourblind mode uses blue / orange / grey
export const GATE_COL = { good: { crystal: '#8fe8ff', glow: 'rgba(120,220,255,0.35)', a: '#5fcde4', b: '#2f6f9a', text: '#dff7ff', board: '#1f4f78' },
                   bad:  { crystal: '#ff8f8f', glow: 'rgba(255,110,110,0.35)', a: '#e8606a', b: '#8a2532', text: '#ffe0e0', board: '#6a1a24' },
                   odd:  { crystal: '#e0b0ff', glow: 'rgba(200,140,255,0.35)', a: '#b48ae8', b: '#56307a', text: '#f4e8ff', board: '#40205a' } };
export const GATE_COL_CB = { good: { crystal: '#8fd8ff', glow: 'rgba(110,190,255,0.35)', a: '#4fa8f0', b: '#1f4f9a', text: '#e0f2ff', board: '#163e7a' },
                      bad:  { crystal: '#ffc880', glow: 'rgba(255,170,70,0.35)', a: '#f0a040', b: '#8a4a10', text: '#fff0d8', board: '#6a3608' },
                      odd:  { crystal: '#f0f0f0', glow: 'rgba(230,230,230,0.35)', a: '#d8d8d8', b: '#6a6a6a', text: '#ffffff', board: '#6e6e6e' } };
const GLYPH_UP = ['...#...', '..###..', '.#####.', '#######', '..###..', '..###..', '..###..'];
const GLYPH_DOWN = ['..###..', '..###..', '..###..', '#######', '.#####.', '..###..', '...#...'];
const GLYPH_ODD = ['.#####.', '##...##', '....##.', '...##..', '...##..', '.......', '...##..'];

// generated, pixel-dithered ground strip for backdrops that have no walkable ground of their own
const GROUNDS = [['#4b5a3c', '#3a4830', '#2c3826', '#6f7f4f'], ['#7a4a3a', '#5e3a30', '#4a2c26', '#a06a4a'],
                 ['#3a6a3a', '#2c552e', '#214424', '#5f8f4a'], ['#3a9a74', '#2f8063', '#256a52', '#7fd0a0'], ['#3a3458', '#2e2948', '#221f38', '#5a5280']];
const groundCache = {};
export function groundTexture(key, bi) {
  if (groundCache[key]) return groundCache[key];
  const [base, mid, dark, hi] = GROUNDS[bi % GROUNDS.length];
  const c = document.createElement('canvas'); c.width = 128; c.height = H - LANE_T + 20; const g = c.getContext('2d');
  const rnd = mulberry32(bi * 77 + 5);
  g.fillStyle = base; g.fillRect(0, 6, c.width, c.height);
  for (let y = 6; y < c.height; y++) for (let x = 0; x < c.width; x++) {
    const r = rnd(); if (r < 0.07) { g.fillStyle = mid; g.fillRect(x, y, 1, 1); } else if (r < 0.1) { g.fillStyle = dark; g.fillRect(x, y, 1, 1); }
  }
  for (let i = 0; i < 40; i++) { g.fillStyle = dark; g.fillRect(Math.floor(rnd() * 128), 12 + Math.floor(rnd() * (c.height - 14)), 2, 1); }
  // ragged top edge with tufts
  for (let x = 0; x < c.width; x++) {
    const h = 3 + Math.floor(rnd() * 4) + (x % 9 === 0 ? 2 : 0);
    g.fillStyle = hi; g.fillRect(x, 9 - h, 1, h); g.fillStyle = mid; g.fillRect(x, 9, 1, 1);
  }
  // soft shading toward the top so it reads as a field receding into the backdrop
  for (let y = 0; y < 16; y++) { g.fillStyle = `rgba(0,0,0,${0.18 - y * 0.011})`; g.fillRect(0, 9 + y, c.width, 1); }
  return (groundCache[key] = c);
}

export class Game {
  // modes: a story level, endless, daily, side quest, rush (boss rush) or exp (one stop of an expedition:
  // { kind, L, seed, carry } where carry is the squad brought from the last stop)
  constructor(app, { level = 1, endless = false, daily = null, side = null, rush = null, exp = null }) {
    this.app = app; this.A = app.assets;
    if (rush) level = RUSH.L(0); if (exp) level = exp.L;
    this.level = level; this.endless = endless; this.daily = daily; this.side = side; this.rush = rush; this.exp = exp;
    const special = !!(endless || daily || side || rush || exp);   // anything but a plain story level
    this.calm = !!(app.settings && app.settings.calm);
    this.lite = !!(app.settings && app.settings.lite);       // performance mode: fewer sprites and effects
    this.bigText = !!(app.settings && app.settings.bigText);
    this.run = { gates: 0, crates: 0, bosses: 0, dodges: 0, slams: 0 };   // per-run stats, merged into the save at the end
    this.hitstop = 0; this.slam = null; this.hint = null; this.shotPool = [];
    this.biome = endless ? 0 : biomeOf(level);
    const camp = app.save.camp;
    this.count = 5 + camp.men * 3;
    // mixed squad: specialists are part of the count; each built specialist building adds its level to every squad
    this.mix = { guard: 0, heavy: 0, healer: 0 }; this.troopLv = {}; this.troopTypes = [];
    for (const t of TROOP_ORDER) { const lv = (camp[t] || 0); this.troopLv[t] = lv; if (lv > 0) { this.troopTypes.push(t); this.mix[t] = lv; this.count += lv; } }
    this.guardWear = 0; this.fallen = 0; this.healT = 0;
    this.mixRng = mulberry32((daily ? daily.seed : level * 6151) + 99);
    this.peak = this.count;
    this.sy = LANE_MID; this.ty = LANE_MID;
    this.weapon = 'arrow'; this.wlv = 1 + camp.quart;
    // curses (picked at the altar) apply to every mode but the daily challenge; locked ones are ignored
    this.cursed = {};
    if (!daily) for (const c of CURSES) if (app.save.curses && app.save.curses[c.id] && curseOpen(app.save, c)) this.cursed[c.id] = true;
    this.heroId = app.save.hero || 'archer';
    if (this.cursed.shift) {   // Shapeshifter: a random champion you have unlocked
      const own = FACTIONS[app.save.faction].heroes.filter(id => app.save.heroes[id] && app.save.heroes[id].u);
      if (own.length) this.heroId = own[Math.floor(Math.random() * own.length)];
    }
    this.hero = HEROES[this.heroId];
    this.look = activeLook(app.save);
    // New Game+: story levels and side quests get tougher each cycle, and pay more
    this.ng = !(endless || daily || rush || exp) ? (app.save.ng || 0) : 0;
    this.faction = this.hero.faction; this.foes = FACTIONS[this.faction].foes;
    this.mastery = (app.save.heroes && app.save.heroes[this.heroId] && app.save.heroes[this.heroId].m) || 0;
    this.rateMul = Math.pow(1.06, camp.rate); this.dmgMul = Math.pow(1.13, camp.dmg);
    this.shield = camp.shield * 3;
    this.gateBonus = camp.gate; this.siegeMul = 1 + camp.siege * 0.25; this.coinMul = 1 + camp.loot * 0.1;
    this.pierceBonus = 0; this.cardsTaken = [];
    this.draftRng = mulberry32((Math.random() * 1e9) | 0);
    this.scroll = 0; this.t = 0;
    this.enemies = []; this.objects = []; this.gates = []; this.shots = []; this.fx = []; this.floats = []; this.traps = [];
    this.decor = []; this.decorD = 0;
    this.fireAcc = 0; this.coins = 0; this.kills = 0; this.dps = 0;
    this.wave = 0; this.waveAlive = new Map(); this.waveSpawning = new Set();
    this.banner = null; this.state = 'play'; this.endTimer = 0;
    this.shake = 0; this.flash = 0;
    this.slots = [];
    this.endlessWave = 0; this.endlessWaves = 0;
    if (rush) this.events = buildRush(rush.seed);
    else if (exp) this.events = buildExpFight(exp.kind, exp.L, exp.seed);
    else if (endless) {
      this.rng = mulberry32((Math.random() * 1e9) | 0);
      this.events = []; this.genD = 40; this.biomeSchedule = [];
      this.extendEndless(); this.extendEndless();
    } else {
      this.events = buildLevel(level, daily ? { seed: daily.seed, mod: daily.mod } : side ? { seed: level * 7919 + side.r, mod: side.type === 'treasure' ? 'treasure' : 'nogates' } : undefined);
    }
    // Rally: each consecutive loss on this level makes the next attempt a little stronger (reset on a win)
    if (side && side.type === 'treasure') this.coinMul *= 2;
    const rl = app.save.rally; this.rallyN = !special && rl && rl.level === level ? Math.min(8, rl.n) : 0;
    if (this.rallyN) { this.dmgMul *= 1 + 0.07 * this.rallyN; this.count += 2 * this.rallyN; this.peak = this.count; }
    if (daily) {
      const m = daily.mod;
      if (m === 'gold') { this.coinMul *= 2; this.hpMul = 1.25; }
      else if (m === 'swarm') this.hpMul = 0.7;
      else if (m === 'glass') { this.dmgMul *= 1.6; this.setCount(Math.max(3, Math.round(this.count / 2))); this.peak = this.count; }
    }
    if (this.ng) { this.hpMul = (this.hpMul || 1) * NGP.hp(this.ng); this.coinMul *= NGP.coins(this.ng); }
    this.powerMul = this.ng ? NGP.power(this.ng) : 1; this.speedMul = this.ng ? NGP.speed(this.ng) : 1;
    if (this.cursed.tough) this.hpMul = (this.hpMul || 1) * 1.3;
    if (this.cursed.glass) this.dmgMul *= 1.5;
    this.curseN = curseCount(this.cursed); this.mines = [];
    if (this.cursed.nocrates) this.events = this.events.filter(e => e.type !== 'crate');
    if (this.cursed.half) { this.setCount(Math.max(3, Math.round(this.count / 2))); this.peak = this.count; }
    this.coinMul *= 1 + curseBonus(this.cursed);
    this.shown = this.count; this.coinFly = []; this.coinShown = 0; this.countBump = 0;
    if (exp && exp.carry) this.applyCarry(exp.carry);
    if (exp && exp.kind === 'elite') this.hpMul = (this.hpMul || 1) * 1.15;
    this.evi = 0;
    this.decorRng = mulberry32(level * 31 + 7);
    for (let x = 0; x < W + 40; x += 26) this.addDecor(x);
    this.showBanner(rush ? 'BOSS RUSH!' : exp ? (exp.kind === 'boss' ? 'THE WARLORD' : exp.kind === 'elite' ? 'ELITE FIGHT' : 'BATTLE') : side ? side.name : daily ? 'DAILY CHALLENGE' : endless ? 'ENDLESS!' : `LEVEL ${level}`,
      rush ? `DEFEAT ${RUSH.stages} BOSSES IN A ROW` : exp ? `EXPEDITION STOP ${exp.col + 1}` : side ? side.desc : daily ? daily.label : endless ? 'SURVIVE THE HORDE' : this.cursed.shift && this.heroId !== app.save.hero ? `SHAPESHIFTER: ${this.hero.name}` : this.rallyN ? `RALLY: +${7 * this.rallyN}% DAMAGE, +${2 * this.rallyN} TROOPS` : curseBonus(this.cursed) ? `CURSED: +${Math.round(curseBonus(this.cursed) * 100)}% COINS` : this.A.biomeSet(this.faction)[this.biome].name.toUpperCase(), 2.0);
  }

  get diffL() { return this.endless ? 1 + this.endlessWave * 2.6 : this.level; }

  extendEndless() {
    const waveNo = this.endlessWaves++;
    const L = Math.min(200, 1 + waveNo * 2.6);
    const c = buildChunk(this.rng, Math.round(L), waveNo % 3, this.genD, { endless: true, waveNo });
    c.ev.forEach(e => { if (e.wave !== undefined) e.wave = waveNo; });
    this.events.push(...c.ev); this.genD = c.d;
    this.biomeSchedule.push({ d: c.ev[0].d, biome: Math.floor(waveNo / 5) % 5 });
  }

  showBanner(text, sub, dur = 1.6) { this.banner = { text, sub, t: 0, dur }; }

  addDecor(x) {
    const r = this.decorRng; const P = this.A.props;
    const opts = this.faction === 'them'
      ? [['h_moss1', 'h_moss2', 'h_fern', 'h_rock', 'rock3'], ['h_crystal1', 'h_crystal2', 'h_plant1', 'h_plant2', 'rock2'], ['h_fern', 'h_moss1', 'h_moss2', 'h_rock'],
         ['grass1', 'grass2', 'h_fern', 'bush5'], ['h_moss1', 'h_rock', 'rock3', 'rock2']][this.biome]
      : ['grass1', 'grass2', 'grass3', 'grass1', 'grass2', 'rock3', 'rock2', 'bush5'];
    const k = opts[Math.floor(r() * opts.length)]; const img = P[k];
    if (!img) return;
    const front = r() < 0.25;
    const y = front ? H + 2 + r() * 6 : LANE_T + r() * (LANE_B - LANE_T);
    this.decor.push({ img, x: x + r() * 20, y, front });
  }

  // ------- formation ---------
  formation(n) {
    const pts = []; const s = 5.0;
    for (let i = 0; i < n; i++) { const r = s * Math.sqrt(i + 0.3); const a = i * PHI; pts.push([Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.5]); }
    return pts;
  }
  get radius() { return 5.0 * Math.sqrt(Math.min(this.count, MAX_DRAWN)) + 3; }
  get rx() { return this.radius * 0.85; }
  get ry() { return this.radius * 0.5; }

  // ------- update ---------
  update(dt, input) {
    this.tickHud(dt);
    if (this.hitstop > 0) { this.hitstop -= dt; return; }          // brief freeze-frame (boss deaths)
    if (this.hint && this.hint.t < 1.4) dt *= 0.4;                  // first-time hints slow the action so they can be read
    if (this.hint) { this.hint.t += dt; if (this.hint.t > this.hint.dur) this.hint = null; }
    this.t += dt;
    if (this.banner) { this.banner.t += dt; if (this.banner.t > this.banner.dur) this.banner = null; }
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 20);
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 3);
    this.updateFx(dt);
    if (this.state === 'draft') return;
    if (this.clearT > 0) {
      this.clearT -= dt; this.slowmo = Math.max(0, (this.slowmo || 0) - dt);
      this.scroll += SCROLL * dt * 0.3;
      for (const e of this.enemies) { e.anim += dt; if (e.dead) e.deathT += dt; }
      this.enemies = this.enemies.filter(e => !e.dead || e.deathT < 0.6);
      if (this.clearT <= 0) this.win();
      return;
    }
    if (this.state !== 'play') { this.endTimer += dt; for (const e of this.enemies) { e.anim += dt; if (e.dead) e.deathT += dt; } return; }

    if (input.dragDy) { this.ty += input.dragDy; input.dragDy = 0; }
    if (input.up) this.ty -= 110 * dt; if (input.down) this.ty += 110 * dt;
    if (input.padY) this.ty += input.padY * 130 * dt;
    if (input.bot) this.ty = this.botTarget();
    const ry = this.ry;
    this.ty = Math.max(LANE_T + Math.min(ry, 20) + 2, Math.min(LANE_B - Math.min(ry, 20) * 0.6, this.ty));
    // approaching a gate pair: the squad must commit to ONE door and squeezes into that half
    const near = this.gates.find(g => !g.done && g.x - SQUAD_X < 70 && g.x > SQUAD_X - 10) || this.gates.find(g => g.done && g.passT < 0.25);
    if (near) {
      if (near.lock === undefined) near.lock = this.sy < LANE_MID ? 0 : 1;
      const side = near.done ? near.chosen : (this.sy < LANE_MID ? 0 : 1);
      const lo = side === 0 ? LANE_T + 4 : LANE_MID + 6, hi = side === 0 ? LANE_MID - 6 : LANE_B - 2;
      this.ty = Math.max(lo, Math.min(hi, this.ty));
      this.squeeze = Math.min(1, (this.squeeze || 0) + dt * 5); this.squeezeSide = side;
    } else this.squeeze = Math.max(0, (this.squeeze || 0) - dt * 3);
    this.sy += (this.ty - this.sy) * Math.min(1, dt * 14);

    const ds = SCROLL * dt; this.scroll += ds;
    while (this.evi < this.events.length && this.events[this.evi].d <= this.scroll) this.spawn(this.events[this.evi++]);
    if (this.endless) {
      if (this.genD - this.scroll < 900) this.extendEndless();
      for (const b of this.biomeSchedule) if (!b.done && b.d <= this.scroll) { b.done = true; if (b.biome !== this.biome) { this.biome = b.biome; } }
    }
    this.decorD += ds; while (this.decorD > 26) { this.decorD -= 26; this.addDecor(W + 10); }
    for (const d of this.decor) d.x -= ds;
    this.decor = this.decor.filter(d => d.x > -40);

    this.updateFiring(dt);
    this.updateShots(dt);
    this.updateGates(dt, ds);
    this.updateObjects(dt, ds);
    this.updateTraps(dt, ds);
    if (this.mines.length) this.updateMines(dt, ds);
    this.updateEnemies(dt, ds);
    this.updateSlam(dt);
    this.updateHints();
    this.updateWaves();
    if (this.pendingDraft !== undefined && this.pendingDraft !== null) { this.pendingDraft -= dt; if (this.pendingDraft <= 0 && this.count > 0) { this.pendingDraft = null; this.offerCards(); return; } }

    this.updateHealers(dt);
    if (this.count <= 0) { this.count = 0; this.lose(); }
    else if (!this.endless && !this.clearT && this.evi >= this.events.length && this.wave >= 3 && !this.enemies.some(e => !e.dead)) this.win();
    this.peak = Math.max(this.peak, this.count);
  }

  spawn(ev) {
    const L = this.diffL; const e = E(L) * (this.endless ? Math.pow(1.1, this.endlessWave) : 1) * (this.hpMul || 1);
    if (ev.type === 'gate') {
      const [a, b] = ev.gates;
      this.gates.push({ x: (W + 26), sides: [this.mixGate(a), this.mixGate(b)], step: ev.step, done: false, flash: [0, 0], bump: [0, 0] });
    } else if (ev.type === 'crate') {
      const it = ev.item;
      const img = it.kind === 'weapon' ? 'chest' : it.kind === 'men' ? 'crate_big' : 'barrel';
      this.objects.push({ x: (W + 26), y: ev.x, hp: ev.hp, maxHp: ev.hp, item: it, img, w: 28, hit: 0 });
    } else if (ev.type === 'barricade') {
      const imgs = this.biome >= 3 ? ['tomb', 'cross', 'stele'] : ['stele', 'tomb', 'pillar_broken'];
      const img = imgs[Math.floor(this.decorRng() * imgs.length)];
      this.objects.push({ x: (W + 26), y: ev.x, hp: ev.hp, maxHp: ev.hp, item: { kind: 'coins', val: 5 + Math.floor(L / 3) }, img, w: 24, hit: 0, barricade: true });
    } else if (ev.type === 'trap') {
      this.traps.push({ x: (W + 26), side: ev.side, kind: ev.kind, t: 0, acc: 0, len: 110 });
    } else if (ev.type === 'waveStart') {
      this.waveSpawning.add(ev.wave); if (!this.waveAlive.has(ev.wave)) this.waveAlive.set(ev.wave, 0);
      const n = ev.wave + 1;
      this.showBanner(this.endless ? `WAVE ${n}` : `WAVE ${n}/3`, n === 3 && !this.endless ? 'FINAL WAVE!' : 'HERE THEY COME!', 1.4);
    } else if (ev.type === 'enemies') {
      const cu = this.cursed, copies = cu.swarm ? 2 : 1;   // The Swarm: twice the foes at half health
      for (const g of ev.group) for (let n = 0; n < copies; n++) {
        const def = TIERS[g.kind]; const ros = ROSTERS[this.foes][g.kind];
        const hp = def.hp * e * (cu.swarm ? 0.5 : 1) * (cu.elite ? 1.5 : 1);
        const sheet = ros.alt && Math.random() < 0.5 ? ros.alt : ros.sheet; const sc = def.scale * (ros.scale || 1) * (cu.elite ? 1.1 : 1);
        const y = copies > 1 ? Math.max(LANE_T + 4, Math.min(LANE_B - 2, g.x + (n ? 7 : -7))) : g.x;
        this.enemies.push({ x: (W + 26) + Math.random() * 10 + n * 12, y, kind: g.kind, sheet, tint: cu.elite ? ros.tint || 'red' : ros.tint, scale: sc, hr: this.hitR(sheet, sc), elite: !!cu.elite,
          hp, maxHp: hp, speed: def.speed * (0.9 + Math.random() * 0.2) * (1 + Math.min(0.6, L / 160)) * this.speedMul * (cu.elite ? 1.2 : 1),
          power: Math.round(def.power * (1 + L / 30) * this.powerMul), anim: Math.random() * 10, wave: ev.wave, hit: 0, coin: def.coin * (cu.swarm ? 0.5 : 1) * (cu.elite ? 1.3 : 1) });
        this.waveAlive.set(ev.wave, (this.waveAlive.get(ev.wave) || 0) + 1);
      }
    } else if (ev.type === 'boss') {
      const list = BOSS_ROSTERS[this.foes][ev.mini ? 'mini' : 'boss']; const b = list[ev.boss % list.length];
      const bscale = b.scale ? b.scale * (ev.scale / (ev.mini ? 1.7 : 2.4)) : ev.scale;
      this.enemies.push({ x: (W + 26) + 40, y: LANE_MID + 12, kind: 'boss', name: b.name, sheet: b.sheet, tint: b.tint, scale: bscale, hr: this.hitR(b.sheet, bscale),
        move: ev.mini ? null : b.move, moveN: 0,
        hp: ev.hp * (this.endless ? Math.pow(1.1, this.endlessWave) : 1) * (this.hpMul || 1) * (this.cursed.elite ? 1.25 : 1), maxHp: ev.hp * (this.endless ? Math.pow(1.1, this.endlessWave) : 1) * (this.hpMul || 1) * (this.cursed.elite ? 1.25 : 1), speed: ev.mini ? 11 : 8, atkT: ev.mini ? 3.2 : 2.6, power: 999, anim: 0, wave: ev.wave, hit: 0, boss: true, mini: !!ev.mini, final: !!ev.final,
        coin: ev.mini ? 25 + Math.floor(L) : 60 + Math.floor(L * 2) });
      this.waveAlive.set(ev.wave, (this.waveAlive.get(ev.wave) || 0) + 1);
      if (!ev.mini && !this.rush) { music('boss'); this.app.gameCue = 'boss'; }   // the big fight gets its own track
      this.showBanner(ev.stage !== undefined ? `BOSS ${ev.stage + 1}/${RUSH.stages}` : ev.mini ? 'MINI-BOSS!' : 'BOSS!', ev.stage !== undefined && !ev.final ? `DEFEAT ${b.name}` : `DEFEAT ${b.name} TO WIN`, 2.0); sfx.boss(); this.shake = ev.mini ? 3 : 5;
    } else if (ev.type === 'stage') {   // boss rush: the next boss sets the difficulty from here on
      this.level = ev.L; this.rushStage = ev.stage;
    } else if (ev.type === 'waveEnd') {
      this.waveSpawning.delete(ev.wave);
    }
  }

  gateStep(g, gs) { return Math.max(g.step, this.dps * 1.0) * ({ x: 6, '/': 4, sh: 0.6, pct: 1.5, g: 2, k: 3, h: 3 }[gs.op] || 1); }
  static chargeable(gs) { return gs.op !== 'lv' && gs.op !== '?' && !(gs.op === 'x' && gs.val >= 4); }
  static goodOp(op) { return op === '+' || op === 'x' || op === 'lv' || op === 'sh' || !!TROOP_OF_OP[op]; }
  chargeGate(g, i, d) {
    const gs = g.sides[i]; if (!Game.chargeable(gs)) return;
    gs.acc += d;
    let step = this.gateStep(g, gs);
    while (gs.acc >= step) {
      gs.acc -= step;
      if (gs.op === '+' || TROOP_OF_OP[gs.op]) gs.val++;
      else if (gs.op === '-') { gs.val--; if (gs.val <= 0) { gs.op = '+'; gs.val = 1; } }
      else if (gs.op === 'x') { if (gs.val >= 4) { gs.acc = 0; break; } gs.val++; }
      else if (gs.op === '/') { if (this.cursed.nox) { gs.op = '+'; gs.val = 1; } else { gs.op = 'x'; gs.val = 2; } sfx.flip(); }   // a broken divider flips into a multiplier
      else if (gs.op === 'sh') gs.val += 2;
      else if (gs.op === 'pct') { gs.val -= 5; if (gs.val <= 0) { gs.op = '+'; gs.val = 1; } }
      g.flash[i] = 0.12; g.bump[i] = 0.2; sfx.gateTick();
      step = this.gateStep(g, gs);
    }
  }

  hitR(sheet, scale) { const m = this.A.manifest.chars[sheet]; return (m.big ? m.fh * 0.28 : 7) * scale; }

  updateWaves() {
    for (const [w, n] of this.waveAlive) {
      if (n <= 0 && !this.waveSpawning.has(w)) {
        this.waveAlive.delete(w);
        this.wave = Math.max(this.wave, w + 1);
        if (this.endless) { this.endlessWave = Math.max(this.endlessWave, w + 1); const c = this.addCoins(10 + w * 3, W / 2 + 24, 56); this.showBanner(`WAVE ${w + 1} CLEAR`, `+${c} COINS`, 1.2); this.app.onEndlessWave?.(this); }
        else if (this.rush) { if (w < RUSH.stages - 1) { this.showBanner(`BOSS ${w + 1} DOWN!`, 'CHOOSE A BOON', 1.1); this.pendingDraft = 0.9; } }
        else if (this.exp) { /* expedition boons come from the road, not mid-fight */ }
        else if (w < 2) this.showBanner(`WAVE ${w + 1} CLEAR!`, '', 1.1);
        if ((this.endless && (w + 1) % 4 === 0) || (!this.endless && !this.rush && !this.exp && w < 2)) this.pendingDraft = 0.9;
      }
    }
  }

  // ------- firing ---------
  weaponStats() {
    const w = WEAPONS[this.weapon]; const h = this.hero; const m = this.mastery;
    const st = { ...w, kind: h.proj, rate: h.rate * w.rateM * this.rateMul, dmg: h.dmg * w.dmgM * this.dmgMul * (1 + (this.wlv - 1) * 0.3), speed: h.speed * w.speedM };
    st.pierce = (w.pierce || 0) + (h.trait === 'pierce' ? 1 + Math.floor(m / 3) : 0);
    if (h.trait === 'splash') st.splash = Math.max(w.splash || 0, 14 + m * 3);
    if (h.homing) st.homing = true;
    if (h.pierce) st.pierce += h.pierce;
    return st;
  }
  updateFiring(dt) {
    if (this.count <= 0) return;
    const w = this.weaponStats();
    const k = Math.min(this.count, 14);
    // Late in a run the fire rate can climb past 100 volleys/s, which meant thousands of arrows on screen.
    // Cap the volley rate and fold the surplus into heavier arrows: same damage per second, far fewer objects.
    const vps = w.rate * k, cap = this.calm ? 18 : 24;
    const heavy = vps > cap ? vps / cap : 1;
    const pw = this.power; const perArrow = w.dmg * pw / k * heavy;
    const interval = 1 / Math.min(vps, cap);
    this.dps = w.rate * w.dmg * pw * (w.spread || 1);
    this.fireAcc += dt;
    let fired = false;
    if (this.fireAcc > interval * 4) this.fireAcc = interval * 4;   // no burst catch-up after a hitch
    while (this.fireAcc >= interval) {
      this.fireAcc -= interval;
      if (this.shots.length > 420) continue;                         // hard ceiling on live projectiles
      const p = this.slots.length ? this.slots[Math.floor(Math.random() * this.slots.length)] : { x: SQUAD_X, y: this.sy };
      const n = w.spread || 1;
      for (let i = 0; i < n; i++) {
        const ang = n > 1 ? (i - (n - 1) / 2) * 0.16 : (Math.random() - 0.5) * 0.03;
        const sh = this.shotPool.pop() || {};
        sh.x = p.x + 8; sh.y = p.y; sh.vx = Math.cos(ang) * w.speed; sh.vy = Math.sin(ang) * w.speed; sh.dmg = perArrow; sh.kind = w.kind;
        sh.pierce = (w.pierce || 0) + this.pierceBonus; sh.splash = w.splash || 0; sh.homing = w.homing; sh.hitSet = null; sh.life = 2.4; sh.gatesHit = null;
        this.shots.push(sh);
      }
      fired = true;
    }
    if (fired) sfx.shoot(w.kind, this.weapon);
  }

  updateShots(dt) {
    // in-place compaction + object pool: no per-frame array or shot allocations
    const arr = this.shots; let n = 0;
    for (let si = 0; si < arr.length; si++) {
      const s = arr[si];
      const px = s.x;
      if (s.homing) {
        let best = null, bd = 1e9;
        for (const e of this.enemies) { if (e.dead || e.x < s.x || e.x > W) continue; const d = (e.x - s.x) ** 2 + ((e.y - s.y) * 2) ** 2; if (d < bd) { bd = d; best = e; } }
        if (best && bd < 140 * 140) { const dx = best.x - s.x, dy = best.y - s.y, m = Math.hypot(dx, dy) || 1;
          s.vx += (dx / m * 220 - s.vx) * Math.min(1, dt * 6); s.vy += (dy / m * 220 - s.vy) * Math.min(1, dt * 6); }
      }
      s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
      if (s.x > W + 20 || s.x < -10 || s.y < LANE_T - 30 || s.y > H + 10 || s.life <= 0) { this.shotPool.push(s); continue; }
      let alive = true;
      // gates: every shot that reaches a doorway's curtain stops there and charges THAT door
      for (const g of this.gates) {
        if (g.done) continue;
        const cx = g.x - 7;
        if (s.x >= cx && px < cx + 16 && !(s.gatesHit && s.gatesHit === g)) {
          const i = s.y < LANE_MID ? 0 : 1; const tr = this.hero.trait, m = this.mastery;
          let d = s.dmg;
          if (tr === 'crit' && Math.random() < 0.1 + 0.04 * m) { d *= 2.5; this.addFx('hit', cx + 2, s.y - 10, 0.6); }   // crits count on gates too
          if (tr === 'knock' && !Game.goodOp(g.sides[i].op)) d *= 1.5;                                                // batter bad doors open
          this.chargeGate(g, i, d);
          if (tr === 'splash') this.chargeGate(g, 1 - i, d * 0.4);                                                    // blasts reach both doors
          if (tr === 'burn') g.sides[i].burn = Math.min(4, (g.sides[i].burn || 0) + 0.5);                             // doors keep smouldering
          if (Math.random() < 0.35) this.addFx('hit', cx + 2, s.y - 10, 0.35);
          if (tr === 'pierce') { s.gatesHit = g; continue; }                                                          // shots carry on through
          alive = false; break;
        }
      }
      if (!alive) { this.shotPool.push(s); continue; }
      for (const o of this.objects) {
        if (o.dead) continue;
        if (Math.abs(s.y - o.y) < o.w / 2 && s.x > o.x - 10 && s.x < o.x + 14) {
          this.damageObject(o, s.dmg); alive = false; this.addFx('hit', s.x, s.y - 10, 0.5); if (!o.dead) sfx.objHit(o.barricade); break;
        }
      }
      if (alive) for (const e of this.enemies) {
        if (e.dead || e.x > W - 4) continue;
        const r = e.hr;
        if (Math.abs(s.x - e.x) < r && Math.abs(s.y - e.y) < r + 2) {
          if (s.hitSet && s.hitSet.has(e)) continue;
          let dmg = s.dmg; const tr = this.hero.trait, m = this.mastery;
          if (tr === 'crit' && Math.random() < 0.1 + 0.04 * m) { dmg *= 2.5; this.addFx('bad', s.x, s.y - 9 * e.scale, 0.5); }
          if (tr === 'knock' && !e.boss) e.x += (5 + m * 0.75) * (e.kind === 'brute' ? 0.3 : 1);
          if (tr === 'burn') e.burn = { dps: s.dmg * 0.35 * (1 + 0.15 * m), t: 2 };
          this.damageEnemy(e, dmg, true);
          if (s.splash) {
            this.addFx('nova', s.x, s.y + 4, 0.5);
            for (const o of this.enemies) if (o !== e && !o.dead && Math.hypot(o.x - s.x, (o.y - s.y) * 1.5) < s.splash) this.damageEnemy(o, s.dmg * 0.5);
          } else this.addFx(s.homing ? 'static' : 'hit', s.x, s.y - 9 * e.scale, 0.5);
          if (s.pierce > 0) { s.pierce--; (s.hitSet ||= new Set()).add(e); s.dmg *= 0.85; }
          else alive = false;
          break;
        }
      }
      if (alive) arr[n++] = s; else this.shotPool.push(s);
    }
    arr.length = n;
  }

  damageEnemy(e, d, byShot) {
    e.hp -= d; e.hit = 0.1; if (byShot) sfx.hit(this.hero.proj);
    if (e.boss && byShot && this.t - (this.lastBuzz || 0) > 0.3) { this.lastBuzz = this.t; this.app.vibrate(12); }
    if (e.hp <= 0 && !e.dead) {
      if (this.hero.trait === 'bless' && Math.random() < 0.08 + 0.01 * this.mastery) this.shield = Math.min(60, this.shield + 1);
      if (this.hero.trait === 'leech' && !e.boss && Math.random() < 0.04 + 0.015 * this.mastery) { this.setCount(this.count + 1); if (Math.random() < 0.3) this.float(e.x, e.y - 24, '+1', '#ff8a9a'); }
      e.dead = true; e.deathT = 0; this.kills++;
      this.addCoins(e.coin * (1 + Math.min(this.diffL, 100) / 8), e.x, e.y - 20);
      if (this.cursed.spite && !e.boss && this.mines.length < 8 && Math.random() < 0.22) this.mines.push({ x: e.x, y: e.y, t: 0, fuse: 1.6 });   // Spite: a bomb with a short fuse
      this.waveAlive.set(e.wave, (this.waveAlive.get(e.wave) || 1) - 1);
      if (e.boss) this.addFx('big', e.x, e.y + 4, 1); else this.addFx('puff', e.x, e.y + 2, 0.5);
      sfx.die();
      if (e.boss) {
        this.shake = 6; this.flash = 0.6; this.coinFloat(e.x, e.y - 40, `+${e.coin}`);
        this.hitstop = e.mini ? 0.22 : 0.4; this.slam = null; this.run.bosses++; sfx.bossDie(); this.app.vibrate(e.mini ? [40, 30, 60] : [60, 40, 90]);
      }
      if (e.final && !this.endless && this.state === 'play') this.levelClear(e);
    }
  }

  damageObject(o, d) {
    o.hp -= d * this.siegeMul; o.hit = 0.08;
    if (o.hp <= 0 && !o.dead) {
      o.dead = true; sfx.crate(o.barricade); this.shake = 2; if (!o.barricade) this.run.crates++;
      this.addFx('shatter', o.x, o.y + 2, 1); this.addFx('boom', o.x, o.y - 4, 0.5);
      this.grant(o.item, o.x, o.y - 36);
    }
  }

  grant(it, x, y) {
    if (it.kind === 'weapon') {
      if (this.weapon === it.id) { this.wlv = Math.min(5, this.wlv + 1); this.float(x, y, `${WEAPONS[it.id].name} LV${this.wlv}`, '#ffd34d'); }
      else { this.weapon = it.id; this.wlv = 1; this.float(x, y, WEAPONS[it.id].name, '#ffd34d'); }
      this.addFx('levelup', SQUAD_X, this.sy + 4, 1); sfx.weapon();
    } else if (it.kind === 'men') {
      this.setCount(this.count + it.val); this.float(x, y, `+${it.val} ${this.hero.unit}`, FX.good); sfx.gateGood();
    } else if (it.kind === 'upgrade') {
      if (it.id === 'rate') this.rateMul *= 1.15; else if (it.id === 'dmg') this.dmgMul *= 1.2;
      else if (it.id === 'shield') this.shield = Math.min(30, this.shield + 8);
      else if (it.id === 'bomb') this.bomb();
      this.float(x, y, UPGRADES[it.id].name, '#8fe3ff'); if (it.id === 'shield') sfx.armor(); else if (it.id !== 'bomb') sfx.pickup();
    } else if (it.kind === 'coins') {
      this.coinFloat(x, y, `+${this.addCoins(it.val, x, y + 10)}`); sfx.coin();
    }
  }

  bomb() {
    sfx.bomb(); this.flash = 1; this.shake = 8;
    const dmg = E(this.diffL) * 6;
    for (let i = 0; i < 5; i++) this.addFx('smite', 150 + i * 50 + Math.random() * 20, LANE_T + 10 + Math.random() * (LANE_B - LANE_T - 10), 1);
    for (const en of this.enemies) if (!en.dead && en.x < W + 10) this.damageEnemy(en, en.boss ? dmg * 3 : dmg);
  }

  // coins earned in the run; with a position they fly up to the counter, which counts them in as they land
  addCoins(n, x, y) {
    const v = Math.round(n * this.coinMul * (this.endless ? 0.3 : 1)); this.coins += v;
    if (v <= 0) return v;
    if (x === undefined || this.coinFly.length > 60 || this.app.speed > 1) { this.coinShown += v; return v; }
    const k = Math.max(1, Math.min(this.lite ? 1 : 5, Math.round(Math.sqrt(v) / 2)));
    for (let i = 0; i < k; i++) {
      const share = Math.floor(v / k) + (i < v % k ? 1 : 0);
      this.coinFly.push({ x0: x + (Math.random() - 0.5) * 10, y0: y + (Math.random() - 0.5) * 8, t: -i * 0.06, dur: 0.5 + Math.random() * 0.15, v: share, bend: (Math.random() - 0.5) * 60 });
    }
    return v;
  }
  // squad number and coin counter catch up smoothly; runs every frame, also during drafts and freeze-frames
  tickHud(dt) {
    const d = this.count - this.shown;
    if (d) { const step = Math.sign(d) * Math.max(1, Math.abs(d) * dt * 6); this.shown = Math.abs(step) >= Math.abs(d) ? this.count : this.shown + step; this.countBump = d > 0 ? 0.18 : -0.18; }
    else if (this.countBump) this.countBump = Math.sign(this.countBump) * Math.max(0, Math.abs(this.countBump) - dt);
    for (const c of this.coinFly) { c.t += dt; if (c.t >= c.dur && !c.done) { c.done = true; this.coinShown += c.v; this.coinBump = 0.12; } }
    this.coinFly = this.coinFly.filter(c => !c.done);
    if (this.coinBump) this.coinBump = Math.max(0, this.coinBump - dt);
  }
  drawCoinFly(ctx) {
    const tx = W - 77, ty = 6, ic = this.A.icons.coin;
    for (const c of this.coinFly) {
      if (c.t < 0) continue; const p = c.t / c.dur, e = p * p * (3 - 2 * p);   // ease in-out along a curve
      const mx = (c.x0 + tx) / 2 + c.bend, my = Math.min(c.y0, ty) - 30;
      const x = (1 - e) * (1 - e) * c.x0 + 2 * (1 - e) * e * mx + e * e * tx, y = (1 - e) * (1 - e) * c.y0 + 2 * (1 - e) * e * my + e * e * ty;
      const sz = Math.round(10 - 3 * e); ctx.drawImage(ic, Math.round(x - sz / 2), Math.round(y - sz / 2), sz, sz);
    }
  }
  // Change the squad size. New troops are basic ones unless scale is set (a x gate grows every troop type);
  // losses come out of every type in proportion.
  setCount(n, scale = false) {
    const old = this.count; n = Math.max(0, Math.min(MAX_SQUAD, Math.round(n)));
    if (old > 0 && (n < old || scale)) for (const t of TROOP_ORDER) this.mix[t] = Math.floor(this.mix[t] * n / old);
    this.count = n; this.fitMix();
  }
  fitMix() {   // specialists can never outnumber the squad
    let sp = this.mix.guard + this.mix.heavy + this.mix.healer;
    for (const t of TROOP_ORDER) { if (sp <= this.count) break; const cut = Math.min(this.mix[t], sp - this.count); this.mix[t] -= cut; sp -= cut; }
  }
  addTroops(t, n) { const room = MAX_SQUAD - this.count; n = Math.max(0, Math.min(room, n)); this.mix[t] += n; this.count += n; return n; }
  get basics() { return this.count - this.mix.guard - this.mix.heavy - this.mix.healer; }
  // damage output of the squad, in basic troops
  get power() { return this.basics + this.mix.guard * TROOPS.guard.power + this.mix.heavy * heavyPower(this.troopLv.heavy) + this.mix.healer * TROOPS.healer.power; }
  // a '+' gate side can turn into a gate for a specialist the player has unlocked
  mixGate(gs) {
    // Slow Growth: an x gate becomes a + gate worth a bit over half of what it would have given (squad grows, but slower)
    if (this.cursed.nox && gs.op === 'x') gs = { op: '+', val: Math.max(4 + Math.floor(this.diffL / 4), Math.round(this.count * (gs.val - 1) * 0.6)) };
    if (gs.op !== '+' || !this.troopTypes.length || this.mixRng() >= 0.28) return { ...gs, acc: 0 };
    const t = this.troopTypes[Math.floor(this.mixRng() * this.troopTypes.length)];
    return { op: TROOPS[t].op, val: Math.max(1, Math.round(gs.val * TROOPS[t].gateMul)), acc: 0 };
  }

  offerCards() {
    if (this.cursed.lean) return;   // Lean Times: no boon choices
    this.banner = null; this.hint = null;   // the boon cards need the screen to themselves
    const pool = CARDS.slice(); const pick = [];
    for (let i = 0; i < 3 && pool.length; i++) {
      const tot = pool.reduce((a, c) => a + c.w, 0); let r = this.draftRng() * tot; let k = 0;
      for (; k < pool.length - 1; k++) { if ((r -= pool[k].w) <= 0) break; }
      pick.push(pool.splice(k, 1)[0]);
    }
    const menN = Math.max(4, Math.round(this.count * 0.25 + 3 + this.diffL * 0.15));
    this.draft = pick.map(c => ({ ...c, n: menN, text: c.desc(menN) }));
    this.state = 'draft';
    this.app.onDraft?.(this);
  }
  takeCard(c) {
    this.cardsTaken.push(c.id);
    if (c.id === 'men') this.setCount(this.count + c.n);
    else this.cardEffect(c.id);
    this.draft = null; this.state = 'play'; sfx.boon();
    this.addFx('levelup', SQUAD_X, this.sy + 4, 1);
  }
  cardEffect(id) {
    const c = { id };
    if (c.id === 'rate') this.rateMul *= 1.25;
    else if (c.id === 'dmg') this.dmgMul *= 1.3;
    else if (c.id === 'shield') this.shield += 12;
    else if (c.id === 'wlv') this.wlv = Math.min(6, this.wlv + 1);
    else if (c.id === 'gate') this.gateBonus += 3;
    else if (c.id === 'pierce') this.pierceBonus++;
    else if (c.id === 'greed') this.coinMul *= 1.5;
  }
  // expeditions: what the squad takes to the next stop, and bringing it back in
  squadState() {
    return { count: this.count, mix: { ...this.mix }, wlv: this.wlv, weapon: this.weapon, shield: Math.round(this.shield), cards: this.cardsTaken.slice() };
  }
  applyCarry(c) {
    this.count = Math.max(1, Math.min(MAX_SQUAD, c.count | 0)); this.mix = { guard: 0, heavy: 0, healer: 0, ...(c.mix || {}) }; this.fitMix();
    if (c.wlv) this.wlv = c.wlv; if (c.weapon) this.weapon = c.weapon; this.shield = c.shield || 0;
    this.cardsTaken = (c.cards || []).slice();
    for (const id of this.cardsTaken) if (id !== 'men' && id !== 'shield' && id !== 'wlv') this.cardEffect(id);   // those three are already in the numbers above
    this.peak = this.count;
  }

  pushFloat(f) {
    if (this.lite && this.floats.length > 10) this.floats.shift();
    const hw = f.text.length * 3 + 10; f.x = Math.max(hw + 2, Math.min(W - hw - 2, f.x)); f.y = Math.max(44, f.y);
    for (let k = 0; k < 6; k++) {
      const hit = this.floats.find(o => Math.abs(o.x - f.x) < (o.text.length + f.text.length) * 3 + 12 && Math.abs(o.y - f.y) < 13);
      if (!hit) break; f.y = hit.y - 14;
    }
    if (f.y < 44) f.y = 44;   // never stack up into the HUD chips
    this.floats.push(f);
  }
  float(x, y, text, color = '#fff') { this.pushFloat({ x, y, text, color, t: 0 }); }
  coinFloat(x, y, text) { this.pushFloat({ x, y, text, color: '#ffd34d', t: 0, coin: true }); }

  // ------- world objects ---------
  updateGates(dt, ds) {
    for (const g of this.gates) {
      if (!g.done) for (let k = 0; k < 2; k++) if (g.sides[k].burn) { g.sides[k].burn = Math.max(0, g.sides[k].burn - dt * 0.5); this.chargeGate(g, k, this.dps * 0.12 * dt); }
      if (this.cursed.trick && !g.done && !g.trickT && g.x - SQUAD_X < 125) {   // Trickster: some gates swap their doors once
        g.trickT = 1; if (Math.random() < 0.4) { g.sides.reverse(); g.flash = [0.3, 0.3]; g.bump = [0.3, 0.3]; g.swapT = 0.8; sfx.flip(); }
      }
      if (g.swapT) g.swapT = Math.max(0, g.swapT - dt);
      g.x -= ds; g.flash[0] = Math.max(0, g.flash[0] - dt); g.flash[1] = Math.max(0, g.flash[1] - dt); g.bump[0] = Math.max(0, g.bump[0] - dt); g.bump[1] = Math.max(0, g.bump[1] - dt);
      if (!g.done && g.x <= SQUAD_X + 4) {
        g.done = true; g.passT = 0;
        const side = this.sy < LANE_MID ? 0 : 1; const gs = g.sides[side]; g.chosen = side;
        const before = this.count; this.run.gates++;
        let op = gs.op, val = gs.val, label = null;
        if (op === '?') {   // mystery door: rolled when you walk through
          const r = Math.random(); if (r < 0.4 && !this.cursed.nox) { op = 'x'; val = 2; label = 'MYSTERY: x2!'; } else if (r < 0.75) { op = '+'; val = 5 + Math.floor(this.diffL / 4); label = `MYSTERY: +${val}`; }
          else { op = 'pct'; val = 30; label = 'MYSTERY: -30%'; }
        }
        if (op === '+') this.setCount(this.count + val + this.gateBonus); else if (op === '-') this.setCount(this.count - val);
        else if (op === 'x') this.setCount(this.count * val, true); else if (op === '/') this.setCount(Math.ceil(this.count / val));
        else if (op === 'pct') this.setCount(this.count - Math.ceil(this.count * val / 100));
        else if (op === 'lv') { this.wlv = Math.min(6, this.wlv + 1); label = `ATTACK LV${this.wlv}!`; }
        else if (op === 'sh') { this.shield = Math.min(60, this.shield + val); label = `+${val} SHIELD`; }
        else if (TROOP_OF_OP[op]) { const t = TROOP_OF_OP[op]; const got = this.addTroops(t, val); label = `+${got} ${TROOPS[t].name[this.faction === 'them' ? 1 : 0]}`; }
        let diff = this.count - before;
        if (diff < 0 && this.hero.trait === 'leech') { const back = Math.floor(-diff / 2); if (back > 0) { this.setCount(this.count + back); label = `-${-diff} (${back} RISE)`; diff = this.count - before; } }
        if (this.hero.trait === 'bless' && (diff > 0 || op === 'lv' || op === 'sh')) this.shield = Math.min(60, this.shield + 3 + this.mastery);
        const good = diff > 0 || (diff === 0 && (op === 'lv' || op === 'sh'));
        if (good) { sfx.gateGood(gs.op === '?' ? '?' : op); this.float(SQUAD_X + 30, this.sy - 40, label || `+${diff}`, FX.good); this.app.vibrate(18); }
        else { sfx.gateBad(); this.float(SQUAD_X + 30, this.sy - 40, label || `${diff}`, FX.bad); this.shake = 3; this.app.vibrate([30, 40, 30]); }
        if (good) this.addFx('star', SQUAD_X, this.sy - 12, 1); else this.addFx('bad', SQUAD_X, this.sy - 10, 0.5);
      }
      if (g.done) g.passT += dt;
    }
    this.gates = this.gates.filter(g => g.x > -30 && !(g.done && g.passT > 0.6));
  }

  updateObjects(dt, ds) {
    for (const o of this.objects) {
      o.x -= ds; o.hit = Math.max(0, o.hit - dt);
      if (!o.dead && o.x <= SQUAD_X + this.rx * 0.5 + 6 && o.x > SQUAD_X - 20) {
        if (Math.abs(o.y - this.sy) < o.w / 2 + this.ry * 0.75) {
          o.dead = true;
          const loss = Math.max(1, Math.ceil(3 + (o.hp / o.maxHp) * (4 + this.diffL * 0.15)));
          this.loseMen(loss, o.x + 20, o.y - 30);
          this.addFx('boom', o.x, o.y + 2, 1); sfx.crate(o.barricade); this.shake = 4;
        }
      }
    }
    this.objects = this.objects.filter(o => !o.dead && o.x > -40);
  }

  updateTraps(dt, ds) {
    for (const t of this.traps) {
      t.x -= ds; t.t += dt;
      const y0 = t.side === 0 ? LANE_T : LANE_MID, y1 = t.side === 0 ? LANE_MID : LANE_B;
      const ry = this.ry * 0.6;
      if (t.x < SQUAD_X + 8 && t.x + t.len > SQUAD_X - 8 && this.sy + ry > y0 && this.sy - ry < y1) {
        t.acc += dt;
        while (t.acc > 0.12) { t.acc -= 0.12; this.loseMen(1 + Math.floor(this.diffL / 30), SQUAD_X + 20, this.sy - 30, true); }
      }
    }
    this.traps = this.traps.filter(t => t.x + t.len > -10);
  }

  // Spite curse: bombs left by fallen foes go off after a short fuse; troops in the blast fall
  updateMines(dt, ds) {
    for (const m of this.mines) {
      m.x -= ds * 0.5; m.t += dt;
      if (m.t >= m.fuse) {
        m.done = true; this.addFx('boom', m.x, m.y + 2, 0.8); sfx.bomb();
        const dx = (m.x - SQUAD_X) / (this.rx + 16), dy = (m.y - this.sy) / (this.ry + 12);
        if (dx * dx + dy * dy < 1 && this.state === 'play') { this.loseMen(1 + Math.floor(this.diffL / 20), m.x + 10, m.y - 30); this.shake = Math.max(this.shake, 3); }
      }
    }
    this.mines = this.mines.filter(m => !m.done && m.x > -20);
  }
  drawMine(ctx, m) {
    const x = Math.round(m.x), y = Math.round(m.y) - 4, warn = m.fuse - m.t < 0.6;
    if (warn) { ctx.strokeStyle = FX.bad; ctx.globalAlpha = 0.5 + 0.4 * Math.sin(m.t * 30); ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x, y + 4, 16, 8, 0, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1; }
    ctx.fillStyle = '#140c08'; ctx.fillRect(x - 4, y - 3, 8, 7); ctx.fillRect(x - 3, y - 4, 6, 9);
    ctx.fillStyle = '#3a3440'; ctx.fillRect(x - 3, y - 3, 6, 7); ctx.fillStyle = '#6a6474'; ctx.fillRect(x - 2, y - 2, 2, 2);
    ctx.fillStyle = '#8a5a34'; ctx.fillRect(x + 1, y - 6, 1, 3);
    ctx.fillStyle = (Math.floor(m.t * (warn ? 16 : 6)) & 1) ? '#ffe070' : FX.bad; ctx.fillRect(x + 1, y - 7, 2, 2);
  }

  // healers bring fallen troops back as basic ones, every 2 seconds
  updateHealers(dt) {
    if (!this.mix.healer || !this.fallen || this.count <= 0) return;
    this.healT += dt; if (this.healT < 2) return; this.healT = 0;
    const n = Math.min(this.fallen, Math.max(1, Math.round(this.mix.healer * healRate(this.troopLv.healer))));
    this.fallen -= n; this.setCount(this.count + n);
    this.float(SQUAD_X + 20, this.sy - 44, `+${n} HEALED`, FX.heal); this.addFx('levelup', SQUAD_X, this.sy + 4, 0.6); sfx.heal();
  }
  loseMen(n, x, y, quiet) {
    if (this.cursed.glass) n *= 2;   // Glass Cannon: every hit costs twice
    if (this.shield > 0) { const s = Math.min(this.shield, n); this.shield -= s; n -= s; sfx.parry(); if (!this.fx.some(f => f.k === 'shield')) this.addFx('shield', SQUAD_X, this.sy + 6, 1); if (n <= 0) return; }
    let blocked = 0; const start = this.count;
    if (this.mix.guard > 0) {   // guards stand in front: each one takes several hits before it falls
      const per = guardHits(this.troopLv.guard); const room = this.mix.guard * per - this.guardWear;
      blocked = Math.min(n, room); n -= blocked; this.guardWear += blocked;
      const down = Math.min(this.mix.guard, Math.floor(this.guardWear / per));
      if (down) { this.guardWear -= down * per; this.mix.guard -= down; this.count -= down; }
      if (!this.mix.guard) this.guardWear = 0;
    }
    if (n > 0) {   // the rest falls on everyone else, in proportion
      const others = this.count - this.mix.guard; const take = Math.min(others, n);
      if (others > 0) for (const t of ['heavy', 'healer']) this.mix[t] = Math.max(0, this.mix[t] - Math.round(take * this.mix[t] / others));
      this.count -= take; this.fitMix();
    }
    const lost = Math.max(0, start - this.count);
    if (this.mix.healer > 0 || this.troopTypes.includes('healer')) this.fallen = Math.min(200, this.fallen + lost);
    if (blocked && !lost && !quiet) this.float(x, y, 'BLOCKED', '#9dd8ff');
    if (lost > 0) {
      sfx.lose();
      for (let i = 0; i < Math.min(lost, 6); i++) {
        const p = this.slots[Math.floor(Math.random() * this.slots.length)] || { x: SQUAD_X, y: this.sy };
        this.addFx('hit', p.x, p.y - 8, 0.5);
      }
      if (!quiet || lost > 1) this.float(x, y, `-${lost}`, FX.bad);
    }
  }

  updateEnemies(dt, ds) {
    const rx = this.rx, ry = this.ry;
    for (const e of this.enemies) {
      e.anim += dt; e.hit = Math.max(0, e.hit - dt);
      if (e.dead) { e.deathT += dt; e.x -= ds; continue; }
      if (e.burn) { e.burn.t -= dt; this.damageEnemy(e, e.burn.dps * dt); if (e.burn.t <= 0) e.burn = null; else if (Math.random() < dt * 3) this.addFx('hit', e.x, e.y - 10 * e.scale, 0.35); if (e.dead) continue; }
      e.x -= ds * 0.5 + e.speed * dt;
      if (e.lunge) {   // charge attack: dash toward the squad, then drift back
        e.lunge.t += dt; const p = e.lunge.t / 0.7;
        e.x = e.lunge.x0 - Math.sin(Math.min(1, p) * Math.PI) * e.lunge.dist; if (p >= 1) e.lunge = null;
      }
      if (e.boss && e.x < W - 30 && !this.slam && this.state === 'play') {
        e.atkT -= dt;
        if (e.atkT <= 0) this.bossAttack(e);
      }
      if (e.x < 260) {
        const pull = Math.min(1, (260 - e.x) / 160) * (e.boss ? 14 : 26);
        e.y += Math.max(-pull, Math.min(pull, (this.sy - e.y) * 1.2)) * dt;
      }
      e.y = Math.max(LANE_T + 2, Math.min(LANE_B, e.y));
      const dx = (e.x - SQUAD_X) / (rx + e.hr), dy = (e.y - this.sy) / (ry + e.hr * 0.8);
      if (dx * dx + dy * dy < 1) {
        if (e.boss) {
          e.trample = (e.trample || 0) + dt;
          const tr = e.mini ? 0.14 : 0.08; while (e.trample > tr) { e.trample -= tr; this.loseMen(1 + Math.floor(this.diffL / 25), e.x + 20, e.y - 40, true); if (this.count <= 0) break; }
          e.x += (ds * 0.5 + e.speed * dt); // holds position while trampling
        } else {
          e.dead = true; e.deathT = 0;
          this.waveAlive.set(e.wave, (this.waveAlive.get(e.wave) || 1) - 1);
          this.loseMen(e.power, e.x + 16, e.y - 24);
          this.addFx('bad', e.x, e.y - 8, 0.5);
        }
      }
      if (e.x < -30 && !e.dead) {
        e.dead = true; e.deathT = 9;
        this.waveAlive.set(e.wave, (this.waveAlive.get(e.wave) || 1) - 1);
      }
    }
    this.enemies = this.enemies.filter(e => !e.dead || e.deathT < 0.6);
  }

  // Big bosses alternate their signature move with the basic slam. All of them telegraph a half of the field.
  bossAttack(e) {
    const side = this.sy < LANE_MID ? 0 : 1;
    const move = e.move && (e.moveN++ % 2 === 0) ? e.move : 'slam';
    let dur = e.mini ? 1.25 : 1.05, label = '!', kind = 'slam';
    if (move === 'double') { label = '!!'; this.slam = { side, t: 0, dur, boss: e, then: 1 - side, label }; }
    else if (move === 'charge') { kind = 'charge'; label = 'CHARGE!'; dur = 1.15; sfx.charge(); this.slam = { side, t: 0, dur, boss: e, kind, label }; e.y = side === 0 ? (LANE_T + LANE_MID) / 2 + 10 : (LANE_MID + LANE_B) / 2 + 6; }
    else if (move === 'teleport') {
      this.addFx('bad', e.x, e.y - 20, 1.2);
      e.x = Math.max(SQUAD_X + 120, e.x - 70); e.y = side === 0 ? (LANE_MID + LANE_B) / 2 + 6 : (LANE_T + LANE_MID) / 2 + 10;
      this.addFx('bad', e.x, e.y - 20, 1.2); sfx.teleport();
      label = 'BLINK!'; this.slam = { side, t: 0, dur: 0.85, boss: e, label };
    } else if (move === 'summon') {
      const n = 4 + Math.min(4, Math.floor(this.diffL / 25)); const group = [];
      for (let i = 0; i < n; i++) group.push({ kind: this.diffL >= 16 ? 'tough' : 'basic', x: LANE_T + 8 + (LANE_B - LANE_T - 14) * (i + 0.5) / n });
      this.spawn({ type: 'enemies', wave: e.wave, group });
      for (const m of this.enemies.slice(-n)) m.x = e.x - 20 - Math.random() * 16;
      this.float(e.x - 10, e.y - 60, 'SUMMONS!', '#ff9a5a'); sfx.summon();
      e.atkT = 3.6 + Math.random(); return;
    } else this.slam = { side, t: 0, dur, boss: e, label };
    e.atkT = (e.mini ? 4.2 : 3.4) + Math.random() * 1.5 + (move === 'double' ? 1 : 0); sfx.gateBad(); this.app.vibrate(10);
    this.showHint('slam');
  }

  updateSlam(dt) {
    const sl = this.slam; if (!sl) return;
    if (sl.boss.dead || this.state !== 'play') { this.slam = null; return; }
    sl.t += dt;
    if (sl.t >= sl.dur) {
      const y0 = sl.side === 0 ? LANE_T : LANE_MID, y1 = sl.side === 0 ? LANE_MID : LANE_B;
      for (let i = 0; i < 6; i++) this.addFx('smite', SQUAD_X - 10 + i * ((sl.boss.x - SQUAD_X) / 6), y0 + 8 + Math.random() * (y1 - y0 - 8), 0.8);
      this.shake = 7; this.run.slams++; const onUs = (this.sy < LANE_MID ? 0 : 1) === sl.side; sfx.slam(onUs);
      if (onUs) {
        const hit = Math.max(3, Math.ceil(this.count * (sl.boss.mini ? 0.12 : 0.2)) + Math.floor(this.diffL / 10));
        this.loseMen(hit, SQUAD_X + 24, this.sy - 40); this.app.vibrate(80);
      } else { this.run.dodges++; this.float(SQUAD_X + 30, this.sy - 40, 'DODGED!', '#9dd8ff'); }
      if (sl.kind === 'charge') sl.boss.lunge = { t: 0, x0: sl.boss.x, dist: Math.max(0, sl.boss.x - SQUAD_X - 50) };
      this.slam = sl.then !== undefined ? { side: sl.then, t: 0, dur: 0.8, boss: sl.boss, label: '!' } : null;
    }
  }

  // one-time first-run hints (stored in settings, so they show once per device)
  showHint(key) {
    const seen = this.app.settings.hints || (this.app.settings.hints = {});
    if (seen[key] || this.hint || this.app.input.bot) return;
    const T = { shoot: 'SHOOT A DOOR TO POWER IT UP', door: 'DRAG UP/DOWN: WALK THROUGH ONE DOOR', crate: 'SHOOT CRATES FOR WEAPONS & TROOPS', slam: 'BOSS SLAM! MOVE OUT OF THE RED ZONE',
      guard: 'GUARD GATE: GUARDS TAKE HITS FOR YOU', heavy: 'HEAVY GATE: THEY HIT 3X HARDER', healer: 'HEALER GATE: THEY REVIVE THE FALLEN' };
    seen[key] = 1; this.app.persistSettings();
    this.hint = { key, text: T[key], t: 0, dur: 3.2 }; sfx.talk(this.app.save && this.app.save.faction === 'them');
  }
  updateHints() {
    if (this.hint || (this.banner && this.banner.t < this.banner.dur)) return;   // one message at a time
    const g = this.gates.find(g => !g.done);
    const tg = g && g.x < W - 30 && g.sides.find(s => TROOP_OF_OP[s.op] && !(this.app.settings.hints || {})[TROOP_OF_OP[s.op]]);
    if (tg) this.showHint(TROOP_OF_OP[tg.op]);
    else if (g && g.x < W - 30) { if (g.x - SQUAD_X > 120) this.showHint('shoot'); else this.showHint('door'); }
    else if (this.objects.some(o => !o.dead && !o.barricade && o.x < W - 30)) this.showHint('crate');
  }

  addFx(k, x, y, scale = 1) {
    if ((k === 'hit' || k === 'puff') && (this.fx.length > (this.lite ? 50 : 140) || (this.lite && Math.random() < 0.5))) return;
    if (this.lite && this.fx.length > 90) return;
    const m = this.A.manifest.fx[k]; if (!m.total) { m.total = m.durs.reduce((a, b) => a + b, 0) / 1000; }
    this.fx.push({ k, x, y, scale, t: 0 });
  }
  fxFrame(m, t) { let ms = t * 1000; for (let i = 0; i < m.n; i++) { ms -= m.durs[i]; if (ms < 0) return i; } return m.n - 1; }
  updateFx(dt) {
    const fx = this.fx, M = this.A.manifest.fx; let n = 0;
    for (let i = 0; i < fx.length; i++) { const f = fx[i]; f.t += dt; if (f.t < M[f.k].total) fx[n++] = f; }
    fx.length = n;
    for (const f of this.floats) { f.t += dt; f.y -= dt * 20; }
    this.floats = this.floats.filter(f => f.t < 1.2);
  }

  levelClear(boss) {
    // clear signal: remaining horde routs, slow-mo, banner, then victory
    for (const o of this.enemies) if (!o.dead && o !== boss) {
      o.dead = true; o.deathT = 0; this.addFx('puff', o.x, o.y + 2, 0.5);
      this.waveAlive.set(o.wave, (this.waveAlive.get(o.wave) || 1) - 1);
    }
    for (const o of this.objects) if (!o.dead) { o.dead = true; this.addFx('boom', o.x, o.y + 2, 0.5); }
    this.traps = []; this.shots = [];
    this.clearT = 1.8; this.slowmo = 0.7; this.wave = 3;
    this.showBanner('LEVEL CLEAR!', `${boss.name} DEFEATED`, 1.8);
    this.app.vibrate([40, 50, 60, 50, 100]);
    this.addFx('levelup', SQUAD_X, this.sy + 4, 1);
  }

  win() {
    if (this.state !== 'play') return;
    this.state = 'won'; this.endTimer = 0; sfx.win();
    const ratio = this.count / Math.max(1, this.peak);
    this.stars = ratio >= 0.5 ? 3 : ratio >= 0.25 ? 2 : 1;
    this.picked = this.coins; this.bonus = this.addCoins(20 + this.level * 4 + this.stars * 5);
    this.app.onLevelEnd(this, true);
  }
  lose() {
    if (this.state !== 'play') return;
    this.state = 'lost'; this.endTimer = 0; sfx.defeat(); this.shake = 6;
    // every wave you cleared still pays out, so a loss always moves you forward
    this.picked = this.coins;
    if (!this.endless && this.wave > 0) this.bonus = this.addCoins(Math.round((12 + this.level * 2.5) * this.wave));
    this.app.onLevelEnd(this, false);
  }

  // simple autopilot for automated balance testing (?bot=1)
  botTarget() {
    const top = (LANE_T + LANE_MID) / 2, bot = (LANE_MID + LANE_B) / 2;
    if (this.slam) return this.slam.side === 0 ? bot : top;
    for (const g of this.gates) {
      if (g.done || g.x > 300) continue;
      const val = gs => ({ '+': gs.val + this.gateBonus, '-': -gs.val, x: this.count * (gs.val - 1), '/': -this.count / 2, pct: -this.count * gs.val / 100,
        lv: 12, sh: gs.val, '?': this.count * 0.2, g: gs.val * 1.6, k: gs.val * 3, h: gs.val * 1.5 })[gs.op];
      return val(g.sides[0]) >= val(g.sides[1]) ? top : bot;
    }
    for (const t of this.traps) if (t.x < SQUAD_X + 140 && t.x + t.len > SQUAD_X - 20) return t.side === 0 ? bot : top;
    const threat = this.objects.find(o => o.x < SQUAD_X + 110 && Math.abs(o.y - this.sy) < 34);
    if (threat) {
      if (threat.barricade) { const gaps = [LANE_T + 14, LANE_MID, LANE_B - 12].filter(y => !this.objects.some(o => o.barricade && Math.abs(o.y - y) < 6 && Math.abs(o.x - threat.x) < 10)); if (gaps.length) return gaps[0]; }
      return threat.y < LANE_MID ? bot : top;
    }
    const target = this.objects.filter(o => !o.barricade && o.x < 330).sort((a, b) => a.x - b.x)[0];
    if (target) return target.y;
    const en = this.enemies.filter(e => !e.dead && e.x < W);
    if (en.length) return en.reduce((s, e) => s + e.y, 0) / en.length;
    return LANE_MID;
  }

  // ------- draw ---------
  draw(ctx) {
    const A = this.A;
    this.drawBackdrop(ctx);
    ctx.save();
    if (this.shake > 0 && !this.calm) ctx.translate(Math.round((Math.random() - 0.5) * this.shake), Math.round((Math.random() - 0.5) * this.shake));
    for (const d of this.decor) if (!d.front) ctx.drawImage(d.img, Math.round(d.x), Math.round(d.y - d.img.height));
    for (const t of this.traps) {
      const tr = A.manifest.traps[t.kind]; const img = A.traps[t.kind];
      const fr = Math.floor(t.t * 12) % tr.n;
      const y0 = t.side === 0 ? LANE_T : LANE_MID;
      for (let y = y0 - 8; y < y0 + (LANE_MID - LANE_T) - 16; y += 22)
        for (let x = t.x; x < t.x + t.len; x += 28) ctx.drawImage(img, fr * tr.fw, 0, tr.fw, tr.fh, Math.round(x), Math.round(y), tr.fw, tr.fh);
    }
    for (const g of this.gates) this.drawGate(ctx, g, 0);
    if (this.slam) this.drawSlam(ctx);
    for (const m of this.mines) this.drawMine(ctx, m);
    // depth-sorted entities
    const list = [];
    for (const o of this.objects) list.push([o.y, 0, o]);
    for (const e of this.enemies) list.push([e.y, 1, e]);
    const n = Math.min(this.count, this.lite ? 45 : MAX_DRAWN);
    this.layoutSquad(n);
    this.slots.forEach((s, i) => list.push([s.y, 2, i]));
    if (this.look.banner !== 'none' && this.count > 0) list.push([this.sy - this.ry * 0.35, 3, null]);   // the squad's banner, carried mid-column
    list.sort((a, b) => a[0] - b[0]);
    const kinds = this.slotKinds(n);
    const skin = skinTint(this.look.skin); const look = { base: [A.manifest.chars[this.hero.sheet], A.sheet(this.hero.sheet, skin), this.hero.atk] };
    for (const t of TROOP_ORDER) if (this.mix[t]) {   // a specialist that shares the hero's look gets a pale tint so you can tell them apart
      const sh = TROOPS[t].sheet[this.faction]; look[t] = [A.manifest.chars[sh], A.sheet(sh, sh === this.hero.sheet && skin !== 'ghost' ? 'ghost' : null), 'atk1']; }
    for (const [, k, o] of list) {
      if (k === 0) this.drawObject(ctx, o);
      else if (k === 1) this.drawEnemy(ctx, o);
      else if (k === 3) drawBanner(ctx, this.look.banner, Math.round(SQUAD_X - this.rx * 0.45), Math.round(this.sy - this.ry * 0.35), this.faction, this.t);
      else { const L = look[kinds[o]] || look.base; this.drawSoldier(ctx, L[0], L[1], o, L[2]); }
    }
    for (const s of this.shots) this.drawShot(ctx, s);
    for (const f of this.fx) {
      const mm = A.manifest.fx[f.k]; const img = A.fx[f.k]; const fr = this.fxFrame(mm, f.t); const k = f.scale;
      ctx.drawImage(img, fr * mm.fw, 0, mm.fw, mm.fh, Math.round(f.x - mm.px * k), Math.round(f.y - mm.py * k), Math.round(mm.fw * k), Math.round(mm.fh * k));
    }
    for (const d of this.decor) if (d.front) ctx.drawImage(d.img, Math.round(d.x), Math.round(d.y - d.img.height));
    // labels go last so arrows and effects never cover them
    for (const o of this.objects) this.drawObjectLabel(ctx, o);
    for (const g of this.gates) this.drawGate(ctx, g, 1);
    this.drawSquadHud(ctx);
    for (const f of this.floats) {
      ctx.globalAlpha = Math.max(0, Math.min(1, 2 - f.t * 1.6));
      const tw = f.text.length * 6 + (f.coin ? 14 : 4);
      ctx.fillStyle = 'rgba(15,10,25,0.55)'; ctx.fillRect(Math.round(f.x - tw / 2 - 2), Math.round(f.y - 3), tw + 4, 13);
      if (f.coin) ctx.drawImage(A.icons.coin, Math.round(f.x - tw / 2), Math.round(f.y - 2), 10, 10);
      drawText(ctx, f.text, f.x + (f.coin ? 6 : 0), f.y, { align: 'center', color: f.color });
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    if (this.flash > 0 && !this.calm) { ctx.fillStyle = `rgba(255,255,230,${this.flash * 0.6})`; ctx.fillRect(0, 0, W, H); }
    this.drawHud(ctx);
    if (this.hint) this.drawHint(ctx);
  }

  drawSlam(ctx) {
    const sl = this.slam; const y0 = sl.side === 0 ? LANE_T - 4 : LANE_MID, y1 = sl.side === 0 ? LANE_MID : LANE_B + 4;
    const x0 = 0, x1 = Math.min(W, Math.round(sl.boss.x)); const p = sl.t / sl.dur;
    // hatched danger zone (pattern + colour, so it reads without colour too); blinks faster as the slam lands
    const on = this.calm || Math.floor(sl.t * (6 + p * 14)) % 2 === 0;
    ctx.fillStyle = `rgba(220,30,40,${on ? 0.4 : 0.22})`; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    ctx.fillStyle = 'rgba(255,220,220,0.35)';
    for (let x = x0 - (y1 - y0); x < x1; x += 10) for (let k = 0; k < y1 - y0; k += 2) { const xx = x + k; if (xx >= x0 && xx < x1) ctx.fillRect(xx, y0 + k, 2, 2); }
    // closing bar shows how long until impact
    ctx.fillStyle = '#2a0a0e'; ctx.fillRect(x0, sl.side === 0 ? y0 : y1 - 3, x1 - x0, 3);
    ctx.fillStyle = '#ff6060'; ctx.fillRect(x0, sl.side === 0 ? y0 : y1 - 3, Math.round((x1 - x0) * p), 3);
    const my = Math.round((y0 + y1) / 2) - 10;
    ctx.fillStyle = '#2a0a0e'; ctx.fillRect(SQUAD_X + 40, my - 2, 20, 22); ctx.fillStyle = '#ffd34d'; ctx.fillRect(SQUAD_X + 41, my - 1, 18, 20);
    const lb = sl.label || '!';
    if (lb.length <= 2) drawText(ctx, lb, SQUAD_X + 50, my + 2, { align: 'center', scale: 2, color: '#2a0a0e', outline: null });
    else { ctx.fillStyle = '#2a0a0e'; ctx.fillRect(SQUAD_X + 40, my - 2, lb.length * 12 + 6, 22); ctx.fillStyle = '#ffd34d'; ctx.fillRect(SQUAD_X + 41, my - 1, lb.length * 12 + 4, 20);
      drawText(ctx, lb, SQUAD_X + 43, my + 2, { scale: 2, color: '#2a0a0e', outline: null }); }
  }
  drawHint(ctx) {
    const HINT_X0 = 104;   // the hero card ends here
    const h = this.hint; const a = Math.min(1, h.t * 4, (h.dur - h.t) * 3);
    ctx.globalAlpha = Math.max(0, a);
    if (this.bigText) {   // large text: two lines at double size
      const lines = h.lines || (h.lines = wrapText(h.text, 22)); const tw = Math.max(...lines.map(l => l.length)) * 12 + 20;
      // above the lanes, clear of the squad's count, and right of the hero card
      const x = Math.round(Math.max(HINT_X0, Math.min(W - tw - 2, (HINT_X0 + W) / 2 - tw / 2))), y = 38, hh = lines.length * 18 + 8;
      hudChip(ctx, x, y, tw, hh);
      lines.forEach((l, k) => drawText(ctx, l, x + tw / 2 + 2, y + 6 + k * 18, { align: 'center', scale: 2, color: INK, outline: null }));
      ctx.fillStyle = PAL.accent; ctx.fillRect(x + 3, y + 3, 2, hh - 6);
    } else {
      const tw = h.text.length * 6 + 16, x = Math.round(Math.max(HINT_X0, (HINT_X0 + W) / 2 - tw / 2)), y = 40;
      hudChip(ctx, x, y, tw, 18);
      drawText(ctx, h.text, x + tw / 2 + 2, y + 6, { align: 'center', color: INK, outline: null });
      ctx.fillStyle = PAL.accent; ctx.fillRect(x + 3, y + 3, 2, 12);
    }
    ctx.globalAlpha = 1;
  }

  drawBackdrop(ctx) {
    const b = this.A.biomeSet(this.faction)[this.biome];
    for (const L of b.layers) {
      const img = L.img; const off = (this.scroll * L.speed) % img.width;
      for (let x = -Math.round(off); x < W; x += img.width) ctx.drawImage(img, x, L.y || 0);
    }
    if (b.ground) {
      const g = groundTexture(this.faction + this.biome, this.biome);
      const off = Math.round(this.scroll) % g.width;
      for (let x = -off; x < W; x += g.width) ctx.drawImage(g, x, LANE_T - 20);
    }
    // subtle darkening of the battlefield band for readability
    ctx.fillStyle = 'rgba(0,0,0,0.08)'; ctx.fillRect(0, LANE_T - 14, W, H);
  }

  // ---- gates: carved stone posts + dithered rune curtain + hanging wooden sign ----
  drawGatePost(ctx, x, foot, crystal, glow) {
    // 8px carved stone post standing on the ground line, rune crystal on top
    const h = 30, top = foot - h;
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x - 6, foot - 1, 13, 3);
    ctx.fillStyle = '#3c3530'; ctx.fillRect(x - 4, top, 9, h);           // outline
    ctx.fillStyle = '#8a8178'; ctx.fillRect(x - 3, top + 1, 7, h - 2);    // stone
    ctx.fillStyle = '#a89e92'; ctx.fillRect(x - 3, top + 1, 2, h - 2);    // lit edge
    ctx.fillStyle = '#625a52'; ctx.fillRect(x + 2, top + 1, 2, h - 2);    // shade
    for (let k = 6; k < h - 4; k += 7) { ctx.fillStyle = '#625a52'; ctx.fillRect(x - 3, top + k, 7, 1); }
    ctx.fillStyle = crystal; ctx.fillRect(x - 1, top + 9, 3, 3);           // carved rune
    ctx.fillStyle = '#3c3530'; ctx.fillRect(x - 5, top - 2, 11, 4);       // cap stone
    ctx.fillStyle = '#9a9086'; ctx.fillRect(x - 4, top - 1, 9, 2);
    // crystal
    ctx.fillStyle = glow; ctx.fillRect(x - 3, top - 10, 7, 9);
    ctx.fillStyle = '#20202a'; ctx.fillRect(x - 1, top - 9, 3, 1); ctx.fillRect(x - 2, top - 8, 5, 5); ctx.fillRect(x - 1, top - 3, 3, 1);
    ctx.fillStyle = crystal; ctx.fillRect(x - 1, top - 8, 3, 5); ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 1, top - 8, 1, 2);
  }
  drawGate(ctx, g, pass) {
    // pass 0: posts + curtains (behind units); pass 1: signs (on top)
    const x = Math.round(g.x);
    const COL = FX.cb ? GATE_COL_CB : GATE_COL;
    // Riddles curse: the signs show only '?' until the squad is close enough to still switch doors
    const hidden = this.cursed.riddle && !g.done && g.x - SQUAD_X > 115;
    const pal = gs => hidden || gs.op === '?' ? COL.odd : Game.goodOp(gs.op) ? COL.good : COL.bad;
    const posts = [LANE_T - 6, LANE_MID, LANE_B + 3];
    if (pass === 0) {
      const lc = (i) => pal(g.sides[i]);
      this.drawGatePost(ctx, x + 1, posts[0], lc(0).crystal, lc(0).glow);
      const mid = Math.floor(this.t * 4) % 2 ? lc(0) : lc(1);
      this.drawGatePost(ctx, x + 1, posts[1], mid.crystal, mid.glow);
      this.drawGatePost(ctx, x + 1, posts[2], lc(1).crystal, lc(1).glow);
    }
    for (let i = 0; i < 2; i++) {
      const gs = g.sides[i]; const good = !hidden && Game.goodOp(gs.op); const C = pal(gs); const odd = hidden || gs.op === '?';
      const yA = posts[i], yB = posts[i + 1];
      const committed = !g.done && g.lock !== undefined && (this.sy < LANE_MID ? 0 : 1) !== i;
      const rejected = (g.done && g.chosen !== i) || committed;
      let alpha = 1; if (g.done) alpha = g.chosen === i ? Math.max(0, 1 - g.passT * 2) : 0.6;
      if (pass === 0) {
        // curtain: a standing sheet of runes between the two posts (rises ~26px above the ground line)
        const top = yA - 26, bot = yB - 2, cw = 16, x0 = x - 7;
        ctx.globalAlpha = rejected ? 0.3 * alpha : alpha;
        const ph = Math.floor(this.t * 12) % 138;   // the pattern repeats every 138 steps (lcm of 2, 6, 23)
        ctx.drawImage(curtainFrame(good ? 'g' : odd ? 'o' : 'b', C, top, bot, cw, ph, g.flash[i] > 0), x0, top);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(x0 - 1, bot, cw + 2, 2);
        ctx.globalAlpha = 1;
      } else {
        // hanging wooden sign with the value, roped to the curtain top
        const label = hidden ? '?' : { '/': `/${gs.val}`, '+': `+${gs.val + this.gateBonus}`, pct: `-${gs.val}%`, lv: '+1', sh: `+${gs.val}`, '?': '?', g: `+${gs.val}`, k: `+${gs.val}`, h: `+${gs.val}` }[gs.op] || `${gs.op}${gs.val}`;
        const icon = hidden ? null : gs.op === 'lv' ? this.A.icons.star : gs.op === 'sh' ? this.A.icons.u_shield : TROOP_OF_OP[gs.op] ? this.portrait(TROOPS[TROOP_OF_OP[gs.op]].sheet[this.faction]) : null;
        const tw = label.length * 12 + (icon ? 16 : 0); const bw = tw + 20, bh = 20;
        const cy = Math.round((yA + yB) / 2) - 18 - (g.bump[i] > 0.1 ? 2 : g.bump[i] > 0 ? 1 : 0); const bx = x + 1 - (bw >> 1);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#4a3020'; ctx.fillRect(bx + 3, cy - 6, 1, 6); ctx.fillRect(bx + bw - 4, cy - 6, 1, 6);   // ropes
        ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(bx + 2, cy + 2, bw, bh);
        ctx.fillStyle = '#2a1a10'; ctx.fillRect(bx - 1, cy - 1, bw + 2, bh + 2);                                  // outline
        ctx.fillStyle = '#8a5a34'; ctx.fillRect(bx, cy, bw, bh);                                                  // planks
        ctx.fillStyle = '#a8703f'; ctx.fillRect(bx, cy, bw, 1); ctx.fillRect(bx, cy + 10, bw, 1);
        ctx.fillStyle = '#6a4226'; ctx.fillRect(bx, cy + 9, bw, 1); ctx.fillRect(bx, cy + bh - 1, bw, 1);
        ctx.fillStyle = C.board; ctx.fillRect(bx + 2, cy + 2, bw - 4, bh - 4);                                  // painted face
        ctx.fillStyle = '#c9b08a'; ctx.fillRect(bx + 1, cy + 1, 1, 1); ctx.fillRect(bx + bw - 2, cy + 1, 1, 1);  // nails
        ctx.fillRect(bx + 1, cy + bh - 2, 1, 1); ctx.fillRect(bx + bw - 2, cy + bh - 2, 1, 1);
        drawText(ctx, label, x + 7 + (icon ? 8 : 0), cy + 3, { align: 'center', scale: 2, color: C.text, outline: '#140c08' });
        if (icon) {
          if (TROOP_OF_OP[gs.op]) { ctx.fillStyle = '#d8ccb0'; ctx.fillRect(bx + 12, cy + 2, 16, 16); ctx.fillStyle = '#2a1c12'; ctx.fillRect(bx + 12, cy + 17, 16, 1); }   // a light backing so dark troops read on the sign
          ctx.drawImage(icon, bx + 12, cy + 2, 16, 16);
        }
        // shape badge (colour-independent): up-arrow = good, down-arrow = bad, ? = mystery
        const gx = bx + 3, gy = cy + 6;
        const glyph = odd ? GLYPH_ODD : good ? GLYPH_UP : GLYPH_DOWN;
        for (let r = 0; r < 7; r++) for (let k = 0; k < 7; k++) if (glyph[r][k] === '#') { ctx.fillStyle = '#140c08'; ctx.fillRect(gx + k + 1, gy + r + 1, 1, 1); }
        ctx.fillStyle = C.text;
        for (let r = 0; r < 7; r++) for (let k = 0; k < 7; k++) if (glyph[r][k] === '#') ctx.fillRect(gx + k, gy + r, 1, 1);
        if (!g.done && !hidden && Game.chargeable(gs)) {
          // charge bar: fills as shots hit this door; when full the door improves
          const p = Math.min(1, gs.acc / this.gateStep(g, gs)); const pw = bw - 2;
          ctx.fillStyle = '#140c08'; ctx.fillRect(bx + 1, cy + bh + 1, pw, 3);
          ctx.fillStyle = '#e8c85a'; ctx.fillRect(bx + 1, cy + bh + 2, Math.round((pw) * p), 1);
        }
        if (g.swapT) drawText(ctx, 'SWAP!', x + 1, cy - 14, { align: 'center', color: '#ffe070' });
        if (rejected) {
          ctx.fillStyle = 'rgba(30,15,10,0.8)';
          for (let k = -7; k <= 7; k++) { ctx.fillRect(x + 1 + k, cy + 10 + k * 0.6, 2, 2); ctx.fillRect(x + 1 + k, cy + 10 - k * 0.6, 2, 2); }
        }
        ctx.globalAlpha = 1;
      }
    }
  }

  drawObject(ctx, o) {
    const img = this.A.props[o.img]; const x = Math.round(o.x - img.width / 2), y = Math.round(o.y - img.height);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x + 2, Math.round(o.y) - 3, img.width - 4, 4);
    ctx.drawImage(img, x, y);
    if (o.hit > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5; ctx.drawImage(img, x, y); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
  }
  drawObjectLabel(ctx, o) {
    const img = this.A.props[o.img]; const top = o.barricade ? Math.round(o.y - img.height / 2) + 6 : Math.round(o.y - img.height) - 4;
    const it = o.item; let icon = null;
    if (it.kind === 'weapon') icon = this.A.icons[WEAPONS[it.id].icon];
    else if (it.kind === 'upgrade') icon = this.A.icons[UPGRADES[it.id].icon];
    else if (it.kind === 'men') icon = this.A.icons.u_men;
    const hp = String(Math.ceil(o.hp)); const extra = it.kind === 'men' ? `+${it.val}` : '';
    const w = Math.max(hp.length * 6 + 4, icon ? 18 : 0, extra.length * 6 + 4);
    const x = Math.round(o.x);
    let y = top - 9;
    ctx.fillStyle = o.barricade ? 'rgba(70,25,10,0.8)' : 'rgba(15,10,25,0.75)'; ctx.fillRect(x - (w >> 1) - 1, y - 2, w + 2, 11);
    drawText(ctx, hp, x, y, { align: 'center', color: o.barricade ? '#ffc890' : '#fff', outline: null });
    if (icon) { y -= 19; ctx.fillStyle = 'rgba(15,10,25,0.75)'; ctx.fillRect(x - 10, y - 1, 20, 19); ctx.drawImage(icon, x - 8, y + 1, 16, 16); }
    if (extra) { y -= 11; ctx.fillStyle = 'rgba(15,60,15,0.8)'; ctx.fillRect(x - (w >> 1) - 1, y - 2, w + 2, 11); drawText(ctx, extra, x, y, { align: 'center', color: '#9dff8a', outline: null }); }
  }

  drawEnemy(ctx, e) {
    const m = this.A.manifest.chars[e.sheet];
    const img = this.A.sheet(e.sheet, e.tint);
    let anim = 'walk', fr;
    if (e.dead) { anim = 'death'; fr = Math.min(m.anims.death.n - 1, Math.floor(e.deathT * 10)); }
    else fr = Math.floor(e.anim * 10) % m.anims.walk.n;
    const a = m.anims[anim]; const s = e.scale;
    const dw = Math.round(m.fw * s), dh = Math.round(m.fh * s);
    // sprites face right; enemies walk left -> mirror around their anchor
    const x = Math.round(e.x + m.ax * s), y = Math.round(e.y - m.ay * s);
    ctx.save(); ctx.translate(x, y); ctx.scale(-1, 1);
    if (e.dead) ctx.globalAlpha = Math.max(0, 1 - e.deathT * 1.6);
    ctx.drawImage(img, fr * m.fw, a.row * m.fh, m.fw, m.fh, 0, 0, dw, dh);
    if (e.hit > 0 && !e.dead) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.7; ctx.drawImage(img, fr * m.fw, a.row * m.fh, m.fw, m.fh, 0, 0, dw, dh); }
    ctx.restore();
    if (!e.dead && !e.boss && e.hp < e.maxHp && e.maxHp > E(this.diffL) * 1.5) {
      const bx = Math.round(e.x - 7), by = Math.round(e.y - 22 * s);
      ctx.fillStyle = '#000a'; ctx.fillRect(bx, by, 14, 2);
      ctx.fillStyle = '#e33'; ctx.fillRect(bx, by, Math.round(14 * e.hp / e.maxHp), 2);
    }
  }

  layoutSquad(n) {
    const pts = this.formation(n);
    while (this.slots.length < n) this.slots.push({ x: SQUAD_X - 20, y: this.sy, seed: Math.random() * 10 });
    this.slots.length = n;
    for (let i = 0; i < n; i++) {
      const s = this.slots[i];
      let ox = pts[i][0], oy = pts[i][1];
      if (this.squeeze > 0) { const maxY = (LANE_MID - LANE_T) / 2 - 6; const k = Math.min(1, maxY / Math.max(1, this.ry)); oy *= 1 - this.squeeze * (1 - k); ox *= 1 + this.squeeze * (1 - k) * 0.6; }
      const tx = SQUAD_X + ox, ty = this.sy + oy;
      s.x += (tx - s.x) * 0.3; s.y += (ty - s.y) * 0.3;
    }
  }

  // which troop type each drawn slot shows: guards in the front ranks, heavies behind them, healers at the back
  slotKinds(n) {
    const sp = this.mix.guard + this.mix.heavy + this.mix.healer; const out = this.kindBuf || (this.kindBuf = []); out.length = n;
    for (let i = 0; i < n; i++) out[i] = 'base';
    if (!sp || !this.count) return out;
    const ord = this.slotOrder(n); const want = {}; let used = 0;
    for (const t of TROOP_ORDER) { want[t] = this.mix[t] ? Math.max(1, Math.round(n * this.mix[t] / this.count)) : 0; used += want[t]; }
    while (used > n) for (const t of TROOP_ORDER) if (used > n && want[t] > 1) { want[t]--; used--; }
    let a = 0, b = n - 1;
    for (let k = 0; k < want.guard && a <= b; k++) out[ord[a++]] = 'guard';
    for (let k = 0; k < want.heavy && a <= b; k++) out[ord[a++]] = 'heavy';
    for (let k = 0; k < want.healer && a <= b; k++) out[ord[b--]] = 'healer';
    return out;
  }
  slotOrder(n) {   // slot indices from the front of the formation to the back (cached per size)
    this.ordCache = this.ordCache || {}; if (this.ordCache[n]) return this.ordCache[n];
    const pts = this.formation(n); const ord = pts.map((p, i) => i).sort((a, b) => pts[b][0] - pts[a][0]);
    return (this.ordCache[n] = ord);
  }
  drawSoldier(ctx, m, img, i, atk = this.hero.atk) {
    const s = this.slots[i];
    const a = this.state !== 'play' ? m.anims.idle : (m.anims[atk] || m.anims.idle);
    const fr = Math.floor(this.t * (this.state === 'play' ? 12 : 6) + s.seed * 3) % a.n;
    ctx.drawImage(img, fr * m.fw, a.row * m.fh, m.fw, m.fh, Math.round(s.x - m.ax), Math.round(s.y - m.ay), m.fw, m.fh);
  }

  drawSquadHud(ctx) {
    if (this.shield > 0) {
      ctx.strokeStyle = `rgba(140,220,255,${0.45 + 0.2 * Math.sin(this.t * 8)})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(SQUAD_X, Math.round(this.sy - 8), this.rx + 10, this.ry + 14, 0, 0, Math.PI * 2); ctx.stroke();
    }
    const label = String(Math.round(this.shown));
    const bx = SQUAD_X, by = Math.max(42, Math.round(this.sy - this.ry - 42)) - (this.countBump > 0.08 ? 1 : 0);
    const w = label.length * 12 + 8;
    ctx.fillStyle = '#1c3d7a'; ctx.fillRect(bx - w / 2, by - 2, w, 18);
    ctx.fillStyle = this.countBump > 0 ? '#7ab0ff' : this.countBump < 0 ? (FX.cb ? '#d0802a' : '#c84a5a') : '#4b8cff'; ctx.fillRect(bx - w / 2 + 1, by - 1, w - 2, 16);
    ctx.fillStyle = '#1c3d7a'; ctx.fillRect(bx - 2, by + 16, 4, 3);
    drawText(ctx, label, bx, by + 1, { align: 'center', scale: 2, outline: '#0b2050' });
    // specialists: a small portrait and number for each type in the squad
    const sp = TROOP_ORDER.filter(t => this.mix[t] > 0);
    if (sp.length) {
      const cw = sp.map(t => 14 + String(this.mix[t]).length * 6); const tot = cw.reduce((a, b) => a + b, 0) + (sp.length - 1) * 2;
      let cx = Math.round(bx - tot / 2); const cy = by - 14;
      sp.forEach((t, i) => {
        ctx.fillStyle = 'rgba(15,10,25,0.7)'; ctx.fillRect(cx, cy, cw[i], 12);
        ctx.fillStyle = '#d8ccb0'; ctx.fillRect(cx + 1, cy + 1, 11, 10);
        ctx.drawImage(this.portrait(TROOPS[t].sheet[this.faction]), cx + 1, cy, 12, 12);
        drawText(ctx, String(this.mix[t]), cx + 13, cy + 3, { color: t === 'guard' ? '#9dd8ff' : t === 'heavy' ? '#ffd34d' : '#9dffb0', outline: null });
        cx += cw[i] + 2;
      });
    }
  }
  // 16x16 head-and-shoulders crop of a character's first idle frame (for gate signs and the HUD)
  portrait(sheet) {
    this.portraits = this.portraits || {}; if (this.portraits[sheet]) return this.portraits[sheet];
    const m = this.A.manifest.chars[sheet]; const c = document.createElement('canvas'); c.width = 16; c.height = 16;
    const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    g.drawImage(this.A.chars[sheet], Math.round(m.ax - 8), m.anims.idle.row * m.fh + Math.round(m.ay - 19), 16, 16, 0, 0, 16, 16);
    return (this.portraits[sheet] = c);
  }

  drawShot(ctx, s) {
    const x = Math.round(s.x), y = Math.round(s.y - 10);
    if (s.kind === 'arrow' || s.kind === 'bone') {
      const img = s.kind === 'bone' ? this.A.arrows.arrow3 : this.A.arrows.arrow1;
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(s.vy, s.vx)); ctx.drawImage(img, -img.width / 2, -img.height / 2); ctx.restore();
    } else if (s.kind === 'lance' || s.kind === 'spear') {
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(s.vy, s.vx));
      if (s.kind === 'lance') { ctx.fillStyle = 'rgba(140,210,255,0.45)'; ctx.fillRect(-14, -2, 18, 4); }
      ctx.fillStyle = s.kind === 'lance' ? '#e8e0cc' : '#7a5230'; ctx.fillRect(-12, -1, 14, 2);
      ctx.fillStyle = '#c9ced6'; ctx.fillRect(2, -2, 3, 4); ctx.fillRect(5, -1, 2, 2);
      ctx.restore();
    } else if (s.kind === 'wave') {
      ctx.fillStyle = 'rgba(200,230,255,0.35)'; ctx.fillRect(x - 7, y - 7, 6, 14);
      ctx.fillStyle = '#e8f6ff'; for (let k = -6; k <= 6; k++) ctx.fillRect(x + Math.round(3 - (k * k) / 12), y + k, 2, 1);
    } else if (s.kind === 'holy') {
      ctx.fillStyle = 'rgba(255,240,150,0.45)'; ctx.fillRect(x - 4, y - 4, 8, 8);
      ctx.fillStyle = '#fff2a8'; ctx.fillRect(x - 2, y - 2, 4, 4); ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 1, y - 3, 2, 6); ctx.fillRect(x - 3, y - 1, 6, 2);
    } else if (s.kind === 'dark') {
      ctx.fillStyle = 'rgba(90,220,120,0.35)'; ctx.fillRect(x - 6, y - 3, 7, 6);
      ctx.fillStyle = '#5a2a7a'; ctx.fillRect(x - 3, y - 3, 6, 6); ctx.fillStyle = '#7dff9a'; ctx.fillRect(x - 1, y - 1, 3, 2);
    } else if (s.kind === 'fork') {
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(s.vy, s.vx));
      ctx.fillStyle = '#7a5230'; ctx.fillRect(-9, -1, 12, 2); ctx.fillStyle = '#c9ced6'; ctx.fillRect(3, -3, 1, 6); ctx.fillRect(3, -3, 5, 1); ctx.fillRect(3, 0, 5, 1); ctx.fillRect(3, 2, 5, 1);
      ctx.restore();
    } else if (s.kind === 'hammer' || s.kind === 'axe') {
      ctx.save(); ctx.translate(x, y); ctx.rotate(s.life * 14);
      ctx.fillStyle = '#6a4424'; ctx.fillRect(-1, -5, 2, 10);
      if (s.kind === 'hammer') { ctx.fillStyle = '#8a8f99'; ctx.fillRect(-4, -6, 8, 4); ctx.fillStyle = '#c9ced6'; ctx.fillRect(-4, -6, 8, 1); }
      else { ctx.fillStyle = '#c9ced6'; ctx.fillRect(1, -6, 4, 5); ctx.fillStyle = '#8a8f99'; ctx.fillRect(4, -6, 1, 5); }
      ctx.restore();
    } else if (s.kind === 'fireball') {
      ctx.fillStyle = 'rgba(255,90,20,0.45)'; ctx.fillRect(x - 6, y - 3, 6, 6);
      ctx.fillStyle = 'rgba(255,140,30,0.7)'; ctx.fillRect(x - 3, y - 3, 6, 6);
      ctx.fillStyle = '#ffd36a'; ctx.fillRect(x - 1, y - 2, 4, 4); ctx.fillStyle = '#fff6c8'; ctx.fillRect(x, y - 1, 2, 2);
    } else if (s.kind === 'blood') {
      ctx.fillStyle = 'rgba(120,10,30,0.5)'; ctx.fillRect(x - 5, y - 2, 5, 4);
      ctx.fillStyle = '#b0182e'; ctx.fillRect(x - 2, y - 3, 5, 6); ctx.fillStyle = '#ff5a6e'; ctx.fillRect(x, y - 2, 2, 2);
    } else if (s.kind === 'fire') {
      ctx.fillStyle = 'rgba(255,120,20,0.5)'; ctx.fillRect(x - 4, y - 3, 7, 6);
      ctx.fillStyle = '#ffb23e'; ctx.fillRect(x - 2, y - 2, 4, 4); ctx.fillStyle = '#fff3b0'; ctx.fillRect(x - 1, y - 1, 2, 2);
    } else if (s.kind === 'storm') {
      ctx.fillStyle = 'rgba(200,170,255,0.55)'; ctx.fillRect(x - 2, y - 2, 5, 5);
      ctx.fillStyle = '#fffbe0'; ctx.fillRect(x - 1, y - 1, 3, 3);
    }
  }

  drawProgress(ctx) {
    if (!this.endD) {
      this.endD = this.events[this.events.length - 1].d;
      this.waveDs = this.events.filter(e => e.type === 'waveStart').map(e => e.d);
      this.bossD = (this.events.find(e => e.type === 'boss') || { d: this.endD }).d;
    }
    const x0 = W / 2 - 50, bw = 100, y = 4;
    const p = Math.min(1, this.scroll / this.bossD);
    ctx.fillStyle = PAL.hudEdge; ctx.fillRect(x0 - 1, y - 1, bw + 2, 7); ctx.fillStyle = PAL.off; ctx.fillRect(x0, y, bw, 5);
    ctx.fillStyle = '#d99a20'; ctx.fillRect(x0, y, Math.round(bw * p), 5);
    this.waveDs.forEach((d, i) => {
      const mx = Math.round(x0 + bw * Math.min(1, d / this.bossD));
      ctx.fillStyle = i < this.wave ? PAL.good : INK; ctx.fillRect(mx - 1, y - 2, 2, 9);
    });
    // boss marker: little red skull-ish crest
    const bx = x0 + bw + 4; const sk = ['.###.', '#####', '#.#.#', '#####', '.#.#.'];
    sk.forEach((row, r) => [...row].forEach((c, k) => { if (c === '#') { ctx.fillStyle = this.wave >= 3 ? PAL.good : PAL.accent; ctx.fillRect(bx + k, y - 1 + r, 1, 1); } }));
  }

  drawHud(ctx) {
    const A = this.A;
    // paper strip HUD (matches menus)
    ctx.fillStyle = PAL.hudEdge; ctx.fillRect(0, 0, W, 14); ctx.fillStyle = PAL.hud; ctx.fillRect(0, 0, W, 13);
    drawText(ctx, this.endless ? `ENDLESS  WAVE ${this.endlessWave + 1}` : this.rush ? `BOSS RUSH  ${Math.min(RUSH.stages, (this.rushStage || 0) + 1)}/${RUSH.stages}` : this.exp ? `EXPEDITION  STOP ${this.exp.col + 1}` : `${this.ng ? `NG+${this.ng}  ` : ''}LEVEL ${this.level}`, 4, 3, { color: INK, outline: null });
    if (!this.endless) this.drawProgress(ctx);
    const cb = this.coinBump ? 1 : 0;
    ctx.drawImage(A.icons.coin, W - 82, 1 - cb, 11, 11);
    drawText(ctx, this.app.save.coins + (this.banked ? 0 : this.coinShown), W - 68, 3 - cb, { color: PAL.gold, outline: null });
    ctx.fillStyle = PAL.tagFill; ctx.fillRect(W - 18, 1, 17, 11); ctx.fillStyle = PAL.tagText; ctx.fillRect(W - 13, 3, 2, 7); ctx.fillRect(W - 8, 3, 2, 7);
    const boss = this.enemies.find(e => e.boss && !e.dead);
    if (boss) {
      const bw = 170, bx = Math.round(W / 2 - bw / 2) + 20;
      hudChip(ctx, bx - 2, 16, bw + 4, 21);
      drawText(ctx, (boss.mini ? 'MINI-BOSS: ' : 'BOSS: ') + boss.name, bx + 2, 19, { color: PAL.accent, outline: null });
      ctx.fillStyle = '#3a0d14'; ctx.fillRect(bx + 2, 28, bw - 4, 5);
      ctx.fillStyle = '#e0334a'; ctx.fillRect(bx + 2, 28, Math.max(0, Math.round((bw - 4) * boss.hp / boss.maxHp)), 5);
      ctx.fillStyle = '#ff8a9a'; ctx.fillRect(bx + 2, 28, Math.max(0, Math.round((bw - 4) * boss.hp / boss.maxHp)), 1);
    }
    const w = WEAPONS[this.weapon];
    const l2 = `${w.name} LV${this.wlv}`; const cw = Math.max(this.hero.name.length, l2.length) * 6 + 28;
    hudChip(ctx, 2, 16, cw, 21);
    ctx.drawImage(A.icons[w.icon], 4, 18, 17, 17);
    drawText(ctx, this.hero.name, 24, 19, { color: INK, outline: null });
    drawText(ctx, l2, 24, 28, { color: PAL.soft, outline: null });
    if (this.shield > 0) { const sw = String(this.shield).length * 6 + 22; hudChip(ctx, 2, 39, sw, 12); ctx.drawImage(A.icons.u_shield, 3, 40, 10, 10); drawText(ctx, this.shield, 16, 42, { color: INK, outline: null }); }
    if (this.banner) {
      const b = this.banner; const p = b.t / b.dur;
      ctx.globalAlpha = Math.max(0, p < 0.15 ? p / 0.15 : p > 0.8 ? (1 - p) / 0.2 : 1);
      const cx = W / 2 + 24;
      const big = this.bigText && b.sub && b.sub.length * 12 + 24 < W;
      if (b.sub && big) { const sw = b.sub.length * 12 + 16; hudChip(ctx, Math.round(cx - sw / 2), 64, sw, 22); drawText(ctx, b.sub, cx, 68, { align: 'center', scale: 2, color: INK, outline: null }); }
      else if (b.sub) { const sw = b.sub.length * 6 + 16; hudChip(ctx, Math.round(cx - sw / 2), 64, sw, 16); drawText(ctx, b.sub, cx, 69, { align: 'center', color: INK, outline: null }); }
      ribbon(ctx, b.text, cx, 44, 2);
      ctx.globalAlpha = 1;
    }
    this.drawCoinFly(ctx);
  }
}
