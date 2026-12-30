// Boss rush and an expedition on autopilot, with screenshots of the new screens.
import { chromium } from 'playwright';
import http from 'http'; import fs from 'fs'; import path from 'path';
const root = process.argv[2]; const fac = process.argv[3] || 'us'; const port = 8300 + Math.floor(Math.random() * 500);
const srv = http.createServer((rq, r) => { const u = decodeURIComponent(rq.url.split('?')[0]); const p = path.join(root, u === '/' ? 'index.html' : u);
  fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': p.endsWith('.html') ? 'text/html' : p.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' }); r.end(d); }); }).listen(port);
const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1152, height: 648 } });
const errs = []; pg.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
const shot = n => pg.screenshot({ path: `./modes_${fac}_${n}.png` });
const ev = (f, a) => pg.evaluate(f, a);
await pg.goto(`http://localhost:${port}/?faction=${fac}&camp=12&coins=5000&screen=camp`);
await pg.waitForFunction(() => window.__ipp && window.__ipp.screen === 'camp', null, { timeout: 30000 });
await ev(() => { const a = window.__ipp; a.save.unlocked = 60; while (a.story) a.closeStory(); a.go('modes'); });
await pg.waitForTimeout(400); await shot('modes');
// boss rush on autopilot
await ev(() => { const a = window.__ipp; a.input.bot = true; a.speed = 8; a.startGame({ rush: { seed: 7 } }); });
const t0 = Date.now(); let st;
while (Date.now() - t0 < 150000) { await pg.waitForTimeout(2000); st = await ev(() => { const a = window.__ipp, g = a.game; return { s: g.state, stage: g.rushStage, n: g.count, boss: g.run.bosses, ov: a.overlay }; });
  if (st.s === 'won' || st.s === 'lost') break; if (Date.now() - t0 < 4500) await shot('rush'); }
await pg.waitForTimeout(800); console.log('rush:', JSON.stringify(st), JSON.stringify(await ev(() => window.__ipp.result.rush))); await shot('rush_result');
// expedition on autopilot
await ev(() => { const a = window.__ipp; a.input.bot = false; a.newExpedition(); a.go('expedition'); });
await pg.waitForTimeout(400); await shot('exp_map');
await ev(() => { const a = window.__ipp; a.input.bot = true; a.go('expedition'); });
const t1 = Date.now(); const seen = new Set(); let shots = 0;
while (Date.now() - t1 < 260000) {
  await pg.waitForTimeout(700);
  const s = await ev(() => { const a = window.__ipp; const e = a.save.exp;
    if (a.screen === 'game' && a.overlay === 'results') { const r = a.result; if (r.exp && !r.exp.over) a.go('expedition'); return { phase: 'results', over: !!(r.exp && r.exp.over), won: r.won, r: r.exp }; }
    return { phase: a.screen, col: e ? e.col : null, kind: e && e.col >= 0 ? e.cols[e.col][e.at].kind : null, ev: a.expEvent && a.expEvent.kind, gold: e && e.gold, n: e && e.carry && e.carry.count }; });
  const k = `${s.phase}:${s.ev || s.kind}`; if (!seen.has(k) && s.phase === 'expedition' && s.ev && shots < 6) { seen.add(k); shots++; await shot('exp_' + s.ev); }
  if (s.phase === 'results' && s.over) { console.log('expedition over:', JSON.stringify(s)); break; }
  if (Date.now() - t1 > 255000) console.log('timeout at', JSON.stringify(s));
}
console.log('expTop:', JSON.stringify(await ev(() => window.__ipp.save.expTop)), 'stats:', JSON.stringify(await ev(() => ({ r: window.__ipp.save.stats.rushWins, e: window.__ipp.save.stats.expWins }))));
await ev(() => { const a = window.__ipp; a.input.bot = false; a.recHero = a.save.hero; a.recMode = 'rush'; a.go('records'); }); await pg.waitForTimeout(300); await shot('records_rush');
console.log('errors:', errs.join(' | ') || 'none'); await b.close(); srv.close();
