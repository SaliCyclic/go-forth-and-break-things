// Shareable results card (MIT): draws the run as a 1152x648 picture and offers to share, save or copy it.
// Methods mixed into App (see main.js).

import { MAX_LEVEL, RUSH, EXP, HEROES, CURSES } from '../data.js';
import { drawText } from '../font.js';
import { PAL, panel, ribbon, drawStar, setTheme, THEME } from '../ui.js';
import { skinTint, drawBanner } from '../looks.js';
import { groundTexture } from '../game.js';

const CARD_W = 384, CARD_H = 216, CARD_K = 3;
const CARD_SITE = 'SALICYCLIC.ITCH.IO';

export const ShareCard = {
  // the card as a canvas (1152x648, crisp pixels)
  makeCard(r) {
    const c = document.createElement('canvas'); c.width = CARD_W; c.height = CARD_H; const ctx = c.getContext('2d'); ctx.imageSmoothingEnabled = false;
    const them = this.save.faction === 'them'; const theme = THEME; setTheme(them ? 'dark' : 'paper');
    // backdrop: the land the run was in
    const set = this.assets.biomeSet(them ? 'them' : 'us');
    const bi = r.endless || r.rush || r.exp ? (them ? 4 : 3) : Math.min(4, Math.floor(((r.level || 1) - 1) / 20)); const b = set[bi];
    for (const L of b.layers) for (let x = 0; x < CARD_W; x += L.img.width) ctx.drawImage(L.img, x, L.y || 0);
    if (b.ground) { const g = groundTexture((them ? 'them' : 'us') + bi, bi); for (let x = 0; x < CARD_W; x += g.width) ctx.drawImage(g, x, 102); }
    ctx.fillStyle = 'rgba(10,6,4,0.25)'; ctx.fillRect(0, 0, CARD_W, CARD_H);
    // the champion and banner on the left
    const h = HEROES[r.heroId] || this.hero();
    if (r.look && r.look.banner !== 'none') drawBanner(ctx, r.look.banner, 44, 176, this.save.faction, 0.7, 2);
    this.drawChar(ctx, h.sheet, r.won ? h.atk : 'idle', 84, 178, { scale: 4, speed: 0, tint: skinTint(r.look && r.look.skin) });
    // what happened, on a panel on the right
    panel(ctx, 150, 30, 226, 160);
    const title = r.endless ? 'OVERRUN!' : r.exp && r.exp.over && r.won ? 'CONQUERED!' : r.won ? 'VICTORY!' : 'DEFEAT';
    ribbon(ctx, title, 263, 16, 2);
    const mode = r.endless ? `ENDLESS: WAVE ${r.wave}` : r.rush ? `BOSS RUSH: ${r.rush.beaten}/${RUSH.stages} BOSSES`
      : r.exp ? (r.exp.over ? (r.won ? 'EXPEDITION: THE WARLORD FELL' : `EXPEDITION: STOP ${r.exp.stops}/${EXP.cols}`) : 'EXPEDITION FIGHT')
      : r.daily ? `DAILY CHALLENGE, LEVEL ${r.level}` : r.side ? r.side.name : `${r.ng ? `NEW GAME+${r.ng}  ` : ''}LEVEL ${r.level}/${MAX_LEVEL}`;
    let y = 46; const line = (t, col = PAL.ink) => { drawText(ctx, t, 263, y, { align: 'center', color: col, outline: null }); y += 12; };
    line(mode, PAL.accent);
    if (r.won && !r.endless && !r.rush && !r.exp) { for (let s = 0; s < 3; s++) drawStar(ctx, 263 - 34 + s * 24, y, s < r.stars); y += 26; } else y += 4;
    line(`CHAMPION: ${h.name}`); line(`ENEMIES SLAIN: ${r.kills}`); line(`BIGGEST SQUAD: ${r.peak || 0}`);
    const tm = r.time || 0; line(`TIME: ${Math.floor(tm / 60)}:${String(tm % 60).padStart(2, '0')}`); line(`COINS: ${r.coins}`, PAL.gold);
    if (r.curses && r.curses.length) {
      const names = r.curses.map(id => (CURSES.find(c => c.id === id) || { name: id }).name);
      line(r.curses.length > 2 ? `CURSES: ${r.curses.length} ON` : `CURSED: ${names.join(', ')}`, PAL.accent);
    }
    // footer
    ctx.fillStyle = 'rgba(10,6,4,0.7)'; ctx.fillRect(0, CARD_H - 14, CARD_W, 14);
    drawText(ctx, 'GO FORTH AND BREAK THINGS', 6, CARD_H - 10, { color: '#ffe9c0', outline: null });
    drawText(ctx, CARD_SITE, CARD_W - 6, CARD_H - 10, { align: 'right', color: '#c8b48a', outline: null });
    setTheme(theme);
    const big = document.createElement('canvas'); big.width = CARD_W * CARD_K; big.height = CARD_H * CARD_K;
    const g = big.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(c, 0, 0, CARD_W * CARD_K, CARD_H * CARD_K);
    return big;
  },
  shareResult() {
    if (!this.result) return;
    const card = this.makeCard(this.result); const url = card.toDataURL('image/png'); const name = 'go-forth-and-break-things.png';
    if (window.GFBT && window.GFBT.shareImage) { try { window.GFBT.shareImage(url.split(',')[1]); return; } catch (e) { /* fall back to the dialog */ } }
    cardDialog(url, name, card);
  },
};

// a small HTML dialog with the picture and the ways to keep it that this browser supports
function cardDialog(url, name, canvas) {
  const wrap = document.createElement('div');
  wrap.style.cssText = 'position:fixed;inset:0;background:rgba(10,6,16,.82);display:flex;align-items:center;justify-content:center;z-index:9;font:13px monospace;color:#ffe9c0';
  const btn = (cls, txt, bg) => `<button class="${cls}" style="font:13px monospace;padding:6px 14px;background:${bg};color:#fff;border:0;cursor:pointer">${txt}</button>`;
  wrap.innerHTML = `<div style="background:#2a1d12;border:2px solid #c8963c;padding:10px;width:min(94vw,640px);box-sizing:border-box">
    <img alt="Your results card" style="width:100%;image-rendering:pixelated;display:block;margin-bottom:8px">
    <div class="msg" style="min-height:16px;margin:0 0 6px;color:#9de39a">Share it, save it, or copy it.</div>
    <div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap">
      ${btn('share', 'SHARE', '#2f8a4a')}${btn('save', 'SAVE', '#2f5f9a')}${btn('copy', 'COPY', '#5a3a8a')}${btn('close', 'CLOSE', '#5a3a24')}</div></div>`;
  wrap.querySelector('img').src = url; const msg = wrap.querySelector('.msg');
  const close = () => { wrap.remove(); if (window.__ipp) window.__ipp.dialog = null; };
  wrap.querySelector('.close').onclick = close;
  const blob = () => new Promise(res => canvas.toBlob(res, 'image/png'));
  const shareB = wrap.querySelector('.share');
  if (!navigator.share || !navigator.canShare) shareB.style.display = 'none';
  shareB.onclick = async () => {
    try { const f = new File([await blob()], name, { type: 'image/png' });
      if (navigator.canShare({ files: [f] })) await navigator.share({ files: [f], title: 'Go Forth and Break Things' }); else msg.textContent = 'This browser cannot share pictures. Try SAVE.';
    } catch (e) { if (e && e.name !== 'AbortError') msg.textContent = 'Sharing did not work here. Try SAVE.'; }
  };
  wrap.querySelector('.save').onclick = () => {
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    msg.textContent = 'Saved (check your downloads). You can also right-click or long-press the picture.';
  };
  const copyB = wrap.querySelector('.copy');
  if (!navigator.clipboard || typeof ClipboardItem === 'undefined') copyB.style.display = 'none';
  copyB.onclick = async () => {
    try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob() })]); msg.textContent = 'Copied. Paste it anywhere.'; }
    catch (e) { msg.textContent = 'Copying is blocked here. Try SAVE.'; }
  };
  document.body.appendChild(wrap); if (window.__ipp) window.__ipp.dialog = close;
}
