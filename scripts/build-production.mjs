import {execFileSync} from 'node:child_process';
import {chmodSync, copyFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {packViewerAssets} from './pack-viewer-assets.mjs';
import {buildEraSite} from './build-era-site.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const destination = join(root, 'dist/production');
const release = join(root, 'packages/milestone');
const esbuild = createRequire(import.meta.resolve('vite'))('esbuild');
mkdirSync(destination, {recursive:true});
const stage = mkdtempSync(join(destination, '.stage-'));
try {
  const client = join(stage, 'web');
  await buildEraSite(pathToFileURL(client + '/'), {production:true});
  const runtime = join(stage, 'runtime');
  mkdirSync(runtime);
  for (const file of ['construction-install.mjs','agy-hook-launcher.mjs'])
    copyFileSync(join(root,'runtime',file),join(runtime,file));
  copyFileSync(join(release, 'viewer.mjs'), join(runtime, 'viewer.mjs'));
  chmodSync(join(runtime, 'viewer.mjs'), 0o755);
  copyFileSync(join(release,'packed-assets.mjs'), join(runtime,'packed-assets.mjs'));
  copyFileSync(join(release,'analytics.mjs'), join(runtime,'analytics.mjs'));
  copyFileSync(join(root, 'scripts/construction-viewer-api.mjs'), join(runtime, 'construction-viewer-api.mjs'));
  await esbuild.build({
    entryPoints:[join(root, 'runtime/construction-cli.mjs')], outfile:join(runtime, 'construction-cli.mjs'),
    platform:'node', minify:true, keepNames:true, target:'node22.18', format:'esm', bundle:true, external:['./construction-install.mjs','./agy-hook-launcher.mjs'],
  });
  for (const file of ['package.json','README.md','install.mjs']) copyFileSync(join(release,file), join(stage,file));
  const token=process.env.MILESTONE_POSTHOG_TOKEN, region=process.env.MILESTONE_POSTHOG_REGION;
  if (token || region) {
    if (!/^phc_[a-zA-Z0-9_-]+$/.test(token ?? '') || !['US','EU'].includes(region)) {
      throw Error('请同时配置公开的 PostHog project token 和 US 或 EU 区域');
    }
    const path=join(stage,'package.json'), manifest=JSON.parse(readFileSync(path,'utf8'));
    manifest.milestoneAnalytics={token,region};
    writeFileSync(path, JSON.stringify(manifest,null,2)+'\n');
  }
  cpSync(join(client, 'licenses'), join(stage, 'licenses'), {recursive:true});
  const shell = readFileSync(join(client, 'studies/creek-hamlet/source/era-shell.js'), 'utf8');
  if (['id="debug"', '调试', '预演升代路线', '演示季节更替', '满建预览', '随机换种'].some(label => shell.includes(label))) {
    throw new Error('生产查看器包含调试面板');
  }
  packViewerAssets(client, join(stage, 'client'), join(runtime, 'assets'));
  const [archive] = JSON.parse(execFileSync('npm', ['pack','--ignore-scripts','--json','--pack-destination',stage], {
    cwd:stage, encoding:'utf8', maxBuffer:8 * 1024 * 1024,
  }));
  rmSync(join(destination, 'client'), {recursive:true, force:true});
  renameSync(client, join(destination, 'client'));
  renameSync(join(stage, archive.filename), join(destination, archive.filename));
  console.log('生产网页：' + join(destination,'client'));
  console.log('npm 安装包：' + join(destination,archive.filename));
} finally {
  rmSync(stage, {recursive:true, force:true});
}
