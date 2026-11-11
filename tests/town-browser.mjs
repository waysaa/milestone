import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdtempSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createTownService} from '../runtime/server.mjs';
import {createLivingWorld} from '../src/livingWorld.ts';
import {LIVING_SEED_BASE} from '../src/terrain.ts';
const require=createRequire(process.env.TOWN_BROWSER_MODULES+'/package.json');
const {chromium}=require('playwright');
const completedFixtures=new Set();
const dir=mkdtempSync(join(tmpdir(),'little-town-browser-')),service=createTownService({dataDir:dir,port:41832,verify:async(session,task)=>completedFixtures.has(session+':'+task)?'completed':'inProgress'});await service.start();
// Test-only native-provider fixture. Official HTTP APIs cannot simulate tasks.
const fixtureTask=async input=>{const done=input.status==='completed';if(done)completedFixtures.add(input.sessionId+':'+input.taskId);service.receive({id:input.taskId+':'+input.status,kind:done?'stop':'event',event:{version:1,source:'codex',sessionId:input.sessionId,taskId:input.taskId,status:done?'unknown':input.status,at:Date.now(),title:input.title}});await service.drain();};
const api=async(path,input)=>{const r=await fetch('http://127.0.0.1:41832'+path,{method:input?'POST':'GET',headers:{Authorization:`Bearer ${service.token}`,'Content-Type':'application/json'},body:input?JSON.stringify(input):undefined});assert.ok(r.ok,await r.clone().text());return r.json();};
let browser;
try{
 await api('/api/import',{world:createLivingWorld(LIVING_SEED_BASE+8016)});
 browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
 const context=await browser.newContext({viewport:{width:1440,height:900}}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:5173/?sample=main-village&style=pixel&town_port=41832&qa=1');
 await page.getByLabel('当前时代').waitFor({timeout:60000});await page.locator('.town-empty').waitFor();
 await page.locator('.scene-loading').waitFor({state:'hidden',timeout:60000});await page.waitForTimeout(1000);await page.screenshot({path:join(dir,'empty.png')});
 const before=service.snapshot.world.elements.filter(e=>e.kind==='person').map(e=>({id:e.id,homeId:e.homeId,variant:e.variant}));
 await fixtureTask({sessionId:'a',taskId:'request-a-1',status:'started',title:'整理关于原始聚落的研究笔记'});await fixtureTask({sessionId:'b',taskId:'request-b-1',status:'started',title:'实现项目中的新功能与验证'});
 await page.waitForFunction(()=>document.querySelectorAll('.town-task-card').length===2);assert.equal(await page.getByRole('progressbar').count(),3);
 await page.screenshot({path:join(dir,'tasks.png')});
 const goal=service.snapshot.sessions.find(s=>s.sessionId==='a').goal;
 await fixtureTask({sessionId:'a',taskId:'request-a-1',status:'completed'});await page.waitForFunction(()=>document.querySelector('.town-notice'));
 assert.ok(service.snapshot.world.elements.some(e=>e.id===goal.element.id));
 assert.deepEqual(service.snapshot.world.elements.filter(e=>e.kind==='person').slice(0,before.length).map(e=>({id:e.id,homeId:e.homeId,variant:e.variant})),before);
 await page.locator('.town-task-card.is-completing').waitFor();assert.equal(await page.locator('.town-task-spinner').count(),1);await page.locator('.town-completed .town-task-card').waitFor();assert.equal(await page.getByRole('searchbox').count(),0);
 await page.getByLabel('查看已生成元素：'+goal.label).waitFor();await page.getByLabel('查看已生成元素：'+goal.label).click();
 await page.getByRole('dialog',{name:'场景信息'}).waitFor();assert.equal(await page.getByRole('button',{name:'定位元素',exact:true}).count(),0);assert.match(await page.locator('.town-inspector-records').innerText(),/整理关于原始聚落/);
 const historyMarker=page.locator('.spawn-tag[data-marker-kind="history"]');await historyMarker.waitFor();assert.equal(await historyMarker.getAttribute('data-element-id'),goal.element.id);
 await page.getByLabel('关闭场景信息').click();assert.equal(await historyMarker.count(),0);
 await page.locator('.town-completed>.town-task-section-heading').click();assert.equal(await page.locator('.town-completed .town-task-card').first().isVisible(),false);await page.locator('.town-completed>.town-task-section-heading').click();assert.equal(await page.locator('.town-completed .town-task-card').first().isVisible(),true);
 await page.locator('.town-active-card[data-session="b"] .town-active-task-row').click();await page.getByRole('dialog',{name:'建设目标'}).waitFor();await page.getByLabel('关闭场景信息').click();
 await page.getByRole('button',{name:'设置',exact:true}).first().click();await page.getByLabel('小镇设置').waitFor();
 assert.equal(await page.getByRole('button',{name:/随机生成|完成 \+1|让原野生长|调试/}).count(),0);
 await page.getByLabel('关闭设置').click();await page.setViewportSize({width:1280,height:800});await page.locator('.scene-loading').waitFor({state:'hidden',timeout:60000});await page.waitForTimeout(1000);await page.screenshot({path:join(dir,'desktop-1280.png')});
 await page.reload();await page.getByLabel('当前时代').waitFor();await page.waitForFunction(()=>document.querySelectorAll('.town-task-card').length===2);
 assert.ok(service.snapshot.world.elements.some(e=>e.id===goal.element.id));assert.equal(await page.getByLabel('地图缩放').getByRole('button').count(),2);
 assert.equal(await page.locator('.sample-grow,.sample-ledger,.sample-flowlog').count(),0);
 const immersionBefore=await page.locator('.village-runtime').evaluate(node=>({id:node.dataset.runtimeId,time:Number(node.dataset.simTime),growth:node.dataset.growth}));
 const tools=await page.locator('.town-view-tools').evaluate(node=>{const a=node.querySelector('.town-immersion-toggle').getBoundingClientRect(),b=node.querySelector('.town-zoom').getBoundingClientRect();return a.right<b.left;});assert.ok(tools,'immersion sits immediately left of zoom');
 await page.getByRole('button',{name:'进入沉浸模式',exact:true}).click();
 assert.ok(await page.locator('.town-shell').evaluate(node=>node.classList.contains('is-immersive')));
 assert.equal(await page.getByLabel('任务与建设').isVisible(),false);assert.equal(await page.getByLabel('地图缩放').isVisible(),false);
 assert.equal(await page.getByRole('button',{name:'进入沉浸模式',exact:true}).isVisible(),false);
 await page.waitForFunction(start=>Number(document.querySelector('.village-runtime').dataset.simTime)>start,immersionBefore.time);
 const immersionAfter=await page.locator('.village-runtime').evaluate(node=>({id:node.dataset.runtimeId,growth:node.dataset.growth}));assert.equal(immersionAfter.id,immersionBefore.id);assert.equal(immersionAfter.growth,immersionBefore.growth);
 await page.keyboard.press('Escape');assert.equal(await page.getByLabel('任务与建设').isVisible(),true);assert.equal(await page.getByRole('button',{name:'进入沉浸模式',exact:true}).isVisible(),true);

 const runtimeId=await page.locator('.village-runtime').getAttribute('data-runtime-id');
 assert.equal(await page.locator('.product-tabs').count(),0);
 await page.getByRole('button',{name:'设置',exact:true}).first().click();await page.getByRole('button',{name:'暂停生活',exact:true}).click();await page.getByLabel('关闭设置').click();
 const candidates=await page.evaluate(async()=>{const node=document.querySelector('.village-runtime'),r=node.__villageRuntime,{screenPoint,fitPixelCamera}=await import('/src/pixelRenderer.ts');const base=fitPixelCamera(r.world,innerWidth,innerHeight,false,r.world.settlements[0].id,null),camera={...base,x:r.view?.x??base.x,y:r.view?.y??base.y,scale:base.scale*(r.view?.zoom??1)};return r.world.elements.filter(e=>e.kind==='shelter'||e.kind==='person').map(e=>{const actor=e.kind==='person'?r.simulation.actors.get(e.id):undefined;return {id:e.id,kind:e.kind,name:e.displayName,inside:actor?.inside,...screenPoint(actor??e,camera,r.world.seed),offset:e.kind==='person'?10:24};}).filter(p=>!p.inside&&p.x>320&&p.x<innerWidth-340&&p.y>160&&p.y<innerHeight-100);});
 for(const kind of ['shelter','person']){let selected=false;for(const candidate of candidates.filter(c=>c.kind===kind)){
  await page.mouse.click(candidate.x,candidate.y-candidate.offset);await page.waitForTimeout(100);const panel=page.locator('.town-inspector');
  if(await panel.count()){const id=await panel.getAttribute('data-element-id');if(id===candidate.id){if(kind==='person')assert.equal(await panel.locator('h2').innerText(),candidate.name);else assert.match(await panel.locator('.town-inspector-heading p').innerText(),/获得于/);selected=true;}await page.getByLabel('关闭场景信息').click();}if(selected)break;
 }assert.ok(selected,'clicking a real '+kind+' displays its saved identity or acquisition time');}
 assert.deepEqual(errors,[]);writeFileSync(join(dir,'results.json'),JSON.stringify({passed:true,browser:browser.version(),checks:['empty-state','two-independent-goals','request-list','completion-fill-and-check','running-spinner','automatic-exact-reward','resident-and-home-continuity','goal-inspection','settings-panel','pixel-only-release','1440x900','1280x800','reload','only-two-zoom-controls'],errors},null,2));
 console.log(JSON.stringify({passed:true,artifacts:dir}));
}finally{await browser?.close();await service.close();}
