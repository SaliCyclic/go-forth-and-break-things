// Asset loading (images, sounds), URL flags, external links (MIT)
import { loadSamples, loadMusic } from './audio.js';
import { hasRamp, rampPixel } from './looks.js';

export const params = new URLSearchParams(location.search);

// open an external link: new tab in browsers; in the Android app the WebView hands it to the system browser
export function openLink(url) {
  if (location.protocol === 'file:') { location.href = url; return; }   // Android app: MainActivity sends it to the browser
  try { window.open(url, '_blank', 'noopener'); } catch (e) { /* popup blocked */ }
}

// ---------------- assets ----------------
export const BUNDLE = window.__BUNDLE || null;
export function loadImg(src) {
  if (BUNDLE && BUNDLE.files[src]) src = BUNDLE.files[src];
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('load ' + src)); i.src = src; });
}
export function tintCanvas(img, mode) {
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height); const p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i + 3]) continue;
    const r = p[i], gr = p[i + 1], b = p[i + 2];
    if (hasRamp(mode)) rampPixel(p, i, mode);
    else if (mode === 'red') { p[i] = Math.min(255, gr * 1.15 + 20); p[i + 1] = r * 0.55; p[i + 2] = b * 0.6; }
    else if (mode === 'ghost') { const l = (r + gr + b) / 3; p[i] = l * 0.8 + 40; p[i + 1] = l * 0.95 + 50; p[i + 2] = Math.min(255, l * 1.1 + 80); p[i + 3] = p[i + 3] * 0.85; }
    else if (mode === 'dark') { p[i] = r * 0.5 + 20; p[i + 1] = gr * 0.4; p[i + 2] = b * 0.6 + 25; }
  }
  g.putImageData(d, 0, 0); return c;
}
export async function loadAssets(onProgress) {
  const manifest = BUNDLE ? BUNDLE.manifest : await (await fetch('assets/manifest.json')).json();
  // sounds decode in the background once audio starts (first tap); missing ones fall back to generated sounds
  if (manifest.sfx) loadSamples(manifest.sfx, src => (BUNDLE && BUNDLE.files[src]) || src);
  if (manifest.music) loadMusic(manifest.music, src => (BUNDLE && BUNDLE.files[src]) || src);   // streamed when played
  const jobs = []; let done = 0;
  const L = (src, set) => jobs.push(loadImg(src).then(i => { set(i); onProgress(++done / jobs.length); }));
  const A = { manifest, chars: {}, props: {}, fx: {}, traps: {}, icons: {}, biomes: [], tints: {} };
  for (const [k, v] of Object.entries(manifest.chars)) L(v.src, i => A.chars[k] = i);
  for (const [k, v] of Object.entries(manifest.props)) L(v, i => A.props[k] = i);
  for (const [k, v] of Object.entries(manifest.fx)) L(v.src, i => A.fx[k] = i);
  for (const [k, v] of Object.entries(manifest.traps)) L(v.src, i => A.traps[k] = i);
  for (const [k, v] of Object.entries(manifest.icons)) L(v, i => A.icons[k] = i);
  A.ui = {}; for (const [k, v] of Object.entries(manifest.ui)) L(v, i => A.ui[k] = i);
  A.villagers = {}; for (const [k, v] of Object.entries(manifest.villagers)) L(v.src, i => A.villagers[k] = i);
  L(manifest.arrow, i => A.arrow = i);
  A.arrows = {}; for (const [k, v] of Object.entries(manifest.arrows)) L(v, i => A.arrows[k] = i);
  A.map = { marks: {} };
  if (manifest.map) {
    for (const f of ['us', 'them']) {
      L(manifest.map[f].src, i => A.map[f] = i);
      A.map['ruin_' + f] = []; (manifest.map[f].holds || []).forEach((h, r) => L(h.ruin, i => A.map['ruin_' + f][r] = i));
    }
    for (const [k, v] of Object.entries(manifest.map.marks)) L(v, i => A.map.marks[k] = i);
  }
  // town buildings from the art pack (absent in a code-only copy: the town then draws its own)
  if (manifest.town) {
    A.town = { plot: {} };
    for (const f of ['us', 'them']) {
      A.town[f] = {};
      for (const [k, list] of Object.entries(manifest.town[f])) { A.town[f][k] = []; list.forEach((src, t) => L(src, i => A.town[f][k][t] = i)); }
      L(manifest.town.plot[f], i => A.town.plot[f] = i);
    }
  }
  manifest.biomes.forEach((b, bi) => {
    A.biomes[bi] = { name: b.name, layers: b.layers.map(l => ({ speed: l.speed, img: null })) };
    b.layers.forEach((l, li) => L(l.src, i => A.biomes[bi].layers[li].img = i));
  });
  A.biomesH = [];
  manifest.biomesH.forEach((b, bi) => {
    A.biomesH[bi] = { name: b.name, ground: b.ground, layers: b.layers.map(l => ({ speed: l.speed, y: l.y, img: null })) };
    b.layers.forEach((l, li) => L(l.src, i => A.biomesH[bi].layers[li].img = i));
  });
  // biome sets per faction: the Realm fights through bright lands, the Horde through dusk lands
  A.biomeSet = f => (f === 'them' ? A.biomesH : A.biomes);
  await Promise.all(jobs);
  A.sheet = (name, tint) => {
    if (!tint) return A.chars[name];
    const k = name + ':' + tint; if (!A.tints[k]) A.tints[k] = tintCanvas(A.chars[name], tint);
    return A.tints[k];
  };
  return A;
}
