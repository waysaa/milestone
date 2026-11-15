import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,readFileSync,existsSync,rmSync,lstatSync,realpathSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {enableLogin,disableLogin,loginAgent,installNodeRuntime} from '../runtime/desktop.mjs';

test('login startup uses durable absolute paths and stop removes only the owned agent', {skip:process.platform!=='darwin'},()=>{
 const data=mkdtempSync(join(tmpdir(),'little-town-agent-')),previous=process.env.TOWN_LAUNCH_AGENTS_DIR;
 process.env.TOWN_LAUNCH_AGENTS_DIR=join(data,'LaunchAgents');const commands=[];
 const execute=(binary,args)=>{commands.push([binary,args]);return {status:0};};
 try{
  const root=join(data,'application & test');mkdirSync(root);const agent=enableLogin(root,data,'/Applications/Codex App/codex',{execute});
  const plist=readFileSync(agent.path,'utf8');assert.match(plist,/application &amp; test\/runtime\/node/);assert.match(plist,/<key>RunAtLoad<\/key><true\/>/);assert.match(plist,/<key>KeepAlive<\/key><true\/>/);
  assert.ok(plist.includes('/Applications/Codex App/codex'));assert.ok(!plist.includes('/bin/sh'),'launchd never resolves Node or Codex through a shell PATH');
  assert.deepEqual(commands[0],['/bin/launchctl',['bootstrap',agent.domain,agent.path]]);
  disableLogin(data,{execute});assert.equal(existsSync(loginAgent(data).path),false);assert.deepEqual(commands.at(-1),['/bin/launchctl',['bootout',agent.domain+'/'+agent.label]]);assert.ok(existsSync(root));
 }finally{if(previous===undefined)delete process.env.TOWN_LAUNCH_AGENTS_DIR;else process.env.TOWN_LAUNCH_AGENTS_DIR=previous;rmSync(data,{recursive:true,force:true});}
});


test('runtime staging verifies relocated Node and supports a non-relocatable installed distribution',()=>{
 const directory=mkdtempSync(join(tmpdir(),'little-town-node-runtime-'));
 try{
  const info=installNodeRuntime(directory),installed=join(directory,'node');
  assert.ok(['copied','linked-installed-node'].includes(info.mode));
  assert.deepEqual(JSON.parse(readFileSync(join(directory,'node-runtime.json'),'utf8')),info);
  if(info.mode==='linked-installed-node'){assert.ok(lstatSync(installed).isSymbolicLink());assert.equal(realpathSync(installed),realpathSync(process.execPath));}
 }finally{rmSync(directory,{recursive:true,force:true});}
});

test('runtime staging falls back only after a failed copied-runtime probe and rejects unusable sources',()=>{
 const directory=mkdtempSync(join(tmpdir(),'little-town-node-fallback-'));let probes=0;
 try{
  const info=installNodeRuntime(directory,{execute:(binary)=>({status:binary===join(directory,'node')&&++probes===1?1:0})});
  assert.equal(info.mode,'linked-installed-node');assert.ok(lstatSync(join(directory,'node')).isSymbolicLink());
  rmSync(join(directory,'node'));
  assert.throws(()=>installNodeRuntime(directory,{execute:()=>({status:1})}),/Node/);
 }finally{rmSync(directory,{recursive:true,force:true});}
});


test('failed login bootstrap reports failure and removes only its temporary registration', {skip:process.platform!=='darwin'},()=>{
 const data=mkdtempSync(join(tmpdir(),'little-town-agent-failure-')),previous=process.env.TOWN_LAUNCH_AGENTS_DIR;
 process.env.TOWN_LAUNCH_AGENTS_DIR=join(data,'LaunchAgents');const calls=[];
 try{
  assert.throws(()=>enableLogin(join(data,'application'),data,'/test/codex',{execute:(binary,args)=>{calls.push([binary,args]);return {status:5,stderr:'Bootstrap failed: 5: Input/output error'};}}),/登录启动设置未完成.*Bootstrap failed/);
  assert.equal(calls.length,1);assert.equal(calls[0][1][0],'bootstrap');assert.equal(existsSync(loginAgent(data).path),false);
  assert.ok(existsSync(data),'registration failure never deletes town data');
 }finally{if(previous===undefined)delete process.env.TOWN_LAUNCH_AGENTS_DIR;else process.env.TOWN_LAUNCH_AGENTS_DIR=previous;rmSync(data,{recursive:true,force:true});}
});
