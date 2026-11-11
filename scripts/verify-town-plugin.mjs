import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {CodexReader} from '../runtime/server.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),fallback='/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex';
const reader=new CodexReader(process.env.TOWN_CODEX_BIN||(existsSync(fallback)?fallback:'codex'));
try{
 await reader.connect();
 const {plugin}=await reader.request('plugin/read',{pluginName:'little-town',marketplacePath:resolve(root,'dist/town-npm/package/.agents/plugins/marketplace.json')});
 assert.deepEqual(plugin.hooks.map(h=>h.eventName).sort(),['preToolUse','postToolUse','permissionRequest','sessionStart','sessionEnd','userPromptSubmit','stop','interrupt'].sort());
 assert.equal(plugin.skills.length,2);assert.ok(plugin.skills.some(s=>s.name.endsWith(':open-town')));const setup=plugin.onboardingSkill??plugin.skills.find(s=>s.name.endsWith(':setup-town'));assert.ok(setup,'an explicit first-run setup entry must be discoverable');assert.equal(plugin.summary.interface.displayName,'小镇');
 if(process.argv.includes('--installed')){
  const result=await reader.request('hooks/list',{cwds:[root,'/tmp']});for(const entry of result.data)assert.equal(entry.hooks.filter(h=>h.pluginId==='little-town@little-town-local').length,8,'all eight hooks must load inside and outside the project');
  const hooks=result.data[0].hooks.filter(h=>h.pluginId==='little-town@little-town-local');console.log(JSON.stringify({installed:true,global:true,hooks:hooks.map(h=>({event:h.eventName,trust:h.trustStatus,enabled:h.enabled})),skills:plugin.skills.map(s=>s.name)}));
 }else console.log('Codex 已识别设置入口、两个 Skill 和八个任务 Hook。');
}finally{reader.close();}
