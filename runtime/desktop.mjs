import {cpSync,mkdirSync,readFileSync,writeFileSync,existsSync,renameSync,rmSync,chmodSync,realpathSync,symlinkSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {homedir} from 'node:os';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';

const marketplace='little-town-local',plugin='little-town@'+marketplace;
export const applicationRoot=data=>join(data,'application');
export function samePath(a,b){try{return realpathSync(a)===realpathSync(b);}catch{return resolve(a)===resolve(b);}}
const runtimeProbe=['--input-type=module','-e',`import {DatabaseSync} from 'node:sqlite'; const [major,minor]=process.versions.node.split('.').map(Number); if(major<22 || major===22&&minor<18)process.exit(1); const db=new DatabaseSync(':memory:'); db.close();`];
function nodeWorks(node,execute=spawnSync){const result=execute(node,runtimeProbe,{encoding:'utf8',timeout:5000});return !result.error&&result.status===0;}
/** Homebrew Node can be a tiny dynamically linked loader, not a relocatable
 * executable. Prefer a private copy when it actually runs; otherwise reference
 * the verified installed runtime without copying or rewriting system dylibs. */
export function installNodeRuntime(directory,{node=process.execPath,execute=spawnSync}={}){
 const destination=join(directory,'node');rmSync(destination,{force:true});cpSync(node,destination);chmodSync(destination,0o755);
 let mode='copied',source=realpathSync(node);
 if(!nodeWorks(destination,execute)){
  const brew=source.match(/^(.*)\/Cellar\/(node(?:@[^/]+)?)\/[^/]+\/bin\/node$/);
  const stable=brew?join(brew[1],'opt',brew[2],'bin','node'):source;
  if(samePath(stable,source)&&nodeWorks(stable,execute))source=stable;
  if(!nodeWorks(source,execute))throw Error('本机 Node 运行程序不可用，请安装 Node 22.18 或更新版本后重试。');
  rmSync(destination,{force:true});symlinkSync(source,destination);mode='linked-installed-node';
  if(!nodeWorks(destination,execute))throw Error('无法使用本机 Node，原有小镇安装已保留。');
 }
 const info={mode,source,version:process.versions.node};writeFileSync(join(directory,'node-runtime.json'),JSON.stringify(info),{mode:0o600});return info;
}
export function installApplication(source,data,release){
 const target=applicationRoot(data);
 if(samePath(source,target))return target;
 try{if(JSON.parse(readFileSync(join(target,'runtime/release.json'),'utf8')).releaseId===release.releaseId&&existsSync(join(target,'runtime/node'))&&nodeWorks(join(target,'runtime/node')))return target;}catch{}
 mkdirSync(data,{recursive:true,mode:0o700});
 const staging=join(data,'application-stage-'+process.pid),previous=join(data,'application-previous');
 rmSync(staging,{recursive:true,force:true});mkdirSync(staging,{recursive:true});
 try{
  for(const name of ['runtime','web','.codex-plugin','hooks','skills','assets','.agents'])cpSync(join(source,name),join(staging,name),{recursive:true});
  installNodeRuntime(join(staging,'runtime'));
  rmSync(previous,{recursive:true,force:true});if(existsSync(target))renameSync(target,previous);
  try{renameSync(staging,target);}catch(error){if(existsSync(previous))renameSync(previous,target);throw error;}
  rmSync(previous,{recursive:true,force:true});
 }finally{rmSync(staging,{recursive:true,force:true});}
 return target;
}
function run(binary,args,cwd){
 const result=spawnSync(binary,args,{cwd,encoding:'utf8',timeout:30000});
 if(result.error||result.status!==0)throw Error((result.error?.message||result.stderr||result.stdout||'命令执行失败').trim());
 return result.stdout;
}
export function installTaskIntegration(root,data,codex){
 let listed;try{listed=JSON.parse(run(codex,['plugin','marketplace','list','--json'],data));}catch(error){throw Error('无法连接 Codex。请先安装支持插件的 Codex，再运行 little-town setup。'+error.message);}
 const old=listed.marketplaces?.find(m=>m.name===marketplace);
 if(old&&!samePath(old.root,root))run(codex,['plugin','marketplace','remove',marketplace,'--json'],data);
 run(codex,['plugin','marketplace','add',root,'--json'],data);
 const installed=JSON.parse(run(codex,['plugin','add',plugin,'--json'],data));
 writeFileSync(join(data,'integration.json'),JSON.stringify({pluginId:plugin,root,installedPath:installed.installedPath,at:Date.now()}),{mode:0o600});
 return {pluginId:plugin,reviewRequired:true};
}
export function removeTaskIntegration(data,codex){
 if(!existsSync(join(data,'integration.json')))return;
 run(codex,['plugin','remove',plugin,'--json'],data);
 run(codex,['plugin','marketplace','remove',marketplace,'--json'],data);
 rmSync(join(data,'integration.json'),{force:true});
}
const xml=value=>String(value).replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[c]));
export function loginAgent(data){
 const suffix=process.env.TOWN_DATA_DIR?'.'+createHash('sha256').update(resolve(data)).digest('hex').slice(0,10):'';
 const label='com.little-town.local'+suffix;
 return {label,path:join(process.env.TOWN_LAUNCH_AGENTS_DIR||join(homedir(),'Library','LaunchAgents'),label+'.plist'),domain:'gui/'+process.getuid()};
}
export function disableLogin(data,{remove=true,execute=spawnSync}={}){
 if(process.platform!=='darwin')return;
 const agent=loginAgent(data);
 if(existsSync(agent.path))execute('/bin/launchctl',['bootout',agent.domain+'/'+agent.label],{encoding:'utf8',timeout:10000});
 if(remove)rmSync(agent.path,{force:true});
}
export function enableLogin(root,data,codex,{execute=spawnSync}={}){
 if(process.platform!=='darwin')throw Error('当前安装包支持 macOS。');
 const agent=loginAgent(data);
 const env={TOWN_DATA_DIR:data,TOWN_CODEX_BIN:codex,TOWN_WEB_ROOT:join(root,'web'),...(process.env.CODEX_HOME?{CODEX_HOME:process.env.CODEX_HOME}:{}),...(process.env.TOWN_PORT?{TOWN_PORT:process.env.TOWN_PORT}:{})};
 const plist='<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0"><dict>'+[
  '<key>Label</key><string>'+xml(agent.label)+'</string>',
  '<key>ProgramArguments</key><array>'+[join(root,'runtime/node'),join(root,'runtime/server.mjs')].map(v=>'<string>'+xml(v)+'</string>').join('')+'</array>',
  '<key>WorkingDirectory</key><string>'+xml(root)+'</string>',
  '<key>EnvironmentVariables</key><dict>'+Object.entries(env).map(([k,v])=>'<key>'+xml(k)+'</key><string>'+xml(v)+'</string>').join('')+'</dict>',
  '<key>RunAtLoad</key><true/><key>KeepAlive</key><true/><key>ThrottleInterval</key><integer>10</integer>',
  '<key>StandardOutPath</key><string>'+xml(join(data,'service.log'))+'</string>',
  '<key>StandardErrorPath</key><string>'+xml(join(data,'service.log'))+'</string>'
 ].join('')+'</dict></plist>\n';
 disableLogin(data,{remove:false,execute});mkdirSync(resolve(agent.path,'..'),{recursive:true});writeFileSync(agent.path,plist,{mode:0o600});
 const result=execute('/bin/launchctl',['bootstrap',agent.domain,agent.path],{encoding:'utf8',timeout:10000});
 if(result.error||result.status!==0){rmSync(agent.path,{force:true});throw Error('登录启动设置未完成：'+(result.error?.message||result.stderr||'请重新运行 little-town setup。'));}
 return agent;
}
