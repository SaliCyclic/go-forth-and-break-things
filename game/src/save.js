// Saves: 3 slots + global settings, save codes, upgrades of old saves (MIT)
import { FACTIONS, HEROES, CAMP, EXP, NGP, SKINS, BANNERS, CURSE_IDS } from './data.js';

// ---------------- saves: 3 slots + global settings ----------------
// Save format version. v2: 1.x releases. v3 (2.0): new town buildings (guard, heavy, healer) in save.camp.
export const SAVE_V = 3;
// bring an older save up to the current format (each step only adds what the next version needs)
export function upgradeSave(s) {
  if (s.v === 2) { s.camp = { ...emptyCamp(), ...(s.camp || {}) }; s.v = 3; }
  return s;
}
export const SLOT_KEY = n => `ipp-slot-${n}`;
export const SETTINGS_KEY = 'ipp-settings';
export const emptyCamp = () => Object.fromEntries(Object.keys(CAMP).map(k => [k, 0]));
export function newSave(faction) {
  const heroes = {};
  for (const id of FACTIONS[faction].heroes) heroes[id] = { u: HEROES[id].unlock === 0, m: 0 };
  return { v: SAVE_V, faction, hero: FACTIONS[faction].heroes[0], heroes, unlocked: 1, stars: {}, coins: 0, camp: emptyCamp(), bestEndless: 0, runs: 0, created: Date.now(), stats: {}, ach: {}, daily: {}, starReward: {}, endlessTop: {}, curses: {},
    ng: 0, ngWins: 0, curseOk: {}, look: { skin: 'none', banner: 'classic' }, looks: { skins: {}, banners: {} } };
}
export function readJSON(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
export function writeJSON(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } }
export function loadSlot(n) {
  const raw = readJSON(SLOT_KEY(n));
  if (!raw || (raw.v !== 2 && raw.v !== SAVE_V)) return null;
  const s = upgradeSave(raw);
  const base = newSave(FACTIONS[s.faction] ? s.faction : 'us');
  const sv = { ...base, ...s, camp: { ...emptyCamp(), ...(s.camp || {}) }, heroes: { ...base.heroes, ...(s.heroes || {}) }, stats: { ...(s.stats || {}) }, ach: { ...(s.ach || {}) }, daily: { ...(s.daily || {}) } };
  // a damaged or hand-edited save must not break the game: clamp the numbers it relies on
  const num = (v, lo, hi, d) => (typeof v === 'number' && isFinite(v) ? Math.max(lo, Math.min(hi, Math.floor(v))) : d);
  sv.coins = num(sv.coins, 0, 1e12, 0); sv.unlocked = num(sv.unlocked, 1, 101, 1); sv.bestEndless = num(sv.bestEndless, 0, 1e6, 0);
  for (const k in sv.camp) sv.camp[k] = num(sv.camp[k], 0, 99, 0);
  if (!FACTIONS[sv.faction]) sv.faction = 'us';
  if (!HEROES[sv.hero] || HEROES[sv.hero].faction !== sv.faction) sv.hero = FACTIONS[sv.faction].heroes[0];
  for (const k of ['stars', 'sides', 'starReward', 'endlessTop', 'curses']) if (!sv[k] || typeof sv[k] !== 'object') sv[k] = {};
  if (!sv.story || !Array.isArray(sv.story.seen)) sv.story = { seen: [] };
  for (const k of ['rushTop', 'expTop', 'curseOk']) if (!sv[k] || typeof sv[k] !== 'object') sv[k] = {};
  // 2.1: New Game+, curses at the altar, cosmetics
  sv.ng = num(sv.ng, 0, NGP.max, 0); sv.ngWins = num(sv.ngWins, 0, 1e6, 0);
  for (const k of Object.keys(sv.curses)) if (!CURSE_IDS.has(k) || typeof sv.curses[k] !== 'boolean') delete sv.curses[k];
  if (!sv.looks || typeof sv.looks !== 'object') sv.looks = {};
  for (const k of ['skins', 'banners']) if (!sv.looks[k] || typeof sv.looks[k] !== 'object') sv.looks[k] = {};
  const lk = sv.look && typeof sv.look === 'object' ? sv.look : {};
  sv.look = { skin: SKINS.some(x => x.id === lk.skin) ? lk.skin : 'none', banner: BANNERS.some(x => x.id === lk.banner) ? lk.banner : 'classic' };
  // an expedition in progress must still make sense, or it is dropped (the player can start a new one)
  const e = sv.exp;
  if (e) {
    const ok = Array.isArray(e.cols) && e.cols.length === EXP.cols && e.cols.every(c => Array.isArray(c) && c.length && c.every(n => n && EXP.kinds[n.kind] && Array.isArray(n.links)))
      && Number.isInteger(e.col) && e.col >= -1 && e.col < EXP.cols && (e.col < 0 || (Number.isInteger(e.at) && e.cols[e.col][e.at]))
      && HEROES[e.hero] && HEROES[e.hero].faction === sv.faction && (e.carry === null || (e.carry && Number.isFinite(e.carry.count) && e.carry.mix && Array.isArray(e.carry.cards)));
    if (!ok) sv.exp = null;
    else { e.gold = num(e.gold, 0, 1e6, 0); e.base = num(e.base, 3, 80, 3); if (e.carry) e.carry.count = num(e.carry.count, 1, 999, 10); }
  }
  return sv;
}

// ---- save codes: copy a slot as text, paste it on another device ----
export function encodeSave(save) {
  const json = JSON.stringify(save);
  const b64 = btoa(unescape(encodeURIComponent(json))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  let h = 0; for (const c of b64) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `GFBT1.${b64}.${h.toString(36)}`;
}
export function decodeSave(code) {
  const m = String(code || '').replace(/\s+/g, '').match(/^GFBT1\.([A-Za-z0-9_-]+)\.([a-z0-9]+)$/);
  if (!m) return null;
  let h = 0; for (const c of m[1]) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  if (h.toString(36) !== m[2]) return null;
  try {
    const b64 = m[1].replace(/-/g, '+').replace(/_/g, '/');
    const s = JSON.parse(decodeURIComponent(escape(atob(b64 + '==='.slice((b64.length + 3) % 4)))));
    return s && (s.v === 2 || s.v === SAVE_V) && FACTIONS[s.faction] && HEROES[s.hero] ? upgradeSave(s) : null;
  } catch (e) { return null; }
}
// small HTML dialog (works in browsers, iframes and the Android WebView, unlike prompt())
export function codeDialog({ title, text = '', button, onOk, note = '' }) {
  const wrap = document.createElement('div');
  wrap.style.cssText = 'position:fixed;inset:0;background:rgba(10,6,16,.78);display:flex;align-items:center;justify-content:center;z-index:9;font:13px monospace;color:#ffe9c0';
  wrap.innerHTML = `<div style="background:#2a1d12;border:2px solid #c8963c;padding:12px;width:min(92vw,520px);box-sizing:border-box">
    <div style="font-weight:bold;margin-bottom:6px">${title}</div>
    <textarea style="width:100%;height:30vh;box-sizing:border-box;font:11px monospace;background:#120c08;color:#ffe9c0;border:1px solid #6a4a2a" spellcheck="false"></textarea>
    <div class="msg" style="min-height:16px;margin:4px 0;color:#9de39a">${note}</div>
    <div style="display:flex;gap:8px;justify-content:flex-end">
      <button class="ok" style="font:13px monospace;padding:6px 14px;background:#2f8a4a;color:#fff;border:0">${button}</button>
      <button class="cancel" style="font:13px monospace;padding:6px 14px;background:#5a3a24;color:#fff;border:0">CLOSE</button></div></div>`;
  const ta = wrap.querySelector('textarea'); ta.value = text; const msg = wrap.querySelector('.msg');
  const close = () => { wrap.remove(); if (window.__ipp) window.__ipp.dialog = null; };
  wrap.querySelector('.cancel').onclick = close;
  wrap.querySelector('.ok').onclick = () => { const r = onOk(ta.value, ta); if (r === true) close(); else if (r) { msg.textContent = r; } };
  document.body.appendChild(wrap); if (window.__ipp) window.__ipp.dialog = close;
  setTimeout(() => { ta.focus(); if (text) ta.select(); }, 30);
}
export function migrateV1() {
  // the first preview stored one save; move it into slot 1 as a Realm archer
  const old = readJSON('infinite-pew-pew-save-v1');
  if (!old || readJSON(SLOT_KEY(1))) return;
  const s = newSave('us'); Object.assign(s, { unlocked: old.unlocked || 1, stars: old.stars || {}, coins: old.coins || 0, bestEndless: old.bestEndless || 0 });
  s.camp = { ...emptyCamp(), ...(old.camp || old.armory || {}) };
  writeJSON(SLOT_KEY(1), s);
}
