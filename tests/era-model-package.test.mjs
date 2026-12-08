import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {basename, dirname, join} from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {gzipSync, gunzipSync} from 'node:zlib';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {openPackedAssets} from '../packages/milestone/packed-assets.mjs';
import {towns} from '../studies/era-growth/eras.js';

await MeshoptDecoder.ready;
const meshExtension = 'EXT_meshopt_compression';
const root = fileURLToPath(new URL('../', import.meta.url));

function modelContents(path) {
  const file = readFileSync(path), bytes = path.endsWith('.gz') ? gunzipSync(file) : file;
  const end = 20 + bytes.readUInt32LE(12);
  const json = JSON.parse(bytes.subarray(20, end));
  const buffers = json.buffers.map((b, index) => b.uri ? readFileSync(join(dirname(path), b.uri)) : index === 0 ? bytes.subarray(end + 8) : null);
  for (const list of ['extensionsUsed', 'extensionsRequired']) {
    if (!json[list]?.includes(meshExtension)) continue;
    json[list] = json[list].filter(name => name !== meshExtension);
    if (!json[list].length) delete json[list];
  }
  const views = json.bufferViews.map(view => {
    const offset = view.byteOffset ?? 0, buffer = buffers[view.buffer];
    const compression = view.extensions?.[meshExtension];
    if (compression) {
      assert.equal(json.buffers[view.buffer].extensions[meshExtension].fallback, true);
      assert.ok(offset + view.byteLength <= json.buffers[view.buffer].byteLength);
      assert.equal(view.byteLength, compression.count * compression.byteStride);
      const start = compression.byteOffset ?? 0, source = buffers[compression.buffer];
      assert.ok(start + compression.byteLength <= source.length);
      const out = Buffer.alloc(view.byteLength);
      MeshoptDecoder.decodeGltfBuffer(out, compression.count, compression.byteStride, source.subarray(start, start + compression.byteLength), compression.mode, compression.filter);
      delete view.extensions[meshExtension];
      if (!Object.keys(view.extensions).length) delete view.extensions;
      delete view.byteOffset;
      delete view.buffer;
      return out;
    }
    assert.ok(offset + view.byteLength <= buffer.length, path);
    delete view.byteOffset;
    delete view.buffer;
    return buffer.subarray(offset, offset + view.byteLength);
  });
  delete json.buffers;
  return {json, views};
}

test('the npm tarball preserves every scene model definition and every referenced byte', async t => {
  const {name, version} = JSON.parse(readFileSync(join(root, 'packages/milestone/package.json')));
  const archive = join(root, 'dist/production', name.slice(1).replace('/', '-') + '-' + version + '.tgz');
  const dir = mkdtempSync(join(tmpdir(), 'era-models-'));
  t.after(() => rmSync(dir, {recursive:true, force:true}));
  execFileSync('tar', ['-xzf', archive, '-C', dir, 'package/client', 'package/runtime/assets']);
  const client = join(dir, 'package/client'), growth = 'studies/era-growth';
  const staticRoot = join(root, 'dist/production/client');
  const webFiles = readdirSync(staticRoot, {recursive:true}).filter(p => statSync(join(staticRoot, p)).isFile());
  const packed = openPackedAssets(join(dir, 'package/runtime/assets'));
  const loose = readdirSync(client, {recursive:true}).filter(p => statSync(join(client, p)).isFile());
  assert.deepEqual([...loose, ...packed.files.keys()].sort(), webFiles.sort());
  for (const path of webFiles) {
    const file = readFileSync(join(staticRoot, path)), entry = packed.files.get(path);
    if (!entry) {
      assert.ok(file.equals(readFileSync(join(client, path))), path);
      continue;
    }
    const bytes = await packed.read(entry), bundle = path.endsWith('.gz');
    assert.ok(bytes.equals(bundle ? gunzipSync(file) : file), path);
    // Recreate the static layout only in the disposable test directory for the source GLB comparison.
    mkdirSync(dirname(join(client, path)), {recursive:true});
    writeFileSync(join(client, path), bundle ? gzipSync(bytes) : bytes);
  }
  const expected = new Set([join(growth, 'models/river-freight.glb')]);
  for (const town of Object.values(towns)) {
    for (const asset of town.assets.values()) if (asset.model) expected.add(join(growth, town.model(asset)));
  }
  for (const name of ['apple','doorstep','handbasket','hazel','market-line','poplar','quay-cargo']) {
    expected.add(join(growth, 'medieval/models/detail-' + name + '.glb'));
  }
  const models = readdirSync(client, {recursive:true}).filter(path => /\.glb$|\.glb-[\w-]+\.gz$/.test(path));
  assert.deepEqual(new Set(models.filter(p => p.startsWith('studies/'))), expected);

  const bundled = new Map();
  for (const [dir, names] of [
    ['studies/ironworks', ['greywick.glb.gz','industrial-regions.glb.gz','plant-engines.glb.gz','process-works.glb.gz']],
    ['studies/sail-harbor/port', ['port.glb.gz','port-regions.glb.gz']],
    ['studies/modern-harbor', ['waterfront.glb']],
  ]) for (const name of names) bundled.set(name, join(dir, name));
  for (const path of models) {
    let original = path;
    if (path.startsWith('assets/')) {
      const name = basename(path).replace(/-[\w-]{8}(?=\.(?:gz|glb)$)/, '');
      original = bundled.get(name);
      assert.ok(bundled.delete(name), 'Unexpected model ' + path);
    }
    const before = modelContents(join(root, original)), after = modelContents(join(client, path));
    assert.deepEqual(after.json, before.json, path);
    for (const [i, bytes] of before.views.entries()) {
      assert.ok(bytes.equals(after.views[i]), path + ' bufferView ' + i);
    }
  }
  assert.equal(bundled.size, 0, 'Missing scene bundles');
});
