import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const root=fileURLToPath(new URL('.',import.meta.url));
const blender=process.env.BLENDER??'blender';
function run(program,args){
  const options={cwd:root,stdio:'inherit'};
  let result=spawnSync(program,args,options);
  if(result.error?.code==='ENOENT'&&program==='blender'&&!process.env.BLENDER&&process.platform==='darwin'){
    result=spawnSync('/Applications/Blender.app/Contents/MacOS/Blender',args,options);
  }
  if(result.error)throw result.error;
  if(result.status!==0)throw new Error(program+' exited with status '+result.status);
}
const args=process.argv.slice(2);
const reuseScenes=args.includes('--reuse-scenes');
function needsScene(...files){
  return !reuseScenes || files.some(file=>!existsSync(new URL(file,import.meta.url)));
}
const selected=args.find(a=>a.startsWith('--era='))?.slice(6)??'all';
if(!['all','ancient','medieval','sailing','industrial','modern'].includes(selected))throw new Error('Unknown era: '+selected);
if(['sailing','all'].includes(selected)){
  if(needsScene('../sail-harbor/port/port.glb.gz')) run(blender,['--background','--python-exit-code','1','--python','../sail-harbor/port/build.py']);
  run(process.execPath,['../sail-harbor/port/pack.mjs']);
}
if(['industrial','all'].includes(selected)){
  if(needsScene('../ironworks/greywick.glb.gz')) run(blender,['--background','--python-exit-code','1','--python','../ironworks/build.py']);
  run(process.execPath,['../ironworks/pack.mjs']);
}
if(['modern','all'].includes(selected)){
  if(needsScene('../modern-harbor/waterfront.glb')) run(blender,['--background','--python-exit-code','1','--python','../modern-harbor/landmarks.py']);
  run(process.execPath,['../modern-harbor/pack.mjs']);
}
