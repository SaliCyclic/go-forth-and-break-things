// Records, achievements and endless top 5 (MIT). Methods mixed into App (see main.js).

import { H, DW, FACTIONS, HEROES, ACHIEVEMENTS, RUSH, EXP } from '../data.js';
import { drawText } from '../font.js';
import { INK, PAL, panel, ribbon, shortNum, Button, INK_SOFT } from '../ui.js';

export const RecordsScreen = {
  buildRecords() {
    this.buttons = [new Button(4, H - 26, 76, 22, '< CAMP', () => { this.recHero = null; this.go('camp'); })];
    const ids = FACTIONS[this.save.faction].heroes;
    if (!this.recHero) this.buttons.push(new Button(DW - 110, H - 26, 106, 22, 'TOP 5 RUNS', () => { this.recHero = this.save.hero; this.recMode = 'endless'; this.go('records'); }));
    else {
      const i = ids.indexOf(this.recHero);
      this.buttons.push(new Button(DW - 80, H - 26, 76, 22, 'STATS', () => { this.recHero = null; this.go('records'); }));
      this.buttons.push(new Button(60, 64, 24, 20, '<', () => { this.recHero = ids[(i + ids.length - 1) % ids.length]; this.go('records'); }, { kind: 'tile' }));
      this.buttons.push(new Button(DW - 84, 64, 24, 20, '>', () => { this.recHero = ids[(i + 1) % ids.length]; this.go('records'); }, { kind: 'tile' }));
      // which mode's runs: tabs along the top of the panel
      const modes = ['endless', 'rush', 'exp']; const lab = { endless: 'ENDLESS', rush: 'BOSS RUSH', exp: 'EXPEDITION' }; const cur = this.recMode || 'endless';
      modes.forEach((m, k) => this.buttons.push(new Button(58 + k * 90, 36, 88, 18, lab[m], () => { this.recMode = m; this.go('records'); },
        { kind: 'tile', fill: cur === m ? PAL.accent : PAL.fill, edgeC: PAL.edge, ink: cur === m ? '#fff4dc' : INK })));
    }
  },
  drawEndlessTop(ctx) {
    const mode = this.recMode || 'endless'; const key = { endless: 'endlessTop', rush: 'rushTop', exp: 'expTop' }[mode];
    const h = HEROES[this.recHero]; const list = (this.save[key] && this.save[key][this.recHero]) || [];
    ribbon(ctx, { endless: 'ENDLESS TOP 5', rush: 'BOSS RUSH TOP 5', exp: 'EXPEDITION TOP 5' }[mode], DW / 2, 4, 2);
    panel(ctx, 50, 30, DW - 100, 158);
    this.drawChar(ctx, h.sheet, 'idle', DW / 2 - 40, 86, { speed: 6 });
    drawText(ctx, h.name, DW / 2 - 24, 72, { color: INK, outline: null });
    const cols = [76, 112, 160, 210, 258];
    const head = { endless: ['#', 'WAVE', 'ARMY', 'BOONS', 'DATE'], rush: ['#', 'BOSSES', 'TIME', 'ARMY', 'DATE'], exp: ['#', 'STOPS', 'RESULT', 'ARMY', 'DATE'] }[mode];
    head.forEach((t, k) => drawText(ctx, t, cols[k], 94, { color: PAL.accent, outline: null }));
    if (!list.length) drawText(ctx, 'NO RUNS YET', DW / 2, 124, { align: 'center', color: INK_SOFT, outline: null });
    list.forEach((e, k) => {
      const y = 108 + k * 14; const d = new Date(e.d); const date = `${d.getDate()}/${d.getMonth() + 1}/${String(d.getFullYear()).slice(2)}`;
      const row = mode === 'rush' ? [`${k + 1}`, `${e.b}/${RUSH.stages}`, `${Math.floor(e.t / 60)}:${String(e.t % 60).padStart(2, '0')}`, shortNum(e.p), date]
        : mode === 'exp' ? [`${k + 1}`, `${e.c + 1}/${EXP.cols}`, e.w ? 'WON' : 'LOST', shortNum(e.p), date]
        : [`${k + 1}`, `${e.w}`, shortNum(e.p), `${e.b}`, date];
      row.forEach((t, c) => drawText(ctx, t, cols[c], y, { color: k === 0 ? PAL.gold : INK, outline: null }));
    });
  },
  drawRecords(ctx) {
    if (this.recHero) return this.drawEndlessTop(ctx);
    const sv = this.save; const st = sv.stats || {};
    ribbon(ctx, 'RECORDS', DW / 2, 4, 2);
    panel(ctx, 4, 28, 130, 160); panel(ctx, 138, 28, 242, 162);
    const mins = Math.round((st.time || 0) / 60);
    const rows = [['RUNS', sv.runs || 0], ['WINS', st.wins || 0], ['LOSSES', st.losses || 0], ['FOES SLAIN', st.kills || 0], ['BOSSES', st.bosses || 0],
      ['GATES', st.gates || 0], ['CRATES', st.crates || 0], ['DODGES', st.dodges || 0], ['BEST ARMY', st.bestSquad || 0], ['BEST ENDLESS', sv.bestEndless || 0],
      ['DAILY WINS', st.dailyWins || 0], ['COINS EARNED', st.coins || 0], ['PLAY TIME', mins >= 60 ? `${Math.floor(mins / 60)}H${mins % 60}M` : `${mins}M`]];
    rows.forEach(([k, v], i) => { const y = 41 + i * 11;
      drawText(ctx, k, 12, y, { color: INK_SOFT, outline: null }); drawText(ctx, shortNum(v), 126, y, { align: 'right', color: INK, outline: null }); });
    const got = ACHIEVEMENTS.filter(a => sv.ach && sv.ach[a.id]).length;
    drawText(ctx, `ACHIEVEMENTS ${got}/${ACHIEVEMENTS.length}`, 148, 35, { color: PAL.accent, outline: null });
    ACHIEVEMENTS.forEach((a, i) => {
      const y = 46 + i * 9; const done = sv.ach && sv.ach[a.id];
      ctx.fillStyle = done ? PAL.good : PAL.off; ctx.fillRect(148, y, 7, 7);
      if (done) { ctx.fillStyle = '#fff'; ctx.fillRect(150, y + 3, 1, 2); ctx.fillRect(151, y + 4, 1, 1); ctx.fillRect(152, y + 1, 1, 3); }
      drawText(ctx, a.name, 160, y, { color: done ? INK : INK_SOFT, outline: null });
      drawText(ctx, a.desc, 242, y, { color: INK_SOFT, outline: null });
    });
  },
};
