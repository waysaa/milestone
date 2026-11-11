"""Stage/apply the approved ~90% runtime image compression profile.

Usage: python compress-runtime-assets.py --stage /absolute/path [--apply]
Only shipped raster images are processed. Build sources and test fixtures keep
their original pixels. Atlas coordinates always remain in the original space;
the runtime loader restores that space before cropping or sampling a frame.
"""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor, as_completed
from io import BytesIO
from PIL import Image
import argparse
import hashlib
import json
import shutil

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / 'public'
MANIFEST = PUBLIC / 'image-assets.json'
FLOOR = 24


def sha(data):
    return hashlib.sha256(data).hexdigest()


def encode(image, quality, lossless=False, method=4):
    output = BytesIO()
    image.save(output, format='WEBP', lossless=lossless, quality=quality,
               alpha_quality=100, method=method, exact=True)
    return output.getvalue()


def compress(path, stage):
    relative = path.relative_to(PUBLIC)
    raw = path.read_bytes()
    before = stage / 'before' / relative
    before.parent.mkdir(parents=True, exist_ok=True)
    before.write_bytes(raw)
    image = Image.open(BytesIO(raw)).convert('RGBA')
    width, height = image.size
    target = max(1, len(raw) // 10)
    native = relative.parts[:2] == ('pixel', 'v9') and path.stem.startswith('actors-')
    small = max(image.size) <= 512
    lossless = False
    quality = 100
    scale = 1
    approved = stage / 'approved-landmarks.webp'
    if str(relative) == 'pixel/v12/landmarks.webp' and approved.exists():
        candidate = approved.read_bytes()
        quality = 24
        scale = .5
        working = image.resize((3348, 1881), Image.Resampling.LANCZOS)
        assert len(candidate) <= target
    elif native or small:
        # Native 48x64 people and tiny cargo icons retain every source pixel of
        # their silhouette. Chasing a byte ratio must not erase hands or feet.
        working = image
        quality = 80
        candidate = encode(working, quality)
        exact = encode(working, 100, lossless=True)
        if len(exact) < len(candidate):
            candidate, quality, lossless = exact, 100, True
    else:
        working = image
        floor = encode(working, FLOOR)
        if len(floor) > target:
            scale = .5
            working = image.resize((max(1, round(width * scale)), max(1, round(height * scale))), Image.Resampling.LANCZOS)
            floor = encode(working, FLOOR)
        if len(floor) > target:
            scale = .4
            working = image.resize((max(1, round(width * scale)), max(1, round(height * scale))), Image.Resampling.LANCZOS)
            floor = encode(working, FLOOR)
        candidate, quality = floor, FLOOR
        if len(floor) <= target:
            high = encode(working, 100)
            if len(high) <= target:
                candidate, quality = high, 100
            else:
                lo, hi = FLOOR + 1, 99
                while lo <= hi:
                    q = (lo + hi) // 2
                    attempt = encode(working, q)
                    if len(attempt) <= target:
                        candidate, quality, lo = attempt, q, q + 1
                    else:
                        hi = q - 1
        # Spend additional encoder effort once, after choosing image quality.
        optimized = encode(working, quality, method=6)
        if len(optimized) <= len(candidate):
            candidate = optimized
    decoded = Image.open(BytesIO(candidate)).convert('RGBA')
    assert decoded.size == working.size
    assert decoded.getchannel('A').tobytes() == working.getchannel('A').tobytes(), str(relative)
    assert len(candidate) < len(raw), str(relative) + ': compression must reduce bytes'
    destination = relative.with_suffix('.webp')
    output = stage / 'after' / destination
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_bytes(candidate)
    logical = decoded if decoded.size == image.size else decoded.resize(image.size, Image.Resampling.NEAREST)
    return dict(source='/' + str(relative), image='/' + str(destination),
                width=width, height=height, encodedWidth=decoded.width, encodedHeight=decoded.height,
                quality=quality, lossless=lossless, alphaLosslessAfterResize=True,
                beforeBytes=len(raw), afterBytes=len(candidate),
                beforeSha256=sha(raw), sha256=sha(candidate),
                rgbaSha256=sha(logical.tobytes()), alphaSha256=sha(decoded.getchannel('A').tobytes()),
                nativeResolution=native or small)


def apply(stage, manifest):
    mapping = {key: r for r in manifest['images'] for key in [r['source'], r['image']]}
    hashes = {r['beforeSha256']: r['sha256'] for r in manifest['images']}
    # Validate all originals before replacing any image.
    for record in manifest['images']:
        if record.get('_unchanged'):
            assert sha((PUBLIC / record['image'].lstrip('/')).read_bytes()) == record['sha256']
        else:
            assert sha((PUBLIC / record.get('_input', record['source']).lstrip('/')).read_bytes()) == record['beforeSha256']
            assert sha((stage / 'after' / record['image'].lstrip('/')).read_bytes()) == record['sha256']
    for record in manifest['images']:
        if record.get('_unchanged'):
            continue
        destination = PUBLIC / record['image'].lstrip('/')
        shutil.copy2(stage / 'after' / record['image'].lstrip('/'), destination)
    for path in PUBLIC.rglob('*.json'):
        if path == MANIFEST:
            continue
        value = json.loads(path.read_text())
        original = json.dumps(value, ensure_ascii=False, separators=(',', ':'))
        backup = stage / 'metadata-before' / path.relative_to(PUBLIC)
        backup.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(path, backup)

        def visit(item):
            if isinstance(item, dict):
                return {k: visit(v) for k, v in item.items()}
            if isinstance(item, list):
                return [visit(v) for v in item]
            if isinstance(item, str):
                if item in hashes:
                    return hashes[item]
                if item.endswith(('.png', '.webp')):
                    resolved = PUBLIC / item.lstrip('/') if item.startswith('/') else path.parent / item
                    try:
                        record = mapping.get('/' + str(resolved.resolve().relative_to(PUBLIC)))
                    except ValueError:
                        record = None
                    if record:
                        return item[:-len(Path(item).suffix)] + '.webp'
            return item

        value = visit(value)
        record = mapping.get('/' + str(path.with_suffix('.png').relative_to(PUBLIC))) or mapping.get('/' + str(path.with_suffix('.webp').relative_to(PUBLIC)))
        if record and isinstance(value, dict):
            if 'sourceHash' in value:
                value['sourceHash'] = record['sha256']
            if any('decodedHash' in f for f in value.get('frames', []) if isinstance(f, dict)):
                decoded = Image.open(PUBLIC / record['image'].lstrip('/')).convert('RGBA')
                if decoded.size != (record['width'], record['height']):
                    decoded = decoded.resize((record['width'], record['height']), Image.Resampling.NEAREST)
                for frame in value['frames']:
                    if 'decodedHash' not in frame:
                        continue
                    frame.setdefault('sourceDecodedHash', frame['decodedHash'])
                    r = frame['rect']
                    frame['decodedHash'] = sha(decoded.crop((r['x'], r['y'], r['x'] + r['width'], r['y'] + r['height'])).tobytes())
            value['encoding'] = {k: record[k] for k in ['image', 'width', 'height', 'encodedWidth', 'encodedHeight', 'quality', 'lossless']}
        updated = json.dumps(value, ensure_ascii=False, separators=(',', ':'))
        if updated != original:
            path.write_text(updated + '\n')
    public_manifest = {**manifest, 'images': [{k: v for k, v in r.items() if not k.startswith('_')} for r in manifest['images']]}
    MANIFEST.write_text(json.dumps(public_manifest, ensure_ascii=False, separators=(',', ':')) + '\n')
    for record in manifest['images']:
        original = PUBLIC / record['source'].lstrip('/')
        if record['source'] != record['image'] and original.exists():
            original.unlink()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--stage', type=Path, required=True)
    parser.add_argument('--apply', action='store_true')
    args = parser.parse_args()
    stage = args.stage.resolve()
    stage.mkdir(parents=True, exist_ok=True)
    staged = stage / 'manifest.json'
    current = json.loads(MANIFEST.read_text()) if MANIFEST.exists() else {'images': []}
    paths = sorted(p for p in PUBLIC.rglob('*') if p.suffix.lower() in ['.png', '.webp', '.jpg', '.jpeg'])
    if current['images']:
        expected = {PUBLIC / r['image'].lstrip('/') for r in current['images']}
        if set(paths) == expected and all(sha((PUBLIC / r['image'].lstrip('/')).read_bytes()) == r['sha256'] for r in current['images']):
            print('Runtime images already match the approved compression manifest; no recompression.')
            return
    if not staged.exists():
        results = []
        selected = {}
        covered = set()
        for previous in current['images']:
            source, encoded = (PUBLIC / previous[k].lstrip('/') for k in ['source', 'image'])
            covered.update([source, encoded])
            if source != encoded and source.exists():
                selected[source] = previous
            elif encoded.exists() and sha(encoded.read_bytes()) == previous['sha256']:
                results.append({**previous, '_unchanged': True})
            elif encoded.exists():
                selected[encoded] = previous
            else:
                raise ValueError('Missing runtime image: ' + previous['image'])
        selected.update({p: None for p in paths if p not in covered})
        with ThreadPoolExecutor(max_workers=4) as pool:
            jobs = {pool.submit(compress, path, stage): (path, previous) for path, previous in selected.items()}
            for future in as_completed(jobs):
                record = future.result()
                path, previous = jobs[future]
                if previous and record['source'] != previous['source']:
                    record['_input'] = record['source']
                    record['source'] = previous['source']
                    metadata = path.with_suffix('.json')
                    authored = json.loads(metadata.read_text()) if metadata.exists() else previous
                    record['width'] = authored.get('width', previous['width'])
                    record['height'] = authored.get('height', previous['height'])
                    logical = Image.open(stage / 'after' / record['image'].lstrip('/')).convert('RGBA').resize((record['width'], record['height']), Image.Resampling.NEAREST)
                    record['rgbaSha256'] = sha(logical.tobytes())
                results.append(record)
                print(json.dumps({k: record[k] for k in ['source', 'beforeBytes', 'afterBytes', 'quality', 'encodedWidth', 'encodedHeight']}, ensure_ascii=False), flush=True)
        results.sort(key=lambda r: r['source'])
        total_before = sum(r['beforeBytes'] for r in results)
        total_after = sum(r['afterBytes'] for r in results)
        manifest = dict(version=1, profile='approved-90-percent-2026-11-10',
                        bytesBefore=total_before, bytesAfter=total_after,
                        savedPercent=round((1 - total_after / total_before) * 100, 2), images=results)
        staged.write_text(json.dumps(manifest, ensure_ascii=False, separators=(',', ':')) + '\n')
    else:
        manifest = json.loads(staged.read_text())
    if args.apply:
        apply(stage, manifest)
    print(json.dumps({k: v for k, v in manifest.items() if k != 'images'}, ensure_ascii=False), flush=True)


if __name__ == '__main__':
    main()
