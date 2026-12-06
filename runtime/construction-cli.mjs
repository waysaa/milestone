import {existsSync, mkdirSync, openSync, closeSync, realpathSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {execFileSync,spawn} from 'node:child_process';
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
    if (info && !info.desktopCodexLookup) {
      // Older detached collectors have no upgrade endpoint. Identify the local
      // database owner and listening process before handing over its port.
      const pid=String(info.pid), db=join(constructionDataDir(),'construction.sqlite');
      const owned=Number.isSafeInteger(info.pid) && info.pid>1 && existsSync(db) &&
        execFileSync('ps',['-o','command=','-p',pid],{encoding:'utf8'}).trim().endsWith('/construction-cli.mjs serve') &&
        execFileSync('lsof',['-a','-p',pid,'-t',db],{encoding:'utf8'}).trim()===pid &&
        execFileSync('lsof',['-a','-p',pid,'-iTCP:'+servicePort(),'-sTCP:LISTEN','-t'],{encoding:'utf8'}).trim()===pid;
      if (!owned) throw Error('旧版采集器与当前城镇存档不匹配');
      process.kill(info.pid,'SIGTERM');
      for(let n=0;n<100 && info?.pid===Number(pid);n++){
        await new Promise(resolve=>setTimeout(resolve,100));
        info=await health();
      }
      if(info && !info.desktopCodexLookup) throw Error('旧版采集器仍在退出');
    }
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
  } else if (command === 'restart-town') {
    const [, , , expected] = process.argv;
    if (!/^\d{13}$/.test(expected ?? '') || !hasConstructionBinding()) {
      throw Error('请提供要清空的城镇绑定时间戳');
    }
    const {url} = await ensureConstructionService();
    const base = url + '/api/construction/';
    const session = await fetch(base+'session',{signal:AbortSignal.timeout(5000)});
    if (!session.ok) throw Error('无法连接本机城镇');
    const {token} = await session.json();
    const response = await fetch(base+'restart',{method:'POST',headers:{Authorization:'Bearer '+token,'X-Town-Restart':expected},signal:AbortSignal.timeout(30000)});
    const result = await response.json();
    if (!response.ok) throw Error(result.error);
    console.log(JSON.stringify(result));
  } else {
    throw Error('使用 bind、status、serve 或 restart-town <绑定时间戳>');
  }
}
if(process.argv[1] && existsSync(process.argv[1]) && pathToFileURL(realpathSync(process.argv[1])).href === import.meta.url) {
  main(process.argv[2] || 'bind').catch(e => {console.error(e.message);process.exitCode=1;});
}
