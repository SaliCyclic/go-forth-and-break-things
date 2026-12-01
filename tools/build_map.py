#!/usr/bin/env python3
"""Story-mode world maps, painted at asset-build time from PONETI's "Pixel Map Creator" pack.

Called by tools/build_assets.py:  build(ROOT, A, manifest, save)
  ROOT/rawmap/PixelMapCreator/...   the unpacked pack (see tools/unpack_art.py)
Produces, per faction ('us', 'them'):
  map/map_<f>.png      the whole map (MAP_W x 216), terrain + decor + road + landmarks
  manifest['map'][f] = { src, w, h, nodes: [[x, y] * 101], regions: [[x0, x1] * 5] }
  node 0 is the home camp, node L is level L.
And map/marks.png + manifest['map']['marks'] (map icons: skull, crown, tower, ...).
"""
import math, random
from PIL import Image, ImageDraw

H = 216
REGION_W = 330
START, END = 70, 70
MAP_W = START + 5 * REGION_W + END
ROAD_TOP, ROAD_BOT = 58, 176   # keep the road clear of the title ribbon and the bottom panel

# crop rects (x0, y0, x1, y1) in the pack's sprite sheets
SPR = {
  'tower': ('ObjectsBuildings', (8, 1, 60, 59)), 'fort': ('ObjectsBuildings', (74, 6, 115, 47)),
  'windmill': ('ObjectsBuildings', (167, 35, 186, 61)), 'house1': ('ObjectsBuildings', (296, 34, 316, 54)),
  'house2': ('ObjectsBuildings', (328, 34, 348, 54)), 'house3': ('ObjectsBuildings', (359, 34, 380, 54)),
  'village': ('ObjectsBuildings', (69, 63, 159, 124)), 'rockcastle': ('ObjectsBuildings', (234, 106, 288, 192)),
  'fortvillage': ('ObjectsBuildings', (9, 133, 61, 180)), 'church': ('ObjectsBuildings', (302, 166, 349, 216)),
  'castle1': ('ObjectsBuildings', (202, 225, 250, 279)), 'castle2': ('ObjectsBuildings', (266, 225, 314, 279)),
  'castle3': ('ObjectsBuildings', (332, 230, 373, 273)), 'darkkeep': ('ObjectsBuildings', (105, 384, 155, 446)),
  'darkkeep2': ('ObjectsBuildings', (168, 384, 220, 443)), 'darktower': ('ObjectsBuildings', (197, 448, 221, 480)),
  'bonetent': ('ObjectsBuildings', (323, 451, 349, 480)), 'skulltotem': ('ObjectsBuildings', (354, 453, 379, 480)),
  'deadgrove': ('ObjectsBuildings', (161, 480, 191, 542)), 'darktent': ('ObjectsBuildings', (323, 487, 350, 512)),
  'shrine': ('ObjectsBuildings', (357, 485, 381, 511)), 'hut': ('ObjectsBuildings', (99, 486, 120, 508)),
  'tents': ('ObjectsBuildings', (96, 449, 128, 480)), 'bluetower': ('ObjectsBuildings', (64, 452, 97, 512)),
  'gate': ('ObjectsBuildings', (289, 131, 330, 157)),
  'm_peak': ('ObjectMountain', (297, 232, 436, 345)), 'm_small': ('ObjectMountain', (224, 231, 287, 280)),
  'm_med': ('ObjectMountain', (137, 230, 218, 282)), 'm_ridge': ('ObjectMountain', (295, 143, 443, 190)),
  'm_low': ('ObjectMountain', (10, 289, 110, 347)), 'm_tiny': ('ObjectMountain', (233, 298, 286, 333)),
  'm_hills': ('ObjectMountain', (288, 195, 430, 217)),
  'd_peak': ('ObjectMountain', (297, 584, 436, 697)), 'd_small': ('ObjectMountain', (224, 583, 287, 632)),
  'd_med': ('ObjectMountain', (137, 582, 218, 634)), 'd_ridge': ('ObjectMountain', (295, 495, 443, 542)),
  'd_low': ('ObjectMountain', (10, 641, 110, 699)), 'd_tiny': ('ObjectMountain', (233, 650, 286, 685)),
  'd_hills': ('ObjectMountain', (288, 547, 430, 569)),
  't_round1': ('ObjectTreeGroups', (196, 2, 246, 60)), 't_round2': ('ObjectTreeGroups', (258, 11, 311, 51)),
  't_round3': ('ObjectTreeGroups', (197, 67, 252, 126)), 't_round4': ('ObjectTreeGroups', (273, 131, 311, 155)),
  't_round5': ('ObjectTreeGroups', (230, 134, 255, 157)), 't_round6': ('ObjectTreeGroups', (5, 33, 62, 64)),
  't_pine1': ('ObjectTreeGroups', (152, 261, 190, 311)), 't_pine2': ('ObjectTreeGroups', (164, 386, 186, 412)),
  't_pine3': ('ObjectTreeGroups', (69, 384, 91, 413)), 't_pine4': ('ObjectTreeGroups', (9, 386, 24, 407)),
  't_pine5': ('ObjectTreeGroups', (80, 355, 95, 379)),
  't_dead1': ('ObjectTreeGroups', (152, 421, 190, 471)), 't_dead2': ('ObjectTreeGroups', (164, 546, 186, 572)),
  't_dead3': ('ObjectTreeGroups', (69, 544, 91, 573)), 't_dead4': ('ObjectTreeGroups', (9, 546, 24, 567)),
  't_dead5': ('ObjectTreeGroups', (80, 515, 95, 539)),
  'lake1': ('ObjectLakes', (20, 7, 114, 78)), 'lake2': ('ObjectLakes', (36, 96, 79, 126)), 'lake3': ('ObjectLakes', (72, 127, 126, 157)),
}
ROUND = ['t_round1', 't_round2', 't_round3', 't_round4', 't_round5', 't_round6']
PINE = ['t_pine1', 't_pine2', 't_pine3', 't_pine4', 't_pine5']
DEAD = ['t_dead1', 't_dead2', 't_dead3', 't_dead4', 't_dead5']

# per faction: home camp, region themes (weighted decor), stronghold at each region's end, colour grade
THEMES = {
  'us': {
    'home': ['fort', 'house1', 'house3'],
    'regions': [
      {'decor': ROUND * 3 + ['windmill', 'house1', 'house2', 'house3', 'lake2', 'm_hills'], 'big': ['village', 'lake1'], 'patch': 'light'},
      {'decor': PINE * 3 + ['m_small', 'm_med', 'm_tiny', 'm_low', 'm_ridge'], 'big': ['m_peak', 'tower'], 'patch': 'dark'},
      {'decor': ROUND * 2 + ['m_hills', 'lake2', 'lake3', 'house2', 'church'], 'big': ['fortvillage', 'lake1'], 'patch': 'light'},
      {'decor': PINE + DEAD + ['d_hills', 'lake3', 'shrine', 'd_tiny'], 'big': ['gate', 'deadgrove'], 'patch': 'dark'},
      {'decor': DEAD * 2 + ['d_small', 'd_med', 'd_tiny', 'd_low', 'd_ridge', 'deadgrove'], 'big': ['d_peak', 'darktower'], 'patch': 'dirt'},
    ],
    'strongholds': ['skulltotem', 'tents', 'bonetent', 'darkkeep2', 'darkkeep'],
    'grade': (1.0, 1.0, 1.0),
  },
  'them': {
    'home': ['darktent', 'hut', 'skulltotem'],
    'regions': [
      {'decor': PINE * 2 + DEAD + ['d_small', 'd_tiny', 'd_ridge', 'd_low'], 'big': ['d_peak', 'bonetent'], 'patch': 'dark'},
      {'decor': DEAD + ['d_small', 'd_med', 'd_tiny', 'd_low', 'd_hills', 'm_tiny'], 'big': ['d_ridge', 'shrine'], 'patch': 'dirt'},
      {'decor': PINE * 4 + ROUND + ['lake3', 'hut'], 'big': ['t_pine1', 'lake1'], 'patch': 'dark'},
      {'decor': ROUND + PINE + ['house1', 'house2', 'windmill', 'lake2', 'm_hills', 'church'], 'big': ['village', 'bluetower'], 'patch': 'light'},
      {'decor': PINE + ['m_small', 'm_med', 'm_tiny', 'm_ridge', 'house3'], 'big': ['m_peak', 'castle3'], 'patch': 'dark'},
    ],
    'strongholds': ['fort', 'tower', 'rockcastle', 'castle1', 'castle2'],
    'grade': (0.78, 0.72, 0.9),   # dusk
  },
}


def road_path(seed):
    """Road centreline: x grows steadily; y weaves between ROAD_TOP and ROAD_BOT. Returns dense polyline."""
    rnd = random.Random(seed); pts = []
    mid = (ROAD_TOP + ROAD_BOT) / 2; amp = (ROAD_BOT - ROAD_TOP) / 2
    ph = [rnd.uniform(0, 6.28) for _ in range(3)]
    x = 34.0
    while x <= MAP_W - 34:
        u = x / REGION_W
        y = mid + amp * (0.78 * math.sin(u * 6.28 * 1.55 + ph[0]) + 0.22 * math.sin(u * 6.28 * 3.1 + ph[1]))
        pts.append((x, y)); x += 0.5
    return pts


def nodes_on(pts):
    """101 stops: node 0 near the start (home), nodes 1..100 spaced evenly by arc length, 20 per region."""
    arc = [0.0]
    for i in range(1, len(pts)): arc.append(arc[-1] + math.dist(pts[i - 1], pts[i]))
    def at(s):
        lo, hi = 0, len(arc) - 1
        while lo < hi:
            m = (lo + hi) // 2
            if arc[m] < s: lo = m + 1
            else: hi = m
        return pts[lo]
    # map each region's 20 levels onto its x-span so region borders line up with chapters
    def s_at_x(x):
        for i, p in enumerate(pts):
            if p[0] >= x: return arc[i]
        return arc[-1]
    nodes = [at(s_at_x(START - 30))]
    for r in range(5):
        s0, s1 = s_at_x(START + r * REGION_W + 12), s_at_x(START + (r + 1) * REGION_W - 12)
        for k in range(20): nodes.append(at(s0 + (s1 - s0) * (k + 0.5) / 20 if k < 19 else s1))
    return [[round(x), round(y)] for x, y in nodes]


def build(ROOT, A, manifest, save):
    P = ROOT + '/rawmap/PixelMapCreator/'
    sheets = {}
    def spr(k):
        f, box = SPR[k]
        if f not in sheets: sheets[f] = Image.open(P + 'Objects/' + f + '.png').convert('RGBA')
        return sheets[f].crop(box)
    ground = Image.open(P + 'Tiles/GroundTiles.png').convert('RGBA')
    patches = {'light': [(8, 8, 180, 200), (130, 290, 210, 400)], 'dark': [(0, 295, 60, 405), (195, 0, 350, 64)],
               'dirt': [(70, 292, 205, 400), (226, 296, 345, 345)]}
    base = ground.getpixel((2, 2))
    road_tiles = Image.open(P + 'Tiles/RoadTiles.png').convert('RGBA')
    dirt = road_tiles.getpixel((road_tiles.width // 2, road_tiles.height // 2))
    manifest['map'] = {}

    for fac, T in THEMES.items():
        rnd = random.Random(7 if fac == 'us' else 11)
        src, fbase, fpatch = ground, base, patches
        if fac == 'them':   # scorched earth from the pack's 'evil' tiles
            src = Image.open(P + 'Tiles/EvilTiles.png').convert('RGBA'); fbase = src.getpixel((150, 60))
            fpatch = {k: [(132, 0, 224, 128), (150, 64, 224, 128)] for k in patches}
        im = Image.new('RGBA', (MAP_W, H), fbase)
        # ground patches, a few per region, from the pack's own grass/dirt textures (same base colour, so seams vanish)
        for r, R in enumerate(T['regions']):
            for _ in range(7 if fac == 'us' else 16):
                box = rnd.choice(fpatch[R['patch']]); p = src.crop(box)
                # only the texture strokes: pixels that differ from the base grass (no rectangular seams)
                px = p.load()
                for yy in range(p.height):
                    for xx in range(p.width):
                        c = px[xx, yy]
                        if c[3] < 200 or abs(c[0] - fbase[0]) + abs(c[1] - fbase[1]) + abs(c[2] - fbase[2]) < 10: px[xx, yy] = (0, 0, 0, 0)
                im.alpha_composite(p, (max(0, START + r * REGION_W + rnd.randint(-40, REGION_W - 60)), max(0, rnd.randint(-30, H - 60))))
        pts = road_path(3 if fac == 'us' else 5)
        nodes = nodes_on(pts)
        # keep-out zones: the road corridor and anything already placed
        def near_road(x0, y0, x1, y1, pad=10):
            for (px, py) in pts[::6]:
                if x0 - pad <= px <= x1 + pad and y0 - pad <= py <= y1 + pad: return True
            return False
        placed = []
        def free(x0, y0, x1, y1, pad=2):
            return all(x1 + pad < a or x0 - pad > c or y1 + pad < b or y0 - pad > d for (a, b, c, d) in placed)
        items = []   # (baseline y, x, y, image)
        def place(k, x, y, force=False):
            s = spr(k); x0, y0 = int(x - s.width / 2), int(y - s.height); box = (x0, y0, x0 + s.width, y0 + s.height)
            if not force and (near_road(*box) or not free(*box) or y0 < -s.height // 2 or y > H + s.height // 3): return False
            placed.append(box); items.append((y, x0, y0, s)); return True
        # home camp left of node 0, strongholds just past each region's last node
        hx, hy = nodes[0]
        for i, k in enumerate(T['home']): place(k, hx - 18 + i * 20, (hy - 14 if i == 0 else hy + 22 + i * 4), force=True)
        holds = []
        for r in range(5):
            nx, ny = nodes[(r + 1) * 20]; k = T['strongholds'][r]; s = spr(k)
            up = ny > (ROAD_TOP + ROAD_BOT) / 2
            place(k, nx + 4, ny - 12 if up else ny + s.height + 10, force=True)
            _, x0, y0, _ = items[-1]; holds.append({'x': x0, 'y': y0, 'k': k})
        # one side-quest spot per chapter, just off the road beside the chapter's 10th stop
        sides = []
        for r in range(5):
            bx, by = nodes[r * 20 + 10]; spot = None
            for dist in (30, 36, 42, 26, 48):
                for sgn in ((-1, 1) if by > (ROAD_TOP + ROAD_BOT) / 2 else (1, -1)):
                    sx, sy = bx + rnd.randint(-6, 6), by + sgn * dist
                    box = (sx - 9, sy - 9, sx + 9, sy + 9)
                    if 30 < sy < 174 and not near_road(*box, pad=4) and free(*box): spot = (sx, sy); break
                if spot: break
            if not spot: spot = (bx, by - 30 if by > 110 else by + 30)
            placed.append((spot[0] - 10, spot[1] - 10, spot[0] + 10, spot[1] + 10)); sides.append([spot[0], spot[1], r * 20 + 10])
        # big landmarks then scattered decor, per region
        for r, R in enumerate(T['regions']):
            x0r = START + r * REGION_W
            for k in R['big']:
                for _ in range(60):
                    if place(k, x0r + rnd.randint(40, REGION_W - 60), rnd.randint(60, H + 4)): break
            mts = [k for k in R['decor'] if k[:2] in ('m_', 'd_') and k[2:] != 'tiny']
            for _ in range(140 if mts else 0):   # mountains first, along the edges, before trees take the space
                k = rnd.choice(mts); place(k, x0r + rnd.randint(-20, REGION_W + 20), rnd.choice([rnd.randint(12, 38), rnd.randint(214, 244)]))
            for _ in range(260):
                k = rnd.choice(R['decor'])
                # mountains are too big for the road's loops: they line the top and bottom edges
                y = (rnd.choice([rnd.randint(12, 38), rnd.randint(214, 244)]) if k[:2] in ('m_', 'd_') and k[2:] != 'tiny' else rnd.randint(14, H + 8))
                place(k, x0r + rnd.randint(-10, REGION_W + 10), y)
        # road: soft shadow, dirt, darker edge, then light ruts
        rd = ImageDraw.Draw(im)
        dark = tuple(max(0, int(c * 0.68)) for c in dirt[:3]) + (255,)
        lite = tuple(min(255, int(c * 1.12)) for c in dirt[:3]) + (255,)
        for (x, y) in pts[::2]: rd.ellipse([x - 4, y - 3, x + 4, y + 4], fill=dark)
        for (x, y) in pts[::2]: rd.ellipse([x - 3, y - 2, x + 3, y + 2], fill=dirt)
        for (x, y) in pts[::4]:
            if int(x) % 7 < 3: rd.point((x, y - 1), fill=lite)
        # region borders: faint dotted lines (blended, under the decor)
        ov = Image.new('RGBA', im.size, (0, 0, 0, 0)); od = ImageDraw.Draw(ov)
        for r in range(1, 5):
            x = START + r * REGION_W
            for y in range(0, H, 6): od.rectangle([x, y, x, y + 2], fill=(30, 20, 10, 80))
        im.alpha_composite(ov)
        for (sx, sy, ni) in sides:
            nx, ny = nodes[ni]; n = max(1, int(math.dist((nx, ny), (sx, sy)) / 3))
            for i in range(n + 1):
                x = nx + (sx - nx) * i / n; y = ny + (sy - ny) * i / n
                if i % 2 == 0: rd.rectangle([x - 1, y - 1, x + 1, y + 1], fill=dirt)
            rd.ellipse([sx - 7, sy - 4, sx + 7, sy + 5], fill=dark); rd.ellipse([sx - 6, sy - 3, sx + 6, sy + 4], fill=dirt)
        # decor sorted by baseline so lower things overlap higher ones
        for (_, x0, y0, s) in sorted(items, key=lambda t: t[0]): im.alpha_composite(s, (x0, y0))
        gr, gg, gb = T['grade']
        if T['grade'] != (1.0, 1.0, 1.0):
            r_, g_, b_, a_ = im.split()
            im = Image.merge('RGBA', (r_.point(lambda v: int(v * gr + 4)), g_.point(lambda v: int(v * gg)), b_.point(lambda v: int(v * gb + 12)), a_))
        hold_out = []
        for r, h in enumerate(holds):
            sp = spr(h['k'])
            if T['grade'] != (1.0, 1.0, 1.0):
                r_, g_, b_, a_ = sp.split(); sp = Image.merge('RGBA', (r_.point(lambda v: int(v * gr + 4)), g_.point(lambda v: int(v * gg)), b_.point(lambda v: int(v * gb + 12)), a_))
            ruin = sp.copy(); px = ruin.load(); rr = random.Random(r * 31 + len(fac))
            for yy in range(ruin.height):
                for xx in range(ruin.width):
                    c = px[xx, yy]
                    if not c[3]: continue
                    l = (c[0] + c[1] + c[2]) // 3
                    top = yy < ruin.height * 0.45
                    if top and rr.random() < 0.55 - yy / ruin.height: px[xx, yy] = (0, 0, 0, 0); continue   # crumbled towers
                    px[xx, yy] = (int(l * 0.5 + 18), int(l * 0.42 + 12), int(l * 0.4 + 10), c[3])           # scorched
            hold_out.append({'x': h['x'], 'y': h['y'], 'w': sp.width, 'h': sp.height,
                             'ruin': save(ruin, f'map/ruin_{fac}_{r}.png')})
        manifest['map'][fac] = {'src': save(im, f'map/map_{fac}.png'), 'w': MAP_W, 'h': H, 'nodes': nodes, 'holds': hold_out, 'sides': sides,
                                'regions': [[START + r * REGION_W, START + (r + 1) * REGION_W] for r in range(5)]}

    # map marks (X1 = small icons): 4 colour rows (white, gold, red, grey) x 2 icon rows; split by empty columns
    mk = Image.open(P + 'Marks/MarksX1.png').convert('RGBA')
    names = [['alert', 'quest', 'skull', 'star', 'house', 'tower'], ['hammer', 'herb', 'bag', 'meat', 'crown']]
    colours = ['white', 'gold', 'red', 'grey']
    rows = []; y = 0; a = mk.split()[3]
    while y < mk.height:   # find horizontal bands of icons
        if a.crop((0, y, mk.width, y + 1)).getbbox():
            y0 = y
            while y < mk.height and a.crop((0, y, mk.width, y + 1)).getbbox(): y += 1
            rows.append((y0, y))
        y += 1
    marks = {}
    for ri, (y0, y1) in enumerate(rows[:8]):
        band = mk.crop((0, y0, mk.width, y1)); ba = band.split()[3]
        cols = []; x = 0
        while x < band.width:
            if ba.crop((x, 0, x + 1, band.height)).getbbox():
                x0 = x
                while x < band.width and ba.crop((x, 0, x + 1, band.height)).getbbox(): x += 1
                cols.append((x0, x))
            x += 1
        # '!' and '?' have a gap inside them; merge any column runs closer than 1px apart
        merged = []
        for c in cols:
            if merged and c[0] - merged[-1][1] <= 0: merged[-1] = (merged[-1][0], c[1])
            else: merged.append(c)
        nm = names[ri % 2]
        for i, (x0, x1) in enumerate(merged[:len(nm)]):
            marks[f'{nm[i]}_{colours[ri // 2]}'] = save(band.crop((x0, 0, x1, band.height)), f'map/mk_{nm[i]}_{colours[ri // 2]}.png')
    manifest['map']['marks'] = marks
