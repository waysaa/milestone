import {packEraScene} from '../creek-hamlet/pack-shell.mjs';
import {build} from 'vite';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('.',import.meta.url));
const out=new URL('../creek-hamlet/industrial/',import.meta.url);
const [{output}]=await build({root,configFile:false,publicDir:false,build:{
  write:false,target:'es2022',lib:{entry:root+'viewer.js',formats:['iife'],name:'Greywick'},
  rollupOptions:{output:{inlineDynamicImports:true}}
}});
const script=output.find(o=>o.type==='chunk').code;
const html=await readFile(new URL('index.html',import.meta.url),'utf8');
const css=await readFile(new URL('style.css',import.meta.url),'utf8');
await mkdir(out,{recursive:true});
const styled=html.replace('<link rel="stylesheet" href="./style.css">',()=>'<style>'+css+'</style>');
await writeFile(new URL('index.html',out),packEraScene(styled,script));
