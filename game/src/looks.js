// Cosmetics (MIT): champion colours (palette ramps applied to the sprite sheets) and squad banners (drawn in code).
import { SKINS, BANNERS, lookOpen } from './data.js';

// dark -> light colour ramps; a sprite pixel takes the ramp colour at its brightness, mixed with a little of its own
const SKIN_RAMPS = {
  ember:   ['#2a0a06', '#8a2a10', '#e0701a', '#ffd27a'],
  frost:   ['#0e1a3a', '#2e5a9a', '#7ab8e8', '#e8f8ff'],
  shadow:  ['#08060e', '#241a3a', '#4a3a6a', '#9a8ac0'],
  verdant: ['#0a1a0a', '#2a5a1a', '#6aa83a', '#d8f0a0'],
  gold:    ['#2a1a04', '#8a5a10', '#e0b030', '#fff2b0'],
  royal:   ['#140828', '#4a1a7a', '#9a5ad0', '#f0d8ff'],
  bronze:  ['#1e1006', '#6a3a14', '#b8783a', '#f0c890'],
  crimson: ['#1a0408', '#6a0a1a', '#c02a3a', '#ffb0b8'],
};
const hexRgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const SKIN_RAMP_RGB = Object.fromEntries(Object.entries(SKIN_RAMPS).map(([k, v]) => [k, v.map(hexRgb)]));
export function hasRamp(mode) { return !!SKIN_RAMP_RGB[mode]; }
// recolour one pixel in place (p = ImageData array, i = index); used by assets.tintCanvas
export function rampPixel(p, i, mode) {
  const R = SKIN_RAMP_RGB[mode]; const l = Math.min(0.999, (0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2]) / 255);
  const f = l * (R.length - 1), k = Math.floor(f), t = f - k; const a = R[k], b = R[k + 1];
  for (let c = 0; c < 3; c++) p[i + c] = Math.round(p[i + c] * 0.22 + (a[c] + (b[c] - a[c]) * t) * 0.78);
}

// the look a save actually uses (an item that is not open, e.g. from an edited save, falls back to the default)
export function activeLook(save) {
  const lk = (save && save.look) || {};
  const sk = SKINS.find(x => x.id === lk.skin), bn = BANNERS.find(x => x.id === lk.banner);
  return { skin: sk && lookOpen(save, sk, 'skins') ? sk.id : 'none', banner: bn && lookOpen(save, bn, 'banners') ? bn.id : 'classic' };
}
export const skinTint = id => (id && id !== 'none' ? id : null);

// 5x5 devices for banners
const BANNER_DEV = {
  cross:   ['..#..', '..#..', '#####', '..#..', '..#..'],
  saltire: ['#...#', '.#.#.', '..#..', '.#.#.', '#...#'],
  star:    ['..#..', '.###.', '#####', '.###.', '.#.#.'],
  skull:   ['.###.', '#####', '#.#.#', '#####', '.#.#.'],
  tower:   ['#.#.#', '#####', '.###.', '.#.#.', '.###.'],
  moon:    ['.##..', '##...', '##...', '##...', '.##..'],
  flame:   ['..#..', '.##..', '.###.', '#####', '.###.'],
  crown:   ['#.#.#', '#####', '#####', '.....', '#####'],
  chevron: ['#...#', '##.##', '.###.', '..#..', '.....'],
  sun:     ['#.#.#', '.###.', '#####', '.###.', '#.#.#'],
};
const BANNER_FLAGS = {
  classic: f => f === 'them' ? ['#7a1a1a', '#e8dcc0', 'saltire'] : ['#2f5f9a', '#e8c85a', 'cross'],
  stars: () => ['#1a2a5a', '#ffe070', 'star'], skull: () => ['#2a2a2a', '#e8e0d0', 'skull'], tower: () => ['#6a4a2a', '#e8d8b0', 'tower'],
  moon: () => ['#20184a', '#e8e8ff', 'moon'], flame: () => ['#3a0a0a', '#ff8a2a', 'flame'], crown: () => ['#5a1a6a', '#ffd24a', 'crown'],
  chevron: () => ['#e8e0d0', '#a5322a', 'chevron'], sun: () => ['#e0a020', '#fff4c0', 'sun'],
};
// a banner on a pole; (x, y) is the foot of the pole. The flag streams back (to the left) as the squad marches right.
export function drawBanner(ctx, id, x, y, faction, t = 0, k = 1) {
  const f = BANNER_FLAGS[id]; if (!f) return;
  const [field, dev, shape] = f(faction); const D = BANNER_DEV[shape];
  const px = (a, b, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x + a * k), Math.round(y + b * k), Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))); };
  const poleH = 30;
  px(0, -poleH, 1, poleH, '#3a2412'); px(1, -poleH, 1, poleH, '#6a4a2a'); px(-1, -poleH - 2, 4, 2, '#e8c85a');   // pole and finial
  const FW = 13, FH = 11;
  for (let c = 0; c < FW; c++) {
    const dy = Math.round(Math.sin(t * 6 + c * 0.55) * (c / FW) * 1.4);   // ripples grow toward the free edge
    const col = -1 - c; const top = -poleH + 1 + dy; const len = c >= FW - 2 ? FH - 3 : FH;   // swallowtail at the end
    px(col, top - 1, 1, 1, '#140c08'); px(col, top + len, 1, 1, '#140c08');
    px(col, top, 1, len, field);
    const dc = c - 4;   // device sits in the middle of the flag
    if (dc >= 0 && dc < 5) for (let r = 0; r < 5; r++) if (D[r][4 - dc] === '#') px(col, top + 3 + r, 1, 1, dev);
  }
  px(-FW - 1, -poleH + Math.round(Math.sin(t * 6 + FW * 0.55) * 1.4), 1, FH - 2, '#140c08');
}
