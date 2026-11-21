import {build} from 'vite';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const dir=new URL('./',import.meta.url),out=new URL('../creek-hamlet/modern/',dir);
const [{output}]=await build({root:fileURLToPath(dir),configFile:false,publicDir:false,build:{
  write:false,target:'es2022',lib:{entry:fileURLToPath(new URL('viewer.js',dir)),formats:['iife'],name:'CapeHarbor'}
}});
const html=await readFile(new URL('index.html',dir),'utf8'),css=await readFile(new URL('style.css',dir),'utf8');
const script=output.find(file=>file.type==='chunk').code.replaceAll('</script','<\\/script');
await mkdir(out,{recursive:true});
await writeFile(new URL('index.html',out),html.replace('<link rel="stylesheet" href="./style.css">',()=>'<style>'+css+'</style>')
  .replace('<script type="module" src="./viewer.js"></script>',()=>'<script>'+script+'</script>'));
