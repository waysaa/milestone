import { build } from 'vite';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const dir=dirname(fileURLToPath(import.meta.url));
if(!process.argv[2])throw Error('Pass a preview directory outside the repository.');
const output=resolve(process.argv[2]);
const result=await build({root:dir,configFile:false,publicDir:false,build:{
  write:false,lib:{entry:resolve(dir,'main.js'),formats:['iife'],name:'SailHarbor'},
  target:'es2022',minify:true,rollupOptions:{output:{inlineDynamicImports:true}}
}});
const script=result[0].output.find(chunk=>chunk.type==='chunk').code;
const html=await readFile(resolve(dir,'index.html'),'utf8');
await mkdir(output,{recursive:true});
await writeFile(resolve(output,'index.html'),html.replace('<script type="module" src="./main.js"></script>',()=>'<script>'+script.replaceAll('</script','<\\/script')+'</script>'));
