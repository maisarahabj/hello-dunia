"""Extract supplied APNG animations into lossless Phaser sprite sheets.

Run with Python 3 + Pillow after changing the source walk files. Originals stay
untouched. APNG fallback/default images are excluded from animation frames.
"""
import json
from pathlib import Path
from PIL import Image

CLIENT = Path(__file__).resolve().parents[1]
SOURCE = CLIENT / 'public/assets/shared/characters/avatar/walk'
OUTPUT = SOURCE / 'generated'
OUTPUT.mkdir(exist_ok=True)
FILES = {
    'front': 'front_walk.png', 'frontLeft': 'front_left_walk.png',
    'frontRight': 'font_right_walk.png', 'back': 'back.png',
    'backLeft': 'back_left_walk.png', 'backRight': 'back_right_walk.png',
    'left': 'left_walk.png', 'right': 'right_walk.png',
}
metadata = {}
for direction, filename in FILES.items():
    with Image.open(SOURCE / filename) as animation:
        first = 1 if animation.info.get('default_image', False) else 0
        frames = []
        durations = []
        for index in range(first, animation.n_frames):
            animation.seek(index)
            frames.append(animation.convert('RGBA').copy())
            durations.append(animation.info.get('duration', 1000 / 6))
        width, height = animation.size
    sheet = Image.new('RGBA', (width * len(frames), height))
    for index, frame in enumerate(frames):
        sheet.paste(frame, (index * width, 0))
    sheet.save(OUTPUT / f'{direction}.png')
    metadata[direction] = {
        'source': filename, 'frameWidth': width, 'frameHeight': height,
        'frameCount': len(frames), 'frameRate': round(1000 / durations[0], 4),
    }
    print(f'{direction}: {len(frames)} frames, {width}x{height}, source {filename}')
(CLIENT / 'src/game/homepage/walkFrames.json').write_text(json.dumps(metadata, indent=2) + '\n')
