import {bookmarkHTML, legacyStudios} from '../studies/creek-hamlet/seed-bookmarks.mjs';
import {compactSceneBundles, sceneModelPaths, writeSceneModels} from './build-era-models.mjs';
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
    'source/town-audio.js','source/music','source/sounds',
  ];
  if (!production) files.push('source/era-debug.css');
  rmSync(output, {recursive:true, force:true});
  mkdirSync(output, {recursive:true});
  function copy(path) {
    cpSync(new URL(path, root), new URL(path, output), {recursive:true});
  }
  const licenses = new URL('licenses/', output);
  mkdirSync(licenses);
  for (const [source, name] of [
    ['node_modules/three/LICENSE','three'],
    ['node_modules/meshoptimizer/LICENSE.md','meshoptimizer'],
    ['node_modules/@phosphor-icons/react/LICENSE','phosphor-icons'],
    ['packages/milestone/licenses/draco.txt','draco'],
  ]) cpSync(new URL(source, root), new URL(name + '.txt', licenses));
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
  const rootPath = fileURLToPath(root), models = sceneModelPaths(rootPath);
  const input = [growth + 'index.html', ...Object.keys(legacyStudios).map(dir => 'studies/' + dir + '/index.html')];
  await build({root:rootPath, base:'./', define, plugins:[compactSceneBundles(rootPath, models)], build:{
    outDir:fileURLToPath(output), emptyOutDir:false, rollupOptions:{
      input:input.map(path => fileURLToPath(new URL(path, root))),
      output:{assetFileNames(asset) {
        return asset.originalFileNames.find(path => models.has(path)) ?? 'assets/[name]-[hash][extname]';
      }},
    },
  }});
  writeSceneModels(rootPath, fileURLToPath(output), models);
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  await buildEraSite(new URL('dist/client/', root));
  await import('./prepare-sites-build.mjs');
}
