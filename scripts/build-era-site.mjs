import {legacyStudios} from '../studies/creek-hamlet/seed-bookmarks.mjs';
import {build} from 'vite';
import {fileURLToPath} from 'node:url';
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const output = new URL('dist/client/', root);
const era = 'studies/creek-hamlet/';
const files = [
  'index.html','settlement.html','source/era-shell.js','source/era-evolution.js','source/evolution-art','source/clear-preview-seeds.js',
  'source/construction-panel.js','source/construction-panel.css','source/era-hud.css','sailing/index.html','industrial/index.html','modern/index.html',
];

rmSync(output, { recursive: true, force: true });
mkdirSync(output, { recursive: true });
for (const path of ['index.html', ...files.map(file => era + file)]) {
  cpSync(new URL(path, root), new URL(path, output), { recursive: true });
}
const growth='studies/era-growth/';
for(const path of ['models','medieval/models']){
  cpSync(new URL(growth+path,root),new URL(growth+path,output),{recursive:true});
}
for(const eraName of ['ancient','medieval']){
  const prefix=era+(eraName==='medieval'?'medieval/':'')+'models/';
  const catalog=(await import('../'+growth+'catalogs/'+eraName+'.json',{with:{type:'json'}})).default;
  mkdirSync(new URL(prefix,output),{recursive:true});
  for(const asset of catalog.filter(a=>a.model&&a.group!=='activity'&&a.id!=='07-porter')){
    cpSync(new URL(prefix+asset.model,root),new URL(prefix+asset.model,output));
  }
}
await build({root:fileURLToPath(root),base:'./',build:{outDir:fileURLToPath(output),emptyOutDir:false,
  rollupOptions:{input:[growth+'index.html',...Object.keys(legacyStudios).map(d=>'studies/'+d+'/index.html')].map(p=>fileURLToPath(new URL(p,root)))}}});
await import('./prepare-sites-build.mjs');
