// Sound: recorded effects from the art pack when it is present (see tools/build_sfx.py), with procedural
// chiptune fallbacks (original, MIT) so the game is never silent. Music is always generated.
let ac = null, master = null, sfxBus = null, musBus = null;
let sfxOn = true, musOn = true;
const last = {};
// projectile -> [shot sample, rate, volume, impact]
const SHOT = {
  arrow: ['shot_arrow', 1, 0.32, 'arrow'], bone: ['shot_arrow', 0.88, 0.32, 'arrow'],
  lance: ['shot_whoosh', 1.15, 0.4, 'arrow'], spear: ['shot_whoosh', 1.0, 0.4, 'arrow'],
  axe: ['shot_whoosh', 0.85, 0.42, 'sword'], wave: ['shot_whoosh', 1.25, 0.45, 'sword'],
  fireball: ['shot_fire', 1.1, 0.28, 'fire'], holy: ['shot_holy', 1.1, 0.3, 'magic'], dark: ['shot_dark', 0.8, 0.32, 'magic'],
};

export function initAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ac = new AC();
  master = ac.createGain(); master.gain.value = 0.6; master.connect(ac.destination);
  sfxBus = ac.createGain(); sfxBus.gain.value = sfxOn ? 0.5 : 0; sfxBus.connect(master);
  musBus = ac.createGain(); musBus.gain.value = musOn ? 0.22 : 0; musBus.connect(master);
  ambBus = ac.createGain(); ambBus.gain.value = 0.55; ambBus.connect(sfxBus);
  loadQueued();
}
// The app going to the background must not keep making noise (Android keeps WebAudio running).
export function setHidden(h) { if (!ac) return; try { if (h) ac.suspend(); else ac.resume(); } catch (e) { /* ignore */ } holdTracks(h || !musOn); }

// ---- recorded samples ----
let ambBus = null, sampleList = null, urlOf = null;
const bufs = {}, voices = {}, loops = {};
export function loadSamples(list, resolve) { sampleList = list || null; urlOf = resolve; if (ac) loadQueued(); }
function loadQueued() {
  if (!sampleList || !ac) return; const list = sampleList; sampleList = null;
  for (const [k, e] of Object.entries(list)) {
    fetch(urlOf(e.src)).then(r => { if (!r.ok) throw new Error('missing'); return r.arrayBuffer(); })
      .then(d => new Promise((res, rej) => { const p = ac.decodeAudioData(d, res, rej); if (p && p.catch) p.catch(rej); }))
      .then(b => { bufs[k] = b; b.__key = k; for (const name in loops) if (loops[name].want === k && !loops[name].src) startLoop(name, k); })
      .catch(() => { /* this browser cannot decode it: the generated sound plays instead */ });
  }
}
export function hasSamples() { return Object.keys(bufs).length > 0; }
// play a sample; returns false when it is not available so callers can fall back
function smp(k, vol = 1, rate = 1, t = 0, max = 4) {
  if (!ac || !sfxOn || !bufs[k]) return false;
  if ((voices[k] || 0) >= max) return true;   // enough copies already playing
  const s = ac.createBufferSource(); s.buffer = bufs[k]; s.playbackRate.value = rate;
  const g = ac.createGain(); g.gain.value = vol; s.connect(g); g.connect(sfxBus);
  voices[k] = (voices[k] || 0) + 1; s.onended = () => { voices[k]--; };
  s.start(ac.currentTime + t); return true;
}
const jit = (a = 0.06) => 1 + (Math.random() * 2 - 1) * a;
const pick = (...k) => k[Math.floor(Math.random() * k.length)];
// named looping layers: 'amb' (camp fire, map ambience) and 'walk' (champion walking on the map)
const LOOP_VOL = { campfire: 0.8, forest: 0.4, night: 0.65, walk_loop: 0.55, march_loop: 0.55 };
export function setLoop(name, k) {
  const L = loops[name] || (loops[name] = {});
  if (L.want === k) return; L.want = k;
  if (L.src) { const { src, g } = L; L.src = null; if (ac) { g.gain.setTargetAtTime(0, ac.currentTime, 0.25); setTimeout(() => { try { src.stop(); } catch (e) { /* done */ } }, 1500); } }
  if (k && bufs[k]) startLoop(name, k);
}
function startLoop(name, k) {
  const L = loops[name]; if (!ac || !bufs[k]) return;
  const src = ac.createBufferSource(); src.buffer = bufs[k]; src.loop = true;
  const g = ac.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(LOOP_VOL[k] || 0.6, ac.currentTime, 0.4);
  src.connect(g); g.connect(name === 'amb' ? ambBus : sfxBus); src.start(); L.src = src; L.g = g;
}
export function setSfx(on) { sfxOn = on; if (sfxBus) sfxBus.gain.value = on ? 0.5 : 0; }
export function setMusic(on) { musOn = on; if (musBus) musBus.gain.value = on ? 0.22 : 0; if (ac) holdTracks(!on); }

let noiseBuf = null;
function noise() {
  if (!noiseBuf) {
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = ac.createBufferSource(); s.buffer = noiseBuf; return s;
}
function tone(type, f0, f1, dur, vol, t = 0, bus = sfxBus) {
  const now = ac.currentTime + t;
  const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, now);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), now + dur);
  const g = ac.createGain(); g.gain.setValueAtTime(vol, now); g.gain.exponentialRampToValueAtTime(0.001, now + dur);
  o.connect(g); g.connect(bus); o.start(now); o.stop(now + dur + 0.02);
}
function burst(dur, vol, freq, t = 0) {
  const now = ac.currentTime + t; const s = noise();
  const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(freq, now);
  f.frequency.exponentialRampToValueAtTime(80, now + dur);
  const g = ac.createGain(); g.gain.setValueAtTime(vol, now); g.gain.exponentialRampToValueAtTime(0.001, now + dur);
  s.connect(f); f.connect(g); g.connect(sfxBus); s.start(now); s.stop(now + dur + 0.02);
}
function throttle(k, ms) {
  const t = performance.now(); if (last[k] && t - last[k] < ms) return true; last[k] = t; return false;
}

export const sfx = {
  // the hero's projectile picks the recorded voice; the crate weapon colours it
  shoot(kind, weapon) {
    const sh = SHOT[kind];
    if (sh && bufs[sh[0]]) {
      const slow = sh[0] === 'shot_fire' || sh[0] === 'shot_holy' || sh[0] === 'shot_dark';
      if (!ac || !sfxOn || throttle('shoot', weapon === 'rapid' ? 80 : slow ? 150 : 100)) return;
      let rate = sh[1] * jit(), vol = sh[2];
      if (weapon === 'rapid') { rate *= 1.12; vol *= 0.8; } else if (weapon === 'lance') rate *= 0.9; else if (weapon === 'storm') rate *= 1.08;
      smp(sh[0], vol, rate, 0, 3);
      if (weapon === 'spread') smp(sh[0], vol * 0.7, rate * 1.06, 0.03, 3);
      if (weapon === 'fire') burst(0.1, 0.12, 1500);
      return;
    }
    if (!ac || !sfxOn || throttle('shoot', weapon === 'rapid' ? 55 : 70)) return;
    if (weapon === 'rapid') tone('square', 1500, 900, 0.03, 0.06);
    else if (weapon === 'spread') { tone('triangle', 1200, 600, 0.05, 0.08); tone('triangle', 900, 450, 0.05, 0.06, 0.02); }
    else if (weapon === 'lance') tone('sawtooth', 900, 1500, 0.07, 0.07);
    else if (weapon === 'fire') { burst(0.12, 0.25, 1800); tone('sine', 220, 90, 0.1, 0.1); }
    else if (weapon === 'storm') tone('square', 1400, 300, 0.06, 0.08);
    else if (kind === 'fire' || kind === 'fireball') burst(0.12, 0.25, 1800);
    else if (kind === 'lance') tone('sawtooth', 900, 1500, 0.07, 0.07);
    else tone('triangle', 1100, 500, 0.05, 0.12);
  },
  hit(kind) {
    if (!ac || !sfxOn) return; const imp = (SHOT[kind] || [])[3];
    if (imp === 'fire' && bufs.hit_fire) { if (!throttle('hit', 160)) smp('hit_fire', 0.3, jit(0.08), 0, 2); return; }
    if (imp === 'magic' && bufs.hit_magic) { if (!throttle('hit', 110)) smp(pick('hit_magic', 'hit_magic2'), 0.28, jit(0.08), 0, 3); return; }
    if (imp === 'sword' && bufs.hit_sword1) { if (!throttle('hit', 90)) smp(pick('hit_sword1', 'hit_sword2', 'hit_sword3'), 0.32, jit(0.1), 0, 3); return; }
    if (imp === 'arrow' && bufs.hit_arrow) { if (!throttle('hit', 85)) smp('hit_arrow', 0.3, jit(0.1), 0, 3); return; }
    if (throttle('hit', 45)) return; tone('square', 300, 120, 0.04, 0.06);
  },
  // shots hitting a crate (wood) or barricade (stone)
  objHit(stone) { if (!ac || !sfxOn || throttle('objhit', 130)) return; smp(stone ? 'stone_hit' : 'crate', 0.28, jit(0.12), 0, 2); },
  die() { if (!ac || !sfxOn || throttle('die', 50)) return; burst(0.15, 0.3, 1200); tone('square', 220, 60, 0.12, 0.08); },
  crate(stone) { if (!ac || !sfxOn) return; if (smp(stone ? 'stone' : 'crate_big', 0.7, jit(0.08), 0, 3)) return; burst(0.3, 0.5, 2500); tone('square', 160, 50, 0.25, 0.15); },
  pickup() { if (!ac || !sfxOn) return; if (bufs.collect1) { ['collect1', 'collect2', 'collect4'].forEach((k, i) => smp(k, 0.55, 1, i * 0.06)); return; } [660, 880, 1320].forEach((f, i) => tone('square', f, f, 0.08, 0.1, i * 0.06)); },
  weapon() { if (!ac || !sfxOn) return; if (smp('sword_draw', 0.7)) { smp('collect4', 0.45, 1, 0.12); return; } this.pickup(); },
  coin() { if (!ac || !sfxOn || throttle('coin', 70)) return; if (!smp('coin', 0.38, jit(0.05), 0, 3)) tone('square', 1320, 1760, 0.06, 0.06); },
  coins() { if (!ac || !sfxOn) return; if (!smp('coins', 1)) [880, 1175, 1568].forEach((f, i) => tone('square', f, f, 0.06, 0.08, i * 0.05)); },
  heal() { if (!ac || !sfxOn || throttle('heal', 300)) return; if (smp('spell', 0.35, 1.4)) { smp('collect3', 0.4, 1, 0.1); return; } [523, 659, 784].forEach((f, i) => tone('sine', f, f, 0.12, 0.08, i * 0.06)); },
  parry() { if (!ac || !sfxOn || throttle('parry', 120)) return; smp('parry', 0.6, jit(0.08), 0, 2); },
  boon() { if (!ac || !sfxOn) return; if (smp('drink', 0.6)) { ['collect2', 'collect3', 'collect4'].forEach((k, i) => smp(k, 0.5, 1, 0.1 + i * 0.06)); return; } this.pickup(); },
  build() { if (!ac || !sfxOn) return; if (smp('build', 0.75)) { smp('coin_small', 0.5); return; } this.pickup(); },
  armor() { if (!ac || !sfxOn) return; if (!smp('armor', 0.8)) this.pickup(); },
  unlock() { if (!ac || !sfxOn) return; if (smp('sword_take', 0.8)) { smp('coins', 0.5, 1, 0.1); return; } this.pickup(); },
  gateGood(op) {
    if (!ac || !sfxOn) return;
    if (bufs.collect1) {
      smp('door', 0.22, 1.1);
      if (op === 'x') ['collect1', 'collect2', 'collect3', 'collect4'].forEach((k, i) => smp(k, 0.6, 1, i * 0.055));
      else if (op === 'lv') { smp('sword_draw', 0.7); smp('collect4', 0.45, 1, 0.12); }
      else if (op === 'sh') smp('armor', 0.8);
      else if (op === '?') { smp('hit_magic2', 0.5, 1.2); smp('collect3', 0.5, 1, 0.12); }
      else ['collect2', 'collect3'].forEach((k, i) => smp(k, 0.6, 1, i * 0.07));
      return;
    }
    if (op === 'x') [523, 784, 1046, 1568].forEach((f, i) => tone('square', f, f, 0.09, 0.12, i * 0.045));
    else if (op === 'lv') [392, 523, 659, 784, 1046].forEach((f, i) => tone('sawtooth', f, f * 1.02, 0.08, 0.09, i * 0.05));
    else if (op === 'sh') { tone('sine', 300, 900, 0.3, 0.2); tone('triangle', 600, 1200, 0.25, 0.1, 0.05); }
    else if (op === '?') [659, 523, 784, 1046].forEach((f, i) => tone('triangle', f, f, 0.08, 0.16, i * 0.07));
    else [523, 659, 784, 1046].forEach((f, i) => tone('triangle', f, f, 0.1, 0.18, i * 0.05));
  },
  gateBad() { if (!ac || !sfxOn) return; smp('door', 0.22, 0.9); [400, 300, 200].forEach((f, i) => tone('sawtooth', f, f * 0.9, 0.12, 0.1, i * 0.07)); },
  // a fully charged divider door flips into a multiplier
  flip() { if (!ac || !sfxOn) return; if (smp('door', 0.55, 1.15)) { smp('collect4', 0.5, 1, 0.15); return; } [523, 784].forEach((f, i) => tone('square', f, f, 0.08, 0.1, i * 0.06)); },
  lose() { if (!ac || !sfxOn || throttle('lose', 70)) return; if (!smp('punch', 0.35, jit(0.12), 0, 3)) tone('square', 500, 200, 0.08, 0.07); },
  // boss slam lands: on the squad, or a near miss
  slam(hit) { if (!ac || !sfxOn) return; if (!bufs.stone) { this.bomb(); return; } if (hit) { smp('stone', 0.9, 0.85); smp('destroy', 0.4, 1.3); } else smp('shot_whoosh', 0.6, 0.7); },
  bossDie() { if (!ac || !sfxOn) return; smp('destroy', 0.85); },
  gateTick() { if (!ac || !sfxOn || throttle('gtick', 60)) return; tone('square', 1500, 1500, 0.03, 0.04); },
  bomb() { if (!ac || !sfxOn) return; smp('destroy', 0.6); burst(0.8, bufs.destroy ? 0.35 : 0.7, 3000); tone('sine', 120, 30, 0.7, 0.4); },
  boss() { if (!ac || !sfxOn) return; [110, 104, 98].forEach((f, i) => tone('sawtooth', f, f, 0.35, 0.18, i * 0.35)); },
  win() { if (!ac || !sfxOn) return; [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone('square', f, f, 0.14, 0.12, i * 0.11)); },
  defeat() { if (!ac || !sfxOn) return; [392, 330, 262, 196].forEach((f, i) => tone('triangle', f, f, 0.25, 0.2, i * 0.2)); },
  teleport() { if (!ac || !sfxOn) return; if (smp('water_hit', 0.7, 1.3)) return; tone('sine', 1600, 200, 0.25, 0.14); tone('sine', 200, 1600, 0.25, 0.1, 0.25); },
  summon() { if (!ac || !sfxOn) return; if (smp('spell', 0.8, 0.7)) return; [98, 110, 131].forEach((f, i) => tone('sawtooth', f, f * 1.5, 0.2, 0.14, i * 0.12)); },
  charge() { if (!ac || !sfxOn) return; if (bufs.step1) { for (let i = 0; i < 5; i++) smp(i % 2 ? 'step2' : 'step1', 0.6, 0.8, i * 0.17, 6); return; } tone('sawtooth', 80, 220, 0.5, 0.16); },
  // story cards: a short fanfare, then the narrator "speaks" (lower for the Horde)
  sting(them) { if (!ac || !sfxOn) return; [262, 330, 392, 523].forEach((f, i) => tone('triangle', f, f, 0.5 - i * 0.08, 0.14, i * 0.16)); tone('sine', 131, 131, 1, 0.12); smp(them ? 'talk_low' : 'talk', 0.4, 1, 0.55); },
  talk(them) { if (!ac || !sfxOn || throttle('talk', 400)) return; smp(them ? 'talk_short_low' : 'talk_short', 0.3); },
  click() { if (!ac || !sfxOn) return; if (!smp('click', 1)) tone('square', 800, 800, 0.03, 0.08); },
  nav() { if (!ac || !sfxOn || throttle('nav', 40)) return; if (!smp('nav', 0.9)) tone('square', 1000, 1000, 0.02, 0.06); },
  crumble() { if (!ac || !sfxOn) return; if (smp('destroy', 0.8, 0.85)) return; this.bomb(); },
};

// --- tiny sequencer: bass + arpeggio in a minor key, tempo changes with intensity ---
let musTimer = null, step = 0, nextT = 0, song = 0, keyShift = 0, tempoMul = 1;
// each story chapter gets its own key and tempo; the Horde plays everything a little lower
const CHAPTER_KEYS = [[0, 1], [-2, 1.05], [3, 0.94], [-4, 1.1], [5, 1.16]];
export function setMusicChapter(ch, them) { const k = CHAPTER_KEYS[Math.max(0, Math.min(4, ch | 0))]; keyShift = k[0] - (them ? 3 : 0); tempoMul = k[1]; }
const SONGS = [
  { bpm: 132, bass: [45, 45, 48, 43], arp: [[57, 60, 64], [57, 60, 64], [60, 64, 67], [55, 59, 62]] },
  { bpm: 150, bass: [40, 40, 43, 38], arp: [[52, 55, 59], [52, 55, 59], [55, 59, 62], [50, 54, 57]] },
  { bpm: 96, bass: [45, 41, 43, 40], arp: [[64, 69, 72], [65, 69, 72], [67, 71, 74], [64, 68, 71]] },
];
const mtof = m => 440 * Math.pow(2, (m + keyShift - 69) / 12);
export function playMusic(i) {
  if (!ac) return; song = i; if (musTimer) return;
  nextT = ac.currentTime + 0.05; step = 0;
  musTimer = setInterval(() => {
    if (!ac) return;
    const s = SONGS[song]; const st = 60 / (s.bpm * tempoMul) / 4;
    while (nextT < ac.currentTime + 0.2) {
      const bar = Math.floor(step / 16) % 4, b = step % 16;
      if (b % 4 === 0) tone('triangle', mtof(s.bass[bar]), mtof(s.bass[bar]), st * 3.5, 0.5, nextT - ac.currentTime, musBus);
      if (b % 2 === 0) { const a = s.arp[bar]; const n = a[(b / 2) % a.length] + (b >= 8 ? 12 : 0);
        tone('square', mtof(n), mtof(n), st * 0.9, 0.12, nextT - ac.currentTime, musBus); }
      if (song !== 2 && (b === 4 || b === 12)) { const now = nextT; const sN = noise(); const g = ac.createGain();
        g.gain.setValueAtTime(0.25, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
        const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 3000;
        sN.connect(f); f.connect(g); g.connect(musBus); sN.start(now); sN.stop(now + 0.07); }
      nextT += st; step++;
    }
  }, 50);
}
export function stopMusic() { if (musTimer) clearInterval(musTimer); musTimer = null; }

// ---- recorded music (the art pack's chiptune tracks), with the generated songs above as the fallback ----
// Tracks stream through <audio> elements (a 100 s track decoded into memory would take ~35 MB), routed into the
// music bus so the music setting still applies. Two players crossfade when the track changes.
let trackList = null, trackUrl = null, players = [], cur = 0, curKey = null, trackOk = true;
const TRACK_VOL = 1.4;   // recorded tracks against the generated songs' level on the music bus
// what plays where: [track, generated song to fall back on]
const CUES = {
  title: ['rising', 2], town: ['story', 2], town_them: ['night', 2], map: ['longroad', 2], road: ['longroad', 2],
  ch0: ['forward', 0], ch1: ['challenge', 0], ch2: ['space', 0], ch3: ['storm', 0], ch4: ['unknown', 0],
  boss: ['boss', 0], endless: ['storm', 1], rush: ['boss', 1], victory: ['victory', 2], defeat: ['night', 2],
};
export function loadMusic(list, resolve) { trackList = list || null; trackUrl = resolve; }
function player(i) {
  if (players[i]) return players[i];
  const el = new Audio(); el.loop = true; el.preload = 'auto';
  const g = ac.createGain(); g.gain.value = 0;
  try { ac.createMediaElementSource(el).connect(g); g.connect(musBus); } catch (e) { trackOk = false; }
  el.addEventListener('error', () => { if (players[cur] && players[cur].el === el) { trackOk = false; const c = curKey; curKey = null; music(c); } });
  return (players[i] = { el, g });
}
// switch the music to a cue (see CUES); the same cue again changes nothing
export function music(cue) {
  if (!ac || !CUES[cue]) return;
  const [key, song] = CUES[cue];
  if (!trackList || !trackList[key] || !trackOk) {   // no pack, or this browser can't play it: generated music
    if (curKey && players[cur]) fadeOut(players[cur]); curKey = null;
    playMusic(song); return;
  }
  if (curKey === key) return;
  stopMusic();
  const old = players[cur]; if (old && curKey) fadeOut(old);
  cur = 1 - cur; curKey = key; const p = player(cur);
  if (!trackOk) return music(cue);
  p.el.src = trackUrl(trackList[key].src); p.el.currentTime = 0;
  p.g.gain.cancelScheduledValues(ac.currentTime); p.g.gain.setValueAtTime(0, ac.currentTime); p.g.gain.linearRampToValueAtTime(TRACK_VOL, ac.currentTime + 0.8);
  const pr = p.el.play(); if (pr && pr.catch) pr.catch(() => { if (curKey === key) { trackOk = false; curKey = null; music(cue); } });
}
function fadeOut(p) {
  const t = ac.currentTime; p.g.gain.cancelScheduledValues(t); p.g.gain.setValueAtTime(p.g.gain.value, t); p.g.gain.linearRampToValueAtTime(0, t + 0.6);
  const el = p.el; setTimeout(() => { if (!players.some((q, i) => q === p && i === cur && curKey)) el.pause(); }, 700);
}
// pause the stream while the app is hidden or music is off (saves battery; the generated songs stop by themselves)
function holdTracks(hold) { const p = players[cur]; if (!p || !curKey) return; if (hold) p.el.pause(); else { const pr = p.el.play(); if (pr && pr.catch) pr.catch(() => {}); } }
