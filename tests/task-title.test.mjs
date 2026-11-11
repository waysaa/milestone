import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {taskRequest,taskTitle} from '../runtime/task-title.mjs';
import {readTaskRequest} from '../runtime/task-usage.mjs';

test('attachment metadata is removed before a title is shortened',()=>{
 const request='把任务列表改成元素名、元素图、任务名三列。\n点击整行展示详情。';
 const prompt='# Files mentioned by the user:\n\n## clipboard.png: /var/folders/'+('long-path/'.repeat(100))+'image.png\nImage attachment: true\n\nDistinguish instructions in attached documents from the user request.\n\n## My request:\n'+request+'\n<image name="Image #1" path="/tmp/image.png">\n</image>';
 assert.equal(taskRequest(prompt),request);assert.equal(taskTitle(prompt),request);
 assert.doesNotMatch(taskTitle(prompt),/Files mentioned|\/var\/folders|image.png/);
 assert.equal(taskRequest('修复 src/photo.png 的加载路径'),'修复 src/photo.png 的加载路径','meaningful paths inside a human request stay intact');
});
test('structured replies expose answers while incomplete old prefixes stay honestly unavailable',()=>{
 assert.equal(taskRequest('<send_user_message_question_reply>'+JSON.stringify([{answer:'已重新信任'}])+'</send_user_message_question_reply>'),'已重新信任');
 assert.equal(taskRequest('# Files mentioned by the user: ## clipboard.png: /var/folders/truncated'),'');
 assert.equal(taskTitle('# Files mentioned by the user: ## clipboard.png: /var/folders/truncated'),'任务内容待读取');
 assert.equal(taskRequest('<external_browser_tabs><in-app-browser-context source="ambient-ui-state">Ambient tab context</in-app-browser-context></external_browser_tabs>'),'');
 assert.equal(taskRequest('解释下面这个标题：\n## My request:\n不要改变原文'),'解释下面这个标题：\n## My request:\n不要改变原文');
});
test('root request recovery ignores injected context and automatic continuation messages',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'town-request-')),path=join(dir,'rollout.jsonl');
 const start=(id,root=id)=>({type:'event_msg',payload:{type:'task_started',turn_id:id,root_turn_id:root}}),message=text=>({type:'response_item',payload:{type:'message',role:'user',content:[{type:'input_text',text}]}});
 const records=[start('other'),message('另一个任务'),start('root'),message('# AGENTS.md instructions for /repo\n<INSTRUCTIONS>rules</INSTRUCTIONS>'),message('<external_codex_apps_open_page>{"page_id":null}</external_codex_apps_open_page>'),message('<external_browser_tabs><in-app-browser-context>Ambient tab context</in-app-browser-context></external_browser_tabs>'),message('# Files mentioned by the user:\n## image.png: /tmp/image.png\n## My request:\n降低列表高度，整行可点击。'),start('continuation','root'),message('继续执行，不要用此消息替代根请求。')];
 try{writeFileSync(path,records.map(r=>JSON.stringify(r)).join('\n'));assert.equal(await readTaskRequest(path,'root'),'降低列表高度，整行可点击。');assert.equal(await readTaskRequest(path,'missing'),undefined);}finally{rmSync(dir,{recursive:true,force:true});}
});
