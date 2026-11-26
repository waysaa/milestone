import {packEraScene} from '../creek-hamlet/pack-shell.mjs';
import {build} from 'vite';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const dir=new URL('./',import.meta.url),out=new URL('../creek-hamlet/modern/',dir);
const [{output}]=await build({root:fileURLToPath(dir),configFile:false,publicDir:false,build:{
  write:false,target:'es2022',lib:{entry:fileURLToPath(new URL('viewer.js',dir)),formats:['iife'],name:'CapeHarbor'}
}});
const html=await readFile(new URL('index.html',dir),'utf8'),css=await readFile(new URL('style.css',dir),'utf8');
const script=output.find(file=>file.type==='chunk').code;
await mkdir(out,{recursive:true});
const styled=html.replace('<link rel="stylesheet" href="./style.css">',()=>'<style>'+css+'</style>');
await writeFile(new URL('index.html',out),packEraScene(styled,script));
