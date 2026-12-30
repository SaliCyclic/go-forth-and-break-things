# Go Forth and Break Things

A free pixel-art game loosely inspired by those dumb mobile game ads: your squad marches across the battlefield, picks a gate (`+5`, `x2`, `-3`…), smashes crates for upgrades, and mows down the opposing forces. I've added some roguelite elements to keep things interesting, but the goal was to have a quick on the toilet or waiting for the bus game, nothing too deep.

Available on Itch.io here: https://salicyclic.itch.io/go-forth-and-break-things

## Features

- **Two factions:** *Us* (The Realm, humans fighting monsters) or *Them* (The Horde, monsters fighting humans). Each has its own heroes, enemies, bosses, landscapes and camp.
- **10 heroes:** 5 per faction, each with its own upgradable attack and a gate perk (for example, crits also charge gates, or blasts reach both doors).
  - The Realm: Archer, Lancer, Wizard, Priest, Swordsman.
  - The Horde: Orc Raider, Bone Archer, Imp, Necromancer, Orc Rider.
- **Mixed squads:** besides your hero's troops, recruit specialists at their own gates once you've built their home in town.
  - Guards (knights / bone guards) take several hits each before anyone else falls.
  - Heavies (templars / werebears) hit several times harder than a basic troop.
  - Healers (clerics / shamans) bring fallen troops back during a run.
- **100 levels:**
  - 3 waves each, then a mini-boss, plus a full boss every 5th level. Each big boss has a signature move: a double slam, a charge, a blink or a summon.
  - Progress is automatically saved after every level.
- **Story mode:** a scrolling world map with five chapters per faction, story cards as each region opens, and an enemy stronghold at the end of every chapter.
  - Side quests, and a coin reward for collecting all 60 stars in a chapter.
- **New Game+:** after level 100, start the story again with your town, champions and coins. Each cycle (up to NG+9) has tougher foes and pays more.
- **Boss rush** (from level 21): every boss of the other side, twice over, with a boon after each one. Top 5 runs per hero.
- **Expeditions** (from level 11): choose your road across 12 stops of battles, elite fights, treasure, campfires, shrines and traders. Your squad carries over from fight to fight, you only get one life, and the Warlord waits at the end. Runs are saved, so you can stop and come back.
- **Curses:** 12 run modifiers in the style of Risk of Rain's artifacts, such as twice the foes at half health, hidden gate signs, bombs left by fallen foes, or a random champion each run. Three are open from the start and the rest unlock as you play. Switch any of them on at the curse altar in camp; each adds to the coins you earn. They apply to every mode except the daily challenge.
- **Wardrobe:** 10 champion colours and 10 squad banners, earned through milestones or bought with coins.
- **Shareable results:** a SHARE button on the results screen makes a picture of your run to share, save or copy.
- **Endless mode:** survive as many waves as you can. Your top 5 runs per hero are kept on the Records screen.
- **Daily challenge:** one seeded level per day with a twist (Gold Rush, Swarm, Glass Cannon, Gate Storm) and a once-a-day reward.
- **Records:** lifetime stats and 14 achievements with coin rewards.
- **Camp town:**
  - You keep your coins on defeat.
  - 11 buildings to build and upgrade (barracks, blacksmith, market, armory, chapel…). Each grows through four looks as you level it, and the town fills with villagers. Release builds use buildings from PONETI's Pixel Map Creator; a copy built from this repo alone draws simpler ones in code.
  - The armory, stables and chapel (boneyard, beast pens and shaman hut for the Horde) open as you progress and unlock specialist troops.
  - Hero unlocks and mastery.
- **Sound:** recorded music for the menus, town, map, each chapter, bosses and results, plus recorded sound effects and camp and map ambience, in the release builds; a copy built from this repo alone uses generated chiptune music and sounds instead.
- **Options:** sound, music, theme, vibration, reduced flash/shake, large story and hint text, a performance mode for older phones, and a colorblind mode (good shown in blue, bad in orange, mystery in grey; gates also carry up/down arrows).
- **Saves:** 3 save slots, with copyable save codes to move a save between devices (Export / Import on the save screen).

## Run it

```sh
# 1. get the art packs listed in CREDITS.md and put the downloads in ./downloads
python3 tools/unpack_art.py downloads art     # unpacks into the layout the build expects
python3 tools/build_assets.py art game         # crops/packs sprites into game/assets
python3 -m http.server -d game 8000            # play at http://localhost:8000
python3 tools/bundle.py game dist/go-forth.html   # optional: one self-contained HTML file
```

Python 3 with Pillow and NumPy is required. `.7z` files are read by `tools/un7z.py`, so no 7-Zip install is needed.

**Controls:**
- Move: drag up/down, or use the arrow keys / W-S.
- Menus: arrow keys or Tab move between buttons, Enter or Space presses.
- Pause: `P`. `Esc` (or the Android back button) pauses a run or goes back one screen.
- Pick a boon: `1`–`3`.
- Fullscreen: `F`.
- Gamepad: left stick or d-pad to move (and to move between buttons), A to press, B to go back, Start to pause.

**Debug URL flags:** `?level=N`, `?endless`, `?faction=us|them`, `?hero=<id>`, `?camp=N`, `?coins=N`, `?bot=1` (autopilot), `?speed=N`, `?daily`, `?debug=1` (frame-time overlay), `?screen=camp|heroes|levels|slots|faction|options|records|credits`.

## Code layout

- `game/src/main.js`: app shell (screens, input, main loop). Each screen's code is in `game/src/screens/` (menus, map, heroes, town, play, records, modes, expedition, altar, wardrobe, share) and is mixed into the app.
- `game/src/game.js`: a run (squad, gates, enemies, bosses, drawing). `data.js`: heroes, troops, levels, buildings and balance numbers.
- `game/src/looks.js`: champion colours and banners.
- `game/src/save.js`: save slots, save codes and upgrades of older saves. `assets.js`: loading images and sounds.
- `game/src/camp.js`: town scenery, and stand-in buildings drawn in code. `tools/build_town.py` cuts the release buildings from the map pack.
- `game/src/screens/modes.js` and `expedition.js`: the game modes screen, and the expedition road and its stops.

## Testing

`tools/test/` contains Playwright scripts:
- `sim.mjs`: runs levels with the autopilot.
- `career.mjs`: plays, buys upgrades and retries to check progression pacing.
- `shot.mjs`: takes screenshots.
- `fuzz.mjs`: random taps, drags, keys and window resizes on every screen; reports errors and broken save values.
- `corrupt.mjs`: loads damaged saves to check the game repairs them.
- `sndtest.mjs`: lists which recorded sounds play during a short session.
- `musictest.mjs`: checks which music track plays on each screen and moment, and that music off pauses it.
- `textaudit.mjs`: screenshots about 60 screens in both factions, themes and three window sizes, and reports text that is cut off, overlapping or hard to read.
- `squadmath.mjs`: thousands of random gains and losses on a mixed squad; checks the counts always add up.
- `mix.mjs`: plays a level with specialists and takes screenshots.
- `modes.mjs`: plays a boss rush and a whole expedition on autopilot, with screenshots. `expev.mjs`: screenshots of each kind of expedition stop. `modebal.mjs`: how far the autopilot gets in both modes with a typical town at three points in the story.
- `town.mjs`: screenshots of the town at different stages, for both factions.
- `features.mjs`: the curse altar and every curse in a run, the wardrobe, New Game+, the share card, colorblind mode, keyboard focus and a gamepad.
- `sweep.mjs`: visits every screen and plays every hero, the daily, both side quests, boss rush, an expedition and endless.
- `datacheck.mjs` and `colorcheck.mjs` need no browser or art: game tables are complete and their text fits, and good and bad colours stay apart under simulated colour blindness.

The public repo's CI syntax-checks, lints (`eslint.config.mjs`) and runs the data and colour checks. The release build runs the browser tests too and stops if any of them fails.

Install with `npm i playwright`.

## License

The code is MIT (see `LICENSE`). The art belongs to its creators and is **not** included in this repository; see `CREDITS.md`.
