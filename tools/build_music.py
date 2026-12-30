"""Music from Philip Zubarik's Chiptune Adventure Music Pack -> game/assets/music/*.mp3 (+ manifest['music']).

The pack is bought for this game and stays in the private art repo; builds carry it. Tracks are re-encoded
as mono 64 kbps MP3 (MP3 plays in every browser, Safari included) to keep the download small. Without the
pack the game plays its own generated music.

  build(ROOT, A, manifest)                                         from build_assets.py
  python3 tools/build_music.py <folder with the pack's MP3s> <assets dir>   on its own (updates manifest.json)
"""
import os, sys, json, subprocess

# game key: file in the pack (track numbers as the pack names them)
TRACKS = {
    'rising': '01 Rising.mp3', 'challenge': '02 Challenge Accepted.mp3', 'story': '03 Strorytelling.mp3',
    'longroad': '04 Long Road.mp3', 'storm': '05 Storm.mp3', 'night': '06 Night Thoughts.mp3',
    'space': '07 Space Trip.mp3', 'forward': '08 Only Forward.mp3', 'unknown': '09 Unknown Civilization.mp3',
    'boss': '10 Boss Fight.mp3', 'victory': '11 Victory.mp3',
}


def build(ROOT, A, manifest, src=None):
    src = src or os.path.join(ROOT, 'rawmusic', 'MP3')
    if not os.path.isdir(src):
        print('  music pack missing: the game plays its generated music'); return
    out = os.path.join(A, 'music'); os.makedirs(out, exist_ok=True); entries = {}
    for key, f in TRACKS.items():
        dst = os.path.join(out, key + '.mp3')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', os.path.join(src, f), '-map_metadata', '-1', '-vn', '-ac', '1', '-ar', '44100',
                        '-c:a', 'libmp3lame', '-b:a', '64k', dst], check=True)
        entries[key] = {'src': f'assets/music/{key}.mp3'}
    manifest['music'] = entries
    print(f"  music: {len(entries)} tracks, {sum(os.path.getsize(os.path.join(out, k + '.mp3')) for k in entries) // 1024} KB")


if __name__ == '__main__':
    pack, A = sys.argv[1], sys.argv[2]
    mf = os.path.join(A, 'manifest.json'); manifest = json.load(open(mf))
    build(None, A, manifest, pack)
    json.dump(manifest, open(mf, 'w'), indent=1)
