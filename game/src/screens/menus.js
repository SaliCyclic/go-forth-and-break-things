// Title, options, credits, save slots, faction pick (MIT). Methods mixed into App (see main.js).

import { H, DW, MAX_LEVEL, FACTIONS, HEROES } from '../data.js';
import { drawText } from '../font.js';
import { setSfx, setMusic, sfx } from '../audio.js';
import { INK, PAL, panel, ribbon, shortNum, Button, INK_SOFT, setColorblind } from '../ui.js';
import { openLink } from '../assets.js';
import { SLOT_KEY, newSave, writeJSON, loadSlot, encodeSave, decodeSave, codeDialog } from '../save.js';

// Art credits shown in-game (Title > Credits). Keep in sync with CREDITS.md.
const CREDITS = [
  { what: 'HEROES & ENEMIES: TINY RPG CHARACTERS 01-02', who: 'ZERIE', url: 'https://zerie.itch.io/tiny-rpg-character-asset-pack' },
  { what: 'BOSSES: EVIL WIZARDS, KING, HUNTRESS...', who: 'LUIZMELO', lic: 'CC0', url: 'https://luizmelo.itch.io/' },
  { what: 'CAMP VILLAGERS: MINIFOLKS VILLAGERS', who: 'LYASEEK', url: 'https://lyaseek.itch.io/minifvillagers' },
  { what: 'SPELL & HIT EFFECTS: PVFX FOUNDRY', who: 'NERIJS', lic: 'CC0', url: 'https://nerijs.itch.io/pvfx-foundry' },
  { what: 'HORDE BACKDROPS: MOUNTAIN DUSK, ROCKY PASS...', who: 'ANSIMUZ', lic: 'CC0', url: 'https://ansimuz.itch.io/' },
  { what: 'REALM BACKDROPS & SKILL / LOOT ICONS', who: 'CRAFTPIX.NET', url: 'https://craftpix.net/freebies/' },
  { what: 'CRATES, BARRELS & ROCKS: TOP DOWN BASIC', who: 'CAINOS', url: 'https://cainos.itch.io/pixel-art-top-down-basic' },
  { what: 'LIGHT THEME: PAPER UI SYSTEM', who: 'HUMBLE PIXEL', url: 'https://humblepixel.itch.io/pocket-inventory-series-5-player-status' },
  { what: 'DARK THEME: DARK AGES UI', who: 'HYPNOBIUS', url: 'https://hypnobius.itch.io/dark-ages-ui' },
  { what: 'VOID TYRANT: GHOST PIXEL ANIMATION (DARK)', who: 'TOFFEECRAFT', url: 'https://toffeecraft.itch.io/ghost-pixel-animation-dark' },
  { what: 'MAP & TOWN: PIXEL MAP CREATOR', who: 'PONETI', url: 'https://poneti.itch.io/pixel-map-creator' },
  { what: 'SOUND EFFECTS', who: 'ALKAKRAB', url: 'https://alkakrab.itch.io' },
  { what: 'MUSIC: CHIPTUNE ADVENTURE MUSIC PACK', who: 'PHILIP ZUBARIK' },
  { what: 'SPIKE & FIRE TRAPS: ANIMATED TRAPS', who: 'STEALTHIX', lic: 'CC0', url: 'https://stealthix.itch.io/animated-traps' },
  { what: 'CODE, FONT, SOUND, MUSIC & TOWN', who: 'GO FORTH AND BREAK THINGS', lic: 'MIT', url: 'https://github.com/SaliCyclic/go-forth-and-break-things' },
];

export const MenuScreens = {

  // ----- title -----
  buildTitle() {
    const cx = DW / 2;
    this.buttons = [
      new Button(cx - 70, 110, 140, 22, 'PLAY', () => this.go('slots'), { style: 'go', scale: 1 }),
      new Button(cx - 104, 138, 100, 22, 'OPTIONS', () => this.go('options')),
      new Button(cx + 4, 138, 100, 22, 'CREDITS', () => { this.creditPage = 0; this.go('credits'); }),
    ];
  },
  // ----- options -----
  buildOptions() {
    const S = this.settings; const cx = DW / 2;
    const row = (i, label, value, fn) => new Button(cx - 110, 30 + i * 19, 220, 17, `${label}: ${value}`, () => { fn(); this.persistSettings(); this.go('options'); }, { kind: 'tile' });
    this.buttons = [
      row(0, 'SOUND', S.sfx ? 'ON' : 'OFF', () => { S.sfx = !S.sfx; setSfx(S.sfx); }),
      row(1, 'MUSIC', S.music ? 'ON' : 'OFF', () => { S.music = !S.music; setMusic(S.music); }),
      row(2, 'THEME', { auto: 'AUTO', paper: 'LIGHT', dark: 'DARK' }[S.theme], () => { S.theme = { auto: 'paper', paper: 'dark', dark: 'auto' }[S.theme]; }),
      row(3, 'VIBRATION', S.vibe ? 'ON' : 'OFF', () => { S.vibe = !S.vibe; if (S.vibe) this.vibrate(30); }),
      row(4, 'SCREEN FLASH & SHAKE', S.calm ? 'REDUCED' : 'FULL', () => { S.calm = !S.calm; }),
      row(5, 'TUTORIAL HINTS', Object.keys(S.hints || {}).length ? 'SEEN' : 'READY', () => { S.hints = {}; }),
      row(6, 'STORY & HINT TEXT', S.bigText ? 'LARGE' : 'NORMAL', () => { S.bigText = !S.bigText; }),
      row(7, 'PERFORMANCE MODE', S.lite ? 'ON' : 'OFF', () => { S.lite = !S.lite; }),
      row(8, 'COLORBLIND MODE', S.cb ? 'ON' : 'OFF', () => { S.cb = !S.cb; setColorblind(S.cb); }),
      new Button(4, H - 26, 76, 22, '< BACK', () => this.go('title')),
    ];
  },

  // ----- credits -----
  buildCredits() {
    const per = 6, pages = Math.ceil(CREDITS.length / per), pg = this.creditPage || 0;
    const b = [new Button(4, H - 26, 76, 22, '< BACK', () => this.go('title'))];
    CREDITS.slice(pg * per, pg * per + per).forEach((c, i) => {
      if (c.url) b.push(new Button(DW - 64, 36 + i * 24, 50, 18, 'VISIT', () => openLink(c.url), { kind: 'tile' }));
    });
    if (pages > 1) b.push(new Button(DW - 80, H - 26, 76, 22, pg + 1 < pages ? 'MORE >' : '< FIRST', () => { this.creditPage = (pg + 1) % pages; this.go('credits'); }));
    this.buttons = b;
  },
  drawCredits(ctx) {
    const per = 6, pg = this.creditPage || 0;
    ribbon(ctx, 'CREDITS', DW / 2, 6, 2);
    panel(ctx, 6, 30, DW - 12, 152);
    CREDITS.slice(pg * per, pg * per + per).forEach((c, i) => {
      const y = 38 + i * 24;
      drawText(ctx, c.what, 22, y, { color: INK, outline: null });
      drawText(ctx, c.who + (c.lic ? '  (' + c.lic + ')' : ''), 22, y + 9, { color: c.url ? PAL.accent : INK_SOFT, outline: null });
      if (i < per - 1) { ctx.fillStyle = PAL.edge; ctx.globalAlpha = 0.25; ctx.fillRect(14, y + 19, DW - 28, 1); ctx.globalAlpha = 1; }
    });
    drawText(ctx, `${pg + 1}/${Math.ceil(CREDITS.length / per)}`, DW / 2, H - 17, { align: 'center', color: '#fff', outline: '#000' });
  },
  toggle(k) {
    this.settings[k] = !this.settings[k]; this.persistSettings();
    if (k === 'sfx') setSfx(this.settings.sfx); else setMusic(this.settings.music);
    this.go(this.screen);
  },

  // ----- save slots -----
  buildSlots() {
    const b = [];
    for (let n = 1; n <= 3; n++) {
      const s = loadSlot(n); const x = 22 + (n - 1) * 116;
      b.push(new Button(x, 40, 108, 126, '', () => {
        this.slot = n;
        if (s) { this.save = s; this.go('camp'); } else { this.save = null; this.go('faction'); }
      }, { kind: 'tile', extra: (ctx, bt, py) => this.drawSlotCard(ctx, bt, py, n, s) }));
      if (s) {
        b.push(new Button(x, 170, 52, 18, 'EXPORT', () => codeDialog({ title: `SAVE CODE - SLOT ${n}`, text: encodeSave(s), button: 'COPY',
          note: 'Copy this code, then use IMPORT on your other device.',
          onOk: (v, ta) => { ta.select(); try { navigator.clipboard.writeText(v).catch(() => document.execCommand('copy')); } catch (e) { try { document.execCommand('copy'); } catch (e2) { /* manual copy */ } } return 'Copied! (or select the text and copy it)'; } }), { kind: 'tile' }));
        b.push(new Button(x + 56, 170, 52, 18, this.confirmErase === n ? 'SURE?' : 'ERASE', () => {
          if (this.confirmErase === n) { try { localStorage.removeItem(SLOT_KEY(n)); } catch (e) { /* ignore */ } this.confirmErase = 0; sfx.gateBad(); }
          else this.confirmErase = n;
          this.go('slots');
        }, { kind: 'tile', ink: PAL.accent }));
      } else b.push(new Button(x + 24, 170, 60, 18, 'IMPORT', () => codeDialog({ title: `PASTE A SAVE CODE INTO SLOT ${n}`, button: 'LOAD',
        onOk: v => { const sv = decodeSave(v); if (!sv) return 'That code is not valid. Check it was copied completely.'; writeJSON(SLOT_KEY(n), sv); sfx.gateGood(); this.go('slots'); return true; } }), { kind: 'tile' }));
    }
    b.push(new Button(4, H - 26, 76, 22, '< BACK', () => this.go('title')));
    this.buttons = b;
  },
  drawSlotCard(ctx, bt, py, n, s) {
    const cx = bt.x + bt.w / 2;
    drawText(ctx, `SLOT ${n}`, cx, py + 6, { align: 'center', color: INK_SOFT, outline: null });
    if (!s) {
      drawText(ctx, 'NEW GAME', cx, py + 54, { align: 'center', scale: 1, color: INK, outline: null });
      drawText(ctx, '+', cx, py + 70, { align: 'center', scale: 3, color: PAL.good, outline: null });
      return;
    }
    const f = FACTIONS[s.faction]; const h = HEROES[s.hero];
    drawText(ctx, f.name, cx, py + 18, { align: 'center', color: PAL.accent, outline: null });
    this.drawChar(ctx, h.sheet, 'idle', cx, py + 70, { scale: 2 });
    drawText(ctx, h.name, cx, py + 76, { align: 'center', color: INK, outline: null });
    drawText(ctx, `LEVEL ${Math.min(s.unlocked, MAX_LEVEL)}/${MAX_LEVEL}`, cx, py + 90, { align: 'center', color: INK, outline: null });
    ctx.drawImage(this.assets.icons.coin, cx - 26, py + 101, 11, 11);
    drawText(ctx, shortNum(s.coins), cx - 12, py + 103, { color: PAL.gold, outline: null });
  },

  // ----- faction choice (new game) -----
  buildFaction() {
    const b = [];
    ['us', 'them'].forEach((f, i) => {
      b.push(new Button(26 + i * 174, 38, 158, 150, '', () => {
        this.save = newSave(f); this.persist(); sfx.gateGood(); this.go('camp');
      }, { kind: 'tile', extra: (ctx, bt, py) => {
        const F = FACTIONS[f]; const cx = bt.x + bt.w / 2;
        drawText(ctx, F.short, cx, py + 8, { align: 'center', scale: 3, color: f === 'us' ? (PAL.ink === '#4a3420' ? '#2f5f9a' : '#6f9fd8') : PAL.accent, outline: null });   // the Realm's blue, lighter on dark panels
        drawText(ctx, F.name, cx, py + 34, { align: 'center', color: INK, outline: null });
        F.heroes.forEach((id, k) => this.drawChar(ctx, HEROES[id].sheet, 'walk', bt.x + 20 + k * 29, py + 98 - (k % 2) * 6, { flip: f === 'them', phase: k }));
        drawText(ctx, F.blurb, cx, py + 110, { align: 'center', color: INK_SOFT, outline: null });
        drawText(ctx, `FIGHT ${F.foes.toUpperCase()}`, cx, py + 124, { align: 'center', color: INK_SOFT, outline: null });
      } }));
    });
    b.push(new Button(4, H - 26, 76, 22, '< BACK', () => this.go('slots')));
    this.buttons = b;
  },
  drawTitle(ctx) {
    this.applyTheme();
    for (let i = 0; i < 6; i++) this.drawChar(ctx, ['archer', 'lancer', 'wizard'][i % 3], 'walk', 22 + (i % 3) * 14 + (i > 2 ? 7 : 0), 186 + (i > 2 ? 12 : 0), { phase: i * 2 });
    for (let i = 0; i < 6; i++) this.drawChar(ctx, ['orc', 'skeleton_archer', 'necromancer'][i % 3], 'walk', DW - 26 - (i % 3) * 16 - (i > 2 ? 8 : 0), 186 + (i > 2 ? 12 : 0), { flip: true, phase: i * 3 });
    const bob = Math.round(Math.sin(this.t * 2) * 2);
    panel(ctx, DW / 2 - 122, 6 + bob, 244, 96, { ornate: true });
    drawText(ctx, 'GO FORTH', DW / 2, 16 + bob, { align: 'center', scale: 3, color: INK, outline: null });
    drawText(ctx, 'AND', DW / 2, 41 + bob, { align: 'center', scale: 2, color: INK_SOFT, outline: null });
    drawText(ctx, 'BREAK THINGS', DW / 2, 58 + bob, { align: 'center', scale: 3, color: PAL.accent, outline: null });
    drawText(ctx, 'US OR THEM? PICK A SIDE.', DW / 2, 84 + bob, { align: 'center', color: INK_SOFT, outline: null });
  },
  drawOptions(ctx) { ribbon(ctx, 'OPTIONS', DW / 2, 3, 2); },
};
