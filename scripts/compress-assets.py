"""Losslessly optimize retained PNG art and compact generated JSON.

Keep the PNG header and every non-IDAT chunk, including color profiles. Check
the complete decoded RGBA bytes before replacing a file. No palette reduction,
resize, alpha threshold or frame repacking is allowed.
"""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor, as_completed
from PIL import Image
from io import BytesIO
import hashlib
import json
import os
import struct

ROOT = Path(__file__).resolve().parents[1]
FOLDERS = [ROOT / 'public', ROOT / 'designs', ROOT / 'tests/fixtures']
REPORT = ROOT / 'docs/ASSET_COMPRESSION.json'


def sha(data):
    return hashlib.sha256(data).hexdigest()


def chunks(data):
    assert data[:8] == b'\x89PNG\r\n\x1a\n'
    offset = 8
    while offset < len(data):
        size = struct.unpack('>I', data[offset:offset + 4])[0]
        block = data[offset:offset + size + 12]
        yield block[4:8], block
        offset += size + 12


def optimize(path):
    raw = path.read_bytes()
    original = list(chunks(raw))
    with Image.open(BytesIO(raw)) as image:
        image.load()
        rgba = image.convert('RGBA').tobytes()
        dimensions = image.size
        encoded = BytesIO()
        image.save(encoded, format='PNG', optimize=True, compress_level=9)
    alternative = list(chunks(encoded.getvalue()))
    candidate = raw
    if original[0][1] == alternative[0][1] and not any(t == b'acTL' for t, _ in original):
        data_blocks = b''.join(block for kind, block in alternative if kind == b'IDAT')
        out = [raw[:8]]
        inserted = False
        for kind, block in original:
            if kind == b'IDAT':
                if not inserted:
                    out.append(data_blocks)
                    inserted = True
            else:
                out.append(block)
        rebuilt = b''.join(out)
        with Image.open(BytesIO(rebuilt)) as check:
            assert check.size == dimensions
            assert check.convert('RGBA').tobytes() == rgba, str(path)
        if len(rebuilt) < len(raw):
            candidate = rebuilt
    if candidate != raw:
        temporary = path.with_name(path.name + '.optimized')
        temporary.write_bytes(candidate)
        os.replace(temporary, path)
    relative = str(path.relative_to(ROOT))
    return dict(path=relative, role='runtime' if relative.startswith('public/') else
                'test-input' if relative.startswith('tests/') else 'build-source',
                width=dimensions[0], height=dimensions[1], beforeBytes=len(raw),
                afterBytes=len(candidate), beforeSha256=sha(raw), afterSha256=sha(candidate),
                rgbaSha256=sha(rgba), decodedPixelsIdentical=True)


def main():
    images = sorted(path for folder in FOLDERS for path in folder.rglob('*.png'))
    results = []
    with ThreadPoolExecutor(max_workers=4) as pool:
        jobs = [pool.submit(optimize, path) for path in images]
        for job in as_completed(jobs):
            results.append(job.result())
            if len(results) % 20 == 0:
                print(f'Verified {len(results)}/{len(images)} PNG images', flush=True)
    hashes = {r['beforeSha256']: r['afterSha256'] for r in results
              if r['beforeSha256'] != r['afterSha256']}
    json_before = json_after = 0
    for folder in FOLDERS:
        for path in folder.rglob('*.json'):
            raw = path.read_text()
            for old, new in hashes.items():
                raw = raw.replace(old, new)
            value = json.loads(raw)
            compact = json.dumps(value, ensure_ascii=False, separators=(',', ':'), allow_nan=False) + '\n'
            json_before += path.stat().st_size
            path.write_text(compact)
            json_after += path.stat().st_size
    report = dict(method='PNG IDAT optimization only; original color/profile chunks retained',
                  imageCount=len(results), decodedPixelsIdentical=True,
                  imageBytesBefore=sum(r['beforeBytes'] for r in results),
                  imageBytesAfter=sum(r['afterBytes'] for r in results),
                  jsonBytesBefore=json_before, jsonBytesAfter=json_after,
                  images=sorted(results, key=lambda r: r['path']))
    REPORT.write_text(json.dumps(report, ensure_ascii=False, separators=(',', ':')) + '\n')
    print(json.dumps({k: v for k, v in report.items() if k != 'images'}), flush=True)


if __name__ == '__main__':
    main()
