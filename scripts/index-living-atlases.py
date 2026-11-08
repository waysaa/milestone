"""Index complete generated cutouts. PNG source pixels are never rewritten."""
import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1] / 'public/pixel/v6'
SPECS = {'shelters': (6, 3), 'facilities': (6, 4), 'objects': (5, 5), 'crops': (5, 2), 'cargo': (4, 2), 'woodland': (4, 3), 'crossings': (4, 3), 'goods': (4, 2)}
for name, (cols, rows) in SPECS.items():
    path = ROOT / (name + '.png')
    image = Image.open(path).convert('RGBA')
    cw, ch = image.width / cols, image.height / rows
    frames = []
    for index in range(cols * rows):
        x0, y0 = round(index % cols * cw), round(index // cols * ch)
        x1, y1 = round((index % cols + 1) * cw), round((index // cols + 1) * ch)
        alpha = image.getchannel('A').crop((x0, y0, x1, y1))
        bounds = alpha.point(lambda p: 255 if p >= 96 else 0).getbbox()
        if not bounds:
            raise ValueError(f'{name}/{index}: empty authored cutout')
        l, t, r, b = bounds
        anchor = {'x': x0 + (l+r)/2, 'y': y0+b-2}
        frame = {'index': index, 'rect': {'x': x0+l, 'y': y0+t, 'width': r-l, 'height': b-t}, 'anchor': anchor}
        if name == 'facilities':
            kind = index % 8
            if kind in (1, 3):
                frame['fireAnchor'] = {'x': x0+l+(r-l)*(.49 if kind==1 else .43), 'y': y0+t+(b-t)*.76}
                frame['chimneyAnchor'] = {'x': x0+l+(r-l)*.48, 'y': y0+t+(b-t)*.22}
        if name == 'crossings':
            view = index % 4
            flat = index // 4 == 1
            fractions = [(.1, .67 if flat else .83, .9, .67 if flat else .83), (.1, .25 if flat else .38, .9, .88), (.1, .88, .9, .25 if flat else .38), (.23, .89, .77, .13)]
            ax, ay, bx, by = fractions[view]
            frame['endA'] = {'x': x0+l+(r-l)*ax, 'y': y0+t+(b-t)*ay}
            frame['endB'] = {'x': x0+l+(r-l)*bx, 'y': y0+t+(b-t)*by}
            frame['anchor'] = {'x': (frame['endA']['x']+frame['endB']['x'])/2, 'y': (frame['endA']['y']+frame['endB']['y'])/2}
        frames.append(frame)
    (ROOT / (name + '.json')).write_text(json.dumps({'version': 6, 'cols': cols, 'rows': rows, 'width': image.width, 'height': image.height, 'alphaCutoff': 64, 'frames': frames}, ensure_ascii=False, indent=2)+'\n')
    print(name, len(frames), image.size)
