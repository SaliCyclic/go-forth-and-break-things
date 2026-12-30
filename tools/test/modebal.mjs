// How far the autopilot gets in boss rush and expeditions with a typical town at a given point in the story.
import { chromium } from 'playwright';
import http from 'http'; import fs from 'fs'; import path from 'path';
const root = process.argv[2]; const port = 8300 + Math.floor(Math.random() * 500);
const srv = http.createServer((rq, r) => { const u = decodeURIComponent(rq.url.split('?')[0]); const p = path.join(root, u === '/' ? 'index.html' : u);
  fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': p.endsWith('.html') ? 'text/html' : p.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' }); r.end(d); }); }).listen(port);
const b = await chromium.launch(); const pg = await b.newPage();
const errs = []; pg.on('pageerror', e => errs.push(e.message));
await pg.goto(`http://localhost:${port}/?bot=1&speed=12&screen=camp`);
await pg.waitForFunction(() => window.__ipp && window.__ipp.screen === 'camp', null, { timeout: 30000 });
const towns = { 21: [8,7,7,6,7,6,0,5,2,0,0], 31: [10,10,9,8,9,8,1,7,3,2,0], 50: [13,13,13,11,12,12,2,10,6,4,3] };
const keys = ['men','dmg','rate','gate','siege','shield','quart','loot','guard','heavy','healer'];
for (const [unl, camp] of Object.entries(towns)) {
  if (process.argv[3] === 'exp') await pg.evaluate(() => { window.__noRush = true; });
  const res = await pg.evaluate(async ([unl, camp, keys]) => {
    const a = window.__ipp, sleep = ms => new Promise(r => setTimeout(r, ms)); a.speed = 12; a.input.bot = true;
    a.save.unlocked = +unl; keys.forEach((k, i) => a.save.camp[k] = camp[i]); while (a.story) a.closeStory();
    const out = { rush: [], exp: [] };
    for (let t = 0; t < (window.__noRush ? 0 : 3); t++) {
      a.startGame({ rush: { seed: 100 + t } });
      while (a.game.state === 'play' || a.game.state === 'draft') await sleep(200);
      out.rush.push(a.game.run.bosses);
    }
    for (let t = 0; t < 3; t++) {
      a.save.exp = null; a.newExpedition(); a.go('expedition');
      let guard = 0;
      while (a.save.exp && guard++ < 4000) {
        if (a.screen === 'game' && a.overlay === 'results') { if (a.result.exp && !a.result.exp.over) a.go('expedition'); }
        await sleep(100);
      }
      out.exp.push(a.result && a.result.exp ? (a.result.exp.won ? 'WON' : 'stop ' + a.result.exp.stops) : '?'); out.exp.push('peak' + ((a.save.expTop[a.save.hero] || [])[0] || {}).p);
    }
    return out;
  }, [unl, camp, keys]);
  console.log(`unlocked ${unl}: rush bosses ${res.rush.join(',')} | expedition ${res.exp.join(', ')}`);
}
console.log('errors:', errs.join(' | ') || 'none'); await b.close(); srv.close();
