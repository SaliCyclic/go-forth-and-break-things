// Go Forth and Break Things — game data + level generation (MIT)
// Logical screen: height is fixed at 216; width adapts to the device aspect (384 = 16:9 ... 520 ≈ 21:9).
export let W = 384;
export const H = 216;
export const DW = 384;                       // design width for menus (centred on wider screens)
export function setW(w) { W = w; }
// battlefield band (lateral axis is screen Y; progress axis is screen X, right to left)
export const LANE_T = 122, LANE_B = 208, LANE_MID = 165;
export const SQUAD_X = 70;
export const SCROLL = 52; // px per second
export const MAX_LEVEL = 100;

// Crate pickups are MODIFIERS: they change how the chosen hero's attack behaves.
export const WEAPONS = {
  arrow:  { name: 'STANDARD',    icon: 'w_arrow',  rateM: 1,    dmgM: 1,    speedM: 1 },
  rapid:  { name: 'RAPID FIRE',  icon: 'w_rapid',  rateM: 1.9,  dmgM: 0.62, speedM: 1.2 },
  spread: { name: 'TRIPLE SHOT', icon: 'w_spread', rateM: 0.85, dmgM: 0.5,  speedM: 0.95, spread: 3 },
  lance:  { name: 'PIERCING',    icon: 'w_lance',  rateM: 0.7,  dmgM: 1.05, speedM: 1.35, pierce: 4 },
  fire:   { name: 'EXPLOSIVE',   icon: 'w_fire',   rateM: 0.7,  dmgM: 1.25, speedM: 0.8,  splash: 22 },
  storm:  { name: 'SEEKING',     icon: 'w_storm',  rateM: 1.15, dmgM: 0.95, speedM: 0.9,  homing: true },
};
export const WEAPON_ORDER = ['arrow', 'rapid', 'spread', 'lance', 'fire', 'storm'];

export const UPGRADES = {
  rate:   { name: 'ATTACK SPEED +', icon: 'u_rate' },
  dmg:    { name: 'DAMAGE +',    icon: 'u_dmg' },
  shield: { name: 'SHIELD',      icon: 'u_shield' },
  bomb:   { name: 'BOMB!',       icon: 'u_bomb' },
};

// ---------------- factions & heroes ----------------
export const FACTIONS = {
  us:   { name: 'THE REALM', short: 'US',   blurb: 'HUMANS DEFEND THE LAND', foes: 'monsters', heroes: ['archer', 'lancer', 'wizard', 'priest', 'swordsman'] },
  them: { name: 'THE HORDE', short: 'THEM', blurb: 'MONSTERS RAID THE LAND', foes: 'humans',   heroes: ['orc', 'bonearcher', 'imp', 'necro', 'rider'] },
};
// ---- mixed squads: specialist troops, recruited at their own gates once their town building stands ----
// power: damage share per troop (a basic troop is 1). sheet: what they look like for each side.
export const TROOPS = {
  guard:  { op: 'g', power: 0.4, sheet: { us: 'knight', them: 'armored_skeleton' }, name: ['GUARDS', 'BONE GUARDS'],
            desc: 'TAKE HITS FOR THE SQUAD', gateMul: 0.6 },
  heavy:  { op: 'k', power: 3,   sheet: { us: 'knight_templar', them: 'werebear' }, name: ['TEMPLARS', 'WEREBEARS'],
            desc: 'HIT MUCH HARDER', gateMul: 0.3 },
  healer: { op: 'h', power: 0.4, sheet: { us: 'priest', them: 'necromancer' }, name: ['CLERICS', 'SHAMANS'],
            desc: 'BRING FALLEN TROOPS BACK', gateMul: 0.35 },
};
export const TROOP_ORDER = ['guard', 'heavy', 'healer'];
export const TROOP_OF_OP = { g: 'guard', k: 'heavy', h: 'healer' };
// strength of each specialist from its building level (lv >= 1 once built)
export const guardHits = lv => 2 + Math.floor(lv / 4);          // hits a guard takes before falling
export const heavyPower = lv => 2.5 + 0.15 * lv;                   // damage of one heavy, in basic troops
export const healRate = lv => 0.25 + 0.03 * lv;                  // share of healers that revive one fallen troop every 2 s

// Curses (like Risk of Rain's artifacts): run modifiers the player unlocks, then switches on or off at the altar.
// They apply to story levels, side quests, endless, boss rush and expeditions (not the daily challenge, which has
// its own rule), and each adds to the coins of the run. The first three are open from the start.
export const CURSES = [
  { id: 'tough',    name: 'IRON HIDES',   desc: 'FOES +30% HEALTH',  bonus: 0.3 },
  { id: 'nocrates', name: 'EMPTY ROADS',  desc: 'NO SUPPLY CRATES',  bonus: 0.25 },
  { id: 'half',     name: 'THIN RANKS',   desc: 'HALF YOUR TROOPS',  bonus: 0.2 },
  { id: 'swarm',    name: 'THE SWARM',    desc: '2X FOES, HALF HP',  bonus: 0.2,  req: 'CLEAR LEVEL 15',       test: s => progress(s) > 15 },
  { id: 'glass',    name: 'GLASS CANNON', desc: 'DEAL 1.5X, TAKE 2X', bonus: 0.25, req: 'CLEAR LEVEL 30',       test: s => progress(s) > 30 },
  { id: 'riddle',   name: 'RIDDLES',      desc: 'GATE SIGNS HIDDEN', bonus: 0.25, req: 'PASS 300 GATES',       test: s => (s.stats.gates || 0) >= 300 },
  { id: 'shift',    name: 'SHAPESHIFTER', desc: 'RANDOM CHAMPION',   bonus: 0.1,  req: 'UNLOCK 3 CHAMPIONS',   test: s => Object.values(s.heroes).filter(h => h.u).length >= 3 },
  { id: 'spite',    name: 'SPITE',        desc: 'FOES DROP BOMBS',   bonus: 0.3,  req: 'DEFEAT 30 BOSSES',     test: s => (s.stats.bosses || 0) >= 30 },
  { id: 'elite',    name: 'ELITE FOES',   desc: 'ALL FOES ELITE',    bonus: 0.4,  req: 'CLEAR LEVEL 60',       test: s => progress(s) > 60 },
  { id: 'nox',      name: 'SLOW GROWTH',  desc: 'NO X GATES',        bonus: 0.3,  req: 'FINISH A BOSS RUSH',   test: s => (s.stats.rushWins || 0) >= 1 },
  { id: 'lean',     name: 'LEAN TIMES',   desc: 'NO BOON CHOICES',   bonus: 0.25, req: 'WIN AN EXPEDITION', test: s => (s.stats.expWins || 0) >= 1 },
  { id: 'trick',    name: 'TRICKSTER',    desc: 'GATES MAY SWAP',    bonus: 0.2,  req: 'ENDLESS WAVE 15',      test: s => (s.bestEndless || 0) >= 15 },
];
export const CURSE_IDS = new Set(CURSES.map(c => c.id));
export function curseOpen(s, c) { return !c.test || !!(s.curseOk && s.curseOk[c.id]) || c.test(s); }
export function curseBonus(cs) { return CURSES.reduce((a, c) => a + (cs && cs[c.id] ? c.bonus : 0), 0); }
export function curseCount(cs) { return CURSES.reduce((a, c) => a + (cs && cs[c.id] ? 1 : 0), 0); }
// how far the player has got, counting a finished New Game+ cycle as the whole map (unlocks must not close again)
export function progress(s) { return s.ng > 0 ? MAX_LEVEL + 1 : s.unlocked; }

// New Game+: after level 100, start the story again with your town, champions and coins. Each cycle is tougher
// and pays more. Applies to story levels and side quests.
// Measured with the autopilot at level 100: a town as built by then copes with about x2 health, a fully built town
// with about x8-x12. So the first cycle is a step up and later ones keep pace with a town that is still growing.
export const NGP = { max: 9, hp: t => 1 + 0.5 * t + 0.12 * t * t, power: t => 1 + 0.25 * t, speed: t => 1 + 0.04 * t, coins: t => 1 + 0.5 * t };

// Cosmetics: a colour for your champion and troops, and a banner carried by the squad. Most are earned; a few are bought.
export const SKINS = [
  { id: 'none',    name: 'CLASSIC' },
  { id: 'ember',   name: 'EMBER',   req: 'CLEAR LEVEL 50',       test: s => progress(s) > 50 },
  { id: 'frost',   name: 'FROST',   req: 'ENDLESS WAVE 20',      test: s => (s.bestEndless || 0) >= 20 },
  { id: 'shadow',  name: 'SHADOW',  req: 'FINISH A BOSS RUSH',   test: s => (s.stats.rushWins || 0) >= 1 },
  { id: 'verdant', name: 'VERDANT', req: 'WIN AN EXPEDITION', test: s => (s.stats.expWins || 0) >= 1 },
  { id: 'gold',    name: 'GILDED',  req: 'CLEAR LEVEL 100',      test: s => !!s.beatGame || s.ng > 0 },
  { id: 'ghost',   name: 'GHOST',   req: 'WIN WITH 5 CURSES',    test: s => (s.stats.mostCurses || 0) >= 5 },
  { id: 'royal',   name: 'ROYAL',   req: 'CLEAR NEW GAME+',      test: s => (s.ngWins || 0) >= 1 },
  { id: 'bronze',  name: 'BRONZE',  cost: 3000 },
  { id: 'crimson', name: 'CRIMSON', cost: 6000 },
];
export const BANNERS = [
  { id: 'none',    name: 'NONE' },
  { id: 'classic', name: 'CLASSIC' },
  { id: 'stars',   name: 'STARS',   req: 'EARN 90 STARS',        test: s => Object.values(s.stars).reduce((a, v) => a + (v || 0), 0) >= 90 },
  { id: 'skull',   name: 'SKULLS',  req: 'SLAY 10,000 FOES',     test: s => (s.stats.kills || 0) >= 10000 },
  { id: 'tower',   name: 'TOWER',   req: '50 CAMP UPGRADES',     test: s => Object.values(s.camp).reduce((a, b) => a + b, 0) >= 50 },
  { id: 'moon',    name: 'MOON',    req: 'WIN 5 DAILIES',        test: s => (s.stats.dailyWins || 0) >= 5 },
  { id: 'flame',   name: 'FLAME',   req: 'WIN WITH 3 CURSES',    test: s => (s.stats.mostCurses || 0) >= 3 },
  { id: 'crown',   name: 'CROWN',   req: 'CLEAR LEVEL 100',      test: s => !!s.beatGame || s.ng > 0 },
  { id: 'chevron', name: 'CHEVRON', cost: 2000 },
  { id: 'sun',     name: 'SUN',     cost: 4000 },
];
export function lookOpen(s, it, kind) { return (!it.test && !it.cost) || (it.test && it.test(s)) || !!(s.looks && s.looks[kind] && s.looks[kind][it.id]); }

// gate perks: how each trait plays with gates (shown on hero cards)
export const GATE_PERKS = { crit: 'CRIT GATES', pierce: 'SHOOT THRU', splash: 'BOTH DOORS', bless: 'GATE SHIELD', knock: 'BASH BAD', burn: 'DOORS BURN', leech: 'HALF LOSSES' };
// trait: crit | pierce | splash | bless | knock | burn | leech. Names/descriptions kept short to fit hero cards.
export const HEROES = {
  archer:     { faction: 'us',   name: 'ARCHER',      unit: 'ARCHERS',   sheet: 'archer',          atk: 'atk1', proj: 'arrow',    rate: 2.6, dmg: 1.0,  speed: 240, unlock: 0,
                trait: 'crit',   tdesc: 'CRIT SHOTS',  mastery: 'EAGLE EYE',  mdesc: '+4% CRIT' },
  lancer:     { faction: 'us',   name: 'LANCER',      unit: 'LANCERS',   sheet: 'lancer',          atk: 'atk2', proj: 'lance',    rate: 2.0, dmg: 1.2,  speed: 260, unlock: 600,
                trait: 'pierce', tdesc: 'PIERCING',    mastery: 'LONG REACH', mdesc: '+1 PIERCE/3' },
  wizard:     { faction: 'us',   name: 'WIZARD',      unit: 'WIZARDS',   sheet: 'wizard',          atk: 'atk2', proj: 'fireball', rate: 1.6, dmg: 1.55, speed: 185, unlock: 1500,
                trait: 'splash', tdesc: 'EXPLOSIVE',   mastery: 'PYROMANCY',  mdesc: '+3 RADIUS' },
  priest:     { faction: 'us',   name: 'PRIEST',      unit: 'PRIESTS',   sheet: 'priest',          atk: 'atk1', proj: 'holy',     rate: 2.2, dmg: 1.0,  speed: 200, unlock: 3500, homing: true,
                trait: 'bless',  tdesc: 'BLESSES', mastery: 'DEVOTION',  mdesc: '+1% BLESS' },
  swordsman:  { faction: 'us',   name: 'SWORDSMAN',   unit: 'SWORDSMEN', sheet: 'swordsman',       atk: 'atk3', proj: 'wave',     rate: 1.9, dmg: 1.35, speed: 230, unlock: 7000,
                trait: 'knock',  tdesc: 'KNOCKBACK',   mastery: 'STEEL WIND', mdesc: '+15% KNOCK', pierce: 1 },
  orc:        { faction: 'them', name: 'ORC RAIDER',  unit: 'ORCS',      sheet: 'orc',             atk: 'atk1', proj: 'axe',      rate: 2.3, dmg: 1.1,  speed: 205, unlock: 0,
                trait: 'knock',  tdesc: 'KNOCKBACK',   mastery: 'BRUTE ARMS', mdesc: '+15% KNOCK' },
  bonearcher: { faction: 'them', name: 'BONE ARCHER', unit: 'SKELETONS', sheet: 'skeleton_archer', atk: 'atk1', proj: 'bone',     rate: 2.6, dmg: 1.0,  speed: 240, unlock: 600,
                trait: 'crit',   tdesc: 'CRIT SHOTS',  mastery: 'DEAD EYE',   mdesc: '+4% CRIT' },
  imp:        { faction: 'them', name: 'IMP',         unit: 'IMPS',      sheet: 'demon',           atk: 'atk1', proj: 'fireball', rate: 2.4, dmg: 0.85, speed: 200, unlock: 1500,
                trait: 'burn',   tdesc: 'BURNING',     mastery: 'HELLFIRE',   mdesc: '+15% BURN' },
  necro:      { faction: 'them', name: 'NECROMANCER', unit: 'CULTISTS',  sheet: 'necromancer',     atk: 'atk2', proj: 'dark',     rate: 1.9, dmg: 1.3,  speed: 190, unlock: 3500,
                trait: 'leech',  tdesc: 'RAISES DEAD', mastery: 'DARK PACT',  mdesc: '+1.5% RAISE' },
  rider:      { faction: 'them', name: 'ORC RIDER',   unit: 'RIDERS',    sheet: 'orc_rider',       atk: 'atk2', proj: 'spear',    rate: 2.0, dmg: 1.25, speed: 260, unlock: 7000,
                trait: 'pierce', tdesc: 'PIERCING',    mastery: 'WAR BOAR',   mdesc: '+1 PIERCE/3' },
};
export const MASTERY_MAX = 10;
export const masteryCost = lv => Math.round(150 * Math.pow(1.55, lv));

// enemy tiers; each faction fights the other faction's roster. hp in units of E(level)
export const TIERS = {
  basic: { hp: 1.0, speed: 20, power: 1, scale: 1,   coin: 1 },
  fast:  { hp: 0.8, speed: 34, power: 1, scale: 1,   coin: 1 },
  tough: { hp: 1.8, speed: 22, power: 1, scale: 1,   coin: 2 },
  heavy: { hp: 3.2, speed: 15, power: 2, scale: 1.15, coin: 3 },
  swift: { hp: 1.5, speed: 40, power: 1, scale: 1,   coin: 2 },
  brute: { hp: 10,  speed: 13, power: 5, scale: 1.4, coin: 8 },
};
export const ROSTERS = {
  monsters: { basic: { sheet: 'orc', alt: 'skeleton' }, fast: { sheet: 'demon', alt: 'bat' }, tough: { sheet: 'armored_orc', alt: 'armored_skeleton' },
              heavy: { sheet: 'werebear', alt: 'blood' }, swift: { sheet: 'werewolf' }, brute: { sheet: 'elite_orc', alt: 'greatsword_skeleton' } },
  humans:   { basic: { sheet: 'soldier' }, fast: { sheet: 'swordsman' }, tough: { sheet: 'armored_axeman' },
              heavy: { sheet: 'knight' }, swift: { sheet: 'lancer' }, brute: { sheet: 'knight_templar' } },
};
// mini-bosses: elite troops scaled up. bosses: large CC0 characters (scale relative to native size)
export const BOSS_ROSTERS = {
  monsters: {
    mini: [{ sheet: 'orc_rider', name: 'BOAR CHIEF' }, { sheet: 'greatsword_skeleton', name: 'GRAVE BLADE' }, { sheet: 'armored_skeleton', name: 'BONE WARDEN' },
           { sheet: 'werebear', name: 'URSA' }, { sheet: 'elite_orc', name: 'RED REAVER', tint: 'red' }, { sheet: 'slime', name: 'THE OOZE' }],
    // move: each big boss alternates its signature attack with the basic slam
    boss: [{ sheet: 'evil_wizard', name: 'MALGRATH', scale: 1.1, move: 'double' }, { sheet: 'evil_wizard3', name: 'THE HOLLOW', scale: 1.1, move: 'summon' },
           { sheet: 'evil_wizard2', name: 'ARCHLICH', scale: 0.6, move: 'teleport' }, { sheet: 'werewolf', name: 'FENRIC', scale: 2.4, tint: 'dark', move: 'charge' },
           { sheet: 'dark_ghost', name: 'VOID TYRANT', scale: 1.05, move: 'teleport' }],
  },
  humans: {
    mini: [{ sheet: 'knight_templar', name: 'TEMPLAR' }, { sheet: 'knight', name: 'SIR GARETH' }, { sheet: 'armored_axeman', name: 'HEADSMAN' },
           { sheet: 'priest', name: 'HIGH PRIEST' }, { sheet: 'wizard', name: 'COURT MAGE' }, { sheet: 'swordsman', name: 'BLADEMASTER' }],
    boss: [{ sheet: 'king', name: 'THE KING', scale: 1.1, move: 'summon' }, { sheet: 'hero_knight', name: 'SIR ALDRIC', scale: 1.15, move: 'charge' },
           { sheet: 'huntress', name: 'THE HUNTRESS', scale: 1.1, move: 'double' }, { sheet: 'warrior', name: 'IRON CAPTAIN', scale: 1.1, move: 'charge' },
           { sheet: 'huntress2', name: 'WILD ARCHER', scale: 1.5, move: 'double' }],
  },
};
// enemy strength curve: quadratic early, flattening after level 40 so the mid-game is a slope, not a wall
export const E = L => { const k = L - 1, q = Math.min(k, 39), r = Math.max(0, k - 39);
  return 1 + 0.6 * k + 0.09 * q * q + 7.0 * r + 0.045 * r * r; };
export const MAX_SQUAD = 999;

export function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

export function biomeOf(L) { return Math.min(4, Math.floor((L - 1) / 20)); }

function pickEnemy(rng, L) {
  const pool = [['basic', 10]];
  if (L >= 4) pool.push(['fast', 4 + Math.min(6, L / 8)]);
  if (L >= 9) pool.push(['heavy', 2 + Math.min(4, L / 15)]);
  if (L >= 16) pool.push(['tough', 3 + Math.min(6, L / 10)]);
  if (L >= 30) pool.push(['swift', 3 + Math.min(5, L / 15)]);
  if (L >= 40) pool.push(['brute', 0.6 + Math.min(1.8, L / 50)]);
  const tot = pool.reduce((s, p) => s + p[1], 0); let r = rng() * tot;
  for (const [k, w] of pool) { if ((r -= w) <= 0) return k; }
  return 'basic';
}

function gatePair(rng, L, forceGood) {
  const plus = () => ({ op: '+', val: 2 + Math.floor(rng() * (3 + L * 0.1)) + Math.floor(L * 0.06) });
  const minus = () => ({ op: '-', val: 2 + Math.floor(rng() * (2 + L * 0.06)) + Math.floor(L * 0.04) });
  const mult = () => ({ op: 'x', val: 2 });
  const div = () => ({ op: '/', val: 2 });
  const good = () => { const r = rng();
    if (r < 0.07) return mult();
    if (L >= 8 && r < 0.12) return { op: 'lv', val: 1 };                                   // attack level +1
    if (L >= 5 && r < 0.19) return { op: 'sh', val: 4 + Math.floor(L / 6) };                // shield
    if (L >= 4 && r < 0.25) return { op: '?', val: 0 };                                     // mystery
    return plus(); };
  const bad = () => { const r = rng();
    if (L > 6 && r < 0.22) return div();
    if (L >= 15 && r < 0.4) return { op: 'pct', val: 20 + 5 * Math.floor(rng() * 3) };      // lose a percentage
    return minus(); };
  let a, b; const r = rng();
  if (forceGood || r < 0.5) { a = good(); b = rng() < 0.65 ? bad() : good(); }
  else { a = good(); b = good(); }
  if (rng() < 0.5) [a, b] = [b, a];
  return [a, b];
}

function crateItem(rng, L, lastWeapon) {
  const r = rng();
  if (r < 0.32) {
    const avail = WEAPON_ORDER.filter((w, i) => i === 0 || L >= [0, 2, 3, 6, 9, 13][i]);
    let w = avail[Math.floor(rng() * avail.length)];
    if (w === lastWeapon && avail.length > 1) w = avail[(avail.indexOf(w) + 1) % avail.length];
    return { kind: 'weapon', id: w };
  }
  if (r < 0.62) return { kind: 'men', val: 3 + Math.floor(rng() * (3 + L * 0.12)) };
  if (r < 0.8) return { kind: 'upgrade', id: 'rate' };
  if (r < 0.93) return { kind: 'upgrade', id: 'dmg' };
  if (r < 0.97 && L >= 5) return { kind: 'upgrade', id: 'shield' };
  if (L >= 8) return { kind: 'upgrade', id: 'bomb' };
  return { kind: 'men', val: 4 };
}

// Build a segment (gates, crates, traps) + wave. Returns events with distance offsets.
export function buildChunk(rng, L, waveIdx, d, opts = {}) {
  const ev = [];
  if (opts.mod === 'gates') { ev.push({ d, type: 'gate', gates: gatePair(rng, L, true), step: E(L) * 1.6 }); d += 110; }
  const e = E(L);
  // --- pre-wave segment ---
  ev.push({ d, type: 'gate', gates: gatePair(rng, L, waveIdx === 0), step: e * 1.6 });
  d += 120;
  const nCrates = 1 + Math.floor(rng() * (L < 3 ? 1.5 : 2.6)) + (opts.mod === 'treasure' ? 3 : 0);
  let lastW = null;
  for (let i = 0; i < nCrates; i++) {
    const item = crateItem(rng, L, lastW); if (item.kind === 'weapon') lastW = item.id;
    const lane = nCrates === 1 ? (rng() < 0.5 ? 0 : 1) : i % 2;
    const x = lane === 0 ? LANE_T + 22 + rng() * 6 - 3 : LANE_B - 20 + rng() * 6 - 3;
    const hpMul = item.kind === 'weapon' ? 1.5 : item.kind === 'men' ? 1.0 : 1.2;
    ev.push({ d: d + i * 52, type: 'crate', x, item, hp: e * (7 + L * 0.35) * hpMul });
  }
  d += nCrates * 52 + 40;
  if (L >= 6 && rng() < 0.45) {
    // barricade row with a gap, or spike trap on one side
    if (rng() < 0.5 || L < 10) {
      const gapLane = Math.floor(rng() * 3);
      const xs = [LANE_T + 14, LANE_MID, LANE_B - 12];
      xs.forEach((x, i) => { if (i !== gapLane) ev.push({ d, type: 'barricade', x, hp: e * (10 + L * 0.4) }); });
    } else {
      ev.push({ d, type: 'trap', side: rng() < 0.5 ? 0 : 1, kind: rng() < 0.5 ? 'spike' : 'fire' });
    }
    d += 90;
  }
  if (rng() < 0.35 + Math.min(0.3, L * 0.006)) {
    ev.push({ d, type: 'gate', gates: gatePair(rng, L, false), step: e * 1.6 });
    d += 110;
  }
  // --- wave ---
  const count = Math.min(160, Math.round((7 + L * 0.55 + waveIdx * 4) * (opts.mod === 'swarm' ? 1.5 : opts.mod === 'treasure' ? 0.75 : 1)));
  const perRow = Math.min(6, 3 + Math.floor(L / 15));
  const rows = Math.ceil(count / perRow);
  ev.push({ d, type: 'waveStart', wave: waveIdx });
  let left = count;
  // cap elites per wave so one unlucky roll can't turn a level into a wall
  const cap = { brute: waveIdx + 1, heavy: Math.ceil(count * 0.12) + waveIdx }; const used = { brute: 0, heavy: 0 };
  for (let r = 0; r < rows; r++) {
    const n = Math.min(perRow, left); left -= n;
    const group = [];
    for (let i = 0; i < n; i++) {
      const x = LANE_T + 6 + (LANE_B - LANE_T - 10) * ((i + 0.5 + (rng() - 0.5) * 0.6) / n);
      let kind = pickEnemy(rng, L);
      if (cap[kind] !== undefined && used[kind]++ >= cap[kind]) kind = L >= 16 ? 'tough' : 'basic';
      group.push({ kind, x });
    }
    ev.push({ d: d + r * 22, type: 'enemies', group, wave: waveIdx });
  }
  d += rows * 22;
  const bossLevel = !opts.endless && waveIdx === 2 && L % 5 === 0;
  const endlessBoss = opts.endless && opts.waveNo % 5 === 4;
  const miniLevel = !opts.endless && waveIdx === 2 && !bossLevel;
  if (miniLevel) {
    const mi = Math.floor(rng() * 6);
    ev.push({ d: d + 40, type: 'boss', mini: true, boss: mi, hp: e * (40 + L * 1.0), scale: 1.7, wave: waveIdx, final: true });
    d += 70;
  }
  if (bossLevel || endlessBoss) {
    const bi = Math.floor((opts.endless ? opts.waveNo / 5 : L / 5)) % 5;
    const big = opts.endless ? 1 + opts.waveNo / 40 : (L % 10 === 0 ? 1.6 : 1);
    ev.push({ d: d + 40, type: 'boss', boss: bi, hp: e * (90 + L * 2.0) * big, scale: 2.4 + (big > 1 ? 0.5 : 0), wave: waveIdx, final: !opts.endless });
    d += 80;
  }
  ev.push({ d: d + 1, type: 'waveEnd', wave: waveIdx });
  return { ev, d: d + 150 };
}

// ---- boss rush: every boss of the other side, twice (the second round tougher), with a boon after each ----
export const RUSH = { stages: 10, unlock: 21, L: s => 10 + s * 9 };
export function buildRush(seed) {
  const rng = mulberry32(seed); const ev = []; let d = 40;
  for (let s = 0; s < RUSH.stages; s++) {
    const L = RUSH.L(s), e = E(L);
    ev.push({ d, type: 'stage', stage: s, L });
    ev.push({ d, type: 'gate', gates: gatePair(rng, L, true), step: e * 1.6 }); d += 120;
    const item = crateItem(rng, L, null);
    ev.push({ d, type: 'crate', x: rng() < 0.5 ? LANE_T + 22 : LANE_B - 20, item, hp: e * (7 + L * 0.35) });
    d += 90;
    ev.push({ d, type: 'gate', gates: gatePair(rng, L, false), step: e * 1.6 }); d += 120;
    ev.push({ d, type: 'waveStart', wave: s });
    ev.push({ d: d + 20, type: 'boss', boss: s % 5, hp: e * (90 + L * 2) * (s >= 5 ? 1.35 : 1.1), scale: s >= 5 ? 2.9 : 2.4, wave: s, final: s === RUSH.stages - 1, stage: s, L });
    ev.push({ d: d + 21, type: 'waveEnd', wave: s }); d += 200;
  }
  return ev;
}

// ---- expeditions: a branching route of fights and stops; the squad carries over from stop to stop ----
export const EXP = {
  cols: 12, unlock: 11,
  // first fight's level, from how far the player has come in the story
  baseL: unlocked => Math.max(3, Math.min(80, Math.round(unlocked * 0.8))),
  // road limit: how many troops march on to the next stop. Measured in 2.1: without it the squad snowballed to the
  // 999 cap and the autopilot won every expedition from level 31 on.
  carryCap: col => 100 + 45 * col,
  L: (base, col, kind) => base + col * 4 + (kind === 'elite' ? 6 : kind === 'boss' ? 10 : 0),
  kinds: {
    fight:    { icon: 'tower', name: 'BATTLE',   desc: 'PAYS SUPPLIES' },
    elite:    { icon: 'skull', name: 'ELITE',    desc: 'TOUGH. PAYS A BOON' },
    treasure: { icon: 'bag',   name: 'TREASURE', desc: 'A BOON AND SUPPLIES' },
    camp:     { icon: 'meat',  name: 'CAMPFIRE', desc: 'REST OR TRAIN' },
    shrine:   { icon: 'quest', name: 'SHRINE',   desc: 'A STRANGE OFFER' },
    shop:     { icon: 'house', name: 'TRADER',   desc: 'SPEND SUPPLIES' },
    boss:     { icon: 'crown', name: 'WARLORD',  desc: 'THE FINAL FIGHT' },
  },
};
// A route: column 0 is a fight, the last column the warlord, the one before it a campfire.
// Every stop links to one or two stops in the next column, and every stop can be reached.
export function buildExpedition(seed) {
  const rng = mulberry32(seed); const cols = [];
  const pick = c => {
    const w = [['fight', 45], ['elite', c >= 3 ? 13 : 0], ['treasure', 12], ['camp', c >= 4 ? 11 : 0], ['shrine', 10], ['shop', c >= 2 ? 9 : 0]];
    let r = rng() * w.reduce((a, x) => a + x[1], 0); for (const [k, v] of w) if ((r -= v) < 0) return k; return 'fight';
  };
  for (let c = 0; c < EXP.cols; c++) {
    const n = c === 0 || c >= EXP.cols - 2 ? 1 : 2 + (rng() < 0.55 ? 1 : 0);
    const col = []; for (let i = 0; i < n; i++) col.push({ kind: c === 0 ? 'fight' : c === EXP.cols - 1 ? 'boss' : c === EXP.cols - 2 ? 'camp' : pick(c), links: [], seed: Math.floor(rng() * 1e9) });
    if (n > 1 && col.every(x => x.kind === col[0].kind)) col[n - 1].kind = col[0].kind === 'fight' ? 'treasure' : 'fight';   // a real choice
    cols.push(col);
  }
  for (let c = 0; c < EXP.cols - 1; c++) {
    const a = cols[c], b = cols[c + 1], into = new Set();
    a.forEach((node, i) => {
      const j = a.length === 1 ? Math.floor(rng() * b.length) : Math.round(i * (b.length - 1) / (a.length - 1));
      node.links.push(j); into.add(j);
      const k = j + (rng() < 0.5 ? -1 : 1); if (rng() < 0.5 && k >= 0 && k < b.length && !node.links.includes(k)) { node.links.push(k); into.add(k); }
    });
    b.forEach((_, j) => { if (!into.has(j)) { const i = Math.min(a.length - 1, Math.round(j * (a.length - 1) / Math.max(1, b.length - 1))); a[i].links.push(j); } });
    if (a.length === 1) for (let j = 0; j < b.length; j++) if (!a[0].links.includes(j)) a[0].links.push(j);   // a single stop opens every road
    a.forEach(x => x.links.sort((p, q) => p - q));
  }
  return cols;
}
// one expedition fight: two or three waves, then a mini-boss (or the warlord at the end)
export function buildExpFight(kind, L, seed) {
  const rng = mulberry32(seed); const ev = []; let d = 40; const waves = kind === 'fight' ? 2 : 3;
  for (let w = 0; w < waves; w++) {
    const c = buildChunk(rng, L, w, d, { endless: true, waveNo: 0 });
    c.ev.forEach(e => { if (e.wave !== undefined) e.wave = w; });
    if (w === waves - 1) {   // the last wave ends with a boss
      const end = c.ev.pop(); const e = E(L);
      c.ev.push(kind === 'boss'
        ? { d: end.d + 40, type: 'boss', boss: seed % 5, hp: e * (90 + L * 2) * 1.6, scale: 2.6, wave: w, final: true }
        : { d: end.d + 40, type: 'boss', mini: true, boss: seed % 6, hp: e * (40 + L) * (kind === 'elite' ? 1.6 : 1), scale: 1.7, wave: w, final: true });
      c.ev.push({ d: end.d + 81, type: 'waveEnd', wave: w });
    }
    ev.push(...c.ev); d = c.d;
  }
  return ev;
}

export function buildLevel(L, opts = {}) {
  const rng = mulberry32(opts.seed ?? (L * 9973 + 17));
  let d = 40; const events = [];
  for (let w = 0; w < 3; w++) { const c = buildChunk(rng, L, w, d, { mod: opts.mod }); events.push(...c.ev); d = c.d; }
  if (opts.mod === 'nogates') return events.filter(e => e.type !== 'gate');   // the gauntlet: no gates at all
  return events;
}

// ---- side quests: one per chapter, off the road beside its 10th stop ----
// '?' treasure roads (extra crates, fewer foes, double coins) alternate with '!' gauntlets (no gates).
export const SIDE_QUESTS = [0, 1, 2, 3, 4].map(r => ({
  r, type: r % 2 === 0 ? 'treasure' : 'gauntlet',
  name: r % 2 === 0 ? 'TREASURE ROAD' : 'THE GAUNTLET',
  desc: r % 2 === 0 ? 'EXTRA CRATES, FEWER FOES, x2 COINS' : 'NO GATES. JUST YOU AND THEM.',
  level: r * 20 + 12, opensAfter: r * 20 + 10, reward: (r % 2 === 0 ? 250 : 500) * (r + 1),
}));

// ---- daily challenge: same seed for everyone on a given (local) date, one mutator ----
export const DAILY_MODS = {
  gold:  'GOLD RUSH: x2 COINS, TOUGHER FOES',
  swarm: 'SWARM: 50% MORE, WEAKER FOES',
  glass: 'GLASS CANNON: HALF TROOPS, +60% DMG',
  gates: 'GATE STORM: EXTRA GATES',
};
export function dailyInfo(date = new Date()) {
  const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  let h = 2166136261; for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const mods = Object.keys(DAILY_MODS); const mod = mods[h % mods.length];
  return { key, seed: h, mod, label: DAILY_MODS[mod] };
}

// ---- achievements (checked against the save + the run that just ended) ----
export const ACHIEVEMENTS = [
  { id: 'first',   name: 'FIRST STEPS',   desc: 'CLEAR LEVEL 1',          reward: 50,   test: s => progress(s) > 1 },
  { id: 'ten',     name: 'ON THE MARCH',  desc: 'CLEAR LEVEL 10',         reward: 200,  test: s => progress(s) > 10 },
  { id: 'fifty',   name: 'HALFWAY THERE', desc: 'CLEAR LEVEL 50',         reward: 2000, test: s => progress(s) > 50 },
  { id: 'hundred', name: 'CONQUEROR',     desc: 'CLEAR LEVEL 100',        reward: 0,    test: s => !!s.beatGame || s.ng > 0 },
  { id: 'boss',    name: 'GIANT SLAYER',  desc: 'DEFEAT A BIG BOSS',      reward: 150,  test: s => progress(s) > 5 },
  { id: 'army100', name: 'CENTURION',     desc: 'LEAD 100 TROOPS',        reward: 150,  test: s => (s.stats.bestSquad || 0) >= 100 },
  { id: 'army500', name: 'WARLORD',       desc: 'LEAD 500 TROOPS',        reward: 1000, test: s => (s.stats.bestSquad || 0) >= 500 },
  { id: 'stars',   name: 'FLAWLESS',      desc: '3 STARS ON 10 LEVELS',   reward: 300,  test: s => Object.values(s.stars).filter(v => v >= 3).length >= 10 },
  { id: 'endless', name: 'SURVIVOR',      desc: 'ENDLESS WAVE 20',        reward: 500,  test: s => s.bestEndless >= 20 },
  { id: 'daily',   name: 'DAILY GRIND',   desc: 'WIN A DAILY CHALLENGE',  reward: 200,  test: s => (s.stats.dailyWins || 0) >= 1 },
  { id: 'dodge',   name: 'LIGHT FEET',    desc: 'DODGE 25 BOSS SLAMS',    reward: 250,  test: s => (s.stats.dodges || 0) >= 25 },
  { id: 'kills',   name: 'BUTCHER',       desc: 'SLAY 10,000 FOES',       reward: 800,  test: s => (s.stats.kills || 0) >= 10000 },
  { id: 'camp',    name: 'BUILDER',       desc: '50 CAMP UPGRADES',       reward: 400,  test: s => Object.values(s.camp).reduce((a, b) => a + b, 0) >= 50 },
  { id: 'heroes',  name: 'FULL ROSTER',   desc: 'UNLOCK ALL 5 CHAMPIONS', reward: 1000, test: s => Object.values(s.heroes).filter(h => h.u).length >= 5 },
  { id: 'rush',    name: 'BOSS SLAYER',   desc: 'FINISH A BOSS RUSH',     reward: 1500, test: s => (s.stats.rushWins || 0) >= 1 },
  { id: 'exp',     name: 'PATHFINDER',    desc: 'WIN AN EXPEDITION',   reward: 1500, test: s => (s.stats.expWins || 0) >= 1 },
];

// Camp town: permanent upgrades bought with coins between runs (rogue-lite meta progression). Each is a building.
export const CAMP = {
  men:    { name: ['BARRACKS', 'SPAWN PITS'],     desc: '+3 TROOPS',     icon: 'u_men',    max: 30, base: 30 },
  dmg:    { name: ['BLACKSMITH', 'WAR FORGE'],    desc: '+13% DAMAGE',   icon: 'u_dmg',    max: 30, base: 35 },
  rate:   { name: ['DRILL YARD', 'DRUM CIRCLE'],  desc: '+6% ATK SPEED', icon: 'u_rate',   max: 30, base: 35 },
  gate:   { name: ['BANNER HALL', 'TOTEM HALL'],      desc: '+1 PER GATE',   icon: 'star',     max: 15, base: 60 },
  siege:  { name: ['SIEGE WORKS', 'RAM PEN'],    desc: '+25% VS CRATE', icon: 'w_spread', max: 15, base: 45 },
  shield: { name: ['INFIRMARY', 'BONE CARVER'],  desc: '+3 SHIELD',     icon: 'u_shield', max: 15, base: 50 },
  quart:  { name: ['QUARTERMASTER', 'WARCHIEF HUT'],  desc: '+1 ATTACK LV',  icon: 'w_arrow',  max: 4,  base: 400, grow: 2.6 },
  loot:   { name: ['MARKET', 'LOOT PILE'],      desc: '+10% COINS',    icon: 'coin',     max: 20, base: 80 },
  // specialist buildings: open once you reach their level; each level adds one to every squad and makes them stronger
  guard:  { name: ['ARMORY', 'BONEYARD'],         desc: '+1 GUARD, TOUGHER', troop: 'guard',  max: 10, base: 200, grow: 1.6, req: 8 },
  heavy:  { name: ['STABLES', 'BEAST PENS'],      desc: '+1 HEAVY, HARDER',  troop: 'heavy',  max: 10, base: 400, grow: 1.6, req: 20 },
  healer: { name: ['CHAPEL', 'SHAMAN HUT'],       desc: '+1 HEALER, FASTER', troop: 'healer', max: 10, base: 650, grow: 1.6, req: 35 },
};
export const campCost = (k, lv) => Math.round(CAMP[k].base * 1.6 * Math.pow(CAMP[k].grow || 1.41, lv));

// Run cards: pick 1 of 3 after each cleared wave. Effects last for the current run only.
export const CARDS = [
  { id: 'men',    name: 'REINFORCE',   desc: n => `+${n} TROOPS`, icon: 'u_men',    w: 10 },
  { id: 'rate',   name: 'FRENZY',      desc: () => 'FIRE RATE +25%', icon: 'u_rate', w: 8 },
  { id: 'dmg',    name: 'BROADHEADS',  desc: () => 'DAMAGE +30%',  icon: 'u_dmg',    w: 8 },
  { id: 'shield', name: 'AEGIS',       desc: () => 'SHIELD +12',   icon: 'u_shield', w: 5 },
  { id: 'wlv',    name: 'MASTERWORK',  desc: () => 'ATTACK LEVEL +1', icon: 'star',  w: 5 },
  { id: 'gate',   name: 'RALLY CRY',   desc: () => '+ GATES GIVE +3', icon: 'w_arrow', w: 5 },
  { id: 'pierce', name: 'PIERCING',    desc: () => 'SHOTS PIERCE +1', icon: 'w_lance', w: 4 },
  { id: 'greed',  name: 'PLUNDER',     desc: () => 'COINS +50% THIS RUN', icon: 'coin', w: 4 },
];
