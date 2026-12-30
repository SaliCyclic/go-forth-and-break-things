import { chromium } from 'playwright';
import http from 'http'; import fs from 'fs'; import path from 'path';
const root = process.argv[2]; const fac = process.argv[3] || 'us'; const port = 8300 + Math.floor(Math.random() * 500);
const srv = http.createServer((rq, r) => { const u = decodeURIComponent(rq.url.split('?')[0]); const p = path.join(root, u === '/' ? 'index.html' : u);
  fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': p.endsWith('.html') ? 'text/html' : p.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' }); r.end(d); }); }).listen(port);
const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1152, height: 648 } });
const errs = []; pg.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
await pg.goto(`http://localhost:${port}/?faction=${fac}&camp=5&coins=5000&screen=camp`);
await pg.waitForFunction(() => window.__ipp && window.__ipp.screen === 'camp', null, { timeout: 30000 });
for (const kind of ['map', 'treasure', 'camp', 'shrine0', 'shrine1', 'shop', 'boon']) {
  await pg.evaluate(kind => { const a = window.__ipp; a.save.unlocked = 40; while (a.story) a.closeStory(); a.toasts.length = 0;
    a.newExpedition(); const e = a.save.exp; e.carry = { count: 60, mix: { guard: 5, heavy: 3, healer: 0 }, wlv: 2, weapon: 'arrow', shield: 0, cards: ['dmg'] };
    e.col = 3; e.at = 0; e.cleared = true; a.expEvent = null; a.expSel = null;
    if (kind === 'map') { a.go('expedition'); const n = a.expNext(); a.expSel = { c: 4, i: n[0] }; a.go('expedition'); return; }
    const node = e.cols[4][e.cols[3][0].links[0]]; if (kind !== 'boon') node.kind = kind.replace(/\d/, ''); if (kind.startsWith('shrine')) node.seed = +kind.slice(-1);
    if (kind === 'boon') { a.offerBoons(() => a.resolveStop()); return; }
    a.enterStop(4, e.cols[3][0].links[0]); }, kind);
  await pg.waitForTimeout(400); await pg.screenshot({ path: `./ev_${fac}_${kind}.png` });
}
console.log('errors:', errs.join(' | ') || 'none'); await b.close(); srv.close();
