import { chromium } from 'playwright';
import http from 'http'; import fs from 'fs'; import path from 'path';
const root = process.argv[2]; const port = 8300 + Math.floor(Math.random() * 500);
const srv = http.createServer((rq, r) => { const u = decodeURIComponent(rq.url.split('?')[0]); const p = path.join(root, u === '/' ? 'index.html' : u);
  fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': p.endsWith('.html') ? 'text/html' : p.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' }); r.end(d); }); }).listen(port);
const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1152, height: 648 } });
const errs = []; pg.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
for (const [f, camp, unl, sel, name] of [['us', 0, 1, null, 'us0'], ['us', 3, 25, 'guard', 'us3'], ['us', 30, 101, 'dmg', 'usmax'], ['them', 8, 50, 'heavy', 'them8'], ['them', 0, 3, null, 'them0']]) {
  await pg.goto(`http://localhost:${port}/?faction=${f}&camp=${camp}&coins=5000&screen=camp`);
  await pg.waitForFunction(() => window.__ipp && window.__ipp.screen === 'camp', null, { timeout: 30000 });
  await pg.evaluate(([unl, sel]) => { const a = window.__ipp; a.save.unlocked = unl; while (a.story) a.closeStory(); a.campSel = sel; a.go('camp'); while (a.story) a.closeStory(); }, [unl, sel]);
  await pg.waitForTimeout(600); await pg.screenshot({ path: `./town_${name}.png` });
}
console.log('errors:', errs.join(' | ') || 'none'); await b.close(); srv.close();
