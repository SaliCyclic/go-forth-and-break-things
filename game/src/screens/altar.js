// Curse altar (MIT): unlock curses by playing, then switch any of them on for harder runs and bigger purses.
// Methods mixed into App (see main.js).

import { DW, H, CURSES, curseOpen, curseBonus } from '../data.js';
import { drawText } from '../font.js';
import { sfx } from '../audio.js';
import { UI, INK, PAL, smallTile, ribbon, Button, INK_SOFT } from '../ui.js';

const ALT_W = 120, ALT_H = 32;
const altarPos = i => [8 + (i % 3) * (ALT_W + 4), 30 + Math.floor(i / 3) * (ALT_H + 3)];

export const AltarScreen = {
  openAltar(from) { this.altarFrom = from || this.screen; this.go('altar'); },
  buildAltar() {
    const cs = this.save.curses || (this.save.curses = {});
    const b = CURSES.map((c, i) => {
      const [x, y] = altarPos(i); const open = curseOpen(this.save, c);
      return new Button(x, y, ALT_W, ALT_H, '', () => {
        if (!open) { sfx.gateBad(); return; }
        cs[c.id] = !cs[c.id]; if (!cs[c.id]) delete cs[c.id];
        this.persist(); if (cs[c.id]) sfx.flip(); else sfx.nav(); this.go('altar');
      }, { kind: 'tile', fill: cs[c.id] && open ? PAL.boss : PAL.fill, edgeC: cs[c.id] && open ? PAL.bossEdge : PAL.edge,
        extra: (ctx, bt, py) => {
          if (open) {
            ctx.fillStyle = '#2a1c12'; ctx.fillRect(bt.x + 4, py + 4, 8, 8); ctx.fillStyle = cs[c.id] ? PAL.accent : PAL.off; ctx.fillRect(bt.x + 5, py + 5, 6, 6);
            if (cs[c.id]) { ctx.fillStyle = '#fff4dc'; ctx.fillRect(bt.x + 7, py + 7, 2, 2); }
            drawText(ctx, c.name, bt.x + 15, py + 5, { color: INK, outline: null });
            drawText(ctx, `+${Math.round(c.bonus * 100)}%`, bt.x + bt.w - 4, py + 5, { align: 'right', color: PAL.gold, outline: null });
            drawText(ctx, c.desc, bt.x + 6, py + 19, { color: INK_SOFT, outline: null });
          } else {
            ctx.globalAlpha = 0.7; ctx.drawImage(UI.lock, bt.x + 3, py + 3, 10, 10); ctx.globalAlpha = 1;
            drawText(ctx, c.name, bt.x + 15, py + 5, { color: INK_SOFT, outline: null });
            drawText(ctx, c.req, bt.x + 6, py + 19, { color: PAL.accent, outline: null });
          }
        } });
    });
    b.push(new Button(4, H - 26, 76, 22, '< BACK', () => this.go(this.altarFrom || 'camp')));
    const any = Object.keys(cs).length > 0;
    b.push(new Button(DW - 92, H - 26, 88, 22, 'ALL OFF', () => { this.save.curses = {}; this.persist(); sfx.nav(); this.go('altar'); }, { disabled: !any }));
    this.buttons = b;
  },
  drawAltar(ctx) {
    ribbon(ctx, 'CURSE ALTAR', DW / 2, 4, 2);
    const on = CURSES.filter(c => this.save.curses[c.id] && curseOpen(this.save, c));
    const bonus = curseBonus(Object.fromEntries(on.map(c => [c.id, true])));
    const open = CURSES.filter(c => curseOpen(this.save, c)).length;
    smallTile(ctx, 86, H - 28, DW - 182, 24);
    drawText(ctx, on.length ? `${on.length} ON: +${Math.round(bonus * 100)}% COINS` : `NONE ON  (${open}/${CURSES.length} UNLOCKED)`, DW / 2, H - 25, { align: 'center', color: on.length ? PAL.accent : INK, outline: null });
    drawText(ctx, 'ALL MODES BUT THE DAILY', DW / 2, H - 15, { align: 'center', color: INK_SOFT, outline: null });
  },
};
