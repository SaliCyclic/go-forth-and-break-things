// Wardrobe (MIT): champion colours and squad banners. Tap to try one on; open ones are equipped, a few are bought.
// Methods mixed into App (see main.js).

import { DW, H, SKINS, BANNERS, lookOpen } from '../data.js';
import { drawText } from '../font.js';
import { sfx } from '../audio.js';
import { UI, INK, PAL, panel, ribbon, shortNum, Button, INK_SOFT } from '../ui.js';
import { activeLook, skinTint, drawBanner } from '../looks.js';

const WARD_X = 130, WARD_W = 47, WARD_H = 30;
const wardXY = (i, y0) => [WARD_X + (i % 5) * (WARD_W + 3), y0 + Math.floor(i / 5) * (WARD_H + 3)];
const WARD_ROWS = { skins: 42, banners: 120 };

export const WardrobeScreen = {
  buildWardrobe() {
    const sv = this.save; sv.looks = sv.looks || { skins: {}, banners: {} };
    const cur = activeLook(sv); const b = [];
    const add = (kind, list, key) => list.forEach((it, i) => {
      const [x, y] = wardXY(i, WARD_ROWS[kind]); const open = lookOpen(sv, it, kind); const on = cur[key] === it.id;
      b.push(new Button(x, y, WARD_W, WARD_H, '', () => {
        this.wardSel = { kind, id: it.id };
        if (open) { sv.look[key] = it.id; this.persist(); sfx.armor(); } else sfx.nav();
        this.go('wardrobe');
      }, { kind: 'tile', fill: on ? PAL.fillHi : PAL.fill, edgeC: on ? PAL.edgeHi : PAL.edge,
        extra: (ctx, bt, py) => {
          ctx.save(); ctx.beginPath(); ctx.rect(bt.x + 1, py + 1, bt.w - 2, 19); ctx.clip();
          if (!open) ctx.globalAlpha = 0.4;
          if (kind === 'skins') this.drawChar(ctx, this.hero().sheet, 'idle', bt.x + bt.w / 2, py + 20, { tint: skinTint(it.id), speed: 6 });
          else if (it.id === 'none') drawText(ctx, '-', bt.x + bt.w / 2, py + 7, { align: 'center', color: INK_SOFT, outline: null });
          else drawBanner(ctx, it.id, bt.x + bt.w / 2 + 7, py + 34, sv.faction, this.t);
          ctx.restore(); ctx.globalAlpha = 1;
          if (!open) ctx.drawImage(UI.lock, bt.x + bt.w - 11, py + 2, 9, 9);
          drawText(ctx, it.name, bt.x + bt.w / 2, py + 21, { align: 'center', color: open ? INK : INK_SOFT, outline: null });
        } }));
    });
    add('skins', SKINS, 'skin'); add('banners', BANNERS, 'banner');
    // the selected item: buy it if it is for sale
    const sel = this.wardSel && (this.wardSel.kind === 'skins' ? SKINS : BANNERS).find(x => x.id === this.wardSel.id);
    if (sel && sel.cost && !lookOpen(sv, sel, this.wardSel.kind)) {
      const kind = this.wardSel.kind;
      b.push(new Button(14, 158, 102, 20, `BUY ${shortNum(sel.cost)}`, () => {
        if (sv.coins < sel.cost) { sfx.gateBad(); return; }
        sv.coins -= sel.cost; sv.looks[kind][sel.id] = 1; sv.look[kind === 'skins' ? 'skin' : 'banner'] = sel.id;
        this.persist(); sfx.unlock(); this.go('wardrobe');
      }, { kind: 'tile', disabled: sv.coins < sel.cost, fill: PAL.coinFill, edgeC: PAL.coinEdge, ink: PAL.gold, icon: this.assets.icons.coin }));
    }
    b.push(new Button(4, H - 26, 76, 22, '< BACK', () => this.go('heroes')));
    this.buttons = b;
  },
  drawWardrobe(ctx) {
    const sv = this.save; const cur = activeLook(sv);
    ribbon(ctx, 'WARDROBE', DW / 2, 4, 2);
    this.coinBadge(ctx, DW - 76, 8, sv.coins);
    // preview: what you wear, or the item you tapped to try on
    const ws = this.wardSel; const list = ws ? (ws.kind === 'skins' ? SKINS : BANNERS) : null; const sel = list && list.find(x => x.id === ws.id);
    const skin = ws && ws.kind === 'skins' ? ws.id : cur.skin, banner = ws && ws.kind === 'banners' ? ws.id : cur.banner;
    panel(ctx, 6, 30, 118, 152);
    if (banner !== 'none') drawBanner(ctx, banner, 40, 128, sv.faction, this.t, 2);
    this.drawChar(ctx, this.hero().sheet, 'idle', 74, 128, { scale: 3, speed: 6, tint: skinTint(skin) });
    if (sel) {
      const open = lookOpen(sv, sel, ws.kind);
      drawText(ctx, sel.name, 65, 134, { align: 'center', color: INK, outline: null });
      drawText(ctx, open ? 'EQUIPPED' : sel.cost ? `${shortNum(sel.cost)} COINS` : sel.req, 65, 145, { align: 'center', color: open ? PAL.good : PAL.accent, outline: null });
    } else drawText(ctx, 'TAP TO TRY ON', 65, 140, { align: 'center', color: INK_SOFT, outline: null });
    drawText(ctx, 'COLORS', WARD_X, WARD_ROWS.skins - 9, { color: '#fff', outline: '#000' });
    drawText(ctx, 'BANNERS', WARD_X, WARD_ROWS.banners - 9, { color: '#fff', outline: '#000' });
  },
};
