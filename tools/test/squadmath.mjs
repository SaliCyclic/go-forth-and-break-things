// Random operations on the squad: specialists must stay within the count, nothing negative, no NaN.
import { chromium } from 'playwright';
import http from 'http'; import fs from 'fs'; import path from 'path';
const root = process.argv[2]; const port = 8300 + Math.floor(Math.random() * 500);
const srv = http.createServer((rq, r) => { const u = decodeURIComponent(rq.url.split('?')[0]); const p = path.join(root, u === '/' ? 'index.html' : u);
  fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': p.endsWith('.html') ? 'text/html' : p.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' }); r.end(d); }); }).listen(port);
const b = await chromium.launch(); const pg = await b.newPage();
const errs = []; pg.on('pageerror', e => errs.push(e.message));
await pg.goto(`http://localhost:${port}/?level=40&camp=7&debug=1`);
await pg.waitForFunction(() => window.__ipp && window.__ipp.game, null, { timeout: 30000 });
const out = await pg.evaluate(() => {
  const g = window.__ipp.game; g.state = 'paused-test'; const bad = []; let ops = 0;
  const check = (op) => { const m = g.mix; const sp = m.guard + m.heavy + m.healer;
    for (const v of [g.count, m.guard, m.heavy, m.healer, g.guardWear, g.fallen]) if (!Number.isFinite(v) || v < 0 || v !== Math.floor(v)) bad.push(op + ' bad value ' + JSON.stringify({ c: g.count, m, w: g.guardWear }));
    if (sp > g.count) bad.push(op + ' specialists > count ' + JSON.stringify({ c: g.count, m }));
    if (g.count > 999) bad.push(op + ' over max');
    if (!Number.isFinite(g.power)) bad.push(op + ' power NaN'); };
  const ops_ = [
    () => { g.setCount(g.count + Math.floor(Math.random() * 30)); return 'plus'; },
    () => { g.setCount(g.count * 2, true); return 'x2'; },
    () => { g.setCount(Math.ceil(g.count / 2)); return 'div'; },
    () => { g.setCount(g.count - Math.floor(Math.random() * 20)); return 'minus'; },
    () => { g.loseMen(1 + Math.floor(Math.random() * 15), 0, 0, true); return 'lose'; },
    () => { g.addTroops(['guard', 'heavy', 'healer'][Math.floor(Math.random() * 3)], Math.floor(Math.random() * 8)); return 'add'; },
    () => { g.healT = 2; g.updateHealers(0.01); return 'heal'; },
  ];
  for (let run = 0; run < 200; run++) {
    g.setCount(30); g.mix = { guard: 5, heavy: 5, healer: 5 }; g.guardWear = 0; g.fallen = 0; g.shield = 0;
    for (let i = 0; i < 60; i++) { const op = ops_[Math.floor(Math.random() * ops_.length)](); ops++; check(op); if (g.count <= 0) break; }
  }
  // guards absorb: 10 guards at 2 hits, 20 basics; 20 hits should kill 10 guards and nobody else
  g.troopLv.guard = 1; g.setCount(30); g.mix = { guard: 10, heavy: 0, healer: 0 }; g.guardWear = 0; g.shield = 0; g.loseMen(20, 0, 0, true);
  const guardTest = `after 20 hits: count=${g.count} guards=${g.mix.guard}`;
  return { ops, bad: [...new Set(bad)].slice(0, 10), guardTest };
});
console.log(JSON.stringify(out, null, 1)); console.log('errors:', errs.join(' | ') || 'none'); await b.close(); srv.close();
if (errs.length || (out.bad && out.bad.length)) process.exitCode = 1;
