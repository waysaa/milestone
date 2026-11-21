import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const root=fileURLToPath(new URL('.',import.meta.url));
const require=createRequire(import.meta.url);
const esbuild=createRequire(require.resolve('vite'))('esbuild');
const blender=process.env.BLENDER??'blender',python=process.env.PYTHON??'python3';
function run(program,args){
  const options={cwd:root,stdio:'inherit'};
  let result=spawnSync(program,args,options);
  if(result.error?.code==='ENOENT'&&program==='blender'&&!process.env.BLENDER&&process.platform==='darwin'){
    result=spawnSync('/Applications/Blender.app/Contents/MacOS/Blender',args,options);
  }
  if(result.error)throw result.error;
  if(result.status!==0)throw new Error(program+' exited with status '+result.status);
}
function scene(script){run(blender,['--background','--python-exit-code','1','--python','source/'+script]);}
const args=process.argv.slice(2);
const selected=args.find(a=>a.startsWith('--era='))?.slice(6)??'all';
if(!['all','ancient','medieval','sailing','industrial','modern'].includes(selected))throw new Error('Unknown era: '+selected);
if(['ancient','all'].includes(selected)){
  mkdirSync(new URL('renders/elements/',import.meta.url),{recursive:true});
  scene('creek_trades.py');
  scene('hamlet.py');
  scene('portraits.py');
  run(python,['source/make-rain-sites.py']);
  run(python,['source/catalog.py',...args.filter(a=>!a.startsWith('--'))]);
}
if(['medieval','all'].includes(selected)){
  const designs=args.find(a=>a.startsWith('--medieval-designs='))?.slice('--medieval-designs='.length);
  const expansion=args.find(a=>a.startsWith('--expansion-designs='));
  run(blender,['--background','--python-exit-code','1','--python','medieval/catalog_batch.py',...(expansion?['--',expansion]:[])]);
  run(blender,['--background','--python-exit-code','1','--python','medieval/build.py',...(designs?['--',designs]:[])]);
}
if(['sailing','all'].includes(selected)){
  run(blender,['--background','--python-exit-code','1','--python','../sail-harbor/port/build.py']);
  run(process.execPath,['../sail-harbor/port/pack.mjs']);
}
if(['industrial','all'].includes(selected)){
  run(blender,['--background','--python-exit-code','1','--python','../ironworks/build.py']);
  run(process.execPath,['../ironworks/pack.mjs']);
}
if(['modern','all'].includes(selected)){
  run(blender,['--background','--python-exit-code','1','--python','../modern-harbor/landmarks.py']);
  run(process.execPath,['../modern-harbor/pack.mjs']);
}
if(['ancient','medieval','all'].includes(selected))await esbuild.build({absWorkingDir:root,entryPoints:['source/review.js'],bundle:true,minify:true,outfile:'source/review.bundle.js'});
