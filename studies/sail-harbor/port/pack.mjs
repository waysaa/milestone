import {build} from 'vite';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,dirname} from 'node:path';
const root=dirname(fileURLToPath(import.meta.url));
const dest=resolve(root,'../../creek-hamlet/sailing');
const bundle=await build({root,configFile:false,publicDir:false,build:{
  write:false,lib:{entry:resolve(root,'viewer.js'),formats:['iife'],name:'SailingPort'},
  target:'es2022',minify:true,rollupOptions:{output:{inlineDynamicImports:true}}
}});
const script=bundle[0].output.find(v=>v.type==='chunk').code;
// Keep the standalone file usable offline with the same styles as the era selector.
const stylesheet='../../creek-hamlet/source/review.css';
const css=await readFile(resolve(root,stylesheet),'utf8');
const html=(await readFile(resolve(root,'index.html'),'utf8'))
  .replace('<link rel="stylesheet" href="'+stylesheet+'">',()=>'<style>'+css+'</style>');
await mkdir(dest,{recursive:true});
await writeFile(resolve(dest,'index.html'),html.replace('<script type="module" src="./viewer.js"></script>',()=>'<script>'+script.replaceAll('</script','<\\/script')+'</script>'));
