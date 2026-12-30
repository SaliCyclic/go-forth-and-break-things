// Text layout audit: puts the game into every screen and overlay (both sides, both themes, several screen shapes),
// records every string drawn in one frame (font.js TEXT_AUDIT) and reports text that is cut off by the screen edge,
// text that overlaps other text, and plain text with too little contrast against what is behind it.
// Screenshots go to ./audit/. Usage: node textaudit.mjs <game dir> [filter]
import { chromium } from 'playwright';
import http from 'http'; import fs from 'fs'; import path from 'path';
const root = process.argv[2]; const only = process.argv[3] || ''; const port = 8300 + Math.floor(Math.random() * 500);
const srv = http.createServer((rq, r) => { const u = decodeURIComponent(rq.url.split('?')[0]); const p = path.join(root, u === '/' ? 'index.html' : u);
  fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': p.endsWith('.html') ? 'text/html' : p.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' }); r.end(d); }); }).listen(port);
fs.mkdirSync('./audit', { recursive: true });
const b = await chromium.launch();
const errs = [];

// each state: a name and a setup run in the page (a = the app). Setups may return a promise.
const STATES = [
  ['title', a => a.go('title')],
  ['slots', a => a.go('slots')],
  ['faction', a => a.go('faction')],
  ['camp', a => { a.campSel = null; a.go('camp'); }],
  ['camp-guard', a => { a.campSel = 'guard'; a.go('camp'); }],
  ['camp-quart', a => { a.campSel = 'quart'; a.go('camp'); }],
  ['camp-healer-locked', a => { a.save.unlocked = 5; a.save.camp.healer = 0; a.campSel = 'healer'; a.go('camp'); }],
  ['camp-tip', a => { a.settings.hints.camp = 0; a.campSel = null; a.save.coins = 99999; a.go('camp'); }],
  ['heroes', a => { a.save.unlocked = 45; a.save.camp.healer = 6; a.go('heroes'); }],
  ['levels', a => a.go('levels')],
  ['map', a => a.go('map')],
  ['map-side', a => { a.go('map'); a.mapSide = 1; a.mapButtons(); }],
  ['altar-new', a => { a.save.unlocked = 5; a.save.stats = {}; a.save.curseOk = {}; a.save.curses = {}; a.openAltar('camp'); }],
  ['altar-all', a => { a.save.unlocked = 70; a.save.bestEndless = 31; Object.assign(a.save.stats, { gates: 400, bosses: 40, rushWins: 1, expWins: 1 }); for (const id in a.save.heroes) a.save.heroes[id].u = true;
    a.save.curses = { tough: true, swarm: true, glass: true, spite: true, elite: true, trick: true, shift: true }; a.openAltar('map'); }],
  ['wardrobe', a => { a.wardSel = null; a.go('wardrobe'); }],
  ['wardrobe-locked', a => { a.wardSel = { kind: 'skins', id: 'royal' }; a.go('wardrobe'); }],
  ['wardrobe-buy', a => { a.wardSel = { kind: 'banners', id: 'sun' }; a.go('wardrobe'); }],
  ['modes-ng', a => { a.save.beatGame = true; a.ngConfirm = false; a.go('modes'); }],
  ['modes-ng-confirm', a => { a.save.beatGame = true; a.go('modes'); a.ngConfirm = true; a.buildModes(); }],
  ['story', a => { a.settings.bigText = false; a.go('map'); a.showStory(2, false); }],
  ['story-big', a => { a.settings.bigText = true; a.go('map'); a.showStory(2, false); }],
  ['records', a => { a.recHero = null; a.go('records'); }],
  ['records-endless', a => { a.recHero = a.save.hero; a.recMode = 'endless'; a.go('records'); }],
  ['records-rush', a => { a.recHero = a.save.hero; a.recMode = 'rush'; a.go('records'); }],
  ['records-exp', a => { a.recHero = a.save.hero; a.recMode = 'exp'; a.go('records'); }],
  ['options', a => a.go('options')],
  ['credits', a => a.go('credits')],
  ['modes', a => a.go('modes')],
  ['modes-exp-running', a => { a.newExpedition(); a.go('modes'); }],
  ['exp-road', a => { a.newExpedition(); const e = a.save.exp; e.carry = carry(); e.col = 3; e.at = 0; e.cleared = true; a.go('expedition'); a.expSel = { c: 4, i: a.expNext()[0] }; a.go('expedition'); }],
  // (written as source text so the stop kind is baked in: setups run in the page)
  ...['treasure', 'camp', 'shrine0', 'shrine1', 'shrine2', 'shrine3', 'shop'].map(k => [`exp-${k}`, `a => {
    a.newExpedition(); const e = a.save.exp; e.carry = carry(); e.col = 3; e.at = 0; e.cleared = true; e.gold = 45;
    const j = e.cols[3][0].links[0]; const n = e.cols[4][j]; n.kind = '${k.replace(/\d/, '')}'; ${k.startsWith('shrine') ? `n.seed = ${k.slice(-1)};` : ''} a.enterStop(4, j); }`]),
  ['exp-boon', a => { a.newExpedition(); const e = a.save.exp; e.carry = carry(); e.col = 3; e.at = 0; e.cleared = true; a.go('expedition'); a.offerBoons(() => a.resolveStop()); }],
  ['game', async a => { a.startGame({ level: 24 }); await wait(2500); }],
  ['game-gate', async a => { a.startGame({ level: 26 }); await waitFor(() => a.game.gates.some(g => g.x < 300), 15000); }],
  ['game-hint-big', async a => { a.settings.bigText = true; a.settings.hints = {}; a.startGame({ level: 2 }); await waitFor(() => a.game.hint, 15000); }],
  ['game-boss', async a => { a.settings.bigText = false; a.startGame({ level: 25 }); a.game.events = a.game.events.filter(e => e.type === 'boss'); a.game.events.forEach(e => e.d = 0); await waitFor(() => a.game.slam, 20000); }],
  ['game-draft', async a => { a.startGame({ endless: true }); a.game.offerCards(); await wait(300); }],
  ['game-pause', async a => { a.startGame({ level: 30 }); await wait(800); a.pause(); }],
  ['game-pause-keys', async a => { a.finePointer = true; a.startGame({ level: 30 }); await wait(800); a.pause(); }],
  ['game-curses', async a => { a.save.curses = { riddle: true, spite: true, trick: true, swarm: true, elite: true }; a.save.curseOk = { riddle: 1, spite: 1, trick: 1, swarm: 1, elite: 1 };
    a.save.look = { skin: 'none', banner: 'classic' }; a.startGame({ level: 26 }); await waitFor(() => a.game.mines.length && a.game.gates.some(g => g.x < 330), 20000); a.save.curses = {}; }],
  ['game-ng', async a => { a.save.ng = 2; a.startGame({ level: 12 }); await wait(1500); a.save.ng = 0; }],
  ['results-win', async a => { a.startGame({ level: 30 }); await wait(500); a.game.count = 120; a.game.state = 'won'; a.onLevelEnd(a.game, true); }],
  ['results-lose', async a => { a.startGame({ level: 30 }); await wait(500); a.game.state = 'lost'; a.onLevelEnd(a.game, false); }],
  ['results-endless', async a => { a.startGame({ endless: true }); await wait(500); a.game.endlessWave = 7; a.game.state = 'lost'; a.onLevelEnd(a.game, false); }],
  ['results-rush', async a => { a.startGame({ rush: { seed: 1 } }); await wait(500); a.game.run.bosses = 4; a.game.state = 'lost'; a.onLevelEnd(a.game, false); }],
  ['results-exp', async a => { a.newExpedition(); a.enterStop(0, 0); await wait(500); a.game.state = 'won'; a.onLevelEnd(a.game, true); }],
  ['game-rush', async a => { a.startGame({ rush: { seed: 2 } }); await wait(2000); }],
  ['game-exp', async a => { a.newExpedition(); const e = a.save.exp; e.carry = carry(); a.enterStop(0, 0); await wait(2000); }],
  // last: colourblind mode stays on for the rest of this page (each run turns it off again when it starts)
  ['game-colorblind', async a => { a.go('options'); if (!a.settings.cb) a.buttons.find(b => /^COLORBLIND/.test(b.label)).onClick(); a.startGame({ level: 26 }); await waitFor(() => a.game.gates.some(g => g.x < 300), 15000); }],
];
const PAGE_HELPERS = `
  window.wait = ms => new Promise(r => setTimeout(r, ms));
  window.waitFor = async (f, ms) => { const t = performance.now(); while (performance.now() - t < ms) { try { if (f()) return; } catch (e) {} await wait(100); } };
  window.carry = () => ({ count: 84, mix: { guard: 6, heavy: 3, healer: 2 }, wlv: 3, weapon: null, shield: 10, cards: ['dmg', 'rate', 'men'] });
`;
const lum = hex => { const m = /^#([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return null; const n = parseInt(m[1], 16);
  const ch = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * ch(n >> 16) + 0.7152 * ch((n >> 8) & 255) + 0.0722 * ch(n & 255); };
const bgL = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };   // bg values are already luma 0..255
const ratio = (a, c) => (Math.max(a, c) + 0.05) / (Math.min(a, c) + 0.05);

const report = {}; let total = 0;
const runs = [];
for (const fac of ['us', 'them']) for (const theme of ['paper', 'dark']) runs.push({ fac, theme, vp: [1152, 648] });
runs.push({ fac: 'us', theme: 'paper', vp: [1560, 720] }, { fac: 'them', theme: 'dark', vp: [960, 720] });
for (const run of runs) {
  const pg = await b.newPage({ viewport: { width: run.vp[0], height: run.vp[1] } });
  pg.on('pageerror', e => errs.push(e.message));
  await pg.addInitScript(PAGE_HELPERS);
  await pg.goto(`http://localhost:${port}/?faction=${run.fac}&camp=6&coins=8000&screen=camp`);
  await pg.waitForFunction(() => window.__ipp && window.__ipp.screen === 'camp', null, { timeout: 30000 });
  await pg.evaluate(theme => { const a = window.__ipp; a.settings.theme = theme; a.applyTheme && a.applyTheme(); a.save.unlocked = 45; while (a.story) a.closeStory();
    // a few records to show
    a.save.endlessTop = { [a.save.hero]: [{ w: 31, p: 642, b: 7, d: Date.now() }, { w: 12, p: 88, b: 3, d: Date.now() }] };
    a.save.rushTop = { [a.save.hero]: [{ b: 7, t: 412, p: 999, d: Date.now() }] }; a.save.expTop = { [a.save.hero]: [{ c: 11, w: 1, p: 240, d: Date.now() }, { c: 5, w: 0, p: 61, d: Date.now() }] };
    a.save.bestEndless = 31; a.persist();
    if (a.settings.cb) { a.go('options'); a.buttons.find(b => /^COLORBLIND/.test(b.label)).onClick(); } }, run.theme);
  const tag = `${run.fac}-${run.theme}-${run.vp[0]}x${run.vp[1]}`;
  for (const [name, setup] of STATES) {
    if (only && !name.includes(only)) continue;
    let st;
    try {
      st = await pg.evaluate(async ([src]) => {
        const a = window.__ipp; a.input.bot = false; a.toasts.length = 0; a.overlay = null; a.expEvent = null; a.story = null; a.speed = 1; a.mapSide = null; a.campSel = null; a.ngConfirm = false; a.finePointer = false; a.dialog && a.dialog();
        const setup = eval('(' + src + ')'); await setup(a); while (a.story && !/showStory/.test(src)) a.closeStory();
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        const T = window.__textAudit; T.log = [];
        await new Promise(r => requestAnimationFrame(() => r()));
        const log = T.log.filter(t => t.main); T.log = null;
        return { log, W: document.querySelector('canvas').width, H: document.querySelector('canvas').height, screen: a.screen, overlay: a.overlay, err: a.error };
      }, [setup.toString()]);
    } catch (e) { errs.push(`${tag} ${name}: ${e.message.split('\n')[0]}`); continue; }
    if (st.err) errs.push(`${tag} ${name}: app error ${st.err.slice(0, 160)}`);
    await pg.screenshot({ path: `./audit/${tag}_${name}.png` });
    const issues = [];
    const L = st.log;
    for (const t of L) {
      const entering = st.screen === 'game' && t.x + t.w > st.W;   // gates and foes slide in from the right
      if (!entering && (t.x < 0 || t.y < 0 || t.x + t.w > st.W || t.y + t.h > st.H)) issues.push(`CUT "${t.s}" at ${t.x},${t.y} (${t.w}x${t.h})`);
      const tl = lum(t.color);
      if (!t.outline && tl !== null && t.bg && t.alpha > 0.95) {   // (text still fading in is skipped)   // plain text: compare with the background behind it
        const worst = Math.min(ratio(tl, bgL(t.bg[0])), ratio(tl, bgL(t.bg[2])));
        const mid = ratio(tl, bgL(t.bg[1]));
        if (mid < 2.6) issues.push(`LOW CONTRAST ${mid.toFixed(1)}:1 "${t.s}" ${t.color} on luma ${Math.round(t.bg[1])}`);
      }
    }
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const p = L[i], q = L[j]; if (p.s === q.s && p.x === q.x && p.y === q.y) continue;
      // floating gains and losses drift over the battlefield for a moment and may cross anything: not a layout fault
      if (st.screen === 'game' && !st.overlay && (/^[+-]\d/.test(p.s) || /^[+-]\d/.test(q.s))) continue;
      const ix = Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x), iy = Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y);
      if (ix > 1 && iy > 1 && ix * iy > 0.12 * Math.min(p.w * p.h, q.w * q.h)) issues.push(`OVERLAP "${p.s}" / "${q.s}"`);
    }
    if (issues.length) { (report[name] = report[name] || {})[tag] = [...new Set(issues)]; total += issues.length; }
  }
  await pg.close();
}
// group identical findings across runs
for (const [name, byRun] of Object.entries(report)) {
  console.log(`\n== ${name}`);
  const seen = new Map(); for (const [tag, list] of Object.entries(byRun)) for (const i of list) seen.set(i, [...(seen.get(i) || []), tag]);
  for (const [i, tags] of seen) console.log(`  ${i}   [${tags.length === runs.length ? 'all' : tags.join(', ')}]`);
}
console.log(`\n${total} findings; errors: ${[...new Set(errs)].join(' | ') || 'none'}`);
if (total || errs.length) process.exitCode = 1;
await b.close(); srv.close();
