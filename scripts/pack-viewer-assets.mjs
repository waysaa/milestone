import {execFileSync} from 'node:child_process';
import {brotliCompressSync, constants, gunzipSync} from 'node:zlib';
import {copyFileSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync} from 'node:fs';
import {dirname, extname, join} from 'node:path';

// The static web build keeps its ordinary files. Only the npm installation uses these groups.
export function packViewerAssets(web, client, packs) {
  mkdirSync(packs, {recursive:true});
  const groups = new Map(), index = [];
  for (const path of readdirSync(web, {recursive:true}).sort()) {
    const source = join(web, path), stat = statSync(source);
    if (!stat.isFile()) continue;
    const bundle = /\.glb-[\w-]+\.gz$/.test(path);
    let family;
    if (bundle) family = path;
    else if (path.endsWith('/dog.glb') || path.endsWith('/09-cart.glb')) family = 'companions';
    else if (path.endsWith('.glb') && path.startsWith('studies/')) family = path.includes('/medieval/') ? 'medieval' : 'ancient';
    else if (path.endsWith('.glb')) family = path;
    else if (stat.size >= 32768 && ['.js','.css','.wasm'].includes(extname(path))) family = 'viewer-code';
    if (!family) {
      mkdirSync(dirname(join(client, path)), {recursive:true});
      copyFileSync(source, join(client, path));
      continue;
    }
    const bytes = readFileSync(source);
    const files = groups.get(family) ?? [];
    files.push({path, bytes:bundle ? gunzipSync(bytes) : bytes});
    groups.set(family, files);
  }

  function pack(files) {
    const raw = Buffer.concat(files.map(file => file.bytes));
    // Level 10 can beat 11 on existing Draco bitstreams.
    let br;
    for (const quality of [10, 11]) {
      const candidate = brotliCompressSync(raw, {params:{
        [constants.BROTLI_PARAM_QUALITY]:quality, [constants.BROTLI_PARAM_LGWIN]:24,
        [constants.BROTLI_PARAM_SIZE_HINT]:raw.length,
      }});
      if (!br || candidate.length < br.length) br = candidate;
    }
    // The macOS release can also use its system LZMA decoder without shipping a binary.
    const xz = process.platform === 'darwin' ? execFileSync('/usr/bin/compression_tool',
      ['-encode','-a','lzma'], {input:raw, maxBuffer:raw.length + 1024 * 1024}) : null;
    const useXZ = xz && xz.length < br.length;
    const name = index.length + (useXZ ? '.xz' : '.br');
    writeFileSync(join(packs, name), useXZ ? xz : br);
    index.push({name, files:files.map(({path, bytes}) => [path, bytes.length])});
  }

  for (const files of groups.values()) {
    let pending = [], size = 0;
    for (const file of files) {
      if (pending.length && size + file.bytes.length > 32 * 1024 * 1024) {
        pack(pending); pending = []; size = 0;
      }
      pending.push(file); size += file.bytes.length;
    }
    if (pending.length) pack(pending);
  }
  writeFileSync(join(packs, 'index.json'), JSON.stringify(index));
}
