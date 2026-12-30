// Game modes (MIT): endless, boss rush and expeditions. Methods mixed into App (see main.js).

import { DW, H, RUSH, EXP } from '../data.js';
import { drawText } from '../font.js';
import { INK, PAL, panel, ribbon, Button, INK_SOFT } from '../ui.js';

const TILE_W = 120, TILE_Y = 30, TILE_H = 150;
const tileX = i => 6 + i * (TILE_W + 4);

export const ModesScreen = {
  modeList() {
    const sv = this.save, hero = sv.hero;
    const bestOf = (k, f) => { const l = (sv[k] && sv[k][hero]) || []; return l.length ? f(l[0]) : 'NONE YET'; };
    return [
      { id: 'endless', name: 'ENDLESS', lines: ['WAVE AFTER WAVE,', 'GETTING HARDER.', 'A BOON EVERY', '4 WAVES.'],
        best: `BEST: WAVE ${sv.bestEndless || 0}`, open: true },
      { id: 'rush', name: 'BOSS RUSH', lines: [`${RUSH.stages} BOSSES, ONE`, 'AFTER ANOTHER.', 'A BOON AFTER', 'EACH ONE.'],
        best: 'BEST: ' + bestOf('rushTop', e => `${e.b}/${RUSH.stages} BOSSES`), open: sv.unlocked >= RUSH.unlock, req: RUSH.unlock },
      { id: 'exp', name: 'EXPEDITION', lines: ['PICK YOUR ROAD.', 'YOUR SQUAD CARRIES', 'OVER. ONE LIFE.', 'BEAT THE WARLORD.'],
        best: 'BEST: ' + bestOf('expTop', e => e.w ? 'FINISHED' : `STOP ${e.c + 1}/${EXP.cols}`), open: sv.unlocked >= EXP.unlock, req: EXP.unlock },
    ];
  },
  buildModes() {
    const b = [new Button(4, H - 26, 76, 22, '< CAMP', () => this.go('camp'))];
    this.modeList().forEach((m, i) => {
      if (!m.open) return;
      const x = tileX(i) + 8, y = TILE_Y + TILE_H - 30, w = TILE_W - 16;
      if (m.id === 'endless') b.push(new Button(x, y, w, 22, 'PLAY', () => this.startGame({ endless: true }), { style: 'go' }));
      else if (m.id === 'rush') b.push(new Button(x, y, w, 22, 'PLAY', () => this.startGame({ rush: { seed: (Math.random() * 1e9) | 0 } }), { style: 'go' }));
      else if (this.save.exp) {
        b.push(new Button(x, y - 24, w, 22, 'CONTINUE', () => this.go('expedition'), { style: 'go' }));
        b.push(new Button(x, y, w, 22, this.confirmAbandon ? 'SURE?' : 'ABANDON', () => {
          if (!this.confirmAbandon) { this.confirmAbandon = true; this.buildModes(); return; }
          this.confirmAbandon = false; this.endExpedition(false); this.go('modes');
        }, { style: 'danger' }));
      } else b.push(new Button(x, y, w, 22, 'START', () => { this.newExpedition(); this.go('expedition'); }, { style: 'go' }));
    });
    this.buttons = b;
  },
  drawModes(ctx) {
    ribbon(ctx, 'GAME MODES', DW / 2, 4, 2);
    this.modeList().forEach((m, i) => {
      const x = tileX(i);
      panel(ctx, x, TILE_Y, TILE_W, TILE_H);
      drawText(ctx, m.name, x + TILE_W / 2, TILE_Y + 10, { align: 'center', color: m.open ? INK : INK_SOFT, outline: null });
      m.lines.forEach((l, k) => drawText(ctx, l, x + 8, TILE_Y + 30 + k * 10, { color: INK_SOFT, outline: null }));
      drawText(ctx, m.best, x + 8, TILE_Y + 74, { color: PAL.accent, outline: null });
      if (m.id === 'exp' && this.save.exp && m.open) drawText(ctx, `NOW AT STOP ${Math.max(1, this.save.exp.col + 1)}/${EXP.cols}`, x + 8, TILE_Y + 86, { color: PAL.good, outline: null });
      if (!m.open) drawText(ctx, `REACH LEVEL ${m.req}`, x + TILE_W / 2, TILE_Y + TILE_H - 24, { align: 'center', color: PAL.accent, outline: null });
    });
  },
};
