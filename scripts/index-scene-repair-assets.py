"""Register complete generated sprites; do not change the source image pixels."""
from pathlib import Path
from PIL import Image
import json
root = Path(__file__).resolve().parents[1] / 'public/pixel/v8'
im = Image.open(root / 'crane.png').convert('RGBA')
frames = []
for row, direction in enumerate(['E', 'SE', 'NE', 'S', 'N']):
    for col in range(6):
        x, y = round(col * im.width / 6), round(row * im.height / 5)
        right, bottom = round((col + 1) * im.width / 6), round((row + 1) * im.height / 5)
        l, t, r, b = im.getchannel('A').crop((x, y, right, bottom)).point(lambda a: 255 if a >= 128 else 0).getbbox()
        bounds = {'x': x + l, 'y': y + t, 'width': r - l, 'height': b - t}
        frames.append({'species': 'crane', 'phase': col, 'direction': direction, 'rect': bounds, 'contentBounds': bounds, 'anchor': {'x': x + (l + r) / 2, 'y': y + b - 1}})
(root / 'crane.json').write_text(json.dumps({'version': 8, 'width': im.width, 'height': im.height, 'columnWidth': im.width / 6, 'alphaFloor': 80, 'frames': frames}, indent=2) + '\n')
im = Image.open(root / 'machines.png').convert('RGBA')
frames = []
for i in range(2):
    x, right = round(im.width * i / 2), round(im.width * (i + 1) / 2)
    l, t, r, b = im.getchannel('A').crop((x, 0, right, im.height)).point(lambda a: 255 if a >= 128 else 0).getbbox()
    pivot = {'x': 330 * im.width / 1856, 'y': 447 * im.height / 832} if i == 0 else {'x': x + (l + r) / 2, 'y': (t + b) / 2}
    frames.append({'index': i, 'rect': {'x': x + l, 'y': t, 'width': r - l, 'height': b - t}, 'anchor': {'x': x + (l + r) / 2, 'y': b - 2}, 'pivot': pivot})
(root / 'machines.json').write_text(json.dumps({'version': 8, 'width': im.width, 'height': im.height, 'cols': 2, 'rows': 1, 'alphaCutoff': 100, 'frames': frames}, indent=2) + '\n')
