import {mkdirSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

export const legacyStudios={
  'sail-harbor/port':'sailing',
  ironworks:'industrial',
  'modern-harbor':'modern',
};
export function bookmarkHTML(era,entry){
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>三维时代</title><a href="${entry}?era=${era}">打开时代场景</a><script>const url=new URL("${entry}",location.href);url.search=location.search;url.searchParams.set("era","${era}");url.hash=location.hash;location.replace(url.href);</script></html>\n`;
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  for(const era of Object.values(legacyStudios)){
    const dir=new URL(era+'/',import.meta.url);mkdirSync(dir,{recursive:true});
    writeFileSync(new URL('index.html',dir),bookmarkHTML(era,'../index.html'));
  }
}
