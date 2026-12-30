import { chromium } from 'playwright';
import http from 'http'; import fs from 'fs'; import path from 'path';
const root = process.argv[2]; const q = process.argv[3] || '?bot=1&level=25&camp=6&debug=1'; const port = 8300 + Math.floor(Math.random() * 500);
const srv = http.createServer((rq, r) => { const u = decodeURIComponent(rq.url.split('?')[0]); const p = path.join(root, u === '/' ? 'index.html' : u);
  fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': p.endsWith('.html') ? 'text/html' : p.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' }); r.end(d); }); }).listen(port);
const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1152, height: 648 } });
const errs = []; pg.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
await pg.goto(`http://localhost:${port}/${q}`);
await pg.waitForFunction(() => window.__ipp && window.__ipp.game, null, { timeout: 30000 });
for (let i = 0; i < 6; i++) {
  await pg.waitForTimeout(3000);
  const st = await pg.evaluate(() => { const g = window.__ipp.game; if (!g) return 'no game'; const gs = g.gates.map(x => x.sides.map(s => s.op + s.val).join('|')).join(' ');
    return `t=${g.t.toFixed(1)} st=${g.state} count=${g.count} mix=${JSON.stringify(g.mix)} power=${g.power.toFixed(1)} fallen=${g.fallen} gates=${gs}`; });
  console.log(st); await pg.screenshot({ path: `./mix_${i}.png` });
}
console.log('errors:', errs.join(' | ') || 'none'); await b.close(); srv.close();
