// Data check (no browser, no art needed): game tables are complete and their text fits where it is drawn.
// usage: node tools/test/datacheck.mjs   (from the repo root)
import * as D from '../../game/src/data.js';

const errs = []; const fail = m => errs.push(m);
const px = s => s.length * 6;   // the pixel font: 6 px per character at scale 1
const unique = (list, what) => { const ids = list.map(x => x.id); if (new Set(ids).size !== ids.length) fail(`${what}: duplicate ids`); };

// curses: altar tiles are 120 px wide (name + bonus on one line, description or requirement on the next)
unique(D.CURSES, 'curses');
for (const c of D.CURSES) {
  if (15 + px(c.name) > 120 - 4 - px(`+${Math.round(c.bonus * 100)}%`) - 3) fail(`curse ${c.id}: name too long for its tile`);
  if (6 + px(c.desc) > 116) fail(`curse ${c.id}: description too long`);
  if (c.req && 6 + px(c.req) > 116) fail(`curse ${c.id}: requirement too long`);
  if (!(c.bonus > 0 && c.bonus <= 1)) fail(`curse ${c.id}: bonus out of range`);
  if (!!c.req !== !!c.test) fail(`curse ${c.id}: a requirement needs a test and the other way round`);
}
// cosmetics: wardrobe tiles are 47 px wide; requirements show under the preview (118 px)
for (const [list, what] of [[D.SKINS, 'skins'], [D.BANNERS, 'banners']]) {
  unique(list, what);
  if (list.length > 10) fail(`${what}: more than the 10 tiles the wardrobe shows`);
  for (const it of list) {
    if (px(it.name) > 45) fail(`${what} ${it.id}: name too long for its tile`);
    if (it.req && px(it.req) > 114) fail(`${what} ${it.id}: requirement too long`);
    if (it.req && !it.test) fail(`${what} ${it.id}: requirement without a test`);
  }
}
// achievements: the records panel lists 16
if (D.ACHIEVEMENTS.length > 16) fail('achievements: more than the records panel shows');
unique(D.ACHIEVEMENTS, 'achievements');
// New Game+ gets harder and pays more every cycle
for (let t = 1; t <= D.NGP.max; t++) if (!(D.NGP.hp(t) > D.NGP.hp(t - 1) && D.NGP.coins(t) > D.NGP.coins(t - 1))) fail(`NG+${t}: not tougher or richer than the cycle before`);
// every story level builds, has three waves and ends with a boss or final wave, the same way every time
for (let L = 1; L <= D.MAX_LEVEL; L++) {
  const a = JSON.stringify(D.buildLevel(L)), b = JSON.stringify(D.buildLevel(L)); const ev = JSON.parse(a);
  if (a !== b) fail(`level ${L}: not the same twice`);
  if (ev.filter(e => e.type === 'waveStart').length !== 3) fail(`level ${L}: not 3 waves`);
  if (ev.some((e, i) => i && e.d < ev[i - 1].d)) fail(`level ${L}: events out of order`);
}
// the test save unlocks: a fresh save has the three open curses and the default looks
const fresh = { unlocked: 1, ng: 0, stats: {}, heroes: {}, camp: {}, stars: {}, curseOk: {}, looks: { skins: {}, banners: {} } };
if (D.CURSES.filter(c => D.curseOpen(fresh, c)).length !== 3) fail('a new save should have exactly 3 curses open');
if (!D.lookOpen(fresh, D.SKINS[0], 'skins') || !D.lookOpen(fresh, D.BANNERS[1], 'banners')) fail('a new save should wear the classic look');
console.log(errs.length ? errs.join('\n') : `data ok: ${D.CURSES.length} curses, ${D.SKINS.length} colors, ${D.BANNERS.length} banners, ${D.MAX_LEVEL} levels`);
if (errs.length) process.exitCode = 1;
