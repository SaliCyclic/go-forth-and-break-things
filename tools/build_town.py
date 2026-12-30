"""Camp town buildings, cut from PONETI's Pixel Map Creator (Objects/ObjectsBuildings.png).

Each camp upgrade is a building with four looks (tiers 1-4) per faction, plus an empty plot. The sprites are
cut at their native size (the game draws them at 2x) and written to assets/town/; the Horde's are given a
darker, colder grade. Without the pack the game draws its own buildings in code (camp.js).

  build(ROOT, A, manifest)            from build_assets.py
  python3 tools/build_town.py <PixelMapCreator dir> <assets dir>   on its own (updates manifest.json)
"""
import os, sys, json
from PIL import Image

# name: (x, y, w, h) in ObjectsBuildings.png (each box holds one sprite and its shadow)
SPRITES = {
    'h_navy': (296, 34, 20, 20), 'h_brown': (328, 34, 20, 20), 'h_orange': (359, 34, 21, 20),
    'hh_navy': (292, 65, 22, 29), 'hh_brown': (324, 65, 22, 29), 'hh_orange': (356, 65, 22, 29),
    'rockhut': (165, 9, 21, 22), 'houses_path': (193, 33, 25, 30), 'windmill': (167, 35, 19, 26),
    'market': (258, 35, 28, 20), 'yellow': (225, 36, 25, 20), 'brownhouses': (261, 66, 22, 27),
    'workshop': (194, 68, 27, 25), 'woodruin': (228, 69, 24, 23), 'rock': (197, 100, 21, 19),
    'ruintower': (358, 139, 19, 20), 'yard': (193, 167, 28, 22), 'darktower_s': (265, 193, 16, 26),
    'tower1': (202, 195, 16, 24), 'tower2': (228, 195, 20, 24), 'woodchurch': (165, 258, 22, 27),
    'hall': (290, 384, 29, 28), 'redtower': (353, 384, 19, 31), 'ruintower2': (323, 387, 25, 24),
    'temple': (259, 417, 27, 29), 'darktower': (197, 448, 24, 32), 'palisade': (96, 449, 32, 31),
    'statue': (140, 449, 17, 30), 'spike': (323, 451, 26, 29), 'skull': (354, 453, 25, 27),
    'dirt': (163, 463, 21, 12), 'deadtree': (161, 480, 29, 32), 'woodshacks': (192, 484, 30, 28),
    'darktent': (357, 485, 24, 26), 'hut': (99, 486, 21, 22), 'pit': (133, 486, 23, 17),
    'darktent2': (323, 487, 27, 25), 'darkblock': (135, 512, 22, 26), 'dome': (36, 513, 25, 31),
    'statue2': (11, 514, 15, 25), 'deadtree2': (162, 514, 29, 28), 'bluechurch': (66, 516, 27, 23),
    'bigtent': (97, 516, 30, 27), 'hut2': (196, 518, 26, 22),
}
# building -> sprites for tiers 1..4 (a hut or tent grows into the building's own landmark)
TOWN = {
    'us': {
        'men': ['h_brown', 'hh_brown', 'brownhouses', 'hall'],
        'dmg': ['h_navy', 'hh_navy', 'workshop', 'darkblock'],
        'rate': ['hut2', 'yard', 'tower2', 'redtower'],
        'gate': ['h_orange', 'hh_orange', 'yellow', 'temple'],
        'siege': ['woodruin', 'rockhut', 'woodshacks', 'darktower_s'],
        'shield': ['h_orange', 'hh_orange', 'houses_path', 'woodchurch'],
        'quart': ['h_brown', 'hh_brown', 'rockhut', 'ruintower2'],
        'loot': ['h_orange', 'market', 'hh_orange', 'bigtent'],
        'guard': ['h_navy', 'hh_navy', 'tower1', 'darktower'],
        'heavy': ['h_brown', 'hh_brown', 'windmill', 'palisade'],
        'healer': ['h_navy', 'hh_navy', 'bluechurch', 'dome'],
    },
    'them': {
        'men': ['hut', 'darktent', 'pit', 'palisade'],
        'dmg': ['hut2', 'darktent2', 'woodruin', 'darkblock'],
        'rate': ['hut', 'darktent', 'bigtent', 'skull'],
        'gate': ['hut2', 'darktent2', 'statue', 'spike'],
        'siege': ['hut', 'woodshacks', 'ruintower2', 'darktower_s'],
        'shield': ['hut2', 'darktent', 'statue2', 'ruintower'],
        'quart': ['hut', 'darktent2', 'rock', 'darktower'],
        'loot': ['hut2', 'darktent', 'deadtree2', 'bigtent'],
        'guard': ['hut', 'darktent2', 'darktower_s', 'darktower'],
        'heavy': ['hut2', 'darktent', 'deadtree', 'palisade'],
        'healer': ['hut', 'darktent2', 'statue', 'spike'],
    },
}
HORDE_GRADE = (0.82, 0.74, 0.88)   # same family as the Horde's map grade


def grade(im, g):
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, gg, b, a = px[x, y]
            if a: px[x, y] = (int(r * g[0]), int(gg * g[1]), int(b * g[2]), a)
    return im


def build(ROOT, A, manifest, src=None):
    src = src or os.path.join(ROOT, 'rawmap', 'PixelMapCreator', 'Objects', 'ObjectsBuildings.png')
    if not os.path.exists(src):
        print('  town: Pixel Map Creator missing, the game draws its own buildings'); return
    sheet = Image.open(src).convert('RGBA'); out = os.path.join(A, 'town'); os.makedirs(out, exist_ok=True)
    done = {}
    def cut(name, fac):
        key = (name, fac)
        if key in done: return done[key]
        x, y, w, h = SPRITES[name]; im = sheet.crop((x, y, x + w, y + h))
        if fac == 'them': im = grade(im, HORDE_GRADE)
        rel = f'town/{fac[0]}_{name}.png'; im.save(os.path.join(A, rel)); done[key] = 'assets/' + rel
        return done[key]
    town = {fac: {k: [cut(n, fac) for n in tiers] for k, tiers in TOWN[fac].items()} for fac in TOWN}
    town['plot'] = {fac: cut('dirt', fac) for fac in TOWN}
    manifest['town'] = town
    print(f'  town: {len(done)} building sprites')


if __name__ == '__main__':
    pmc, A = sys.argv[1], sys.argv[2]
    mf = os.path.join(A, 'manifest.json'); manifest = json.load(open(mf))
    build(None, A, manifest, os.path.join(pmc, 'Objects', 'ObjectsBuildings.png'))
    json.dump(manifest, open(mf, 'w'), indent=1)
