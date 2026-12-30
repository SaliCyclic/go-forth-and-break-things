// Camp town: buildings to upgrade between runs (MIT). Methods mixed into App (see main.js).

import { DW, MAX_LEVEL, dailyInfo, CAMP, campCost } from '../data.js';
import { CAMP_FIRE, campProps, campSpit, campPot, campFlame } from '../camp.js';
import { drawText } from '../font.js';
import { sfx } from '../audio.js';
import { INK, PAL, panel, hudChip, shortNum, Button, INK_SOFT } from '../ui.js';

export const TownScreen = {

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
  },
  drawCampTip(ctx) {
    const { x, y } = this.campTip; const bob = Math.round(Math.abs(Math.sin(this.t * 5)) * 4);
    const ax = Math.min(DW - 8, x + 2 + bob);
    ctx.fillStyle = '#2a1206'; for (let r = 0; r < 7; r++) ctx.fillRect(ax + r - 1, y - r - 1, 2, r * 2 + 3);
    ctx.fillStyle = '#ffd34d'; for (let r = 0; r < 6; r++) ctx.fillRect(ax + r, y - r, 1, r * 2 + 1);
    const tx = 86, ty = 128;   // over the camp scene, clear of the buttons
    hudChip(ctx, tx, ty, 100, 24);
    drawText(ctx, 'SPEND COINS ON', tx + 50, ty + 4, { align: 'center', color: INK, outline: null });
    drawText(ctx, 'UPGRADES >', tx + 50, ty + 13, { align: 'center', color: PAL.accent, outline: null });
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
  },

  cheapestUpgrade() {
    let best = null;
    for (const [k, def] of Object.entries(CAMP)) { if (this.save.camp[k] >= def.max) continue; const c = campCost(k, this.save.camp[k]); if (!best || c < best.cost) best = { name: def.name[this.fi], cost: c }; }
    return best;
  },
};
