// Starting runs, boon drafts, results, achievements (MIT). Methods mixed into App (see main.js).

import { W, H, DW, MAX_LEVEL, dailyInfo, ACHIEVEMENTS, RUSH, EXP, CURSES, SKINS, BANNERS, progress } from '../data.js';
import { Game } from '../game.js';
import { drawText } from '../font.js';
import { initAudio, setLoop, sfx, setMusicChapter, music } from '../audio.js';
import { INK, PAL, panel, hudChip, ribbon, shortNum, drawStar, Button, INK_SOFT } from '../ui.js';
import { params } from '../assets.js';

export const PlayFlow = {

  startGame(opts) {
    if (this.save && this.save.mapWalk && !this.save.mapWalk.clear) this.save.mapWalk = null;
    if (opts.daily === true) { const d = dailyInfo(); opts = { level: Math.max(3, Math.min(progress(this.save), MAX_LEVEL)), daily: d }; }
    initAudio(); setLoop('amb', null); setLoop('walk', null);
    this.applyTheme();
    this.save.runs = (this.save.runs || 0) + 1;
    this.game = new Game(this, opts); this.screen = 'game'; this.overlay = null; this.lastOpts = opts;
    this.buttons = [];
    const lv = opts.exp ? opts.exp.L : opts.rush ? 60 : opts.level || 1;
    const ch = opts.endless ? 0 : Math.min(4, Math.floor((lv - 1) / 20));
    setMusicChapter(ch, this.save.faction === 'them');
    this.gameCue = opts.rush ? 'rush' : opts.endless ? 'endless' : 'ch' + ch; music(this.gameCue);
  },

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
  },

  onLevelEnd(game, won) {
    this.save.coins += game.coins; game.banked = true;   // HUD now shows the purse alone (no double count)
    const st = this.save.stats || (this.save.stats = {}); const add = (k, v) => { st[k] = (st[k] || 0) + v; };
    add('kills', game.kills); add(won ? 'wins' : 'losses', 1); add('gates', game.run.gates); add('crates', game.run.crates);
    add('bosses', game.run.bosses); add('dodges', game.run.dodges); add('coins', game.coins); add('time', Math.round(game.t));
    st.bestSquad = Math.max(st.bestSquad || 0, game.peak);
    if (won && game.curseN) st.mostCurses = Math.max(st.mostCurses || 0, game.curseN);
    let dailyBonus = 0, endlessRank = 0, rush = null, exp = null;
    if (game.rush) {
      const beaten = game.run.bosses; if (won) add('rushWins', 1);
      const tops = this.save.rushTop || (this.save.rushTop = {}); const list = tops[game.heroId] || (tops[game.heroId] = []);
      const entry = { b: beaten, t: Math.round(game.t), p: game.peak, d: Date.now() };
      list.push(entry); list.sort((a, b) => b.b - a.b || a.t - b.t); list.length = Math.min(list.length, 5);
      rush = { beaten, rank: list.indexOf(entry) + 1 };
    } else if (game.exp) {
      exp = this.expAfterFight(game, won);
    } else if (game.side) {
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
      if (game.level >= MAX_LEVEL) { this.save.beatGame = true; if (game.ng) this.save.ngWins = (this.save.ngWins || 0) + 1; }
    }
    this.checkAch();
    this.persist();
    this.result = { won, rush, exp, daily: !!game.daily, side: game.side, dailyBonus, coins: game.coins, picked: game.picked ?? game.coins, bonus: game.bonus || 0, purse: this.save.coins, level: game.level, heroId: game.heroId, look: { ...game.look }, curses: Object.keys(game.cursed || {}), ng: game.ng || 0, peak: game.peak, time: Math.round(game.t), beat: won && !game.daily && !game.endless && !game.rush && !game.exp && !game.side && game.level >= MAX_LEVEL, endless: game.endless, wave: game.endlessWave, endlessRank, stars: game.stars, kills: game.kills, waveReached: game.wave };
    if (window.__ippResults) window.__ippResults.push({ ...this.result, count: game.count, t: game.t, cards: game.cardsTaken });
    music(won ? 'victory' : 'defeat'); this.gameCue = won ? 'victory' : 'defeat';
    const g = this.game;   // only for this run: a quick restart must not get the last run's results over it
    setTimeout(() => { if (this.game === g) this.showResults(); }, this.speed > 1 ? 50 : 1300);
  },
  showResults() {
    if (this.screen !== 'game') return;
    this.overlay = 'results'; const r = this.result; const cx = DW / 2;
    if (r.won && (r.coins > 0 || r.dailyBonus)) sfx.coins();
    const b = [];
    if (r.rush) b.push(new Button(cx - 112, 168, 104, 22, 'AGAIN', () => this.startGame({ rush: { seed: (Math.random() * 1e9) | 0 } }), { style: 'go' }));
    else if (r.exp && !r.exp.over) b.push(new Button(cx - 112, 168, 104, 22, 'ROAD >', () => this.go('expedition'), { style: 'go' }));
    else if (r.exp) b.push(new Button(cx - 112, 168, 104, 22, 'MODES', () => this.go('modes'), { style: 'go' }));
    else if (r.endless) b.push(new Button(cx - 112, 168, 104, 22, 'AGAIN', () => this.startGame({ endless: true }), { style: 'go' }));
    else if (r.side) b.push(new Button(cx - 112, 168, 104, 22, r.won ? 'MAP >' : 'RETRY', () => r.won ? this.go('map') : this.startGame(this.lastOpts), { style: 'go' }));
    else if (r.won && !r.daily && r.level % 20 === 0) b.push(new Button(cx - 112, 168, 104, 22, 'MAP >', () => this.go('map'), { style: 'go' }));
    else if (r.won && !r.daily && r.level < MAX_LEVEL) b.push(new Button(cx - 112, 168, 104, 22, 'NEXT', () => this.startGame({ level: r.level + 1 }), { style: 'go' }));
    else b.push(new Button(cx - 112, 168, 104, 22, 'RETRY', () => this.startGame(r.daily ? { daily: true } : this.lastOpts), { style: 'go' }));
    b[0].x = cx - 116; b[0].w = 92;
    b.push(new Button(cx - 22, 168, 44, 22, 'SHARE', () => this.shareResult(), { kind: 'tile' }));
    b.push(new Button(cx + 24, 168, 92, 22, 'CAMP', () => this.go('camp'), { icon: this.assets.icons.u_dmg }));
    this.buttons = b;
    if (this.input.bot && params.has('chain') && r.won && !r.endless && r.level < MAX_LEVEL) setTimeout(() => this.startGame({ level: r.level + 1 }), 30);
  },
  pause() {
    if (this.screen !== 'game' || this.overlay || !this.game || this.game.state !== 'play') return;
    this.overlay = 'pause'; this.game.banner = null; const cx = DW / 2;
    this.buttons = [
      new Button(cx - 60, 82, 120, 22, 'RESUME', () => { this.overlay = null; this.buttons = []; }, { style: 'go' }),
      new Button(cx - 60, 108, 120, 22, 'RESTART', () => this.startGame(this.lastOpts)),
      new Button(cx - 60, 134, 120, 22, 'RETREAT', () => { this.game.lose(); this.overlay = null; }, { style: 'danger' }),
    ];
  },
  drawResults(ctx) {
    const r = this.result;
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(-this.ox, 0, W, H);
    panel(ctx, DW / 2 - 124, 30, 248, 166);
    const title = r.endless ? 'OVERRUN!' : r.exp && r.exp.over && r.won ? 'CONQUERED!' : r.won ? 'VICTORY!' : 'DEFEAT';
    ribbon(ctx, title, DW / 2, 20, 2);
    const stars = r.won && !r.endless && !r.rush && !r.exp;
    if (stars) for (let s = 0; s < 3; s++) drawStar(ctx, DW / 2 - 34 + s * 24, 52, s < r.stars);
    let y = stars ? 80 : 58;
    const line = (t, c = INK) => { drawText(ctx, t, DW / 2, y, { align: 'center', color: c, outline: null }); y += 12; };
    if (r.rush) { line(`BOSSES DEFEATED: ${r.rush.beaten}/${RUSH.stages}`); if (r.rush.rank) line(`TOP 5 FOR THIS CHAMPION: #${r.rush.rank}`, PAL.good); }
    else if (r.exp && r.exp.over) { line(r.won ? 'THE WARLORD IS BEATEN!' : `THE EXPEDITION ENDS AT STOP ${r.exp.stops}/${EXP.cols}`); line(`EXPEDITION REWARD +${r.exp.reward}`, PAL.good); }
    else if (r.exp) { line(`STOP CLEARED: +${r.exp.supplies} SUPPLIES`); if (r.exp.boon) line('ELITE BEATEN: A BOON WAITS ON THE ROAD', PAL.good); if (r.exp.capped) line(`${r.exp.capped} TROOPS MARCH ON (ROAD LIMIT)`, INK_SOFT); }
    else if (r.endless) { line(`WAVES SURVIVED: ${r.wave}`); line(`BEST: ${this.save.bestEndless}`, PAL.accent); if (r.endlessRank) line(`TOP 5 FOR THIS CHAMPION: #${r.endlessRank}`, PAL.good); }
    else line(`${r.side ? r.side.name : 'LEVEL ' + r.level}  ${r.won ? 'CLEARED' : `FELL ON WAVE ${Math.min(3, r.waveReached + 1)}/3`}`);
    line(`ENEMIES SLAIN: ${r.kills}`, INK_SOFT);
    // coin breakdown; the purse line matches the HUD counter exactly
    if (r.bonus) line(`PICKED UP ${shortNum(r.picked)}  +  ${r.won ? 'CLEAR' : 'WAVE'} BONUS ${shortNum(r.bonus)}`, INK_SOFT);
    else line(`PICKED UP ${shortNum(r.coins)}`, INK_SOFT);
    if (r.dailyBonus) line(`${r.side ? 'QUEST' : 'DAILY'} REWARD +${r.dailyBonus}`, PAL.good);
    { const txt = `COINS: ${this.save.coins}`; const tw = txt.length * 6; ctx.drawImage(this.assets.icons.coin, DW / 2 - tw / 2 - 8, y - 3, 12, 12);
      drawText(ctx, txt, DW / 2 + 7, y, { align: 'center', color: PAL.gold, outline: null }); y += 16; }
    if (!r.won && !r.rush && !r.exp) {
      const best = this.cheapestUpgrade();
      line('YOUR COINS ARE SAFE. UPGRADE AT CAMP', INK_SOFT);
      if (!r.daily && !r.endless && this.save.rally) line(`NEXT TRY: RALLY +${7 * Math.min(8, this.save.rally.n)}% DAMAGE`, PAL.good);
      if (best) line(`NEXT: ${best.name} FOR ${shortNum(best.cost)}`, best.cost <= this.save.coins ? PAL.good : INK_SOFT);
    }
    if (r.beat) line(this.save.ng < 9 ? 'NEW GAME+ IS OPEN IN GAME MODES' : 'THE LAST NEW GAME+ IS BEATEN!', PAL.accent);
  },
  // ----- achievements, records -----
  checkAch() {
    const sv = this.save; if (!sv) return; sv.ach = sv.ach || {}; sv.stats = sv.stats || {};
    // curses and looks, once earned, stay open (New Game+ resets the map, not what you won); several at once get one toast
    sv.curseOk = sv.curseOk || {}; sv.looks = sv.looks || { skins: {}, banners: {} };
    const fresh = [];
    for (const c of CURSES) if (c.test && !sv.curseOk[c.id] && c.test(sv)) { sv.curseOk[c.id] = 1; fresh.push({ text: `CURSE UNLOCKED: ${c.name}`, sub: 'SWITCH IT ON AT THE ALTAR IN CAMP' }); }
    for (const [kind, list] of [['skins', SKINS], ['banners', BANNERS]]) for (const it of list) if (it.test && !sv.looks[kind][it.id] && it.test(sv)) {
      sv.looks[kind][it.id] = 1; fresh.push({ text: `NEW ${kind === 'skins' ? 'COLOR' : 'BANNER'}: ${it.name}`, sub: 'WEAR IT FROM THE WARDROBE' });
    }
    if (sv.runs > 0 && fresh.length) {
      if (fresh.length <= 2) for (const f of fresh) this.toasts.push({ ...f, t: 0 });
      else this.toasts.push({ text: `${fresh.length} NEW CURSES AND LOOKS`, sub: 'SEE THE ALTAR AND THE WARDROBE', t: 0 });
    }
    for (const a of ACHIEVEMENTS) if (!sv.ach[a.id] && a.test(sv)) {
      sv.ach[a.id] = Date.now(); sv.coins += a.reward;
      this.toasts.push({ text: `ACHIEVEMENT: ${a.name}`, sub: a.reward ? `+${a.reward} COINS` : a.desc, t: 0 });
      this.vibrate([20, 30, 20]);
    }
  },
  drawToasts(ctx) {
    const tt = this.toasts[0]; if (!tt) return;
    if (this.screen === 'game' && this.overlay === 'results') return;   // wait: the results panel and its buttons need the space
    tt.t += 1 / 60; if (tt.t > 2.6) { this.toasts.shift(); return; }
    const w = Math.max(tt.text.length, tt.sub.length) * 6 + 30, x = Math.round(W / 2 - w / 2), y = H - 40 + Math.round(Math.max(0, 0.25 - tt.t) * 80);
    hudChip(ctx, x, y, w, 26); ctx.drawImage(this.assets.icons.star, x + 4, y + 5, 16, 16);
    drawText(ctx, tt.text, x + 24, y + 4, { color: PAL.accent, outline: null });
    drawText(ctx, tt.sub, x + 24, y + 14, { color: INK, outline: null });
  },
};
