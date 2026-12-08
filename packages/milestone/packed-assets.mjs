import {execFile} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {promisify} from 'node:util';
import {brotliDecompress} from 'node:zlib';

const unpackBrotli = promisify(brotliDecompress), run = promisify(execFile);
const cacheLimit = 64 * 1024 * 1024;

export function openPackedAssets(directory) {
  const files = new Map(), cache = new Map(), loading = new Map();
  let cacheBytes = 0;
  for (const group of JSON.parse(readFileSync(join(directory, 'index.json'), 'utf8'))) {
    group.path = join(directory, group.name);
    let offset = 0;
    for (const [path, size] of group.files) {
      files.set(path, {group, offset, size});
      offset += size;
    }
    group.size = offset;
  }

  async function unpack(group) {
    const path = group.path;
    const bytes = group.name.endsWith('.br') ? await unpackBrotli(await readFile(path))
      : (await run('/usr/bin/compression_tool', ['-decode','-a','lzma','-i',path],
        {encoding:'buffer', maxBuffer:group.size + 1})).stdout;
    if (bytes.length !== group.size) throw Error('模型资源包长度不匹配');
    if (group.size <= cacheLimit) {
      while (cacheBytes + group.size > cacheLimit) {
        const oldest = cache.keys().next().value;
        cacheBytes -= oldest.size; cache.delete(oldest);
      }
      cache.set(group, bytes); cacheBytes += group.size;
    }
    return bytes;
  }

  async function read({group, offset, size}) {
    let bytes = cache.get(group);
    if (bytes) {
      cache.delete(group); cache.set(group, bytes);
    } else {
      if (!loading.has(group)) loading.set(group, unpack(group).finally(() => loading.delete(group)));
      bytes = await loading.get(group);
    }
    return bytes.subarray(offset, offset + size);
  }
  return {files, read};
}
