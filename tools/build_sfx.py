"""Sound effects from AlkaKrab's sound pack -> game/assets/sfx/*.ogg (+ manifest['sfx']).

The pack is licensed for use in games but not for redistribution as loose files, so it lives only in the
private art repo and ships inside builds. Each sound is trimmed, faded, peak-normalised and re-encoded as
small mono Ogg Vorbis (timing and volume edits only). If the pack is missing the game falls back to its
generated chiptune sounds.

Called from build_assets.py: build(ROOT, A, manifest).
"""
import os, subprocess
import numpy as np

SR = 22050
# key: (file, start ms, max length ms, fade-out ms)    start/length trim the silence around each sound
SOUNDS = {
    # shots, by hero projectile
    'shot_arrow':   ('Arrow Shoot.ogg', 5, 160, 50),
    'shot_whoosh':  ('Sword Miss.ogg', 60, 260, 80),
    'shot_fire':    ('Fire Spell Cast (Version 1).ogg', 30, 520, 220),
    'shot_holy':    ('Spell Cast (Version 1).ogg', 30, 420, 160),
    'shot_dark':    ('Water Spell Cast (Version 1).ogg', 30, 480, 180),
    # impacts
    'hit_arrow':    ('Arrow Strike.ogg', 0, 260, 120),
    'hit_sword1':   ('Sword Hit 1.ogg', 45, 220, 80),
    'hit_sword2':   ('Sword Hit 2.ogg', 5, 260, 90),
    'hit_sword3':   ('Sword Hit 3.ogg', 15, 300, 100),
    'hit_magic':    ('Magic Hit 2 .ogg', 15, 460, 160),
    'hit_magic2':   ('Magic Hit 2 (Pitch 2).ogg', 25, 440, 160),
    'hit_fire':     ('Fire Magic Hit 2.ogg', 15, 700, 300),
    'punch':        ('Punch 1.ogg', 25, 110, 40),
    # world
    'crate':        ('Tree Chop (Punch).ogg', 35, 200, 70),
    'crate_big':    ('Tree Chop (Complete).ogg', 35, 850, 250),
    'stone':        ('Stone Dig (Complete).ogg', 5, 480, 150),
    'stone_hit':    ('Stone Dig (Punch).ogg', 5, 140, 50),
    'destroy':      ('Destruction.ogg', 15, 1150, 400),
    'door':         ('Door Sound.ogg', 70, 520, 120),
    'coin':         ('Coin Pick up Sound.ogg', 15, 160, 50),
    'coins':        ('Coin Sound 2.ogg', 15, 450, 150),
    'coin_small':   ('Coin Sound.ogg', 5, 160, 50),
    'collect1':     ('Collect (Pitch 1).ogg', 0, 60, 15),
    'collect2':     ('Collect (Pitch 2).ogg', 0, 60, 15),
    'collect3':     ('Collect (Pitch 3).ogg', 0, 60, 15),
    'collect4':     ('Collect (Pitch 4).ogg', 0, 60, 15),
    'armor':        ('Wearing Armor.ogg', 170, 950, 250),
    'sword_draw':   ('Sword Taking 2.ogg', 120, 300, 90),
    'sword_take':   ('Sword Taking .ogg', 120, 280, 90),
    'parry':        ('Sword Parry.ogg', 0, 320, 120),
    'drink':        ('Drink Sound .ogg', 35, 140, 40),
    'build':        ('Building.ogg', 5, 1080, 200),
    'spell':        ('Spell Cast (Version 2).ogg', 25, 760, 300),
    'water_hit':    ('Water Magic Hit 2.ogg', 15, 960, 350),
    'step1':        ('Walking In Armor Loop (Solo Hit 2).ogg', 0, 240, 60),
    'step2':        ('Walking In Armor Loop (Solo Hit 3).ogg', 0, 160, 50),
    # UI and voices
    'click':        ('Button Click.ogg', 0, 60, 20),
    'nav':          ('Button Navigating Sound.ogg', 0, 60, 20),
    'talk':         ('Talk (Long) .ogg', 0, 920, 150),
    'talk_low':     ('Talk (Long) Pitch Down.ogg', 0, 920, 150),
    'talk_short':   ('Talk (Short) .ogg', 0, 420, 80),
    'talk_short_low': ('Talk (Short) Pitch Down.ogg', 0, 420, 80),
    # loops (kept whole: they are made to loop)
    'walk_loop':    ('Walking Loop .ogg', 0, None, 0),
    'march_loop':   ('Walking In Armor Loop .ogg', 0, None, 0),
    'campfire':     ('Campfire Loop.ogg', 0, None, 0),
    'night':        ('Night Ambience Loop.ogg', 0, None, 0),
}
# long ambience: cut to a shorter seamless loop (crossfading its tail into its head)
LOOPS = {'forest': ('Forest Ambience Loop.ogg', 30000, 2000)}
QUALITY = {'campfire': '1', 'night': '0', 'forest': '0'}


def decode(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).copy()


def encode(x, out, q='2'):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-',
                    '-c:a', 'libvorbis', '-q:a', q, out], input=x.astype(np.float32).tobytes(), check=True)


def build(ROOT, A, manifest):
    src = os.path.join(ROOT, 'rawsfx', 'ogg')
    if not os.path.isdir(src):
        print('  sound pack missing (rawsfx/ogg): using generated sounds only'); return
    out = os.path.join(A, 'sfx'); os.makedirs(out, exist_ok=True)
    entries = {}
    for key, (f, start, length, fade) in SOUNDS.items():
        x = decode(os.path.join(src, f))
        a = int(start * SR / 1000); x = x[a:] if length is None else x[a:a + int(length * SR / 1000)]
        if fade:
            n = min(len(x), int(fade * SR / 1000)); x[-n:] *= np.linspace(1, 0, n) ** 2
        if start and length is not None:   # tiny fade-in so trimmed starts never click
            n = min(len(x), int(0.003 * SR)); x[:n] *= np.linspace(0, 1, n)
        x = x / (np.abs(x).max() + 1e-9) * 0.7   # peak-normalise; per-sound mix levels live in audio.js
        encode(x, os.path.join(out, key + '.ogg'), QUALITY.get(key, '2'))
        entries[key] = {'src': f'assets/sfx/{key}.ogg', 'loop': length is None, 'dur': round(len(x) / SR, 3)}
    for key, (f, length, xf) in LOOPS.items():
        x = decode(os.path.join(src, f)); L, X = int(length * SR / 1000), int(xf * SR / 1000)
        body = x[:L].copy(); tail = x[L:L + X]; ramp = np.linspace(0, 1, X)
        body[:X] = body[:X] * ramp + tail * (1 - ramp)   # the loop's end flows back into its start
        body = body / (np.abs(body).max() + 1e-9) * 0.7
        encode(body, os.path.join(out, key + '.ogg'), QUALITY.get(key, '0'))
        entries[key] = {'src': f'assets/sfx/{key}.ogg', 'loop': True, 'dur': round(len(body) / SR, 3)}
    manifest['sfx'] = entries
    total = sum(os.path.getsize(os.path.join(out, k + '.ogg')) for k in entries)
    print(f'  sfx: {len(entries)} sounds, {total // 1024} KB')
