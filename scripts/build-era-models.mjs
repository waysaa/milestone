import {createHash} from 'node:crypto';
import {mkdirSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {basename, dirname, join, posix, relative} from 'node:path';
import meshoptimizer from 'meshoptimizer';
import {deflateRawSync, gunzipSync, gzipSync} from 'node:zlib';
import {towns} from '../studies/era-growth/eras.js';

const growth = 'studies/era-growth';
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const align = length => Math.ceil(length / 4) * 4;

// These extensions refer to bufferViews or material properties, never to raw BIN offsets.
const supportedExtensions = new Set(['KHR_draco_mesh_compression', 'KHR_materials_clearcoat', 'KHR_materials_emissive_strength']);
function readModel(bytes) {
  const end = 20 + bytes.readUInt32LE(12);
  if (bytes.toString('ascii', 0, 4) !== 'glTF' || bytes.readUInt32LE(4) !== 2 ||
      bytes.readUInt32LE(16) !== 0x4e4f534a || end + 8 > bytes.length ||
      bytes.readUInt32LE(end + 4) !== 0x004e4942 || end + 8 + bytes.readUInt32LE(end) !== bytes.length) return;
  const json = JSON.parse(bytes.subarray(20, end));
  if (json.buffers?.length !== 1 || json.buffers[0].uri || !json.bufferViews?.length ||
      json.extensionsUsed?.some(name => !supportedExtensions.has(name))) return;
  const bin = bytes.subarray(end + 8);
  return {json, viewBytes(view) {
    const start = view.byteOffset ?? 0;
    if (view.buffer !== 0 || start + view.byteLength > bin.length) throw Error('Invalid model bufferView');
    return bin.subarray(start, start + view.byteLength);
  }};
}

function writeModel(json, chunks, length) {
  json.buffers[0].byteLength = length;
  const description = Buffer.from(JSON.stringify(json));
  const end = 20 + align(description.length);
  const bytes = Buffer.alloc(end + 8 + length);
  bytes.write('glTF');
  bytes.writeUInt32LE(2, 4);
  bytes.writeUInt32LE(bytes.length, 8);
  bytes.writeUInt32LE(end - 20, 12);
  bytes.write('JSON', 16);
  description.copy(bytes, 20);
  bytes.fill(0x20, 20 + description.length, end);
  bytes.writeUInt32LE(length, end);
  bytes.write('BIN\0', end + 4);
  for (const [offset, chunk] of chunks) bytes.set(chunk, end + 8 + offset);
  return bytes;
}

const meshExtension = 'EXT_meshopt_compression';
const {MeshoptEncoder} = meshoptimizer;
await MeshoptEncoder.ready;

// Keep the original bit patterns and index order. TRIANGLES mode may rotate corners.
function compressView(bytes, view, accessor) {
  if (!accessor || bytes.length < 512 || accessor.sparse) return;
  const stride = bytes.length / accessor.count;
  const indices = view.target === 34963 && [2, 4].includes(stride);
  if (!indices && !(view.target === 34962 && Number.isInteger(stride) && stride % 4 === 0 && stride <= 256 && stride > 0)) return;
  const mode = indices ? 'INDICES' : 'ATTRIBUTES';
  const encoded = MeshoptEncoder.encodeGltfBuffer(bytes, accessor.count, stride, mode);
  // npm applies deflate to the entire tar. Smaller raw buffers can still make that tar larger.
  const size = data => deflateRawSync(data, {level:6}).length;
  if (size(encoded) + 64 >= size(bytes)) return;
  return {encoded, descriptor:{buffer:0, byteLength:encoded.length, byteStride:stride, count:accessor.count, mode}};
}

function repack(model, external = new Map(), order = model.json.bufferViews) {
  const {json, viewBytes} = model;
  const locations = new Map(), buffers = new Map(), chunks = [];
  const accessors = new Map(json.accessors?.map(a => [json.bufferViews[a.bufferView], a]));
  let length = 0, fallback;
  for (const view of order) {
    const bytes = viewBytes(view);
    const uri = external.get(view);
    if (uri) {
      if (!buffers.has(uri)) {
        buffers.set(uri, json.buffers.length);
        json.buffers.push({uri, byteLength:bytes.length});
      }
      view.buffer = buffers.get(uri);
      view.byteOffset = 0;
      continue;
    }
    const compressed = compressView(bytes, view, accessors.get(view));
    const stored = compressed?.encoded ?? bytes;
    const key = digest(stored);
    if (!locations.has(key)) {
      locations.set(key, length);
      chunks.push([length, stored]);
      length += align(stored.length);
    }
    const offset = locations.get(key);
    if (compressed) {
      if (!fallback) {
        fallback = {byteLength:0, extensions:{[meshExtension]:{fallback:true}}};
        json.buffers.push(fallback);
        (json.extensionsUsed ??= []).push(meshExtension);
        (json.extensionsRequired ??= []).push(meshExtension);
      }
      view.buffer = json.buffers.indexOf(fallback);
      view.byteOffset = fallback.byteLength;
      fallback.byteLength += align(view.byteLength);
      (view.extensions ??= {})[meshExtension] = {...compressed.descriptor, byteOffset:offset};
    } else view.byteOffset = offset;
  }
  return writeModel(json, chunks, Math.max(length, 4));
}

export function sceneModelPaths(root) {
  const paths = new Set([growth + '/models/river-freight.glb']);
  for (const town of Object.values(towns)) {
    for (const asset of town.assets.values()) {
      if (asset.model) paths.add(posix.join(growth, town.model(asset)));
    }
  }
  const details = growth + '/medieval/models';
  for (const name of readdirSync(join(root, details))) {
    if (/^detail-.*\.glb$/.test(name)) paths.add(details + '/' + name);
  }
  return paths;
}

// Small spans cost more requests and glTF metadata than they save in the archive.
function sharedCandidates(model) {
  if (!model) return [];
  const types = new Map((model.json.images ?? []).map(image => [image.bufferView, image.mimeType]));
  return model.json.bufferViews.flatMap((view, index) => {
    const bytes = model.viewBytes(view);
    if (bytes.length < 1024) return [];
    const extension = {'image/jpeg':'jpg', 'image/png':'png'}[types.get(index)] ?? 'bin';
    return [{view, bytes, path:'assets/shared-' + digest(bytes) + '.' + extension}];
  });
}

export function writeSceneModels(root, output, paths) {
  const seen = new Set(), shared = new Set(), written = new Set();
  for (const path of paths) {
    const model = readModel(readFileSync(join(root, path)));
    for (const part of new Set(sharedCandidates(model).map(part => part.path))) {
      if (seen.has(part)) shared.add(part);
      seen.add(part);
    }
  }
  for (const path of paths) {
    const bytes = readFileSync(join(root, path)), model = readModel(bytes), external = new Map();
    for (const part of sharedCandidates(model)) {
      if (!shared.has(part.path)) continue;
      if (!written.has(part.path)) {
        writeFileSync(join(output, part.path), part.bytes);
        written.add(part.path);
      }
      external.set(part.view, posix.relative(posix.dirname(path), part.path));
    }
    mkdirSync(dirname(join(output, path)), {recursive:true});
    const packed = model ? repack(model, external) : bytes;
    writeFileSync(join(output, path), packed.length < bytes.length ? packed : bytes);
  }
}

// Group identical attribute types together so gzip can also reuse data across meshes.
export function compactSceneBundles(root, sceneModels) {
  return {name:'compact-glb-bundles', enforce:'pre', load(id) {
    const gzip = id.endsWith('.glb.gz?url');
    if (!gzip && !id.endsWith('.glb?url')) return;
    const path = id.slice(0, -4);
    if (sceneModels.has(relative(root, path))) return;
    this.addWatchFile(path);
    const original = readFileSync(path), model = readModel(gzip ? gunzipSync(original) : original);
    if (!model) return;
    const {json} = model, kinds = new Map();
    for (const mesh of json.meshes ?? []) for (const primitive of mesh.primitives) {
      for (const [kind, index] of Object.entries({...primitive.attributes, indices:primitive.indices})) {
        const view = json.bufferViews[json.accessors[index]?.bufferView];
        if (view) kinds.set(view, kind);
      }
    }
    const order = [...json.bufferViews].sort((a,b) => (kinds.get(a) ?? '').localeCompare(kinds.get(b) ?? '', 'en'));
    const glb = repack(model, new Map(), order);
    const compressed = gzipSync(glb, {level:9});
    if (compressed.length >= (gzip ? original.length : gzipSync(original, {level:9}).length)) return;
    const packed = gzip ? compressed : glb;
    const ref = this.emitFile({type:'asset', name:basename(path), originalFileName:relative(root, path), source:packed});
    return 'export default import.meta.ROLLUP_FILE_URL_' + ref + ';';
  }};
}
