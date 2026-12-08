import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

async function installLatest() {
  const name = '@visawang/milestone';
  console.log('正在查询 Milestone 正式版…');
  const metadata = execFileSync('npm', ['view', name + '@latest', 'version', 'dist', '--json', '--prefer-online'], {encoding:'utf8'});
  const {version, dist} = JSON.parse(metadata);
  if (!dist?.tarball || !dist.integrity?.startsWith('sha512-')) {
    throw new Error('npm 仓库没有返回安装包地址或 SHA-512 校验值。');
  }
  const directory = await mkdtemp(join(tmpdir(), 'milestone-download-'));
  const archive = join(directory, 'milestone.tgz');
  try {
    console.log('正在下载 Milestone ' + version + '…');
    execFileSync('curl', ['--disable', '--fail', '--location', '--progress-bar', '--show-error',
      '--range', '0-', '--output', archive, '--', dist.tarball], {stdio:'inherit'});
    const hash = createHash('sha512');
    for await (const chunk of createReadStream(archive)) hash.update(chunk);
    if ('sha512-' + hash.digest('base64') !== dist.integrity) throw new Error('安装包校验失败，请重试。');
    console.log('校验通过，正在安装…');
    execFileSync('npm', ['install', '--global', archive], {stdio:'inherit'});
    console.log('已安装 Milestone ' + version + '。运行 ms 打开城镇。');
  } finally {
    await rm(directory, {recursive:true, force:true});
  }
}

try {
  await installLatest();
} catch (error) {
  console.error('Milestone 安装未完成。' + (error.status == null ? ' ' + error.message : ''));
  process.exitCode = error.status || 1;
}
