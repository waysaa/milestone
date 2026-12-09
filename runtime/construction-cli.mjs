import {existsSync, mkdirSync, openSync, closeSync, realpathSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {execFileSync,spawn} from 'node:child_process';
import {constructionDataDir, servicePort, createConstructionService, collectorVersion} from './construction-service.mjs';
import {defaultAgyHooksPath, handleAgyHook, installAgyHooks, removeAgyHooks, shouldAutoInstallAgyHooks} from './agy-discovery.mjs';

import {disabledMarker} from './construction-install.mjs';
export {handleAgyHook, collectorVersion};
const cliPath = fileURLToPath(import.meta.url);
const origin = () => 'http://127.0.0.1:'+servicePort();
const needsCollectorUpgrade = info => info && (info.taskUsageVersion !== 1 || (info.collectorVersion ?? 1) < collectorVersion);
export function hasConstructionBinding() { return !existsSync(disabledMarker()) && existsSync(join(constructionDataDir(),'construction.sqlite')); }

async function health() {
  try {
    const response = await fetch(origin()+'/api/construction/health',{headers:{Connection:'close'},signal:AbortSignal.timeout(600)});
    const data = await response.json();
    if (response.ok && data.product === 'three-era-construction') return data;
  } catch { /* Connection can be absent before setup or after restart. */ }
}

async function stopCollector(info) {
  if (!info) return;
  // Older detached collectors have no upgrade endpoint. Identify the local
  // database owner and listening process before handing over its port.
  const pid=String(info.pid), db=join(constructionDataDir(),'construction.sqlite');
  let owned=false;
  if (Number.isSafeInteger(info.pid) && info.pid>1 && existsSync(db)) {
    try {
      owned = execFileSync('ps',['-ww','-o','command=','-p',pid],{encoding:'utf8'}).trim().endsWith('/construction-cli.mjs serve') &&
        execFileSync('lsof',['-nP','-a','-p',pid,'-t',db],{encoding:'utf8'}).trim()===pid &&
        execFileSync('lsof',['-nP','-a','-p',pid,'-iTCP:'+servicePort(),'-sTCP:LISTEN','-t'],{encoding:'utf8'}).trim()===pid;
    } catch {
      const current = await health();
      if (!current || current.pid !== info.pid) return current;
    }
  }
  if (!owned) throw Error('采集器与当前城镇存档不匹配');
  try { process.kill(info.pid,'SIGTERM'); }
  catch (error) { if (error.code !== 'ESRCH') throw error; }
  for(let n=0;n<100 && info?.pid===Number(pid);n++){
    await new Promise(resolve=>setTimeout(resolve,100));
    info=await health();
  }
  if (info?.pid === Number(pid)) throw Error('本机采集器仍在退出');
  return info;
}

export async function uninstallConstruction() {
  mkdirSync(constructionDataDir(),{recursive:true,mode:0o700});
  writeFileSync(disabledMarker(),'disabled',{mode:0o600});
  await stopCollector(await health());
  removeAgyHooks(defaultAgyHooksPath(),cliPath);
}

let launching;
export async function ensureConstructionService() {
  if (existsSync(disabledMarker())) throw Error('本机采集已停用，运行 ms start 可恢复');
  if (launching) return launching;
  launching = (async () => {
    if (shouldAutoInstallAgyHooks()) {
      try {
        installAgyHooks({cliPath: fileURLToPath(import.meta.url)});
      } catch { /* Keep service startup resilient even if hooks.json cannot be written. */ }
    }
    let info = await health();
    if (needsCollectorUpgrade(info)) {
      info = await stopCollector(info);
      if (needsCollectorUpgrade(info)) throw Error('旧版采集器仍在退出');
    }
    if (info) return {url:origin(),...info};
    const data = constructionDataDir();
    mkdirSync(data,{recursive:true,mode:0o700});
    const log = openSync(join(data,'service.log'),'a',0o600);
    let child, launchError;
    try {
      child = spawn(process.execPath,[fileURLToPath(import.meta.url),'serve'],{detached:true,stdio:['ignore',log,log],env:process.env});
      child.unref();
      child.once('error',error=>{launchError=error;});
    } finally { closeSync(log); }
    // A new town surveys all five blueprints before its first listen.
    const deadline = Date.now() + 30000;
    while (Date.now() < deadline) {
      await new Promise(resolve => setTimeout(resolve,100));
      info = await health();
      if (info) return {url:origin(),...info};
      if (launchError) throw launchError;
      if (child.exitCode !== null || child.signalCode) break;
    }
    throw Error('本机城镇服务启动失败，请查看 '+join(data,'service.log'));
  })();
  try { return await launching; } finally { launching = undefined; }
}

async function main(command) {
  if (command === 'agy-hook') {
    await handleAgyHook();
  } else if (command === 'install-agy-hooks') {
    console.log(JSON.stringify(installAgyHooks({cliPath: fileURLToPath(import.meta.url)})));
  } else if (command === 'serve') {
    const service = createConstructionService();
    let closing;
    const stop = () => closing ??= service.close().then(() => process.exit(0));
    for (const sig of ['SIGINT','SIGTERM']) process.once(sig,stop);
    try { await service.start(); } catch(e) { await service.close(); throw e; }
    // npm may temporarily rename the old package while upgrading in place.
    let missingSince;
    setInterval(() => {
      if (existsSync(cliPath)) { missingSince = undefined; return; }
      missingSince ??= Date.now();
      if (Date.now()-missingSince < 15000) return;
      try { removeAgyHooks(defaultAgyHooksPath(),cliPath); }
      finally { void stop(); }
    },5000).unref();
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
    throw Error('使用 bind、status、serve、install-agy-hooks、agy-hook 或 restart-town <绑定时间戳>');
  }
}
if(process.argv[1] && existsSync(process.argv[1]) && pathToFileURL(realpathSync(process.argv[1])).href === import.meta.url) {
  main(process.argv[2] || 'bind').catch(e => {console.error(e.message);process.exitCode=1;});
}
