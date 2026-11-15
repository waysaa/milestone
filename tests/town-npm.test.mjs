import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,readFileSync,existsSync,rmSync} from 'node:fs';
import {join,resolve,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {spawnSync} from 'node:child_process';
import net from 'node:net';
import {createCompanionWorld} from '../src/livingWorld.ts';

const npmCLI=process.env.TOWN_NPM_CLI||(process.env.npm_execpath?.endsWith('npm-cli.js')?process.env.npm_execpath:undefined);
test('npm installation keeps a single durable pixel town and preserves progress across reinstall', {skip:!npmCLI||process.platform!=='darwin',timeout:120000},async t=>{
 // Default installation tests must not register real user login services.
 // The real launchd check is an explicit, interactive-desktop integration opt-in.
 const testAutostart=process.env.TOWN_TEST_REAL_LOGIN==='1';
 t.diagnostic(testAutostart?'Testing real user-level launchd integration (explicit opt-in).':'Login startup is mocked in desktop-install tests; this npm test uses --no-autostart.');
 const directory=mkdtempSync(join(tmpdir(),'little-town-npm-install-')),data=join(directory,'data'),prefix=join(directory,'prefix');
 const version=JSON.parse(readFileSync('dist/town-npm/package/package.json','utf8')).version;
 const probe=net.createServer();await new Promise(r=>probe.listen(0,'127.0.0.1',r));const port=probe.address().port;await new Promise(r=>probe.close(r));
 const env={...process.env,PATH:dirname(process.execPath)+':/usr/bin:/bin:/usr/sbin:/sbin',TOWN_DATA_DIR:data,TOWN_PORT:String(port),CODEX_HOME:join(directory,'codex'),TOWN_LAUNCH_AGENTS_DIR:join(directory,'agents')};
 mkdirSync(env.CODEX_HOME);
 const run=(binary,args)=>{const result=spawnSync(binary,args,{env,encoding:'utf8',timeout:90000});if(result.error)result.stderr=(result.stderr??'')+'\n'+result.error.message+'\n'+(result.stdout??'');return result;};
 const npm=args=>run(process.execPath,[npmCLI,...args,'--no-audit','--no-fund','--offline']);
 const cli=join(prefix,'bin/little-town');
 try{
  let result=npm(['install','--global','--prefix',prefix,resolve(`dist/little-town-local-${version}.tgz`)]);assert.equal(result.status,0,result.stderr);assert.ok(existsSync(cli));
  result=run(cli,['setup','--no-open','--no-autostart']);assert.equal(result.status,0,result.stderr);const setup=JSON.parse(result.stdout.trim());assert.equal(setup.url,`http://127.0.0.1:${port}/`);assert.equal(setup.autostart,false);assert.equal(setup.integration.reviewRequired,true);
  const installed=join(data,'application');assert.ok(existsSync(join(installed,'runtime/node')));assert.ok(existsSync(join(data,'integration.json')));
  const base=setup.url.replace(/\/$/,''),session=await (await fetch(base+'/api/session',{headers:{Connection:'close'}})).json(),world=createCompanionWorld(1200008016);
  const imported=await fetch(base+'/api/import',{method:'POST',headers:{Connection:'close',Authorization:'Bearer '+session.token,'Content-Type':'application/json'},body:JSON.stringify({world})});assert.equal(imported.status,200);
  const before=(await imported.json()).snapshot,connection=JSON.parse(readFileSync(join(data,'connection.json'),'utf8'));
  result=run(cli,['open','--no-open']);assert.equal(result.status,0,result.stderr);assert.equal(JSON.parse(readFileSync(join(data,'connection.json'),'utf8')).pid,connection.pid,'opening a bookmark/CLI reuses the active runtime');
  result=run(cli,['setup','--no-open',...(testAutostart?[]:['--no-autostart'])]);assert.equal(result.status,0,result.stderr);assert.equal(JSON.parse(result.stdout.trim()).autostart,testAutostart,testAutostart?'the opt-in user-level launchd service starts successfully':'reinstall stays isolated from user login services');
  if(!testAutostart)assert.equal(existsSync(env.TOWN_LAUNCH_AGENTS_DIR),false,'manual setup creates no launch-agent files');
  result=run(cli,['stop']);assert.equal(result.status,0,result.stderr);assert.ok(existsSync(join(data,'town.sqlite')));
  result=npm(['uninstall','--global','--prefix',prefix,'little-town-local']);assert.equal(result.status,0,result.stderr);assert.ok(!existsSync(cli));
  result=run(join(installed,'runtime/node'),[join(installed,'runtime/cli.mjs'),'open','--no-open']);assert.equal(result.status,0,result.stderr);
  let state=await (await fetch(base+'/api/state',{headers:{Connection:'close',Authorization:'Bearer '+session.token}})).json();assert.deepEqual(state.snapshot.world,before.world);assert.deepEqual(state.snapshot.tasks,before.tasks);
  for(const path of ['/api/debug/grow','/api/debug/task','/api/hook'])assert.equal((await fetch(base+path,{method:'POST',headers:{Connection:'close',Authorization:'Bearer '+session.token,'Content-Type':'application/json'},body:'{}'})).status,404);
  for(const path of ['/character','/original-3d.html','/?product=character','/?style=original']){
   const response=await fetch(base+path,{redirect:'manual',headers:{Connection:'close'}});assert.equal(response.status,302);assert.equal(response.headers.get('location'),'/');
  }
  for(const path of ['/character-demo/person-0.webp','/models/animals/dog.glb'])assert.equal((await fetch(base+path,{headers:{Connection:'close'}})).status,404);
  result=run(join(installed,'runtime/node'),[join(installed,'runtime/cli.mjs'),'uninstall']);assert.equal(result.status,0,result.stderr);assert.ok(existsSync(join(data,'town.sqlite')));assert.ok(!existsSync(join(data,'integration.json')));
 }finally{
  const node=join(data,'application/runtime/node'),entry=join(data,'application/runtime/cli.mjs');if(existsSync(node))run(node,[entry,'stop']);rmSync(directory,{recursive:true,force:true});
 }
});
