import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,readFileSync,existsSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {enableLogin,disableLogin,loginAgent} from '../runtime/desktop.mjs';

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
