import { chromium } from 'playwright';
import http from 'http'; import fs from 'fs'; import path from 'path';
const root = process.argv[2];
const port = 8400 + Math.floor(Math.random() * 90);
const srv = http.createServer((rq, r) => { const u = decodeURIComponent(rq.url.split('?')[0]); const p = path.join(root, u === '/' ? 'index.html' : u);
  fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': p.endsWith('.html') ? 'text/html' : p.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' }); r.end(d); }); }).listen(port);
const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1560, height: 720 } });
pg.on('pageerror', e => console.log('PAGEERROR', e.message));
await pg.addInitScript(() => { try { localStorage.clear(); } catch (e) {} });
await pg.goto(`http://localhost:${port}/`);
await pg.waitForFunction(() => window.__ipp && window.__ipp.screen === 'title');
const log = await pg.evaluate(async () => {
  const a = window.__ipp, L = [], sleep = ms => new Promise(r => setTimeout(r, ms));
  a.go('slots'); a.slot = 1; a.go('faction'); a.buttons[0].onClick(); a.closeStory();
  // win level 20 for real through onLevelEnd with a fake game object
  const fake = (lv, won, extra = {}) => ({ coins: 10, kills: 5, run: { gates: 1, crates: 1, bosses: 1, dodges: 0 }, peak: 20, t: 30, level: lv, stars: 3, wave: 3, count: 10, ...extra });
  a.save.unlocked = 20; a.screen = 'game'; a.onLevelEnd(fake(20, true), true);
  L.push('after L20 win: unlocked=' + a.save.unlocked + ' mapWalk=' + JSON.stringify(a.save.mapWalk));
  await sleep(1500); L.push('results: ' + a.buttons.map(b => b.label).join('|'));
  a.buttons[0].onClick(); L.push('map anim: ' + !!a.mapAnim + ' clear=' + (a.mapAnim && a.mapAnim.clear));
  await sleep(3200); L.push('after anim: anim=' + !!a.mapAnim + ' sel=' + a.mapSel + ' story=' + (a.story && a.story.i));
  a.closeStory();
  // side quest 0 (opens after L10)
  const q = { ...(await import('./src/data.js').catch(() => null) || {}) };
  a.mapSide = 0; a.mapButtons(); L.push('side btns: ' + a.buttons.map(b => b.label).join('|'));
  a.buttons.find(b => b.label === 'GO >').onClick(); L.push('side game: ' + a.game.side.name + ' L' + a.game.level + ' gates=' + a.game.events.filter(e => e.type === 'gate').length + ' crates=' + a.game.events.filter(e => e.type === 'crate').length);
  const coins0 = a.save.coins; a.onLevelEnd(fake(a.game.level, true, { side: a.game.side }), true);
  L.push('side win reward: ' + (a.save.coins - coins0) + ' sides=' + JSON.stringify(Object.keys(a.save.sides)) + ' unlocked still ' + a.save.unlocked + ' stars12=' + (a.save.stars[12] || 0));
  await sleep(1500); L.push('side results: ' + a.buttons.map(b => b.label).join('|'));
  // gauntlet (chapter 2 quest) has no gates
  a.save.unlocked = 31; a.go('map'); a.mapSide = 1; a.mapButtons(); a.buttons.find(b => b.label === 'GO >').onClick();
  L.push('gauntlet gates=' + a.game.events.filter(e => e.type === 'gate').length);
  // hero swap
  a.go('map'); a.save.heroes[Object.keys(a.save.heroes)[1]].u = true; const h0 = a.save.hero; a.cycleHero(); L.push('hero ' + h0 + ' -> ' + a.save.hero);
  return L;
});
console.log(log.join('\n')); await b.close(); srv.close();
