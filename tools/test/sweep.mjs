import { chromium } from 'playwright';
import http from 'http'; import fs from 'fs'; import path from 'path';
const root = process.argv[2];
const port = 8300 + Math.floor(Math.random() * 90);
const srv = http.createServer((rq, r) => { const u = decodeURIComponent(rq.url.split('?')[0]); const p = path.join(root, u === '/' ? 'index.html' : u);
  fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': p.endsWith('.html') ? 'text/html' : p.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' }); r.end(d); }); }).listen(port);
const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1560, height: 720 } });
const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
await pg.addInitScript(() => { try { if (!sessionStorage.x) { localStorage.clear(); sessionStorage.x = 1; } } catch (e) {} });
await pg.goto(`http://localhost:${port}/?debug=1`);
await pg.waitForFunction(() => window.__ipp && window.__ipp.screen === 'title');
const out = await pg.evaluate(async () => {
  const a = window.__ipp, L = [], sleep = ms => new Promise(r => setTimeout(r, ms));
  const { HEROES, FACTIONS } = await import('data:text/javascript,export default 0').then(() => ({})).catch(() => ({}));
  const check = (tag) => { if (a.error) { L.push('ERROR at ' + tag + ': ' + a.error.slice(0, 200)); a.error = null; } };
  a.input.bot = true; a.speed = 8;
  for (const fac of ['us', 'them']) {
    a.go('slots'); a.slot = fac === 'us' ? 1 : 2; a.go('faction'); a.buttons[fac === 'us' ? 0 : 1].onClick(); check('new save ' + fac);
    if (a.story) a.closeStory();
    a.save.coins = 1e7; a.save.unlocked = 64; for (const k in a.save.camp) a.save.camp[k] = 9; for (const id in a.save.heroes) a.save.heroes[id].u = true; a.persist();
    for (const s of ['camp', 'heroes', 'map', 'records', 'modes', 'options', 'credits', 'title', 'slots', 'camp']) { a.go(s); await sleep(120); check('screen ' + s); }
    // every hero plays a short level
    const ids = Object.keys(a.save.heroes);
    for (const id of ids) {
      a.save.hero = id; a.startGame({ level: 9 + ids.indexOf(id) * 6 });
      const t0 = performance.now(); while (a.game.state === 'play' && performance.now() - t0 < 25000) await sleep(100);
      L.push(`${fac} ${id} L${a.game.level}: ${a.game.state} kills=${a.game.kills} fps=${a.debug.fps.toFixed(0)} upd=${a.debug.u.toFixed(1)} draw=${a.debug.d.toFixed(1)}`); check('hero ' + id);
      await sleep(200);
    }
    // daily, both side quest types, endless briefly
    a.go('camp'); a.startGame({ daily: true }); await sleep(3000); check('daily'); L.push(fac + ' daily ok ' + a.game.state);
    const { SIDE } = {};
    a.go('map'); a.mapSide = 0; a.mapButtons(); a.buttons.find(x => x.label === 'GO >').onClick(); await sleep(3000); check('side0'); L.push(fac + ' treasure ' + a.game.state);
    a.go('map'); a.mapSide = 1; a.mapButtons(); a.buttons.find(x => x.label === 'GO >').onClick(); await sleep(3000); check('side1'); L.push(fac + ' gauntlet ' + a.game.state);
    // boss rush, and an expedition: the road, a stop of each kind, and its first fight
    a.go('modes'); await sleep(100); check('modes');
    a.startGame({ rush: { seed: 3 } }); await sleep(3000); check('rush'); L.push(fac + ' rush ' + a.game.state);
    a.input.bot = false;   // the expedition autopilot would keep walking the road on its own
    a.save.exp = null; a.newExpedition(); a.go('expedition'); await sleep(150); check('expedition');
    a.enterStop(0, 0); await sleep(3000); check('exp fight'); L.push(fac + ' expedition fight ' + a.game.state);
    a.save.exp.carry = a.game.squadState(); a.save.exp.cleared = true; a.save.exp.col = 0;
    for (const k of ['treasure', 'camp', 'shrine', 'shop']) { const e = a.save.exp; e.cleared = true; e.col = 0; e.at = 0; const j = e.cols[0][0].links[0]; e.cols[1][j].kind = k; a.enterStop(1, j); await sleep(120); check('stop ' + k); a.expEvent = null; }
    a.endExpedition(false); a.go('modes'); check('exp end'); a.input.bot = true;
    a.startGame({ endless: true }); await sleep(4000); check('endless'); L.push(fac + ' endless wave ' + a.game.endlessWave);
    // themes + pause + back
    a.pause(); a.back(); a.back(); check('pause/back');
    for (const th of ['paper', 'dark', 'auto']) { a.settings.theme = th; a.go('camp'); a.go('map'); await sleep(80); check('theme ' + th); }
  }
  // resize while on map and in game
  return L;
});
for (const [w, h] of [[1024, 768], [2400, 1080], [800, 600]]) { await pg.setViewportSize({ width: w, height: h }); await pg.waitForTimeout(300); }
const err2 = await pg.evaluate(() => window.__ipp.error);
console.log(out.join('\n')); console.log('page errors:', errs.length ? errs.join(' | ') : 'none', ' late error:', err2 || 'none');
await b.close(); srv.close();
// non-zero exit when anything went wrong, so CI can stop a broken build
const bad = errs.length > 0 || !!err2 || out.some(l => l.startsWith('ERROR'));
process.exit(bad ? 1 : 0);
