import {bookmarkHTML, legacyStudios} from '../studies/creek-hamlet/seed-bookmarks.mjs';
import {build, transformWithEsbuild} from 'vite';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {cpSync, mkdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';

const root = new URL('../', import.meta.url);
const era = 'studies/creek-hamlet/';
const growth = 'studies/era-growth/';

export async function buildEraSite(output, {production = false} = {}) {
  const define = production ? {__TOWN_PRODUCTION__: 'true'} : {};
  const files = [
    'index.html','settlement.html','source/era-evolution.js','source/evolution-art','source/clear-preview-seeds.js',
    'source/construction-panel.js','source/town-clock.js','source/construction-panel.css','source/era-hud.css',
  ];
  if (!production) files.push('source/era-debug.css');
  rmSync(output, {recursive:true, force:true});
  mkdirSync(output, {recursive:true});
  function copy(path) {
    cpSync(new URL(path, root), new URL(path, output), {recursive:true});
  }
  copy('index.html');
  for (const path of files) copy(era + path);
  const shell = era + 'source/era-shell.js';
  if (production) {
    // This classic script uses document.currentScript at every scene entry.
    const source = readFileSync(new URL(shell, root), 'utf8');
    const compiled = await transformWithEsbuild(source, shell, {define, minify:true, charset:'utf8', target:'es2022'});
    writeFileSync(new URL(shell, output), compiled.code);
  } else copy(shell);

  for (const name of Object.values(legacyStudios)) {
    const dir = new URL(era + name + '/', output);
    mkdirSync(dir, {recursive:true});
    writeFileSync(new URL('index.html', dir), bookmarkHTML(name, '../index.html'));
  }
  for (const path of ['models','medieval/models']) copy(growth + path);
  for (const eraName of ['ancient','medieval']) {
    const prefix = era + (eraName === 'medieval' ? 'medieval/' : '') + 'models/';
    const catalog = JSON.parse(readFileSync(new URL(growth + 'catalogs/' + eraName + '.json', root), 'utf8'));
    mkdirSync(new URL(prefix, output), {recursive:true});
    for (const asset of catalog.filter(a => a.model && a.group !== 'activity' && a.id !== '07-porter')) copy(prefix + asset.model);
  }
  const input = [growth + 'index.html', ...Object.keys(legacyStudios).map(dir => 'studies/' + dir + '/index.html')];
  await build({root:fileURLToPath(root), base:'./', define, build:{
    outDir:fileURLToPath(output), emptyOutDir:false, rollupOptions:{input:input.map(path => fileURLToPath(new URL(path, root)))},
  }});
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  await buildEraSite(new URL('dist/client/', root));
  await import('./prepare-sites-build.mjs');
}
