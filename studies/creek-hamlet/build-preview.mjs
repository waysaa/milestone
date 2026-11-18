import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const root=fileURLToPath(new URL('.',import.meta.url));
const require=createRequire(import.meta.url);
const esbuild=createRequire(require.resolve('vite'))('esbuild');
const blender=process.env.BLENDER??'blender',python=process.env.PYTHON??'python3';
function run(program,args){
  const result=spawnSync(program,args,{cwd:root,stdio:'inherit'});
  if(result.error)throw result.error;
  if(result.status!==0)throw new Error(program+' exited with status '+result.status);
}
function scene(script){run(blender,['--background','--python-exit-code','1','--python','source/'+script]);}
mkdirSync(new URL('renders/elements/',import.meta.url),{recursive:true});
scene('hamlet.py');
scene('portraits.py');
run(python,['source/make-rain-sites.py']);
run(python,['source/catalog.py',...process.argv.slice(2)]);
await esbuild.build({absWorkingDir:root,entryPoints:['source/review.js'],bundle:true,minify:true,outfile:'source/review.bundle.js'});
