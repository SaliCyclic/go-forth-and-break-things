import { chromium } from 'playwright';
import http from 'http'; import fs from 'fs'; import path from 'path';
const root = process.argv[2]; const port = 8950;
const srv = http.createServer((rq, r) => { const u = decodeURIComponent(rq.url.split('?')[0]); const p = path.join(root, u === '/' ? 'index.html' : u);
  fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': p.endsWith('.js') ? 'text/javascript' : p.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); r.end(d); }); }).listen(port);
const b = await chromium.launch(); const pg = await b.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
const bad = [
  { v: 2, faction: 'us', hero: 'orc', coins: 'lots', unlocked: 500, camp: { men: -3, dmg: null }, stars: null, story: { seen: 'x' }, sides: 5, curses: 'yes' },
  { v: 2, faction: 'zzz', hero: 'nope', coins: NaN, unlocked: -1, story: {} },
  { v: 2, faction: 'them', hero: 'imp', coins: 1e30, unlocked: 101, endlessTop: [1, 2], starReward: 'x' },
];
for (const [i, sv] of bad.entries()) {
  await pg.goto(`http://localhost:${port}/`); await pg.waitForFunction(() => window.__ipp && window.__ipp.screen === 'title');
  const out = await pg.evaluate(async ([sv, i]) => { const a = window.__ipp; const key = 'ipp-slot-1';
    localStorage.setItem(key, JSON.stringify(sv)); a.go('slots'); a.slot = 1;
    a.buttons[0].onClick();
    for (const s of ['camp', 'map', 'heroes', 'records', 'camp']) { try { a.go(s); if (a.story) a.closeStory(); } catch (e) { return 'THROW ' + s + ' ' + e.message; } }
    await new Promise(r => setTimeout(r, 400));
    const g = a.save; return `${key} screen=${a.screen} f=${g.faction} hero=${g.hero} coins=${g.coins} unl=${g.unlocked} men=${g.camp.men}`; }, [sv, i]);
  console.log(i, out);
}
console.log('errors:', errs.join(' | ') || 'none'); await b.close(); srv.close();
