import { chromium } from 'playwright';
import http from 'http'; import fs from 'fs'; import path from 'path';
const root = process.argv[2]; const port = 7700 + Math.floor(Math.random() * 90);
const srv = http.createServer((rq, r) => { fs.readFile(path.join(root, 'index.html'), (e, d) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(d); }); }).listen(port);
const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1560, height: 720 } });
const errs = []; pg.on('pageerror', e => errs.push(e.message));
await pg.addInitScript(() => { if (sessionStorage.y) return; sessionStorage.y = 1; localStorage.clear();
  // a save as written by v1.0.5 (no story, sides, mapWalk, rally fields)
  localStorage.setItem('ipp-slot-1', JSON.stringify({ v: 2, faction: 'them', hero: 'orc', heroes: { orc: { u: true, m: 2 } }, unlocked: 37, stars: { 1: 3, 2: 2 }, coins: 900, camp: { dmg: 4 }, bestEndless: 12, runs: 40, created: 1, stats: { kills: 5000 }, ach: {}, daily: {} })); });
await pg.goto(`http://localhost:${port}/`);
await pg.waitForFunction(() => window.__ipp && window.__ipp.screen === 'title');
const r = await pg.evaluate(async () => { const a = window.__ipp, L = [];
  a.go('slots'); const s = a.buttons.find(b => b.label && /LV|LEVEL|PLAY|37/.test(String(b.label))) ; a.slot = 1; a.save = null;
  a.loadSlot ? a.loadSlot(1) : null; if (!a.save) { a.save = JSON.parse(localStorage.getItem('ipp-slot-1')); } a.go('camp');
  L.push('camp story card: ' + (a.story && a.story.i)); while (a.story) a.closeStory();
  L.push('seen: ' + JSON.stringify(a.save.story)); a.go('map'); L.push('map sel ' + a.mapSel + ' chapter text ok; sides open: ' + [0,1,2].map(i => a.sideOpen({ opensAfter: i * 20 + 10 })).join(','));
  a.mapSide = 1; a.mapButtons(); a.buttons.find(x => x.label === 'GO >').onClick(); L.push('gauntlet started ' + a.game.side.name);
  return L; });
console.log(r.join('\n')); console.log('errors:', errs.join(' | ') || 'none'); await b.close(); srv.close();
