// Expeditions (MIT): a branching road of fights and stops. The squad you finish a fight with is the squad you
// start the next one with; campfires, traders and shrines change it between fights. Losing a fight ends the run.
// Methods mixed into App (see main.js). The run lives in save.exp so it survives closing the game.

import { DW, H, W, EXP, CARDS, TROOPS, TROOP_ORDER, MAX_SQUAD, buildExpedition, mulberry32, MAX_LEVEL, progress } from '../data.js';
import { drawText } from '../font.js';
import { sfx } from '../audio.js';
import { INK, PAL, panel, ribbon, hudChip, Button, INK_SOFT } from '../ui.js';

const MAP_X0 = 26, MAP_X1 = DW - 26, MAP_Y0 = 62, MAP_Y1 = 176;
const nodeXY = (c, i, n) => [Math.round(MAP_X0 + c * (MAP_X1 - MAP_X0) / (EXP.cols - 1)), Math.round(MAP_Y0 + (i + 0.5) * (MAP_Y1 - MAP_Y0) / n)];
const SHRINES = [
  { name: 'BLOOD OATH', text: ['A QUARTER OF YOUR TROOPS', 'FOR A BOON OF YOUR CHOICE.'], yes: 'SWEAR IT', act: 'oath' },
  { name: "GAMBLER'S DICE", text: ['EVEN: YOUR TROOPS DOUBLE.', 'ODD: YOU LOSE HALF.'], yes: 'ROLL', act: 'dice' },
  { name: 'OLD ARMORY', text: ['30 SUPPLIES BUYS', 'TWO ATTACK LEVELS.'], yes: 'PAY 30', act: 'armory' },
  { name: 'LOST RECRUITS', text: ['STRAGGLERS ASK TO JOIN,', 'OR SELL YOU THEIR PACKS.'], yes: 'TAKE THEM', alt: 'TAKE PACKS', act: 'recruits' },
];

export const ExpeditionScreen = {
  newExpedition() {
    const seed = (Math.random() * 1e9) | 0;
    this.save.exp = { seed, hero: this.save.hero, base: EXP.baseL(Math.min(MAX_LEVEL, progress(this.save))), cols: buildExpedition(seed), col: -1, at: 0,
      cleared: true, gold: 20, carry: null, boon: false, started: Date.now() };
    this.persist();
  },
  expNext() {   // the stops you can walk to now
    const e = this.save.exp; if (!e || !e.cleared) return [];
    if (e.col < 0) return e.cols[0].map((_, i) => i);
    if (e.col >= EXP.cols - 1) return [];
    return e.cols[e.col][e.at].links;
  },
  // enter a stop: fights start a run, the rest open a choice on this screen
  enterStop(c, i) {
    const e = this.save.exp; const node = e.cols[c][i];
    e.col = c; e.at = i; e.cleared = false; this.expSel = null; this.persist(); sfx.click();
    if (node.kind === 'fight' || node.kind === 'elite' || node.kind === 'boss') return this.expFight();
    this.expEvent = { kind: node.kind, rng: mulberry32(node.seed) };
    if (node.kind === 'shrine') this.expEvent.shrine = SHRINES[node.seed % SHRINES.length];
    if (node.kind === 'treasure') { const g = 25 + c * 4; e.gold += g; this.expEvent.found = g; }
    this.go('expedition');
  },
  expFight() {
    const e = this.save.exp; const node = e.cols[e.col][e.at];
    this.save.hero = e.hero;   // an expedition keeps the champion it started with
    this.startGame({ exp: { kind: node.kind, L: EXP.L(e.base, e.col, node.kind), seed: node.seed, carry: e.carry, col: e.col } });
  },
  // after an expedition fight (called from onLevelEnd); returns what the results screen shows
  expAfterFight(game, won) {
    const e = this.save.exp; if (!e) return {};
    if (!won) return this.endExpedition(false, game);
    const node = e.cols[e.col][e.at];
    e.carry = game.squadState(); e.cleared = true;
    if (node.kind === 'boss') return this.endExpedition(true, game);
    const cap = EXP.carryCap(e.col), c = e.carry, capped = c.count > cap;
    if (capped) { for (const t of Object.keys(c.mix)) c.mix[t] = Math.floor(c.mix[t] * cap / c.count); c.count = cap; }
    const g = node.kind === 'elite' ? 40 + e.col * 5 : 20 + e.col * 3; e.gold += g;
    if (node.kind === 'elite') e.boon = true;   // claimed on the road screen
    return { supplies: g, boon: node.kind === 'elite', capped: capped ? cap : 0 };
  },
  endExpedition(won, game) {
    const e = this.save.exp; if (!e) return {};
    const coins = won ? 300 + e.base * 15 : Math.max(0, e.col) * 20;
    this.save.coins += coins;
    const st = this.save.stats || (this.save.stats = {}); if (won) st.expWins = (st.expWins || 0) + 1;
    const tops = this.save.expTop || (this.save.expTop = {}); const list = tops[e.hero] || (tops[e.hero] = []);
    const entry = { c: Math.max(0, e.col), w: won ? 1 : 0, p: game ? game.peak : (e.carry ? e.carry.count : 0), d: Date.now() };
    list.push(entry); list.sort((a, b) => b.w - a.w || b.c - a.c || b.p - a.p); list.length = Math.min(list.length, 5);
    this.save.exp = null; this.expEvent = null; this.checkAch(); this.persist();
    return { over: true, won, reward: coins, rank: list.indexOf(entry) + 1, stops: entry.c + 1 };
  },

  // ---- changing the squad between fights ----
  carryAdd(n) { const c = this.save.exp.carry; c.count = Math.max(1, Math.min(MAX_SQUAD, c.count + n)); this.carryFit(); },
  carryScale(f) {
    const c = this.save.exp.carry; const old = c.count; c.count = Math.max(1, Math.min(MAX_SQUAD, Math.round(c.count * f)));
    for (const t of TROOP_ORDER) c.mix[t] = Math.floor((c.mix[t] || 0) * c.count / old); this.carryFit();
  },
  carryFit() { const c = this.save.exp.carry; let sp = TROOP_ORDER.reduce((a, t) => a + (c.mix[t] || 0), 0);
    for (const t of TROOP_ORDER) { if (sp <= c.count) break; const cut = Math.min(c.mix[t] || 0, sp - c.count); c.mix[t] -= cut; sp -= cut; } },
  carryCard(id) {
    const c = this.save.exp.carry; c.cards.push(id);
    if (id === 'men') this.carryAdd(this.boonMen());
    else if (id === 'shield') c.shield = (c.shield || 0) + 12;
    else if (id === 'wlv') c.wlv = Math.min(6, (c.wlv || 1) + 1);
  },
  boonMen() { const c = this.save.exp.carry; return Math.max(4, Math.round(c.count * 0.25 + 3 + this.save.exp.base * 0.15)); },
  offerBoons(then) {
    const r = this.expEvent ? this.expEvent.rng : Math.random; const pool = CARDS.slice(); const pick = [];
    for (let i = 0; i < 3 && pool.length; i++) { const tot = pool.reduce((a, c) => a + c.w, 0); let x = r() * tot, k = 0;
      for (; k < pool.length - 1; k++) if ((x -= pool[k].w) <= 0) break; pick.push(pool.splice(k, 1)[0]); }
    this.expEvent = { ...(this.expEvent || {}), kind: 'boon', cards: pick, then };
    this.go('expedition');
  },
  resolveStop() { const e = this.save.exp; e.cleared = true; this.expEvent = null; this.persist(); this.go('expedition'); },

  buildExpedition() {
    const e = this.save.exp; if (!e) { this.go('modes'); return; }
    const b = [new Button(4, H - 22, 70, 18, '< CAMP', () => this.go('camp'))];
    if (e.boon && !this.expEvent) { e.boon = false; this.persist(); this.offerBoons(() => this.resolveStop()); return; }
    // back from a closed game in the middle of a stop: reopen it (a fight starts again, nothing is paid twice)
    if (!e.cleared && !this.expEvent && e.col >= 0) {
      const node = e.cols[e.col][e.at];
      if (['fight', 'elite', 'boss'].includes(node.kind)) b.push(new Button(DW / 2 - 60, H - 46, 120, 20, 'TO BATTLE!', () => this.expFight(), { style: 'go' }));
      else { this.expEvent = { kind: node.kind, rng: mulberry32(node.seed), found: 0 }; if (node.kind === 'shrine') this.expEvent.shrine = SHRINES[node.seed % SHRINES.length]; }
    }
    const ev = this.expEvent;
    if (ev) {
      this.buttons = b.concat(this.expEventButtons(ev));
      if (this.input.bot) setTimeout(() => {   // autopilot: leave shops and shrines alone, take the first choice elsewhere
        if (this.expEvent !== ev) return; const bs = this.buttons; const x = ev.kind === 'shop' || ev.kind === 'shrine' ? bs[bs.length - 1] : bs[1]; if (x) x.onClick(); }, 20);
      return;
    }
    const next = this.expNext();
    next.forEach(i => { const c = e.col + 1; const [x, y] = nodeXY(c, i, e.cols[c].length);
      b.push(new Button(x - 12, y - 12, 24, 24, '', () => { this.expSel = { c, i }; sfx.nav(); this.go('expedition'); }, { hidden: true })); });
    if (this.expSel && next.includes(this.expSel.i) && this.expSel.c === e.col + 1)
      b.push(new Button(DW - 84, H - 22, 80, 18, 'GO >', () => this.enterStop(this.expSel.c, this.expSel.i), { style: 'go' }));
    this.buttons = b;
    if (this.input.bot && !e.cleared && e.col >= 0) setTimeout(() => { if (this.screen === 'expedition' && this.save.exp === e) this.expFight(); }, 20);
    if (this.input.bot && next.length) setTimeout(() => { if (this.screen === 'expedition' && !this.expEvent && this.save.exp === e) this.enterStop(e.col + 1, next[0]); }, 20);
  },
  expEventButtons(ev) {
    const e = this.save.exp, c = e.carry, cx = DW / 2, b = [];
    const opt = (k, label, fn, style) => b.push(new Button(cx - 110, 112 + k * 24, 220, 20, label, fn, { style }));
    if (ev.kind === 'boon') {
      ev.cards.forEach((card, i) => b.push(new Button(cx - 165 + i * 112, 64, 106, 96, '', () => { this.carryCard(card.id); sfx.boon(); ev.then(); }, {
        kind: 'tile', extra: (ctx, bt, py) => {
          ctx.drawImage(this.assets.icons[card.icon], bt.x + 37, py + 8, 32, 32);
          drawText(ctx, card.name, bt.x + 53, py + 48, { align: 'center', color: INK, outline: null });
          const txt = card.id === 'men' ? `+${this.boonMen()} TROOPS` : card.desc(0); const words = txt.split(' '); let line = '', ly = py + 62;
          for (const w of words) { if ((line + ' ' + w).trim().length > 15) { drawText(ctx, line, bt.x + 53, ly, { align: 'center', color: INK_SOFT, outline: null }); ly += 10; line = w; } else line = (line + ' ' + w).trim(); }
          if (line) drawText(ctx, line, bt.x + 53, ly, { align: 'center', color: INK_SOFT, outline: null });
        } })));
    } else if (ev.kind === 'treasure') {
      opt(0, 'OPEN THE CHEST', () => this.offerBoons(() => this.resolveStop()), 'go');
    } else if (ev.kind === 'camp') {
      const heal = Math.max(5, Math.round(c.count * 0.3));
      opt(0, `REST: +${heal} TROOPS`, () => { this.carryAdd(heal); sfx.heal(); this.resolveStop(); }, 'go');
      opt(1, (c.wlv || 1) >= 6 ? 'TRAIN: ATTACK LEVEL IS MAXED' : 'TRAIN: ATTACK LEVEL +1', () => { if ((c.wlv || 1) < 6) { c.wlv = (c.wlv || 1) + 1; sfx.weapon(); } this.resolveStop(); });
    } else if (ev.kind === 'shrine') {
      const s = ev.shrine;
      if (s.act === 'armory' && e.gold < 30) opt(0, 'NOT ENOUGH SUPPLIES', () => {}, 'plain');
      else opt(0, s.yes, () => {
        if (s.act === 'oath') { this.carryScale(0.75); this.offerBoons(() => this.resolveStop()); return; }
        if (s.act === 'dice') { const even = ev.rng() < 0.5; this.carryScale(even ? 2 : 0.5); if (even) sfx.coins(); else sfx.gateBad(); this.toasts.push({ text: even ? 'EVEN! TROOPS DOUBLED' : 'ODD... HALF LOST', sub: `SQUAD: ${c.count}`, t: 0 }); }
        if (s.act === 'armory') { e.gold -= 30; c.wlv = Math.min(6, (c.wlv || 1) + 2); sfx.weapon(); }
        if (s.act === 'recruits') { this.carryAdd(8 + Math.round(e.base / 4)); sfx.pickup(); }
        this.resolveStop();
      }, 'go');
      opt(1, s.alt || 'LEAVE', () => { if (s.act === 'recruits') { e.gold += 30; sfx.coins(); } this.resolveStop(); });
    } else if (ev.kind === 'shop') {
      const spec = TROOP_ORDER.filter(t => (this.save.camp[t] || 0) > 0);
      const items = [
        { label: `+10 TROOPS`, cost: 25, fn: () => this.carryAdd(10) },
        { label: 'ATTACK LEVEL +1', cost: 60, ok: (c.wlv || 1) < 6, fn: () => { c.wlv = (c.wlv || 1) + 1; } },
        { label: '+15 SHIELD', cost: 20, fn: () => { c.shield = (c.shield || 0) + 15; } },
        spec.length ? { label: `+3 ${TROOPS[spec[0]].name[this.fi]}`, cost: 40, fn: () => { const t = spec[(ev.rng() * spec.length) | 0]; c.mix[t] = (c.mix[t] || 0) + 3; this.carryAdd(3); c.mix[t] = Math.min(c.mix[t], c.count); } }
                    : { label: 'A BOON', cost: 55, fn: () => this.offerBoons(() => { this.expEvent = { kind: 'shop', rng: ev.rng }; this.go('expedition'); }) },
      ];
      items.forEach((it, k) => b.push(new Button(cx - 110, 64 + k * 24, 220, 20, `${it.label}  -  ${it.cost}`, () => {
        if (e.gold < it.cost || it.ok === false) { sfx.gateBad(); return; }
        e.gold -= it.cost; sfx.build(); it.fn(); this.persist(); if (this.expEvent && this.expEvent.kind === 'shop') this.go('expedition');
      }, { disabled: e.gold < it.cost || it.ok === false })));
      b.push(new Button(cx - 50, 164, 100, 20, 'DONE', () => this.resolveStop(), { style: 'go' }));
    }
    return b;
  },

  drawExpedition(ctx) {
    const e = this.save.exp; if (!e) return;
    ctx.fillStyle = 'rgba(10,8,6,0.35)'; ctx.fillRect(-this.ox, 0, W, H);
    ribbon(ctx, 'EXPEDITION', DW / 2, 4, 2);
    // squad and supplies
    const c = e.carry;
    hudChip(ctx, 4, 30, DW - 112, 18);
    drawText(ctx, c ? `SQUAD ${c.count}  ATK LV ${c.wlv || 1}  BOONS ${c.cards.length}` : 'SQUAD: FROM YOUR TOWN', 10, 35, { color: INK, outline: null });
    hudChip(ctx, DW - 104, 30, 100, 18); const mk = this.assets.map.marks.bag_gold;
    if (mk) ctx.drawImage(mk, DW - 99, 33, 9, 11);
    drawText(ctx, `SUPPLIES ${e.gold}`, DW - 86, 35, { color: PAL.gold, outline: null });
    if (c) { let x = 184; for (const t of TROOP_ORDER) if (c.mix[t]) {   // specialists: portrait and number
      const sh = TROOPS[t].sheet[this.save.faction], m = this.assets.manifest.chars[sh];
      ctx.drawImage(this.assets.chars[sh], Math.round(m.ax - 8), m.anims.idle.row * m.fh + Math.round(m.ay - 19), 16, 16, x, 31, 16, 16);
      drawText(ctx, String(c.mix[t]), x + 17, 35, { color: INK, outline: null }); x += 22 + String(c.mix[t]).length * 6; } }
    // roads
    const next = this.expNext();
    for (let col = 0; col < EXP.cols - 1; col++) e.cols[col].forEach((node, i) => {
      const [x0, y0] = nodeXY(col, i, e.cols[col].length);
      for (const j of node.links) {
        const [x1, y1] = nodeXY(col + 1, j, e.cols[col + 1].length);
        const live = col === e.col && i === e.at && e.cleared;
        const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 4);
        for (let k = 1; k < n; k++) if (k % 2) { const px = Math.round(x0 + (x1 - x0) * k / n), py = Math.round(y0 + (y1 - y0) * k / n);
          ctx.fillStyle = 'rgba(30,20,12,0.6)'; ctx.fillRect(px - 1, py - 1, 4, 4);
          ctx.fillStyle = live ? '#ffe9a8' : col < e.col ? '#8a7a60' : '#e8dcc0'; ctx.fillRect(px, py, 2, 2); }
      }
    });
    // stops
    e.cols.forEach((col, ci) => col.forEach((node, i) => {
      const [x, y] = nodeXY(ci, i, col.length); const K = EXP.kinds[node.kind] || EXP.kinds.fight;
      const here = ci === e.col && i === e.at, past = ci < e.col || (here && e.cleared), open = ci === e.col + 1 && next.includes(i);
      const sel = this.expSel && this.expSel.c === ci && this.expSel.i === i;
      const r = node.kind === 'boss' ? 12 : 9, pulse = open ? Math.round(Math.sin(this.t * 6) + 1) : 0;
      ctx.fillStyle = '#2a1c12'; ctx.fillRect(x - r - 1 - pulse, y - r - 1 - pulse, (r + 1 + pulse) * 2, (r + 1 + pulse) * 2);
      ctx.fillStyle = here ? '#e8b030' : open ? (sel ? '#ffe9a8' : '#f4e4c0') : past ? '#8a7a60' : '#5a5048';
      ctx.fillRect(x - r - pulse, y - r - pulse, (r + pulse) * 2, (r + pulse) * 2);
      const colr = node.kind === 'elite' || node.kind === 'boss' ? 'red' : past ? 'grey' : 'white';
      const img = this.assets.map.marks[`${K.icon}_${here ? 'gold' : colr}`];
      if (img) ctx.drawImage(img, x - img.width, y - img.height, img.width * 2, img.height * 2);
    }));
    // the champion stands on the current stop
    if (e.col >= 0) { const [x, y] = nodeXY(e.col, e.at, e.cols[e.col].length); this.drawChar(ctx, this.hero().sheet, 'idle', x, y - 10, { speed: 5 }); }
    // what the selected stop is
    const s = this.expSel && next.includes(this.expSel.i) && this.expSel.c === e.col + 1 ? this.expSel : null;
    hudChip(ctx, 78, H - 22, DW - 166, 18);
    if (s) { const node = e.cols[s.c][s.i], K = EXP.kinds[node.kind] || EXP.kinds.fight; const fight = ['fight', 'elite', 'boss'].includes(node.kind);
      drawText(ctx, `${K.name}${fight ? ` (LV ${EXP.L(e.base, s.c, node.kind)})` : ''}: ${K.desc}`, 84, H - 17, { color: INK, outline: null }); }
    else drawText(ctx, e.cleared ? (next.length ? 'TAP A LIT STOP TO CHOOSE YOUR ROAD' : '') : 'FINISH THIS STOP', 84, H - 17, { color: INK_SOFT, outline: null });
    if (this.expEvent) this.drawExpEvent(ctx, this.expEvent);
  },
  drawExpEvent(ctx, ev) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(-this.ox, 0, W, H);
    const cx = DW / 2;
    if (ev.kind === 'boon') { panel(ctx, cx - 176, 40, 352, 128); drawText(ctx, 'CHOOSE A BOON', cx, 48, { align: 'center', color: PAL.accent, outline: null }); return; }
    panel(ctx, cx - 124, 44, 248, ev.kind === 'shop' ? 146 : 120);
    const t = (s, y, c = INK) => drawText(ctx, s, cx, y, { align: 'center', color: c, outline: null });
    if (ev.kind === 'treasure') { t('TREASURE!', 54, PAL.accent); t(`YOU FIND ${ev.found} SUPPLIES`, 72); t('AND A CHEST WITH A BOON INSIDE.', 84, INK_SOFT); }
    else if (ev.kind === 'camp') { t('CAMPFIRE', 54, PAL.accent); t('A QUIET NIGHT BEFORE THE WARLORD.', 72, INK_SOFT); t('REST THE SQUAD, OR DRILL THEM.', 84, INK_SOFT); }
    else if (ev.kind === 'shrine') { t(ev.shrine.name, 54, PAL.accent); ev.shrine.text.forEach((l, k) => t(l, 72 + k * 12, INK_SOFT)); }
    else if (ev.kind === 'shop') { t(`TRADER  -  YOU HAVE ${this.save.exp.gold} SUPPLIES`, 52, PAL.accent); }
  },
};
