import { chromium } from 'playwright';
import http from 'http'; import fs from 'fs'; import path from 'path';
const [root, q, secs, throttle] = process.argv.slice(2);
const port = 8100 + Math.floor(Math.random() * 90);
const srv = http.createServer((rq, r) => { const u = decodeURIComponent(rq.url.split('?')[0]); const p = path.join(root, u === '/' ? 'index.html' : u);
  fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': 'text/html' }); r.end(d); }); }).listen(port);
const b = await chromium.launch({ args: ['--enable-precise-memory-info', '--js-flags=--expose-gc'] }); const pg = await b.newPage({ viewport: { width: 1560, height: 720 } });
pg.on('pageerror', e => console.log('PAGEERROR', e.message));
const cdp = await pg.context().newCDPSession(pg);
await pg.goto(`http://localhost:${port}/${q}`);
await pg.waitForFunction(() => window.__ipp && window.__ipp.game);
if (+throttle > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: +throttle });
// record worst frame gaps
await pg.evaluate(() => { window.__gaps = []; let last = performance.now(); const f = () => { const n = performance.now(); window.__gaps.push(n - last); last = n; requestAnimationFrame(f); }; requestAnimationFrame(f); });
const n = Math.round(+secs / 15);
for (let i = 0; i < n; i++) {
  await pg.waitForTimeout(15000);
  console.log(await pg.evaluate(() => { const a = window.__ipp, g = a.game, d = a.debug; if (window.gc) window.gc();
    const gs = window.__gaps.splice(0).sort((x, y) => x - y); const p95 = gs[Math.floor(gs.length * 0.95)] || 0, mx = gs[gs.length - 1] || 0;
    const mem = performance.memory ? (performance.memory.usedJSHeapSize / 1048576).toFixed(1) + 'MB' : '?';
    return `${g ? 'w' + g.endlessWave + ' ' + g.state : a.screen} fps=${d.fps.toFixed(0)} upd=${d.u.toFixed(1)} draw=${d.d.toFixed(1)} p95=${p95.toFixed(0)}ms max=${mx.toFixed(0)}ms heap=${mem} E${g ? g.enemies.length : 0} S${g ? g.shots.length : 0} FX${g ? g.fx.length : 0} decor${g && g.decor ? g.decor.length : '?'} floats${g && g.floats ? g.floats.length : '?'}`; }));
}
await b.close(); srv.close();
