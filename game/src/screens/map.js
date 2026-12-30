// Story map, side quests, curses, story cards (MIT). Methods mixed into App (see main.js).

import { W, H, DW, MAX_LEVEL, FACTIONS, CURSES, curseBonus, SIDE_QUESTS } from '../data.js';
import { STORY, storyDue } from '../story.js';
import { drawText, wrapText } from '../font.js';
import { setLoop, sfx } from '../audio.js';
import { INK, PAL, panel, smallTile, ribbon, drawStar, Button, INK_SOFT } from '../ui.js';

export const MapScreen = {
  // ----- story-mode world map -----
  mapData() { return this.assets.manifest.map && this.assets.manifest.map[this.save.faction]; },
  buildMap() {
    const md = this.mapData(); if (!md) { this.go('camp'); return; }
    // opening the map: select and centre your next level; after a win, walk there first
    const cur = Math.min(this.save.unlocked, MAX_LEVEL);
    this.mapVel = 0; this.mapAnim = null; this.mapSide = null;
    const w = this.save.mapWalk;
    if (w && !this.input.bot && w.to <= MAX_LEVEL) {
      this.save.mapWalk = null; this.persist();
      this.mapAnim = { t: 0, from: w.from, to: w.to, clear: w.clear ? Math.floor((w.from - 1) / 20) : -1, walk0: w.clear ? 1.5 : 0.15 };
      this.mapSel = w.from; this.centerMap(w.from);
      this.buttons = [new Button(4, H - 28, 76, 22, 'SKIP >', () => this.finishMapAnim())];
      return;
    }
    this.mapSel = cur; this.centerMap(cur);
    this.mapButtons(); this.checkStarRewards();
  },
  // every chapter has 60 stars (20 levels x 3); collecting them all pays out once
  chapterStars(r) { let n = 0; for (let L = r * 20 + 1; L <= r * 20 + 20; L++) n += this.save.stars[L] || 0; return n; },
  checkStarRewards() {
    const sv = this.save; sv.starReward = sv.starReward || {};
    for (let r = 0; r < 5; r++) if (!sv.starReward[r] && this.chapterStars(r) >= 60) {
      const c = 1000 * (r + 1); sv.starReward[r] = 1; sv.coins += c;
      this.toasts.push({ text: `CHAPTER ${r + 1}: ALL 60 STARS!`, sub: `+${c} COINS`, t: 0 }); sfx.coins();
    }
    this.persist();
  },
  finishMapAnim() {
    const a = this.mapAnim; if (!a) return;
    this.mapAnim = null; this.mapSel = a.to; this.centerMap(a.to); this.mapButtons(); setLoop('walk', null);
    const due = storyDue(this.save); if (due !== undefined) this.showStory(due, true);
  },
  updateMap(dt) {
    const md = this.mapData(); if (!md) return;
    const a = this.mapAnim;
    if (a) {
      a.t += dt;
      const walkT = 1.1, p = Math.max(0, Math.min(1, (a.t - a.walk0) / walkT));
      const [x0, y0] = md.nodes[a.from], [x1, y1] = md.nodes[a.to];
      a.x = x0 + (x1 - x0) * p; a.y = y0 + (y1 - y0) * p; a.flip = x1 < x0;
      if (a.clear >= 0 && a.t < a.walk0) {   // stronghold crumbling: shake, flashes, dust
        if (!a.boom) { a.boom = 1; sfx.crumble(); this.vibrate([60, 40, 90]); }
        if (Math.random() < dt * 6) sfx.crate(true);
      }
      if (a.t > a.walk0 && !a.stepped) { a.stepped = 1; setLoop('walk', this.save.faction === 'them' ? 'march_loop' : 'walk_loop'); }
      if (p >= 1 && a.stepped === 1) { a.stepped = 2; setLoop('walk', null); sfx.pickup(); }
      this.mapX = Math.max(0, Math.min(md.w - W, a.x - W / 2));
      if (a.t >= a.walk0 + walkT + 0.25) this.finishMapAnim();
      return;
    }
    // momentum after a flick
    if (!this.mapDrag && Math.abs(this.mapVel || 0) > 1) {
      this.mapX = Math.max(0, Math.min(md.w - W, this.mapX - this.mapVel * dt)); this.mapVel *= Math.pow(0.04, dt);
    }
  },
  // side quests: a marker off the road per chapter, opened once you clear that chapter's 10th level
  sideOpen(q) { return this.save.unlocked > q.opensAfter; },
  cycleHero() {
    const ids = FACTIONS[this.save.faction].heroes.filter(id => this.save.heroes[id] && this.save.heroes[id].u);
    if (ids.length < 2) { sfx.click(); return; }
    this.save.hero = ids[(ids.indexOf(this.save.hero) + 1) % ids.length]; this.persist(); sfx.armor();
  },
  mapButtons() {
    if (this.mapCurses) return this.curseButtons();
    if (this.mapSide !== undefined && this.mapSide !== null) return this.sideButtons();
    const L = this.mapSel; const locked = L > this.save.unlocked;
    this.buttons = [
      new Button(4, H - 28, 76, 22, '< CAMP', () => this.go('camp')),
      new Button(84, H - 28, 60, 22, 'STORY', () => this.showStory(Math.min(4, Math.floor((L - 1) / 20)), false)),
      new Button(DW - 88, H - 28, 84, 22, locked ? 'LOCKED' : 'PLAY >', () => this.startGame({ level: L }), { style: locked ? 'plain' : 'go', disabled: locked }),
      this.heroButton(),
      this.curseButton(),
    ];
  },
  curseButton() {
    const b = curseBonus(this.save.curses);
    return new Button(4, 28, 112, 16, b ? `CURSED: +${Math.round(b * 100)}% COINS` : 'CURSES: OFF', () => { this.mapCurses = true; this.mapButtons(); },
      { kind: 'tile', fill: b ? PAL.boss : PAL.fill, edgeC: b ? PAL.bossEdge : PAL.edge });
  },
  curseButtons() {   // optional handicaps for story levels, each worth extra coins
    const cs = this.save.curses || (this.save.curses = {}); const cx = DW / 2;
    this.buttons = CURSES.map((c, i) => new Button(cx - 120, 52 + i * 30, 240, 26, '', () => { cs[c.id] = !cs[c.id]; this.persist(); this.mapButtons(); }, {
      kind: 'tile', fill: cs[c.id] ? PAL.boss : PAL.fill, edgeC: cs[c.id] ? PAL.bossEdge : PAL.edge,
      extra: (ctx, bt, py) => {
        ctx.fillStyle = '#2a1c12'; ctx.fillRect(bt.x + 8, py + 8, 10, 10); ctx.fillStyle = cs[c.id] ? PAL.accent : PAL.off; ctx.fillRect(bt.x + 9, py + 9, 8, 8);
        drawText(ctx, c.name, bt.x + 26, py + 5, { color: INK, outline: null });
        drawText(ctx, c.desc, bt.x + 26, py + 15, { color: INK_SOFT, outline: null });
        drawText(ctx, `+${Math.round(c.bonus * 100)}% COINS`, bt.x + bt.w - 8, py + 10, { align: 'right', color: PAL.gold, outline: null });
      } }));
    this.buttons.push(new Button(cx - 50, 146, 100, 22, 'DONE', () => { this.mapCurses = false; this.mapButtons(); }, { style: 'go' }));
  },
  heroButton() {
    const h = this.hero();
    return new Button(4, 4, 112, 22, '', () => { this.cycleHero(); this.mapButtons(); }, { kind: 'tile',
      extra: (c, bt, py) => { this.drawChar(c, h.sheet, 'idle', bt.x + 12, py + 21, { speed: 6 });
        drawText(c, h.name.toUpperCase(), bt.x + 30, py + 4, { color: INK, outline: null });
        drawText(c, 'TAP: SWAP', bt.x + 30, py + 13, { color: INK_SOFT, outline: null }); } });
  },
  sideButtons() {
    const q = SIDE_QUESTS[this.mapSide]; const open = this.sideOpen(q);
    this.buttons = [
      new Button(4, H - 28, 76, 22, '< BACK', () => { this.mapSide = null; this.mapButtons(); }),
      new Button(DW - 88, H - 28, 84, 22, open ? 'GO >' : 'LOCKED', () => this.startGame({ level: q.level, side: q }), { style: open ? 'go' : 'plain', disabled: !open }),
      this.heroButton(),
    ];
  },
  centerMap(L) { const md = this.mapData(); this.mapX = Math.max(0, Math.min(md.w - W, md.nodes[L][0] - W / 2)); },
  mapSelect(L, center) {
    this.mapSide = null; this.mapSel = Math.max(1, Math.min(MAX_LEVEL, L)); if (center) this.centerMap(this.mapSel);
    sfx.nav(); this.mapButtons();
  },
  mapTap(rx, ry) {
    const md = this.mapData(); let best = 0, bd = 14 * 14;
    const sides = md.sides || [];
    for (let i = 0; i < sides.length; i++) {
      const [sx, sy] = sides[i]; if ((sx - this.mapX - rx) ** 2 + (sy - 6 - ry) ** 2 < 12 * 12) { this.mapSide = i; sfx.nav(); this.mapButtons(); return; }
    }
    this.mapSide = null;
    for (let L = 1; L <= MAX_LEVEL; L++) { const [nx, ny] = md.nodes[L]; const d = (nx - this.mapX - rx) ** 2 + (ny - ry) ** 2; if (d < bd) { bd = d; best = L; } }
    if (best) this.mapSelect(best, false);
  },
  drawMapWorld(ctx) {
    const md = this.mapData(); const f = this.save.faction; const img = this.assets.map[f];
    const mx = Math.round(this.mapX); ctx.drawImage(img, -mx, 0);
    const un = this.save.unlocked, M = this.assets.map.marks, t = this.t;
    // fog over regions not yet reached
    const reg = Math.min(4, Math.floor((Math.min(un, MAX_LEVEL) - 1) / 20));
    if (reg < 4) {
      const fx = md.regions[reg + 1][0] - mx;
      ctx.fillStyle = 'rgba(12,8,20,0.55)'; ctx.fillRect(fx, 0, W - fx + 2, H);
      ctx.fillStyle = 'rgba(12,8,20,0.25)'; for (let y = 0; y < H; y += 2) ctx.fillRect(fx - 6, y, 6, 1);
    }
    // strongholds you have broken: ruined sprite + drifting smoke; the one breaking right now shakes and puffs
    const a = this.mapAnim; const holds = md.holds || []; const ruins = this.assets.map['ruin_' + f] || [];
    holds.forEach((h, r) => {
      const broken = un > (r + 1) * 20; if (!broken || !ruins[r]) return;
      const anim = a && a.clear === r; const at = anim ? Math.min(1, a.t / a.walk0) : 1;
      let hx = h.x - mx, hy = h.y;
      if (anim && at < 1) { hx += Math.round((Math.random() - 0.5) * 4 * (1 - at)); hy += Math.round((Math.random() - 0.5) * 3 * (1 - at)); }
      if (!anim || at > 0.45) ctx.drawImage(ruins[r], hx, hy);
      else if (Math.floor(a.t * 12) % 2 === 0) { ctx.fillStyle = 'rgba(255,240,200,0.55)'; ctx.fillRect(hx, hy, h.w, h.h); }
      // smoke
      for (let k = 0; k < (anim ? (this.settings.lite ? 6 : 14) : (this.settings.lite ? 2 : 4)); k++) {
        const ph = (t * (anim ? 0.9 : 0.35) + k * 0.37) % 1; const sx = hx + h.w * (0.2 + 0.6 * ((k * 0.61) % 1)) + Math.sin(t * 2 + k) * 3 * ph;
        const sy = hy + h.h * 0.4 - ph * (anim ? 40 : 22); const sz = anim ? 3 + ph * 5 : 2 + ph * 3;
        ctx.fillStyle = `rgba(${anim ? '120,110,100' : '90,84,80'},${(1 - ph) * (anim ? 0.6 : 0.35)})`; ctx.fillRect(Math.round(sx - sz / 2), Math.round(sy - sz / 2), Math.round(sz), Math.round(sz));
      }
    });
    // side quests
    const sides = md.sides || [];
    sides.forEach(([sx, sy], i) => {
      const q = SIDE_QUESTS[i]; const open = this.sideOpen(q); const done = this.save.sides && this.save.sides[i];
      const k = (q.type === 'treasure' ? 'quest_' : 'alert_') + (done ? 'gold' : open ? 'red' : 'grey');
      const x = sx - mx, y = sy - (open && !done ? Math.round(Math.abs(Math.sin(t * 3 + i)) * 2) : 0);
      if (x < -12 || x > W + 12) return;
      const im = M[k]; if (im) ctx.drawImage(im, Math.round(x - im.width / 2), Math.round(y - im.height));
      if (this.mapSide === i) { ctx.strokeStyle = '#fff4dc'; ctx.strokeRect(x - 8.5, y - 15.5, 17, 19); }
    });
    // level stops along the road
    const icon = (k, x, y) => { const im = M[k]; if (im) ctx.drawImage(im, Math.round(x - im.width / 2), Math.round(y - im.height + 3)); };
    const [hx, hy] = md.nodes[0]; icon('house_white', hx - mx, hy);
    for (let L = 1; L <= MAX_LEVEL; L++) {
      const x = md.nodes[L][0] - mx, y = md.nodes[L][1]; if (x < -12 || x > W + 12) continue;
      const done = L < un, cur = L === un, col = done ? 'gold' : cur ? 'white' : 'grey';
      if (L % 20 === 0) icon('crown_' + (done ? 'gold' : cur ? 'red' : 'grey'), x, y - 2);
      else if (L % 5 === 0) icon('skull_' + (done ? 'gold' : cur ? 'red' : 'grey'), x, y - 1);
      else if (done) {   // cleared: a tick (white tick = all 3 stars)
        ctx.fillStyle = '#2a1c12'; ctx.fillRect(x - 4, y - 4, 9, 9); ctx.fillStyle = '#e8b030'; ctx.fillRect(x - 3, y - 3, 7, 7);
        ctx.fillStyle = (this.save.stars[L] || 0) >= 3 ? '#fff4dc' : '#5a3a10';
        ctx.fillRect(x - 2, y, 1, 1); ctx.fillRect(x - 1, y + 1, 1, 1); ctx.fillRect(x, y, 1, 1); ctx.fillRect(x + 1, y - 1, 1, 1); ctx.fillRect(x + 2, y - 2, 1, 1);
      } else if (cur) {
        ctx.fillStyle = '#2a1c12'; ctx.fillRect(x - 4, y - 4, 9, 9); ctx.fillStyle = '#fff4dc'; ctx.fillRect(x - 3, y - 3, 7, 7);
      } else {   // locked: a little padlock
        ctx.fillStyle = '#2a1c12'; ctx.fillRect(x - 3, y - 1, 7, 6); ctx.fillRect(x - 2, y - 4, 5, 1); ctx.fillRect(x - 2, y - 4, 1, 3); ctx.fillRect(x + 2, y - 4, 1, 3);
        ctx.fillStyle = '#8a8478'; ctx.fillRect(x - 2, y, 5, 4); ctx.fillStyle = '#2a1c12'; ctx.fillRect(x, y + 1, 1, 2);
      }
      if (cur && Math.floor(t * 3) % 2 === 0) { ctx.strokeStyle = '#fff4dc'; ctx.strokeRect(x - 6.5, y - 6.5, 13, 13); }
    }
    // your champion stands on the selected stop (or walks the road after a win)
    let [sx, sy] = this.mapSide !== null && this.mapSide !== undefined ? [sides[this.mapSide][0] - 13, sides[this.mapSide][1] + 2] : md.nodes[this.mapSel];
    const walking = a && a.t > a.walk0;
    if (a) { sx = a.x; sy = a.y; }
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(Math.round(sx - mx - 6), Math.round(sy - 1), 12, 3);
    this.drawChar(ctx, this.hero().sheet, walking ? 'walk' : 'idle', sx - mx, sy - 4 - (walking ? 0 : Math.round(Math.abs(Math.sin(t * 4)) * 2)), { speed: walking ? 10 : 6, flip: a ? a.flip : false });
    if (a && a.clear >= 0 && a.t < a.walk0 + 0.6) {
      const f2 = Math.min(1, a.t / 0.3) * Math.max(0, 1 - (a.t - a.walk0) / 0.6);
      ctx.globalAlpha = f2; drawText(ctx, 'STRONGHOLD BROKEN!', W / 2, 70, { align: 'center', scale: 2, color: '#ffd34d', outline: '#2a1206' }); ctx.globalAlpha = 1;
    }
  },
  drawMap(ctx) {
    const md = this.mapData(); if (!md) return;
    const L = this.mapSel; const reg = Math.min(4, Math.floor((L - 1) / 20));
    const names = this.assets.biomeSet(this.save.faction);
    if (!this.story) ribbon(ctx, `CHAPTER ${reg + 1}: ${names[reg].name.toUpperCase()}`, DW / 2, 4, 1);
    this.coinBadge(ctx, DW - 74, 4, this.save.coins);
    const cs = this.chapterStars(reg), full = this.save.starReward && this.save.starReward[reg];
    smallTile(ctx, DW - 74, 22, 70, 16, PAL.fill, PAL.edge); drawStar(ctx, DW - 71, 25, cs > 0, 1);
    drawText(ctx, full ? `${cs}/60 DONE` : `${cs}/60`, DW - 58, 27, { color: full ? PAL.good : INK, outline: null });
    // selected stop info, between the buttons
    if (this.mapAnim) return;
    if (this.mapCurses) {
      ctx.fillStyle = 'rgba(10,6,4,0.55)'; ctx.fillRect(-this.ox, 0, W, H);
      panel(ctx, DW / 2 - 132, 30, 264, 146, { ornate: false });
      drawText(ctx, 'CURSES  (STORY LEVELS ONLY)', DW / 2, 38, { align: 'center', color: PAL.accent, outline: null });
      return;
    }
    if (this.mapSide !== null && this.mapSide !== undefined) {
      const q = SIDE_QUESTS[this.mapSide]; const done = this.save.sides && this.save.sides[this.mapSide];
      smallTile(ctx, 84, H - 28, DW - 176, 22, PAL.fill, PAL.edge);
      drawText(ctx, q.name, 90, H - 24, { color: PAL.accent, outline: null });
      drawText(ctx, this.sideOpen(q) ? (done ? q.desc : `FIRST CLEAR: +${q.reward} COINS`) : `CLEAR LEVEL ${q.opensAfter} TO OPEN`, 90, H - 14, { color: INK_SOFT, outline: null });
      return;
    }
    const st = this.save.stars[L] || 0; const locked = L > this.save.unlocked;
    const kind = L % 20 === 0 ? 'CHAPTER BOSS' : L % 5 === 0 ? 'BOSS' : '3 WAVES';
    smallTile(ctx, 148, H - 28, DW - 240, 22, PAL.fill, PAL.edge);
    drawText(ctx, `LEVEL ${L}`, 154, H - 24, { color: INK, outline: null });
    drawText(ctx, locked ? 'LOCKED' : kind, 154, H - 14, { color: L % 5 === 0 ? PAL.accent : INK_SOFT, outline: null });
    if (!locked) for (let s = 0; s < 3; s++) drawStar(ctx, DW - 124 + s * 12, H - 22, s < st, 1);
  },

  // ----- story cards -----
  showStory(i, markSeen) {
    const big = !!this.settings.bigText;
    const lines = wrapText(STORY[this.save.faction][i].text, big ? 24 : 44), per = big ? 5 : 9;
    const pages = []; for (let k = 0; k < lines.length; k += per) pages.push(lines.slice(k, k + per));
    this.story = { i, pages, page: 0, big, mark: markSeen }; sfx.sting(this.save && this.save.faction === 'them');
    this.storyPrev = this.buttons; this.storyButtons();
  },
  storyButtons() {   // large text splits a card into pages
    const s = this.story; const last = s.page >= s.pages.length - 1;
    this.buttons = [new Button(DW / 2 - 60, 166, 120, 22, last ? 'CONTINUE' : 'NEXT >', () => {
      if (last) this.closeStory(); else { s.page++; this.storyButtons(); }
    }, { style: 'go' })];
    if (s.pages.length > 1) this.buttons.push(new Button(DW / 2 + 66, 168, 44, 18, `${s.page + 1}/${s.pages.length}`, () => {}, { kind: 'tile', disabled: true }));
  },
  closeStory() {
    const s = this.story; this.story = null;
    if (s && s.mark) { const sv = this.save; sv.story = sv.story || {}; if (!Array.isArray(sv.story.seen)) sv.story.seen = []; if (!sv.story.seen.includes(s.i)) sv.story.seen.push(s.i); this.persist(); }
    this.go(this.screen);
  },
  drawStory(ctx) {
    const s = this.story; const card = STORY[this.save.faction][s.i];
    ctx.fillStyle = 'rgba(10,6,4,0.6)'; ctx.fillRect(-this.ox, 0, W, H);
    panel(ctx, 40, 26, DW - 80, 168, { ornate: false });
    ribbon(ctx, card.title, DW / 2, 18, 1);
    const lines = s.pages[s.page] || [];
    if (s.big) lines.forEach((ln, k) => drawText(ctx, ln, DW / 2, 52 + k * 21, { align: 'center', scale: 2, color: INK, outline: null }));
    else lines.forEach((ln, k) => drawText(ctx, ln, DW / 2, 54 + k * 12, { align: 'center', color: INK, outline: null }));
  },
};
