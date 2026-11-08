"""Inspect authored sprite alpha and export global crop/foot anchors. PNGs remain untouched."""
from PIL import Image
from pathlib import Path
from statistics import median
import json
import sys

ROOT = Path(__file__).resolve().parents[1]
KINDS = ['sheep', 'pig', 'chicken', 'cow', 'horse', 'donkey', 'dog', 'deer', 'fox', 'wolf']
DIRECTIONS = ['E', 'SE', 'NE', 'S', 'N']

for direction in sys.argv[1:] or ['SE', 'NE', 'S', 'N', 'feed', 'idle']:
    image = Image.open(ROOT / f'public/pixel/v2/animals-{direction}.png').convert('RGBA')
    width, height = image.size
    single_pose = direction in ['feed', 'idle']
    cols, rows = (5 if single_pose else 4), 10
    pixels = image.load()
    def runs(values, threshold):
        result, start = [], None
        for i, count in enumerate(values + [0]):
            if count >= threshold and start is None:
                start = i
            if count < threshold and start is not None:
                result.append((start, i - 1))
                start = None
        return result
    # The authored artwork has generous gutters but is not a mechanically equal
    # grid. Detect its real ten horizontal bands rather than cutting off feet or
    # copying the previous animal's feet into the next cell.
    bands = runs([sum(pixels[x, y][3] >= 64 for x in range(width)) for y in range(height)], 8)
    if len(bands) != rows:
        raise ValueError(f'Expected ten complete animal bands: {direction}: {bands}')
    boundaries = [0] + [round((bands[i - 1][1] + bands[i][0]) / 2) for i in range(1, rows)] + [height]
    columns = [runs([sum(pixels[x, y][3] >= 64 for y in range(t, b + 1)) for x in range(width)], 4) for t, b in bands]
    if any(len(row) != cols for row in columns):
        raise ValueError(f'Unexpected animal column count: {direction}')
    centers = [median((row[col][0] + row[col][1]) / 2 for row in columns) for col in range(cols)]
    cw, ch = median(centers[i + 1] - centers[i] for i in range(cols - 1)), height / rows
    frames = []
    for row, kind in enumerate(KINDS):
        entries = []
        for col in range(cols):
            left = 0 if col == 0 else round((columns[row][col - 1][1] + columns[row][col][0]) / 2)
            right = width if col == cols - 1 else round((columns[row][col][1] + columns[row][col + 1][0]) / 2)
            top, bottom = boundaries[row], boundaries[row + 1]
            points = [(x, y) for y in range(top, bottom) for x in range(left, right) if pixels[x, y][3] >= 64]
            if not points:
                raise ValueError(f'Empty {kind}/{direction}/{col}')
            l, r = min(x for x, y in points), max(x for x, y in points) + 1
            t, b = min(y for x, y in points), max(y for x, y in points) + 1
            entries.append({'index': row * cols + col, 'species': kind, 'direction': DIRECTIONS[col] if single_pose else direction, 'phase': 0 if single_pose else col,
                            'rect': {'x': max(left, l - 2), 'y': max(top, t - 2), 'width': min(right, r + 2) - max(left, l - 2), 'height': min(bottom, b + 2) - max(top, t - 2)},
                            'contentBounds': {'x': l, 'y': t, 'width': r - l, 'height': b - t}, 'anchor': {'x': centers[col], 'y': b - 1}})
        frames.extend(entries)
    metadata = {'version': 3, 'image': f'animals-{direction}.png', 'width': width, 'height': height, 'cols': cols, 'rows': rows, 'columnWidth': cw, 'rowHeight': ch, 'rowBoundaries': boundaries, 'columnCenters': centers, 'alphaFloor': 28, 'direction': direction, 'species': KINDS, 'frames': frames,
                'method': 'Complete authored pixel sprites from retained animal art. Original PNG unchanged. Alpha<28 export halo is removed at runtime; whole figures are normalized before one native contour, with no body segmentation.'}
    (ROOT / f'public/pixel/v2/animals-{direction}.json').write_text(json.dumps(metadata, ensure_ascii=False, indent=2) + '\n')
    print(direction, width, height, len(frames))
