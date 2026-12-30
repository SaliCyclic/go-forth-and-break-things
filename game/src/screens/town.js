// Camp town (MIT): every camp upgrade is a building that grows as you level it. Methods mixed into App (see main.js).
// Tap a building to see what it does and upgrade it. Specialist buildings (armory, stables, chapel) open as you
// progress and add guards, heavies and healers to every squad.

import { DW, MAX_LEVEL, dailyInfo, CAMP, campCost, TROOPS, guardHits, heavyPower, healRate } from '../data.js';
import { townBuilding, campFlame, TOWN_STREET } from '../camp.js';
import { drawText } from '../font.js';
import { sfx } from '../audio.js';
import { INK, PAL, panel, hudChip, shortNum, Button, INK_SOFT, smallTile } from '../ui.js';

// where each building stands: a back row along the hills and a front row along the street
const BACK = 162, FRONT = 214;
export const TOWN_PLOTS = {
  men: [34, BACK], dmg: [94, BACK], rate: [154, BACK], gate: [214, BACK], siege: [274, BACK], shield: [338, BACK],
  quart: [64, FRONT], loot: [126, FRONT], guard: [190, FRONT], heavy: [254, FRONT], healer: [320, FRONT],
};
const VILLAGERS = { us: ['v_villagerwoman', 'v_peasant', 'v_villagerman', 'v_oldman', 'v_worker', 'v_noblewoman', 'v_nobleman', 'v_oldwoman', 'v_princess'],
  them: ['orc', 'skeleton', 'demon', 'armored_orc', 'skeleton_archer', 'orc', 'armored_skeleton', 'skeleton', 'elite_orc'] };

export const TownScreen = {
  buildingTier(k) { const lv = this.save.camp[k], max = CAMP[k].max; return lv <= 0 ? 0 : Math.min(4, Math.ceil(lv * 4 / max)); },
  buildingLocked(k) { return !!CAMP[k].req && this.save.unlocked < CAMP[k].req; },
  townLevel() { return Object.keys(CAMP).reduce((a, k) => a + (this.save.camp[k] || 0), 0); },
  // what a building gives right now, in words
  buildingNow(k) {
    const lv = this.save.camp[k], them = this.fi;
    switch (k) {
      case 'men': return `+${lv * 3} TROOPS`;
      case 'dmg': return `+${Math.round((Math.pow(1.13, lv) - 1) * 100)}% DAMAGE`;
      case 'rate': return `+${Math.round((Math.pow(1.06, lv) - 1) * 100)}% ATTACK SPEED`;
      case 'gate': return `+${lv} ON EVERY + GATE`;
      case 'siege': return `+${lv * 25}% DAMAGE TO CRATES`;
      case 'shield': return `${lv * 3} SHIELD AT THE START`;
      case 'quart': return `START AT ATTACK LEVEL ${1 + lv}`;
      case 'loot': return `+${lv * 10}% COINS`;
      case 'guard': return lv ? `${lv} ${TROOPS.guard.name[them]}, ${guardHits(lv)} HITS EACH` : 'NOT BUILT YET';
      case 'heavy': return lv ? `${lv} ${TROOPS.heavy.name[them]}, ${heavyPower(lv)}X DAMAGE` : 'NOT BUILT YET';
      case 'healer': return lv ? `${lv} ${TROOPS.healer.name[them]}, REVIVE ${Math.round(healRate(lv) * 100)}%` : 'NOT BUILT YET';
    }
    return '';
  },

  buildCamp() {
    const b = [];
    // buildings first, so the menu and the panel take taps where they overlap
    for (const [k, [x, base]] of Object.entries(TOWN_PLOTS))
      b.push(new Button(x - 26, base - 44, 52, 46, '', () => { this.campSel = this.campSel === k ? null : k; sfx.nav(); this.go('camp'); }, { hidden: true }));
    const next = Math.min(this.save.unlocked, MAX_LEVEL);
    b.push(new Button(4, 4, 150, 22, `MARCH! LV ${next}`, () => this.startGame({ level: next }), { style: 'go' }));
    b.push(new Button(4, 28, 74, 22, 'MAP', () => this.go('map')));
    b.push(new Button(80, 28, 74, 22, 'MODES', () => this.go('modes')));
    b.push(new Button(4, 52, 150, 22, 'CHAMPIONS', () => this.go('heroes'), { icon: this.assets.icons.u_men }));
    const dly = dailyInfo(); const doneToday = this.save.daily && this.save.daily.won === dly.key;
    b.push(new Button(4, 76, 74, 22, doneToday ? 'DAILY OK' : 'DAILY', () => this.startGame({ daily: true })));
    b.push(new Button(80, 76, 74, 22, 'RECORDS', () => { this.recHero = null; this.go('records'); }));
    b.push(new Button(80, 100, 74, 18, 'CURSES', () => this.openAltar('camp'), { kind: 'tile', fill: Object.keys(this.save.curses || {}).length ? PAL.boss : PAL.fill, edgeC: Object.keys(this.save.curses || {}).length ? PAL.bossEdge : PAL.edge }));
    b.push(new Button(4, 100, 74, 18, '< SAVES', () => { this.save = null; this.slot = 0; this.go('slots'); }));
    // the upgrade button for the selected building
    const k = this.campSel;
    if (k && CAMP[k]) {
      const def = CAMP[k], lv = this.save.camp[k], cost = campCost(k, lv), max = lv >= def.max, locked = this.buildingLocked(k);
      if (!max && !locked) b.push(new Button(166, 84, 140, 22, `${lv ? 'UPGRADE' : 'BUILD'}  ${shortNum(cost)}`, () => {
        if (this.save.coins < cost) { sfx.gateBad(); return; }
        this.save.coins -= cost; this.save.camp[k]++; this.checkAch(); this.persist(); sfx.build();
        this.campFlash = { k, t: this.t, tierUp: this.buildingTier(k) !== this.campFlashTier };
        if (!this.settings.hints.camp) { this.settings.hints.camp = 1; this.persistSettings(); }
        this.go('camp');
      }, { style: this.save.coins >= cost ? 'go' : 'plain', disabled: this.save.coins < cost, icon: this.assets.icons.coin }));
      b.push(new Button(310, 84, 64, 22, 'CLOSE', () => { this.campSel = null; this.go('camp'); }));
      this.campFlashTier = this.buildingTier(k);
    }
    // first visit with coins to spend: point at the cheapest building you can afford (once per device)
    this.campTip = null;
    if (!this.settings.hints.camp && !this.input.bot && !k) {
      const best = this.cheapestUpgrade(true);
      if (best) { const [x, base] = TOWN_PLOTS[best.k]; this.campTip = { x, base }; }
    }
    this.buttons = b;
  },

  // cheapest building that can be upgraded now (affordable only, if asked)
  cheapestUpgrade(affordable) {
    let best = null;
    for (const [k, def] of Object.entries(CAMP)) {
      if (this.save.camp[k] >= def.max || this.buildingLocked(k)) continue;
      const c = campCost(k, this.save.camp[k]); if (affordable && c > this.save.coins) continue;
      if (!best || c < best.cost) best = { k, name: def.name[this.fi], cost: c };
    }
    return best;
  },

  drawCampTip(ctx) {
    const { x, base } = this.campTip; const bob = Math.round(Math.abs(Math.sin(this.t * 5)) * 4);
    const ay = base - 31 - bob;   // arrow pointing down at the building's sign
    ctx.fillStyle = '#2a1206'; for (let r = 0; r < 7; r++) ctx.fillRect(x - r - 1, ay - r - 1, r * 2 + 3, 2);
    ctx.fillStyle = '#ffd34d'; for (let r = 0; r < 6; r++) ctx.fillRect(x - r, ay - r, r * 2 + 1, 1);
    // the note sits on the street below a back-row building, or above a front-row one
    const tw = 104, tx = Math.max(4, Math.min(DW - tw - 4, x + 4)), ty = base < 190 ? base + 4 : base - 74;   // on the street below a back-row building, above a front-row one
    hudChip(ctx, tx, ty, tw, 22);
    drawText(ctx, 'TAP TO BUILD', tx + tw / 2, ty + 4, { align: 'center', color: INK, outline: null });
    drawText(ctx, 'AND GET STRONGER', tx + tw / 2, ty + 12, { align: 'center', color: PAL.accent, outline: null });
  },

  drawCamp(ctx) {
    const t = this.t, them = this.save.faction === 'them', fac = them ? 'them' : 'us';
    const items = [];   // depth-sorted: buildings, villagers, troops
    // buildings
    for (const [k, [x, base]] of Object.entries(TOWN_PLOTS)) items.push([base, () => this.drawBuilding(ctx, k, x, base)]);
    // villagers walk the street; more people move in as the town grows
    const n = Math.min(9, 2 + Math.floor(this.townLevel() / 6));
    for (let i = 0; i < n; i++) {
      const x0 = 12 + (i * 53) % 170, x1 = x0 + 70 + (i * 37) % 120, y = TOWN_STREET - 2 + (i % 3) * 3;
      const ph = (t * 0.09 + i * 0.31) % 2, leg = ph % 1, walking = leg < 0.75, p = Math.min(1, leg / 0.75), fwd = ph < 1;
      const x = fwd ? x0 + (x1 - x0) * p : x1 + (x0 - x1) * p; const key = VILLAGERS[fac][i];
      items.push([y, () => this.drawChar(ctx, key, walking ? 'walk' : (key.startsWith('v_') ? 'emote' : 'idle'), x, y, { flip: !fwd, phase: i, speed: walking ? 8 : 4 })]);
    }
    // specialists stand guard beside their buildings once built
    for (const tk of ['guard', 'heavy', 'healer']) if (this.save.camp[tk] > 0) {
      const [x, base] = TOWN_PLOTS[tk]; items.push([base + 0.5, () => this.drawChar(ctx, TROOPS[tk].sheet[fac], 'idle', x + 24, base, { flip: true, speed: 5, phase: x })]);
    }
    // your champion waits by the road out of town, next to a small fire
    items.push([TOWN_STREET + 4, () => { this.glow(ctx, 382, TOWN_STREET + 2, 18, 9, them ? '255,110,50' : '255,180,80'); campFlame(ctx, 382, TOWN_STREET + 4, t); }]);
    items.push([TOWN_STREET + 5, () => this.drawChar(ctx, this.hero().sheet, 'idle', 364, TOWN_STREET + 6, { flip: true })]);
    items.sort((a, b) => a[0] - b[0]);
    for (const [, f] of items) f();
    this.drawTownPanel(ctx);
  },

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
  },

  drawBuilding(ctx, k, x, base) {
    const tier = this.buildingTier(k), locked = this.buildingLocked(k), lv = this.save.camp[k];
    const fac = this.save.faction === 'them' ? 'them' : 'us'; const T = this.assets.town;
    const fl = this.campFlash && this.campFlash.k === k ? this.t - this.campFlash.t : 9;
    const hop = fl < 0.35 ? Math.round(Math.sin(fl / 0.35 * Math.PI) * 3) : 0;
    // buildings from the map pack, drawn at 2x; a code-drawn stand-in when the pack isn't there
    const img = T ? (tier ? T[fac][k][tier - 1] : T.plot[fac]) : null;
    if (img) ctx.drawImage(img, x - img.width, base - img.height * 2 + 2 - hop, img.width * 2, img.height * 2);
    else ctx.drawImage(townBuilding(k, tier, fac === 'them'), x - 28, base - 55 - hop);
    const sel = this.campSel === k;
    if (tier === 0) {   // a sign on the empty plot: the building's icon, or a padlock until you get far enough
      ctx.fillStyle = '#4a3420'; ctx.fillRect(x - 1, base - 18, 2, 14);
      smallTile(ctx, x - 9, base - 28, 18, 14, locked ? '#5a5048' : PAL.fill, PAL.edge);
      if (locked) { ctx.fillStyle = '#2a1c12'; ctx.fillRect(x - 3, base - 23, 7, 6); ctx.fillRect(x - 2, base - 26, 5, 1); ctx.fillRect(x - 2, base - 26, 1, 3); ctx.fillRect(x + 2, base - 26, 1, 3); ctx.fillStyle = '#c8b890'; ctx.fillRect(x, base - 21, 1, 2); }
      else this.drawBuildingIcon(ctx, k, x - 6, base - 27, 12);
    }
    // a small sign with the building's icon, and its level
    if (tier > 0) { smallTile(ctx, x - 25, base - 25, 14, 13, PAL.fill, PAL.edge); this.drawBuildingIcon(ctx, k, x - 23, base - 24, 10); }
    if (lv > 0) { const s = String(lv), w = s.length * 6 + 5; ctx.fillStyle = '#2a1c12'; ctx.fillRect(x - 24, base - 12, w, 10); ctx.fillStyle = lv >= CAMP[k].max ? '#e8b030' : '#5a3c22'; ctx.fillRect(x - 23, base - 11, w - 2, 8);
      drawText(ctx, s, x - 21, base - 10, { color: '#fff4dc', outline: null }); }
    if (sel) {   // bobbing marker over the selected building
      const y = base - 60 + Math.round(Math.sin(this.t * 5) * 2);
      ctx.fillStyle = '#2a1206'; for (let r = 0; r < 5; r++) ctx.fillRect(x - r - 1, y - r - 1, r * 2 + 3, 2);
      ctx.fillStyle = '#ffd34d'; for (let r = 0; r < 4; r++) ctx.fillRect(x - r, y - r, r * 2 + 1, 1);
    }
    if (fl < 0.9) {   // dust and a label when a building goes up a level
      ctx.fillStyle = `rgba(230,210,170,${0.8 - fl})`;
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; ctx.fillRect(Math.round(x + Math.cos(a) * (14 + fl * 30)), Math.round(base - 6 + Math.sin(a) * (4 + fl * 6)), 3, 2); }
      drawText(ctx, this.campFlash.tierUp ? 'NEW BUILDING!' : 'LEVEL UP!', x, base - 66 - Math.round(fl * 12), { align: 'center', color: '#ffe9a8' });
    }
  },
  drawBuildingIcon(ctx, k, x, y, s) {
    const def = CAMP[k];
    if (def.troop) { this.townPortraits = this.townPortraits || {}; const sh = TROOPS[def.troop].sheet[this.save.faction];
      const m = this.assets.manifest.chars[sh]; ctx.drawImage(this.assets.chars[sh], Math.round(m.ax - 8), m.anims.idle.row * m.fh + Math.round(m.ay - 19), 16, 16, x, y, s, s); }
    else ctx.drawImage(this.assets.icons[def.icon], x, y, s, s);
  },

  drawTownPanel(ctx) {
    const them = this.save.faction === 'them';
    panel(ctx, 160, 4, 220, 108);
    this.coinBadge(ctx, DW - 78, 9, this.save.coins);
    const k = this.campSel;
    if (!k || !CAMP[k]) {
      drawText(ctx, them ? 'WAR CAMP' : 'YOUR TOWN', 168, 12, { scale: 2, color: INK, outline: null });
      drawText(ctx, `TOWN LEVEL ${this.townLevel()}`, 168, 34, { color: PAL.accent, outline: null });
      drawText(ctx, 'TAP A BUILDING TO UPGRADE IT.', 168, 48, { color: INK_SOFT, outline: null });
      drawText(ctx, 'EVERY LEVEL MAKES EACH SQUAD', 168, 58, { color: INK_SOFT, outline: null });
      drawText(ctx, 'STRONGER.', 168, 68, { color: INK_SOFT, outline: null });
      const best = this.cheapestUpgrade(false);
      if (best) { drawText(ctx, `CHEAPEST: ${best.name}`, 168, 86, { color: INK, outline: null });
        ctx.drawImage(this.assets.icons.coin, 168, 96, 10, 10); drawText(ctx, shortNum(best.cost), 181, 98, { color: best.cost <= this.save.coins ? PAL.good : PAL.gold, outline: null }); }
      return;
    }
    const def = CAMP[k], lv = this.save.camp[k], locked = this.buildingLocked(k);
    this.drawBuildingIcon(ctx, k, 168, 10, 16);
    const nm = def.name[this.fi], big = nm.length <= 9;
    drawText(ctx, nm, 188, big ? 11 : 15, { scale: big ? 2 : 1, color: INK, outline: null });
    // level pips
    const pw = Math.min(6, Math.floor(196 / def.max) - 1);
    for (let i = 0; i < def.max; i++) { ctx.fillStyle = i < lv ? PAL.accent : 'rgba(0,0,0,0.18)'; ctx.fillRect(168 + i * (pw + 1), 32, pw, 4); }
    drawText(ctx, `LEVEL ${lv}/${def.max}`, 168, 40, { color: INK_SOFT, outline: null });
    drawText(ctx, `EACH LEVEL: ${def.desc}`, 168, 52, { color: INK, outline: null });
    drawText(ctx, `NOW: ${this.buildingNow(k)}`, 168, 62, { color: PAL.accent, outline: null });
    if (def.troop) drawText(ctx, lv ? TROOPS[def.troop].desc : 'BUILD IT TO UNLOCK THEIR GATES', 168, 72, { color: INK_SOFT, outline: null });
    if (locked) drawText(ctx, `LOCKED: REACH LEVEL ${def.req}`, 168, 90, { color: PAL.accent, outline: null });
    else if (lv >= def.max) drawText(ctx, 'FULLY UPGRADED', 168, 90, { color: PAL.good, outline: null });
  },
};
