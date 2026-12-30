// 5x7 pixel font (original, MIT). Each glyph: 7 rows of 5 bits as strings.
const G = {
  'A': ['01110','10001','10001','11111','10001','10001','10001'],
  'B': ['11110','10001','10001','11110','10001','10001','11110'],
  'C': ['01110','10001','10000','10000','10000','10001','01110'],
  'D': ['11110','10001','10001','10001','10001','10001','11110'],
  'E': ['11111','10000','10000','11110','10000','10000','11111'],
  'F': ['11111','10000','10000','11110','10000','10000','10000'],
  'G': ['01110','10001','10000','10111','10001','10001','01111'],
  'H': ['10001','10001','10001','11111','10001','10001','10001'],
  'I': ['01110','00100','00100','00100','00100','00100','01110'],
  'J': ['00111','00010','00010','00010','00010','10010','01100'],
  'K': ['10001','10010','10100','11000','10100','10010','10001'],
  'L': ['10000','10000','10000','10000','10000','10000','11111'],
  'M': ['10001','11011','10101','10101','10001','10001','10001'],
  'N': ['10001','10001','11001','10101','10011','10001','10001'],
  'O': ['01110','10001','10001','10001','10001','10001','01110'],
  'P': ['11110','10001','10001','11110','10000','10000','10000'],
  'Q': ['01110','10001','10001','10001','10101','10010','01101'],
  'R': ['11110','10001','10001','11110','10100','10010','10001'],
  'S': ['01111','10000','10000','01110','00001','00001','11110'],
  'T': ['11111','00100','00100','00100','00100','00100','00100'],
  'U': ['10001','10001','10001','10001','10001','10001','01110'],
  'V': ['10001','10001','10001','10001','10001','01010','00100'],
  'W': ['10001','10001','10001','10101','10101','10101','01010'],
  'X': ['10001','10001','01010','00100','01010','10001','10001'],
  'Y': ['10001','10001','10001','01010','00100','00100','00100'],
  'Z': ['11111','00001','00010','00100','01000','10000','11111'],
  '0': ['01110','10001','10011','10101','11001','10001','01110'],
  '1': ['00100','01100','00100','00100','00100','00100','01110'],
  '2': ['01110','10001','00001','00010','00100','01000','11111'],
  '3': ['11110','00001','00001','01110','00001','00001','11110'],
  '4': ['00010','00110','01010','10010','11111','00010','00010'],
  '5': ['11111','10000','11110','00001','00001','10001','01110'],
  '6': ['00110','01000','10000','11110','10001','10001','01110'],
  '7': ['11111','00001','00010','00100','01000','01000','01000'],
  '8': ['01110','10001','10001','01110','10001','10001','01110'],
  '9': ['01110','10001','10001','01111','00001','00010','01100'],
  '+': ['00000','00100','00100','11111','00100','00100','00000'],
  '-': ['00000','00000','00000','11111','00000','00000','00000'],
  'x': ['00000','00000','10001','01010','00100','01010','10001'],
  '/': ['00001','00010','00010','00100','01000','01000','10000'],
  ':': ['00000','00100','00100','00000','00100','00100','00000'],
  '.': ['00000','00000','00000','00000','00000','01100','01100'],
  ',': ['00000','00000','00000','00000','01100','00100','01000'],
  '!': ['00100','00100','00100','00100','00100','00000','00100'],
  '?': ['01110','10001','00001','00010','00100','00000','00100'],
  '%': ['11001','11001','00010','00100','01000','10011','10011'],
  "'": ['00100','00100','01000','00000','00000','00000','00000'],
  '(': ['00010','00100','01000','01000','01000','00100','00010'],
  ')': ['01000','00100','00010','00010','00010','00100','01000'],
  '<': ['00010','00100','01000','10000','01000','00100','00010'],
  '>': ['01000','00100','00010','00001','00010','00100','01000'],
  '*': ['00000','10101','01110','11111','01110','10101','00000'],
  '#': ['01010','01010','11111','01010','11111','01010','01010'],
  '=': ['00000','00000','11111','00000','11111','00000','00000'],
  '&': ['01100','10010','10100','01000','10101','10010','01101'],
  ' ': ['00000','00000','00000','00000','00000','00000','00000'],
};
const cache = new Map();
function glyphCanvas(color) {
  if (cache.has(color)) return cache.get(color);
  const keys = Object.keys(G);
  const c = document.createElement('canvas'); c.width = keys.length * 6; c.height = 7;
  const g = c.getContext('2d'); g.fillStyle = color;
  const idx = {};
  keys.forEach((k, i) => {
    idx[k] = i;
    G[k].forEach((row, y) => { for (let x = 0; x < 5; x++) if (row[x] === '1') g.fillRect(i * 6 + x, y, 1, 1); });
  });
  const r = { c, idx }; cache.set(color, r); return r;
}
function norm(ch) {
  if (G[ch]) return ch;
  const u = ch.toUpperCase(); if (G[u]) return u;
  if (ch === '×') return 'x'; if (ch === '÷') return '/';
  return ' ';
}
export function textWidth(s, scale = 1) { return s.length ? (s.length * 6 - 1) * scale : 0; }
// Layout audit (tools/test/textaudit.mjs): when TEXT_AUDIT.log is an array, every string drawn is recorded with
// its box on the canvas and the colours behind it, so tests can find clipped, overlapping or hard-to-read text.
export const TEXT_AUDIT = { log: null };
if (typeof window !== 'undefined') window.__textAudit = TEXT_AUDIT;
function textAudit(ctx, s, x, y, w, scale, color, outline) {
  const t = ctx.getTransform(); const bx = Math.round(t.a * x + t.e), by = Math.round(t.d * y + t.f), bw = Math.round(w * t.a), bh = Math.round(7 * scale * t.d);
  let bg = null;
  try {   // the colours under the text before it is drawn: the darkest and lightest few
    const cw = ctx.canvas.width, ch = ctx.canvas.height, x0 = Math.max(0, bx), y0 = Math.max(0, by), x1 = Math.min(cw, bx + bw), y1 = Math.min(ch, by + bh);
    if (x1 > x0 && y1 > y0) { const d = ctx.getImageData(x0, y0, x1 - x0, y1 - y0).data; const lum = [];
      for (let i = 0; i < d.length; i += 16) lum.push(0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]);
      lum.sort((a, b) => a - b); bg = [lum[Math.floor(lum.length * 0.1)], lum[Math.floor(lum.length * 0.5)], lum[Math.floor(lum.length * 0.9)]]; }
  } catch (e) { /* tainted or offscreen */ }
  TEXT_AUDIT.log.push({ alpha: ctx.globalAlpha, s, x: bx, y: by, w: bw, h: bh, color, outline, scale, bg, cw: ctx.canvas.width, ch: ctx.canvas.height, main: ctx.canvas === document.querySelector('canvas') });
}
// draw text; align: 'left'|'center'|'right'; outline color optional
// Whole strings are rendered once (with outline/shadow) and cached: outlined text used to cost 9 draws per letter per frame.
const TEXTS = new Map(), SEEN = new Set();
export function drawText(ctx, s, x, y, { color = '#fff', scale = 1, align = 'left', outline = '#000', shadow = false } = {}) {
  s = String(s);
  const w = textWidth(s, scale);
  if (align === 'center') x -= Math.floor(w / 2); else if (align === 'right') x -= w;
  x = Math.round(x); y = Math.round(y);
  if (!s.length) return w;
  if (TEXT_AUDIT.log) textAudit(ctx, s, x, y, w, scale, color, outline);
  const key = s + '|' + color + '|' + scale + '|' + outline + '|' + (shadow ? 1 : 0);
  let c = TEXTS.get(key);
  if (!c && !SEEN.has(key)) {   // first sighting: draw directly (counters that change every frame never get cached)
    if (SEEN.size > 2000) SEEN.clear();
    SEEN.add(key); drawTextRaw(ctx, s, x, y, { color, scale, outline, shadow }); return w;
  }
  if (!c) {
    if (TEXTS.size > 600) TEXTS.delete(TEXTS.keys().next().value);   // oldest first
    c = document.createElement('canvas'); c.width = w + 2 + scale; c.height = 7 * scale + 2 + scale;
    const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    drawTextRaw(g, s, 1, 1, { color, scale, outline, shadow });
  } else TEXTS.delete(key);
  TEXTS.set(key, c);   // keep recently used strings at the end
  ctx.drawImage(c, x - 1, y - 1);
  return w;
}
function drawTextRaw(ctx, s, x, y, { color, scale, outline, shadow }) {
  const w = textWidth(s, scale);
  const draw = (col, ox, oy) => {
    const { c, idx } = glyphCanvas(col);
    for (let i = 0; i < s.length; i++) {
      const k = norm(s[i]); const gi = idx[k];
      ctx.drawImage(c, gi * 6, 0, 5, 7, x + i * 6 * scale + ox, y + oy, 5 * scale, 7 * scale);
    }
  };
  if (outline) {
    for (const [ox, oy] of [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,-1],[-1,1],[1,1]]) draw(outline, ox, oy);
  }
  if (shadow) draw('rgba(0,0,0,0.5)', scale, scale);
  draw(color, 0, 0);
  return w;
}

// word-wrap to lines of at most maxChars (upper-cased, like all game text)
export function wrapText(text, maxChars) {
  const out = []; let line = '';
  for (const w of text.toUpperCase().split(/\s+/)) {
    if (!w) continue;
    if ((line + ' ' + w).trim().length > maxChars) { out.push(line); line = w; } else line = (line + ' ' + w).trim();
  }
  if (line) out.push(line);
  return out;
}
