// Colour check (no browser, no art needed): are good and bad told apart under the three kinds of colour blindness?
// Simulates protanopia, deuteranopia and tritanopia (Machado et al. 2009, full severity) and measures the colour
// difference (CIE76 delta E) between the good and bad colours of gates, floating numbers and the squad badge.
// Colourblind mode must keep every pair at least MIN apart; normal mode is reported for information.
// usage: node tools/test/colorcheck.mjs   (from the repo root)
import { GATE_COL, GATE_COL_CB } from '../../game/src/game.js';

const MIN = 25;
const SIM = {
  normal: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968881]],
  tritan: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.303900]],
};
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const lin = c => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
function lab(h, sim) {
  const l = hex(h).map(lin); const M = SIM[sim];
  const s = M.map(r => Math.min(1, Math.max(0, r[0] * l[0] + r[1] * l[1] + r[2] * l[2])));
  const X = (0.4124 * s[0] + 0.3576 * s[1] + 0.1805 * s[2]) / 0.95047, Y = 0.2126 * s[0] + 0.7152 * s[1] + 0.0722 * s[2], Z = (0.0193 * s[0] + 0.1192 * s[1] + 0.9505 * s[2]) / 1.08883;
  const f = t => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))];
}
const dE = (a, b, sim) => { const p = lab(a, sim), q = lab(b, sim); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
// the in-game colours of gains and losses (kept in step with ui.js FX and the squad badge in game.js)
const FLOAT = { normal: ['#7dff7a', '#ff5a5a'], cb: ['#8ad0ff', '#ffa040'] };
const BADGE = { normal: ['#7ab0ff', '#c84a5a'], cb: ['#7ab0ff', '#d0802a'] };
const pairs = mode => {
  const G = mode === 'cb' ? GATE_COL_CB : GATE_COL;
  return [['gate board', G.good.board, G.bad.board], ['gate curtain', G.good.a, G.bad.a], ['gate crystal', G.good.crystal, G.bad.crystal],
    ['mystery vs good', G.odd.board, G.good.board], ['mystery vs bad', G.odd.board, G.bad.board],
    ['floating numbers', ...FLOAT[mode]], ['squad badge', ...BADGE[mode]]];
};
let bad = 0;
for (const mode of ['normal', 'cb']) {
  console.log(mode === 'cb' ? 'COLORBLIND MODE' : 'NORMAL MODE');
  for (const [name, a, b] of pairs(mode)) {
    const row = Object.keys(SIM).map(sim => { const d = dE(a, b, sim); if (mode === 'cb' && d < MIN) bad++; return `${sim} ${d.toFixed(0).padStart(3)}${mode === 'cb' && d < MIN ? '!' : ' '}`; });
    console.log(`  ${name.padEnd(17)} ${row.join('  ')}`);
  }
}
console.log(bad ? `${bad} pairs too close in colorblind mode (need ${MIN})` : `colorblind mode: every pair at least ${MIN} apart`);
if (bad) process.exitCode = 1;
