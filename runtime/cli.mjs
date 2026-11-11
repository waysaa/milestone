#!/usr/bin/env node
import {mkdirSync,readFileSync,writeFileSync,renameSync,existsSync,openSync,fsyncSync,closeSync,rmSync,accessSync,constants} from 'node:fs';
import {join,dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {homedir} from 'node:os';
import {createHash} from 'node:crypto';
import {spawn,spawnSync} from 'node:child_process';
import {taskRequest,taskTitle} from './task-title.mjs';
import {applicationRoot,samePath,installApplication,installTaskIntegration,removeTaskIntegration,enableLogin,disableLogin,loginAgent} from './desktop.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),data=process.env.TOWN_DATA_DIR||join(homedir(),'Library','Application Support','Little Town');
let release={version:'0.1.0',releaseId:'development'};try{release=JSON.parse(readFileSync(join(root,'runtime/release.json'),'utf8'));}catch{}
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function health(){try{const connection=JSON.parse(readFileSync(join(data,'connection.json'),'utf8'));if(!/^http:\/\/127\.0\.0\.1:\d+$/.test(connection.url))return;const r=await fetch(connection.url+'/api/health',{signal:AbortSignal.timeout(600)}),h=await r.json();return h.product==='little-town'&&h.pid===connection.pid?{...connection,ready:h.ready,releaseId:h.releaseId}:undefined;}catch{}}
const current=connection=>connection?.releaseId===release.releaseId;
function codexBinary(){for(const p of [process.env.TOWN_CODEX_BIN,...(process.env.PATH??'').split(':').map(p=>join(p,'codex')),'/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex','/Applications/Codex.app/Contents/Resources/codex']){try{if(p){accessSync(p,constants.X_OK);return p;}}catch{}}return 'codex';}
async function shutdown(){
 disableLogin(data);
 const connection=await health();if(connection){process.kill(connection.pid,'SIGTERM');for(let i=0;i<60&&await health();i++)await sleep(100);if(await health())throw Error('小镇仍在保存，请稍后再试。');}
}
async function waitForService(){for(let i=0;i<100;i++){const connection=await health();if(connection&&current(connection))return connection;await sleep(100);}throw Error('小镇未能启动，请检查本机 service.log；固定端口可能已被其他程序占用。');}
async function wake(){
 if(existsSync(join(data,'integration.disabled')))return;
 mkdirSync(data,{recursive:true,mode:0o700});let connection=await health();if(connection&&current(connection))return connection;
 if(process.platform==='darwin'&&existsSync(loginAgent(data).path)){
  const agent=loginAgent(data),started=spawnSync('/bin/launchctl',['kickstart',agent.domain+'/'+agent.label],{encoding:'utf8',timeout:5000});
  if(started.status===0)return waitForService();
 }
 const guard=join(data,'launch.guard');let owns=false;
 for(let i=0;i<45;i++){
  try{const fd=openSync(guard,'wx',0o600);writeFileSync(fd,JSON.stringify({pid:process.pid,at:Date.now()}));closeSync(fd);owns=true;break;}catch{try{const lock=JSON.parse(readFileSync(guard,'utf8'));try{process.kill(lock.pid,0);}catch{rmSync(guard,{force:true});}}catch{}connection=await health();if(connection&&current(connection))return connection;await sleep(100);}
 }
 if(!owns)throw Error('小镇仍在启动，请稍后重新检测连接。');
 try{
  connection=await health();if(connection&&current(connection))return connection;
  if(connection){process.kill(connection.pid,'SIGTERM');for(let i=0;i<40&&await health();i++)await sleep(100);if(await health())throw Error('旧版小镇仍在保存，请稍后重新打开。');}
  const log=openSync(join(data,'service.log'),'a',0o600),web=existsSync(join(root,'web'))?join(root,'web'):join(root,'dist/client');
  const child=spawn(process.execPath,[join(root,'runtime/server.mjs')],{cwd:root,env:{...process.env,TOWN_DATA_DIR:data,TOWN_WEB_ROOT:web,TOWN_CODEX_BIN:codexBinary()},detached:true,stdio:['ignore',log,log]});child.unref();closeSync(log);
  for(let i=0;i<40;i++){connection=await health();if(connection)return connection;await sleep(100);}
  throw Error('小镇暂未启动，诊断信息已保存在本机 service.log。');
 }finally{rmSync(guard,{force:true});}
}
async function hook(){
 if(existsSync(join(data,'integration.disabled')))return;
 let text='';for await(const part of process.stdin)text+=part;if(text.length>4*1024*1024)return;
 const p=JSON.parse(text),name=p.hook_event_name;if(p.agent_id||!['UserPromptSubmit','Stop','Interrupt','PermissionRequest','SessionStart','SessionEnd','PreToolUse','PostToolUse'].includes(name))return;
 if(['PreToolUse','PostToolUse'].includes(name)&&!/(^|__)request_user_input$/.test(p.tool_name??''))return;
 mkdirSync(join(data,'inbox'),{recursive:true,mode:0o700});
 try{writeFileSync(join(data,'activation.json'),JSON.stringify({enabledAt:Date.now()}),{flag:'wx',mode:0o600});}catch{}
 if(p.session_id&&p.turn_id&&!['SessionStart','SessionEnd'].includes(name)){
  const event={version:1,source:'codex',sessionId:p.session_id,taskId:p.turn_id,status:{UserPromptSubmit:'started',Stop:'unknown',Interrupt:'interrupted',PermissionRequest:'waiting',PreToolUse:'waiting',PostToolUse:'started'}[name],at:Date.now()};if(p.prompt){event.requestText=taskRequest(p.prompt);event.title=taskTitle(p.prompt).replace(/\s+/g,' ').slice(0,160);}
  const id=createHash('sha256').update(JSON.stringify([p.session_id,p.turn_id,name,p.tool_use_id??''])).digest('hex'),file=join(data,'inbox',id+'.'+process.pid+'.tmp'),fd=openSync(file,'w',0o600);
  try{writeFileSync(fd,JSON.stringify({id,kind:name==='Stop'?'stop':'event',event,continuation:!!p.stop_hook_active}));fsyncSync(fd);}finally{closeSync(fd);}renameSync(file,join(data,'inbox',id+'.json'));
 }
 spawn(process.execPath,[fileURLToPath(import.meta.url),'wake'],{detached:true,stdio:'ignore',env:process.env}).unref();
}
async function main(){
 const command=process.argv[2]??'open';
 if(['help','--help','-h'].includes(command)){console.log('小镇 · 本机 AI 工作伴侣\n\nlittle-town setup     首次设置、连接 Codex 并设置登录启动\nlittle-town open      打开固定地址 http://127.0.0.1:41831/\nlittle-town status    查看本机运行状态\nlittle-town stop      停止服务和登录启动，保留进度\nlittle-town uninstall 解除接入并停止，保留进度\n\nsetup --no-autostart  仅手动启动\nsetup/open --no-open  返回地址，不打开浏览器');return;}
 if(['--version','-v'].includes(command)){console.log(release.version);return;}
 if(command==='hook'){try{await hook();}catch{}process.stdout.write('{}\n');return;}
 // Hooks and login startup must not depend on an npm cache or development checkout.
 if(['setup','open'].includes(command)&&release.distribution==='npm'&&!samePath(root,applicationRoot(data))){
  let installedRelease;try{installedRelease=JSON.parse(readFileSync(join(applicationRoot(data),'runtime/release.json'),'utf8'));}catch{}
  const needsSetup=installedRelease?.releaseId!==release.releaseId||!existsSync(join(data,'integration.json'));
  if(needsSetup)console.error('正在安装小镇的本机运行程序…');
  if(needsSetup)await shutdown();const installed=installApplication(root,data,release);
  const result=await new Promise((resolve,reject)=>{const child=spawn(join(installed,'runtime/node'),[join(installed,'runtime/cli.mjs'),needsSetup?'setup':command,...process.argv.slice(3)],{env:process.env,stdio:'inherit'});child.on('error',reject);child.on('exit',code=>resolve(code??1));});process.exitCode=result;return;
 }
 if(['setup','open','wake'].includes(command)){
  if(command!=='wake')rmSync(join(data,'integration.disabled'),{force:true});
  let integration,connection;
  if(command==='setup'&&release.distribution==='npm'){
   console.error('正在连接本机 Codex…');
   integration=installTaskIntegration(root,data,codexBinary());await shutdown();
   console.error('正在启动小镇…');
   if(!process.argv.includes('--no-autostart')){enableLogin(root,data,codexBinary());connection=await waitForService();}
  }
  connection??=await wake();if(command==='wake')return;
  let url=connection.url+'/';
  // Continue the existing browser POC on its original origin before moving to the packaged viewer.
  if(!connection.ready&&process.argv.includes('--import-browser'))try{const old=await fetch('http://127.0.0.1:5173/',{signal:AbortSignal.timeout(700)});if(old.ok&&(await old.text()).includes('我的星球'))url='http://127.0.0.1:5173/?sample=main-village&style=pixel';}catch{}
  if(!process.argv.includes('--no-open')){const p=spawn('open',[url],{stdio:'ignore'});p.unref();}
  console.log(JSON.stringify({status:'running',url,dataDirectory:data,needsImport:!connection.ready,...(integration?{integration}:{}),autostart:process.platform==='darwin'&&existsSync(loginAgent(data).path),next:'首次使用请在 Codex 的设置 → Hooks 中审阅并信任小镇；之后照常工作即可。'}));return;
 }
 if(command==='status'){console.log(JSON.stringify({status:await health()?'running':'stopped',connection:await health(),dataDirectory:data}));return;}
 if(['stop','uninstall','clear-data'].includes(command)){
  if(command==='clear-data'&&!process.argv.includes('--confirm'))throw Error('清除村落需要明确指定 --confirm。');
  if(command==='stop'||command==='uninstall'){mkdirSync(data,{recursive:true,mode:0o700});writeFileSync(join(data,'integration.disabled'),command,{mode:0o600});}
  await shutdown();
  if(command==='uninstall')removeTaskIntegration(data,codexBinary());
  if(command==='clear-data'){const clearedAt=Date.now();rmSync(data,{recursive:true,force:true});mkdirSync(data,{recursive:true,mode:0o700});writeFileSync(join(data,'activation.json'),JSON.stringify({enabledAt:clearedAt,clearedAt}),{mode:0o600});console.log('小镇数据已清除。');}
  else console.log('小镇已停止，村落数据保留。'+(command==='uninstall'?'请在 Codex 插件目录卸载小镇以解除任务接入。':''));return;
 }
 throw Error('未知操作：'+command);
}
try{await main();}catch(e){console.error(e.message);process.exitCode=1;}
