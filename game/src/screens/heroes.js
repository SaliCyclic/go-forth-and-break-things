// Champions and level list (MIT). Methods mixed into App (see main.js).

import { H, DW, FACTIONS, GATE_PERKS, HEROES, MASTERY_MAX, masteryCost } from '../data.js';
import { drawText } from '../font.js';
import { sfx } from '../audio.js';
import { activeLook, skinTint } from '../looks.js';
import { UI, INK, PAL, panel, ribbon, shortNum, Button, INK_SOFT } from '../ui.js';

export const HeroScreens = {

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
          this.drawChar(ctx, h.sheet, st.u ? h.atk : 'idle', cx - 4, py + 66, { scale: 2, speed: 9, tint: st.u ? skinTint(activeLook(this.save).skin) : null });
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
    b.push(new Button(DW - 100, H - 26, 96, 22, 'WARDROBE', () => { this.wardSel = null; this.go('wardrobe'); }));
    this.buttons = b;
  },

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
  },
  drawHeroesHead(ctx) {
    ribbon(ctx, 'CHAMPIONS', DW / 2, 6, 2);
    this.coinBadge(ctx, DW - 76, 8, this.save.coins);
  },
  drawLevels(ctx) {
    panel(ctx, 26, 30, DW - 52, 132);
    ribbon(ctx, this.assets.biomeSet(this.save.faction)[this.page].name.toUpperCase(), DW / 2, 12, 2);
    drawText(ctx, `LEVELS ${this.page * 20 + 1}-${this.page * 20 + 20}    B = BOSS LEVEL`, DW / 2, 50, { align: 'center', color: INK_SOFT, outline: null });
    drawText(ctx, `${this.page + 1}/5`, DW / 2, H - 17, { align: 'center', color: '#fff', outline: '#000' });
  },
};
