import {existsSync, mkdirSync, openSync, closeSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {spawn} from 'node:child_process';
import {constructionDataDir, servicePort, createConstructionService} from './construction-service.mjs';

const origin = () => 'http://127.0.0.1:'+servicePort();
export function hasConstructionBinding() { return existsSync(join(constructionDataDir(),'construction.sqlite')); }

async function health() {
  try {
    const response = await fetch(origin()+'/api/construction/health',{signal:AbortSignal.timeout(600)});
    const data = await response.json();
    if (response.ok && data.product === 'three-era-construction') return data;
  } catch { /* Connection can be absent before setup or after restart. */ }
}

let launching;
export async function ensureConstructionService() {
  if (launching) return launching;
  launching = (async () => {
    let info = await health();
    if (info) return {url:origin(),...info};
    const data = constructionDataDir();
    mkdirSync(data,{recursive:true,mode:0o700});
    const log = openSync(join(data,'service.log'),'a',0o600);
    try {
      const child = spawn(process.execPath,[fileURLToPath(import.meta.url),'serve'],{detached:true,stdio:['ignore',log,log],env:process.env});
      child.unref();
      child.once('error',()=>{});
    } finally { closeSync(log); }
    for (let n=0;n<50;n++) {
      await new Promise(resolve => setTimeout(resolve,100));
      info = await health();
      if (info) return {url:origin(),...info};
    }
    throw Error('本机城镇服务启动失败，请查看 '+join(data,'service.log'));
  })();
  try { return await launching; } finally { launching = undefined; }
}

async function main(command) {
  if (command === 'serve') {
    const service = createConstructionService();
    try { await service.start(); } catch(e) { await service.close(); throw e; }
    for (const sig of ['SIGINT','SIGTERM']) process.once(sig,async () => {await service.close();process.exit(0);});
  } else if (command === 'bind' || command === 'start') {
    console.log(JSON.stringify(await ensureConstructionService()));
  } else if (command === 'status') {
    const current = await health();
    console.log(JSON.stringify({bound:hasConstructionBinding(),running:!!current,...current}));
  } else {
    throw Error('使用 bind、status 或 serve');
  }
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  main(process.argv[2] || 'bind').catch(e => {console.error(e.message);process.exitCode=1;});
}
