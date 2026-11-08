#!/usr/bin/env python3
"""Compare complete authored actor atlases without changing source/runtime assets.

Usage:
  python3 scripts/check-pixel-actor-motion.py --after designs/actor-base/v4/manifest.json

The head measure is the opaque upper 12 native pixels, not semantic face labels.
Translation registration is analysis only. Clothing movement is never a failure
metric. Output is a diagnostic JSON, table and whole-frame contact sheets.
"""
from __future__ import annotations
import argparse
import json
import math
import statistics
from pathlib import Path
from PIL import Image, ImageDraw, ImageChops

ROOT = Path(__file__).resolve().parents[1]
DIRECTIONS = ('E', 'SE', 'S', 'NE', 'N')
SIZE = 128
GROUND = (64, 96)


def read_manifest(path: Path) -> dict:
    manifest = json.loads(path.read_text())
    result = {}
    for entry in manifest['atlases']:
        metadata_path = (path.parent / entry['metadata']).resolve()
        image_path = (path.parent / entry['image']).resolve()
        metadata = json.loads(metadata_path.read_text())
        image = Image.open(image_path).convert('RGBA')
        frames = {}
        for frame in metadata['frames']:
            rect = frame['rect']
            sprite = image.crop((rect['x'], rect['y'], rect['x'] + rect['width'], rect['y'] + rect['height']))
            canvas = Image.new('RGBA', (SIZE, SIZE))
            canvas.paste(sprite, (GROUND[0] - (frame['anchor']['x'] - rect['x']), GROUND[1] - (frame['anchor']['y'] - rect['y'])))
            frames[(frame['action'], frame['direction'], frame['frame'])] = (canvas, frame)
        result[entry['archetype']] = {'metadataPath': str(metadata_path.relative_to(ROOT)), 'imagePath': str(image_path.relative_to(ROOT)), 'metadata': metadata, 'frames': frames}
    return result


def opaque_region(canvas: Image.Image, height: int) -> Image.Image:
    bounds = canvas.getchannel('A').getbbox()
    region = Image.new('RGBA', canvas.size)
    if bounds:
        region.paste(canvas.crop((0, bounds[1], SIZE, min(SIZE, bounds[1] + height))), (0, bounds[1]))
    return region


def centroid(canvas: Image.Image) -> tuple[float, float]:
    points = [(i % SIZE, i // SIZE) for i, pixel in enumerate(canvas.getdata()) if pixel[3]]
    return tuple(statistics.mean(point[k] for point in points) for k in (0, 1)) if points else (0, 0)


def pixel_stats(a: Image.Image, b: Image.Image, threshold: int) -> dict:
    union = overlap = changed = 0
    bounds = ImageChops.lighter(a.getchannel('A'), b.getchannel('A')).getbbox()
    if not bounds:
        return {'silhouetteIoU': 1, 'changedColorOnSharedOpaquePixels': 0}
    for p, q in zip(a.crop(bounds).getdata(), b.crop(bounds).getdata()):
        if p[3] or q[3]:
            union += 1
        if p[3] and q[3]:
            overlap += 1
            if max(abs(p[k] - q[k]) for k in range(3)) > threshold:
                changed += 1
    return {'silhouetteIoU': overlap / max(1, union), 'changedColorOnSharedOpaquePixels': changed / max(1, overlap)}


def registered_head(a: Image.Image, b: Image.Image, height: int, threshold: int) -> dict:
    a, b = opaque_region(a, height), opaque_region(b, height)
    ac, bc = centroid(a), centroid(b)
    center = (round(ac[0] - bc[0]), round(ac[1] - bc[1]))
    best = None
    for dx in range(center[0] - 1, center[0] + 2):
        for dy in range(center[1] - 1, center[1] + 2):
            moved = Image.new('RGBA', a.size)
            moved.paste(b, (dx, dy))
            stats = pixel_stats(a, moved, threshold)
            score = stats['silhouetteIoU'] - stats['changedColorOnSharedOpaquePixels'] * .2
            if best is None or score > best[0]:
                best = (score, dx, dy, stats)
    return {'naturalCentroidTranslation': [ac[0] - bc[0], ac[1] - bc[1]], 'analysisOnlyRegistration': list(best[1:3]), 'raw': pixel_stats(a, b, threshold), 'registered': best[3]}


def median(values):
    values = list(values)
    return statistics.median(values) if values else None


def cycle_metrics(atlas: dict, head_height: int, threshold: int) -> dict:
    pairs = []
    for action in ('walk', 'carry'):
        for direction in DIRECTIONS:
            sequence = sorted((key for key in atlas['frames'] if key[0] == action and key[1] == direction), key=lambda key: key[2])
            for i, key in enumerate(sequence):
                nxt = sequence[(i + 1) % len(sequence)]
                a, f = atlas['frames'][key]
                b, g = atlas['frames'][nxt]
                grip_a = (f['grip']['x'] - f['anchor']['x'], f['grip']['y'] - f['anchor']['y'])
                grip_b = (g['grip']['x'] - g['anchor']['x'], g['grip']['y'] - g['anchor']['y'])
                pairs.append({'action': action, 'direction': direction, 'from': key[2], 'to': nxt[2], 'head': registered_head(a, b, head_height, threshold), 'gripDeltaNative': math.dist(grip_a, grip_b)})
    summary = {'registeredHeadSilhouetteIoUMedian': median(p['head']['registered']['silhouetteIoU'] for p in pairs), 'registeredHeadColorChangeMedian': median(p['head']['registered']['changedColorOnSharedOpaquePixels'] for p in pairs), 'naturalHeadTranslationMedianNative': median(math.hypot(*p['head']['naturalCentroidTranslation']) for p in pairs), 'maxGripDeltaNative': max((p['gripDeltaNative'] for p in pairs), default=0), 'perView': {}}
    for direction in DIRECTIONS:
        selected = [p for p in pairs if p['direction'] == direction]
        summary['perView'][direction] = {'registeredHeadColorChangeMedian': median(p['head']['registered']['changedColorOnSharedOpaquePixels'] for p in selected), 'naturalHeadTranslationMedianNative': median(math.hypot(*p['head']['naturalCentroidTranslation']) for p in selected)}
    return {'summary': summary, 'pairs': pairs}


def dimensions(atlas: dict, head_height: int) -> dict:
    result = {}
    for action in sorted({key[0] for key in atlas['frames']}):
        rows = []
        for key, (canvas, frame) in atlas['frames'].items():
            if key[0] != action:
                continue
            box = canvas.getchannel('A').getbbox()
            head_box = opaque_region(canvas, head_height).getchannel('A').getbbox()
            rows.append({'direction': key[1], 'phase': key[2], 'wholeSpriteHeight': box[3] - box[1], 'wholeSpriteWidth': box[2] - box[0], 'headProxyWidth': head_box[2] - head_box[0], 'headProxyCenterFromRoot': [v - GROUND[i] for i, v in enumerate(centroid(opaque_region(canvas, head_height)))]})
        result[action] = {'wholeSpriteHeightRange': [min(r['wholeSpriteHeight'] for r in rows), max(r['wholeSpriteHeight'] for r in rows)], 'medianWholeSpriteHeight': median(r['wholeSpriteHeight'] for r in rows), 'medianWholeSpriteWidth': median(r['wholeSpriteWidth'] for r in rows), 'medianHeadProxyWidth': median(r['headProxyWidth'] for r in rows), 'frames': rows}
    return result


def contact_sheet(before: dict, after: dict, archetype: int, path: Path):
    # Every figure remains a complete frame aligned by its actual foot/root point.
    image = Image.new('RGB', (1050, 850), '#66734d')
    draw = ImageDraw.Draw(image)
    draw.text((8, 8), f'Cast {archetype} | complete native frames enlarged 3x | no per-frame rescaling', fill='#fff1cf')
    draw.text((180, 30), 'retained source', fill='#fff1cf')
    draw.text((650, 30), 'candidate', fill='#fff1cf')
    for row, (action, direction) in enumerate((a, d) for a in ('walk', 'carry') for d in ('E', 'S', 'N')):
        y = 48 + row * 130
        draw.text((8, y + 45), f'{action} {direction}', fill='#fff1cf')
        for side, atlas in enumerate((before, after)):
            for phase in range(4):
                entry = atlas['frames'].get((action, direction, phase))
                if not entry:
                    continue
                canvas, _ = entry
                crop = canvas.crop((44, 61, 84, 101)).resize((120, 120), Image.Resampling.NEAREST)
                x = 92 + side * 470 + phase * 110
                image.paste(crop, (x, y), crop)
                draw.line((x + 15, y + 105, x + 105, y + 105), fill='#92a575')
    image.save(path)


def transition_sheet(before: dict, after: dict, path: Path):
    columns = [('before', 'idle'), ('after', 'idle'), ('after', 'walk'), ('after', 'carry'), ('after', 'hold'), ('after', 'bend'), ('after', 'rest'), ('after', 'special')]
    image = Image.new('RGB', (1270, 90 + len(after) * 115), '#66734d')
    draw = ImageDraw.Draw(image)
    draw.text((8, 8), 'S / phase0. Same native scale. Low work/rest poses must remain shorter; no height-normalization claim.', fill='#fff1cf')
    for col, (source, action) in enumerate(columns):
        draw.text((80 + col * 145, 30), f'{source} {action}', fill='#fff1cf')
    for row, archetype in enumerate(sorted(after)):
        y = 55 + row * 115
        draw.text((8, y + 43), str(archetype), fill='#fff1cf')
        for col, (source, action) in enumerate(columns):
            atlas = before[archetype] if source == 'before' else after[archetype]
            if action == 'special':
                action = next((name for name in ('harvest', 'water', 'grind', 'social', 'greet', 'chat') if (name, 'S', 0) in atlas['frames']), 'work')
                draw.text((80 + col * 145, y + 95), action, fill='#fff1cf')
            entry = atlas['frames'].get((action, 'S', 0))
            if not entry:
                continue
            canvas, _ = entry
            crop = canvas.crop((44, 61, 84, 101)).resize((120, 120), Image.Resampling.NEAREST)
            x = 65 + col * 145
            image.paste(crop, (x, y), crop)
            draw.line((x + 15, y + 105, x + 105, y + 105), fill='#92a575')
    image.save(path)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--before', default='designs/actor-base/v3/manifest.json')
    parser.add_argument('--after', required=True)
    parser.add_argument('--out', default='docs/qa/people-motion-comparison')
    parser.add_argument('--head-height', type=int, default=12)
    parser.add_argument('--rgb-threshold', type=int, default=24)
    args = parser.parse_args()
    before_path, after_path = (ROOT / args.before).resolve(), (ROOT / args.after).resolve()
    before, after = read_manifest(before_path), read_manifest(after_path)
    prefix = (ROOT / args.out).resolve()
    prefix.parent.mkdir(parents=True, exist_ok=True)
    people = []
    for archetype in sorted(after):
        old, new = before[archetype], after[archetype]
        old_dimensions, new_dimensions = dimensions(old, args.head_height), dimensions(new, args.head_height)
        transitions, review = {}, []
        idle_height = new_dimensions['idle']['medianWholeSpriteHeight']
        for action in ('walk', 'carry'):
            new_height = new_dimensions[action]['medianWholeSpriteHeight']
            old_height = old_dimensions[action]['medianWholeSpriteHeight']
            ratio = new_height / idle_height
            head_ratio = new_dimensions[action]['medianHeadProxyWidth'] / new_dimensions['idle']['medianHeadProxyWidth']
            transitions[action] = {'candidateToRetainedSameActionHeightRatio': new_height / old_height, 'candidateToOwnIdleHeightRatio': ratio, 'candidateToOwnIdleHeadProxyWidthRatio': head_ratio}
            if not .88 <= ratio <= 1.12:
                review.append(f'{action} body height differs from own idle by >12%; inspect whole-frame identity/scale before changing anchors')
            if not .8 <= head_ratio <= 1.2:
                review.append(f'{action} top-head proxy width differs from own idle by >20%; inspect hair silhouette/scale, not automatic rejection')
        old_cycle = cycle_metrics(old, args.head_height, args.rgb_threshold)
        new_cycle = cycle_metrics(new, args.head_height, args.rgb_threshold)
        people.append({'archetype': archetype, 'before': {'metadata': old['metadataPath'], 'dimensions': old_dimensions, 'cycle': old_cycle}, 'after': {'metadata': new['metadataPath'], 'dimensions': new_dimensions, 'cycle': new_cycle}, 'transitions': transitions, 'review': review})
        contact_sheet(old, new, archetype, Path(f'{prefix}-cast-{archetype}.png'))
    transition_sheet(before, after, Path(f'{prefix}-transitions.png'))
    aggregate = {}
    for source in ('before', 'after'):
        pairs = [pair for person in people for pair in person[source]['cycle']['pairs']]
        aggregate[source] = {'registeredHeadColorChangeMedian': median(pair['head']['registered']['changedColorOnSharedOpaquePixels'] for pair in pairs), 'registeredHeadSilhouetteIoUMedian': median(pair['head']['registered']['silhouetteIoU'] for pair in pairs), 'naturalHeadTranslationMedianNative': median(math.hypot(*pair['head']['naturalCentroidTranslation']) for pair in pairs)}
    report = {'beforeManifest': str(before_path.relative_to(ROOT)), 'afterManifest': str(after_path.relative_to(ROOT)), 'method': {'headProxy': f'opaque top {args.head_height} native px; tools/raised hands can invalidate this proxy on non-locomotion actions', 'colorDifference': f'max RGB channel delta >{args.rgb_threshold} on shared opaque pixels only', 'registration': 'alpha centroid translation plus local integer +/-1 search; analysis only, never changes output frames', 'normalMovement': 'natural head translation is reported separately; clothing/silhouette changes from limbs are not scored as failures', 'scale': 'read complete compiled native frames exactly; no per-frame body rescaling', 'transitionLimit': 'wholeSpriteHeight measures body only for idle/walk/carry; tool-bearing work and low rest poses require whole-frame review, never normalize them to standing height', 'flags': '12% idle/locomotion whole-body height or 20% top-head proxy width difference is a manual review prompt, not automatic rejection or user acceptance'}, 'aggregate': aggregate, 'people': people}
    Path(f'{prefix}.json').write_text(json.dumps(report, indent=2) + '\n')
    lines = ['# Native actor motion diagnostic', '', f'Before: `{report["beforeManifest"]}`. Candidate: `{report["afterManifest"]}`.', '', 'Head translation is registered only for this measurement. These are diagnostic proxies, not visual acceptance. Clothing movement is not scored.', '', '| Cast | Idle / walk / carry H (native) | Walk H / idle | Carry H / idle | Head color old → new | Natural head shift old → new | Manual size prompts |', '| --- | --- | --- | --- | --- | --- | --- |']
    for person in people:
        old, new = person['before']['cycle']['summary'], person['after']['cycle']['summary']
        heights = ' / '.join(f'{person["after"]["dimensions"][action]["medianWholeSpriteHeight"]:g}' for action in ('idle', 'walk', 'carry'))
        lines.append(f'| {person["archetype"]} | {heights} | {person["transitions"]["walk"]["candidateToOwnIdleHeightRatio"]:.3f} | {person["transitions"]["carry"]["candidateToOwnIdleHeightRatio"]:.3f} | {old["registeredHeadColorChangeMedian"]:.1%} → {new["registeredHeadColorChangeMedian"]:.1%} | {old["naturalHeadTranslationMedianNative"]:.2f} → {new["naturalHeadTranslationMedianNative"]:.2f} px | {"; ".join(person["review"]) or "none"} |')
    Path(f'{prefix}.md').write_text('\n'.join(lines) + '\n')
    print('\n'.join(lines))


if __name__ == '__main__':
    main()
