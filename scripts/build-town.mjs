import {build} from 'vite';
import {createRequire} from 'node:module';
import {cpSync,mkdirSync,writeFileSync,readFileSync,chmodSync,rmSync,readdirSync} from 'node:fs';
import {resolve,dirname,join,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),dist=join(root,'dist'),output=join(dist,'town-npm'),npm=join(output,'package');
const esbuild=createRequire(import.meta.resolve('vite'))('esbuild');
execFileSync(process.execPath,[join(root,'node_modules/typescript/bin/tsc'),'--noEmit'],{cwd:root,stdio:'inherit'});
await build({root});
await import('./prepare-sites-build.mjs');
rmSync(output,{recursive:true,force:true});mkdirSync(join(npm,'runtime'),{recursive:true});
cpSync(join(root,'plugins/little-town'),npm,{recursive:true});
for(const file of ['server.mjs','codex-reader.mjs','era-worker.mjs','cli.mjs','desktop.mjs','task-usage.mjs','task-title.mjs'])cpSync(join(root,'runtime',file),join(npm,'runtime',file));
cpSync(join(dist,'client'),join(npm,'web'),{recursive:true});
const exports=['newTownSnapshot','applyTaskEvent','pruneTownTasks','discardUnavailableTask','taskKey','restoreTownLandscape','reconcileEraGoals','updateTaskMetadata','validTaskEvent','resetTown','advanceTownEra','ERA_ELEMENT_LIMIT','createMedievalWorld','validateTownWorld','validEnvironment','normalizeEnvironment'];
await esbuild.build({stdin:{contents:`export {${exports.join(',')}} from './src/townCore.ts';`,resolveDir:root,sourcefile:'town-release.mjs'},outfile:join(npm,'runtime/core.mjs'),bundle:true,platform:'node',target:'node22',format:'esm'});
chmodSync(join(npm,'runtime/cli.mjs'),0o755);
const version=JSON.parse(readFileSync(join(npm,'.codex-plugin/plugin.json'),'utf8')).version;
mkdirSync(join(npm,'.agents/plugins'),{recursive:true});
writeFileSync(join(npm,'.agents/plugins/marketplace.json'),JSON.stringify({name:'little-town-local',interface:{displayName:'小镇'},plugins:[{name:'little-town',source:{source:'local',path:'.'},policy:{installation:'AVAILABLE',authentication:'ON_INSTALL'},category:'Productivity'}]},null,2));
writeFileSync(join(npm,'package.json'),JSON.stringify({name:'little-town-local',version,description:'让真实完成的 AI 工作长成属于你的小镇。',type:'module',license:'UNLICENSED',os:['darwin'],engines:{node:'>=22.18.0'},bin:{'little-town':'./runtime/cli.mjs'},files:['runtime/','web/','.codex-plugin/','.agents/','hooks/','skills/','assets/','README.md']},null,2));
cpSync(join(root,'docs/NPM_PACKAGE_README.md'),join(npm,'README.md'));
// Include every emitted file so a changed script, atlas, font or page updates the runtime.
const digest=createHash('sha256');
function hashDirectory(base){for(const entry of readdirSync(base,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){const file=join(base,entry.name);if(entry.isDirectory())hashDirectory(file);else digest.update(relative(npm,file)).update(readFileSync(file));}}
hashDirectory(npm);writeFileSync(join(npm,'runtime/release.json'),JSON.stringify({version,releaseId:digest.digest('hex'),distribution:'npm',node:process.version},null,2));
const archive=join(dist,`little-town-local-${version}.tgz`);execFileSync('tar',['-czf',archive,'-C',output,'package']);
// Retired distribution artifacts must not remain available beside the current package.
for(const name of readdirSync(dist))if(['town-marketplace','town-mac','town-icon.iconset','town-icon.svg','town-icon.png'].includes(name)||/^little-town-.*\.(?:dmg|tar\.gz)$/.test(name)||/^little-town-local-.*\.tgz$/.test(name)&&name!==`little-town-local-${version}.tgz`)rmSync(join(dist,name),{recursive:true,force:true});
console.log('npm 安装包：'+archive);
