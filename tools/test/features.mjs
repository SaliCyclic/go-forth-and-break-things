// 2.1 features: altar, every curse in a run, wardrobe, New Game+, share card, colourblind, keyboard focus, gamepad.
// usage: node features.mjs <game dir> [screenshot dir]
import { chromium } from 'playwright';
import http from 'http'; import fs from 'fs'; import path from 'path';
const root = process.argv[2]; const shots = process.argv[3] || './features';
fs.mkdirSync(shots, { recursive: true });
const port = 8300 + Math.floor(Math.random() * 600);
const srv = http.createServer((rq, r) => { const u = decodeURIComponent(rq.url.split('?')[0]); const p = path.join(root, u === '/' ? 'index.html' : u);
  fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': p.endsWith('.html') ? 'text/html' : p.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' }); r.end(d); }); }).listen(port);
const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1152, height: 648 } });
const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) errs.push('console: ' + m.text()); });
await pg.goto(`http://localhost:${port}/?faction=us&camp=10&coins=99999&screen=camp`);
await pg.waitForFunction(() => window.__ipp && window.__ipp.screen === 'camp', null, { timeout: 30000 });
const shot = async n => { await pg.waitForTimeout(150); await pg.screenshot({ path: `${shots}/${n}.png` }); };
const ev = (f, x) => pg.evaluate(f, x);
const L = []; const fail = m => { L.push('FAIL ' + m); };
await ev(() => { const a = window.__ipp; while (a.story) a.closeStory(); a.save.unlocked = 64; a.save.stats = { gates: 400, bosses: 40, rushWins: 1, expWins: 1, kills: 12000, dailyWins: 6, mostCurses: 5 }; a.save.bestEndless = 22;
  for (const id in a.save.heroes) a.save.heroes[id].u = true; a.checkAch(); a.go('camp'); });
await shot('camp');
await ev(() => window.__ipp.openAltar('camp')); await shot('altar-empty');
const nOpen = await ev(() => window.__ipp.buttons.filter(b => !b.disabled && b.kind === 'tile').length);
if (nOpen < 12) fail('altar open tiles ' + nOpen);
// every curse alone, then all together, in a short level
const ids = await ev(async () => { const a = window.__ipp; return Object.keys(a.save.curseOk).concat(['tough', 'nocrates', 'half']); });
for (const id of [...ids, 'ALL'].slice(0, process.env.QUICK ? 2 : 99)) {
  const r = await ev(async (id) => {
    const a = window.__ipp; a.save.curses = {}; if (id === 'ALL') for (const c of ['tough', 'nocrates', 'half', 'swarm', 'glass', 'riddle', 'shift', 'spite', 'elite', 'nox', 'lean', 'trick']) a.save.curses[c] = true; else a.save.curses[id] = true;
    a.input.bot = true; a.speed = 6; a.startGame({ level: 20 });
    const t0 = performance.now(); while (a.game.state === 'play' && performance.now() - t0 < 20000) await new Promise(r => setTimeout(r, 100));
    const g = a.game; return { st: g.state, n: g.curseN, sc: JSON.stringify(a.save.curses), gc: JSON.stringify(g.cursed), kills: g.kills, coins: g.coins, mines: g.mines.length, err: a.error };
  }, id);
  L.push(`curse ${id}: ${JSON.stringify(r)}`); if (r.err) fail(id + ' ' + r.err);
  if (id === 'riddle' || id === 'spite' || id === 'trick' || id === 'ALL') {
    await ev((id) => { const a = window.__ipp; a.speed = 1; a.input.bot = true; a.save.curses = { [id === 'ALL' ? 'riddle' : id]: true }; if (id === 'ALL') Object.assign(a.save.curses, { spite: true, trick: true, elite: true, swarm: true }); a.startGame({ level: 30 }); }, id);
    await pg.waitForTimeout(id === 'spite' ? 9000 : 5200); await shot('curse-' + id);
  }
}
await ev(() => { const a = window.__ipp; a.save.curses = {}; a.input.bot = false; a.speed = 1; a.go('camp'); });
// count tick and coins flying
await ev(() => { const a = window.__ipp; a.startGame({ level: 12 }); });
await pg.waitForTimeout(2500);
await ev(() => { const g = window.__ipp.game; g.setCount(g.count + 40); for (let i = 0; i < 5; i++) g.addCoins(30, 200 + i * 20, 150); });
await pg.waitForTimeout(90); await shot('tick-coins');
const hud = await ev(() => { const g = window.__ipp.game; return { shown: g.shown, count: g.count, fly: g.coinFly.length, cs: g.coinShown, coins: g.coins }; });
L.push('hud mid: ' + JSON.stringify(hud)); if (hud.shown === hud.count) fail('count did not tick');
await pg.waitForTimeout(1500);
const hud2 = await ev(() => { const g = window.__ipp.game; return { shown: g.shown, count: g.count, fly: g.coinFly.length, cs: g.coinShown, coins: g.coins }; });
L.push('hud end: ' + JSON.stringify(hud2)); if (hud2.shown !== hud2.count || hud2.cs !== hud2.coins) fail('hud did not settle');
// results + share card
await ev(() => { const a = window.__ipp; a.game.state = 'play'; a.game.win(); });
await pg.waitForTimeout(1600); await shot('results');
await ev(() => window.__ipp.buttons.find(b => b.label === 'SHARE').onClick());
await pg.waitForTimeout(400); await shot('share-dialog');
const card = await ev(() => { const a = window.__ipp; const c = a.makeCard(a.result); return c.toDataURL('image/png'); });
fs.writeFileSync(`${shots}/card.png`, Buffer.from(card.split(',')[1], 'base64'));
await ev(() => window.__ipp.dialog && window.__ipp.dialog());
// wardrobe
await ev(() => { const a = window.__ipp; a.go('heroes'); }); await shot('heroes');
await ev(() => { const a = window.__ipp; a.wardSel = null; a.go('wardrobe'); }); await shot('wardrobe');
await ev(() => { const a = window.__ipp; a.buttons.find(b => b.x === 130 + 2 * 50 && b.y === 42).onClick(); a.buttons.find(b => b.x === 130 + 3 * 50 && b.y === 120).onClick(); }); await shot('wardrobe-equip');
await ev(() => { const a = window.__ipp; a.buttons.find(b => b.x === 130 + 3 * 50 && b.y === 75).onClick(); }); await shot('wardrobe-buy');
const bought = await ev(() => { const a = window.__ipp; const bb = a.buttons.find(b => /^BUY/.test(b.label)); if (!bb) return 'no buy button'; bb.onClick(); return a.save.look.skin + ' ' + JSON.stringify(a.save.looks.skins); });
L.push('buy: ' + bought);
await ev(() => { const a = window.__ipp; a.startGame({ level: 40 }); }); await pg.waitForTimeout(2500); await shot('skin-in-run');
// colourblind
await ev(() => { const a = window.__ipp; a.settings.cb = false; a.go('options'); a.buttons.find(b => /^COLORBLIND/.test(b.label)).onClick(); }); await shot('options');
await ev(() => { const a = window.__ipp; a.save.look = { skin: 'none', banner: 'classic' }; a.input.bot = true; a.startGame({ level: 22 }); }); await pg.waitForTimeout(6500); await shot('colorblind-run');
await ev(() => { const a = window.__ipp; a.settings.cb = true; a.buttons = []; a.go('options'); a.buttons.find(b => /^COLORBLIND/.test(b.label)).onClick(); a.input.bot = false; });
// New Game+
await ev(() => { const a = window.__ipp; a.save.unlocked = 100; a.save.beatGame = true; a.go('modes'); }); await shot('modes-ng');
await ev(() => { const a = window.__ipp; a.buttons.find(b => /^NEW GAME\+/.test(b.label)).onClick(); }); await shot('ng-confirm');
const ng = await ev(() => { const a = window.__ipp; a.buttons.find(b => /^START NG/.test(b.label)).onClick(); return { ng: a.save.ng, un: a.save.unlocked, beat: a.save.beatGame, screen: a.screen, exp: a.modeList().map(m => m.open) }; });
L.push('ng: ' + JSON.stringify(ng)); if (ng.ng !== 1 || ng.un !== 1) fail('ng did not start');
await ev(() => { const a = window.__ipp; while (a.story) a.closeStory(); a.startGame({ level: 1 }); }); await pg.waitForTimeout(2000); await shot('ng-run');
const ngg = await ev(() => { const g = window.__ipp.game; return { ng: g.ng, hp: g.hpMul, coin: g.coinMul }; }); L.push('ng run: ' + JSON.stringify(ngg));
// keyboard focus and gamepad
await ev(() => window.__ipp.go('camp'));
await pg.keyboard.press('ArrowDown'); await pg.keyboard.press('ArrowDown'); await shot('focus-camp');
const f1 = await ev(() => window.__ipp.focusBtn && window.__ipp.focusBtn.label);
await pg.keyboard.press('Enter'); const scr = await ev(() => window.__ipp.screen);
L.push(`keyboard: focus=${f1} -> screen ${scr}`); if (!f1) fail('no keyboard focus');
await pg.keyboard.press('Escape'); await ev(() => window.__ipp.go('modes')); await pg.keyboard.press('Tab'); await pg.keyboard.press('Tab'); await shot('focus-modes');
// a fake gamepad
await ev(() => { let st = { a: false, down: false }; window.__pad = st; navigator.getGamepads = () => [{ connected: true, axes: [0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: (i === 0 && st.a) || (i === 13 && st.down) })) }]; window.__ipp.go('camp'); window.__ipp.focusBtn = null; });
await ev(() => { window.__pad.down = true; }); await pg.waitForTimeout(100); await ev(() => { window.__pad.down = false; }); await pg.waitForTimeout(100);
await ev(() => { window.__pad.down = true; }); await pg.waitForTimeout(100); await ev(() => { window.__pad.down = false; }); await pg.waitForTimeout(100);
const pf = await ev(() => window.__ipp.focusBtn && window.__ipp.focusBtn.label);
await ev(() => { window.__pad.a = true; }); await pg.waitForTimeout(100); await ev(() => { window.__pad.a = false; }); await pg.waitForTimeout(100);
const ps = await ev(() => window.__ipp.screen); L.push(`gamepad: focus=${pf} -> ${ps}`); if (!pf) fail('no pad focus');
await ev(() => { const a = window.__ipp; a.go('camp'); a.startGame({ level: 5 }); window.__pad.down = true; });
const y0 = await ev(() => window.__ipp.game.sy); await pg.waitForTimeout(700); const y1 = await ev(() => window.__ipp.game.sy);
L.push(`gamepad move: ${y0.toFixed(0)} -> ${y1.toFixed(0)}`); if (!(y1 > y0 + 10)) fail('pad did not move squad');
await ev(() => { window.__pad.down = false; });
console.log(L.join('\n')); console.log('errors:', errs.join(' | ') || 'none');
if (errs.length || L.some(l => l.startsWith('FAIL'))) process.exitCode = 1;
await b.close(); srv.close();
