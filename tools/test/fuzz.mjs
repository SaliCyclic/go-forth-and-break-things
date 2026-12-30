// Random input fuzzer: taps, drags, keys and resizes across every screen; checks for errors and broken save values.
import { chromium } from 'playwright';
import http from 'http'; import fs from 'fs'; import path from 'path';
const [root, secs = '120', seed0 = '1'] = process.argv.slice(2); let seed = +seed0;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const port = 8500 + Math.floor(Math.random() * 400);
const srv = http.createServer((rq, r) => { const u = decodeURIComponent(rq.url.split('?')[0]); const p = path.join(root, u === '/' ? 'index.html' : u);
  fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': p.endsWith('.html') ? 'text/html' : p.endsWith('.js') ? 'text/javascript' : p.endsWith('.json') ? 'application/json' : 'application/octet-stream' }); r.end(d); }); }).listen(port);
const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1152, height: 648 } });
const errs = []; pg.on('pageerror', e => errs.push('PAGEERROR ' + e.message + ' @' + (e.stack || '').split('\n')[1]));
pg.on('console', m => { if (m.type() === 'error' && !/404|Failed to load/.test(m.text())) errs.push('CONSOLE ' + m.text()); });
await pg.goto(`http://localhost:${port}/?speed=3&coins=${seed0 === '2' ? 99999 : 3000}`);
await pg.waitForFunction(() => window.__ipp && window.__ipp.screen === 'title');
const sizes = [[1152, 648], [1560, 720], [960, 640], [800, 600], [1280, 560]];
const t0 = Date.now(); const screens = new Map(); let n = 0, checks = 0;
while (Date.now() - t0 < +secs * 1000) {
  const vp = pg.viewportSize(); const r = rnd(); n++;
  try {
    if (r < 0.62) await pg.mouse.click(rnd() * vp.width, rnd() * vp.height);
    else if (r < 0.75) { // prefer real buttons sometimes
      const bt = await pg.evaluate(() => { const a = window.__ipp; const c = document.querySelector('canvas').getBoundingClientRect(); const bs = (a.buttons || []).filter(x => !x.disabled);
        if (!bs.length) return null; const x = bs[Math.floor(Math.random() * bs.length)]; const k = c.width / document.querySelector('canvas').width; return [c.left + (x.x + (a.ox || 0) + x.w / 2) * k, c.top + (x.y + x.h / 2) * k, x.label]; });
      if (bt) await pg.mouse.click(bt[0], bt[1]);
    } else if (r < 0.85) { const x = rnd() * vp.width, y = rnd() * vp.height; await pg.mouse.move(x, y); await pg.mouse.down();
      for (let i = 0; i < 6; i++) await pg.mouse.move(x + (rnd() - 0.5) * 600, y + (rnd() - 0.5) * 300, { steps: 2 }); await pg.mouse.up(); }
    else if (r < 0.96) await pg.keyboard.press(['Escape', 'Enter', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'p', '1', '2', '3', 'w', 's'][Math.floor(rnd() * 12)]);
    else if (r < 0.98) { const s = sizes[Math.floor(rnd() * sizes.length)]; await pg.setViewportSize({ width: s[0], height: s[1] }); }
    else await pg.waitForTimeout(400 + rnd() * 1500);
  } catch (e) { errs.push('DRIVER ' + e.message.split('\n')[0]); }
  if (n % 15 === 0) {
    checks++;
    const st = await pg.evaluate(() => { const a = window.__ipp; const s = a.save || {}; const bad = [];
      const num = (v, k) => { if (v !== undefined && (typeof v !== 'number' || !isFinite(v) || v < 0)) bad.push(k + '=' + v); };
      num(s.coins, 'coins'); num(s.unlocked, 'unlocked'); num(s.bestEndless, 'bestEndless');
      for (const k in (s.camp || {})) num(s.camp[k], 'camp.' + k);
      if (a.game) { num(a.game.count, 'count'); num(a.game.coins, 'gcoins'); if (!isFinite(a.game.sy)) bad.push('sy=' + a.game.sy); }
      if (a.error) bad.push('app.error ' + a.error);
      const noBtns = !a.game && !a.story && a.screen !== 'title' && (a.buttons || []).length === 0;
      return { screen: a.screen + (a.overlay ? '/' + a.overlay : '') + (a.story ? '/story' : ''), bad, noBtns };
    });
    screens.set(st.screen, (screens.get(st.screen) || 0) + 1);
    if (st.bad.length) errs.push('STATE ' + st.screen + ' ' + st.bad.join(','));
    if (st.noBtns) errs.push('NO BUTTONS on ' + st.screen);
  }
}
console.log(`actions=${n} checks=${checks}`); console.log('screens:', [...screens].map(([k, v]) => k + ':' + v).join(' '));
const uniq = [...new Set(errs)]; console.log(uniq.length ? uniq.slice(0, 30).join('\n') : 'NO ERRORS');
if (uniq.length) process.exitCode = 1;
await b.close(); srv.close();
