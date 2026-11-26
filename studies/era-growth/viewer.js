import {connectSceneMenu} from '../creek-hamlet/source/scene-menu.js';
import {shoreNames} from './plain-survey.js';
import {settlementScene} from './scene.js';
import {constructionLots} from './construction.js';
import {towns} from './eras.js';
import {groupNames} from './budgets.js';
import {connectSceneControls} from '../creek-hamlet/source/scene-controls.js';
import '../creek-hamlet/source/clear-preview-seeds.js';

const $=id=>document.getElementById(id),query=new URL(location.href).searchParams;
const ownSeed=crypto.getRandomValues(new Uint32Array(1))[0];
const previews=new Map();
const era=towns[Object.hasOwn(towns,query.get('era'))?query.get('era'):'ancient'],byId=era.assets;
const developer=import.meta.env.DEV&&query.get('develop')==='1';
let explicit=false,land='',viewKey='',streetChoices=[];
const streets=[['market','市集'],['garden-riverside','河畔花园'],['garden-cloister','修院药草园'],['skyline','石桥与天际线'],['01-town-hall','市政广场'],['02-gatehouse','城门'],['item-128','商队货栈'],['item-087','河港码头']];
let town,seed,step=0,request=0,busy=false;

function inspect(e){
  $('inspector').hidden=!e;
  if(!e)return;
  $('kind').textContent=groupNames[e.group];
  $('item').textContent=byId.get(e.asset).name;
  $('where').textContent=e.activity??(e.id===town.plan.order[0]?'随先行居民抵达':'第 '+town.plan.order.indexOf(e.id)+' 次建设');
}
let scene,retry;
let syncMenu=()=>{};
$('retry').onclick=()=>{if(retry)retry().catch(failed);};
function failed(error){$('retry').hidden=false;$('loading').hidden=false;$('loading').textContent='载入失败 · '+error.message;console.error(error);}
async function display(at){
  const generation=++request;retry=()=>display(at);$('retry').hidden=true;
  const capacity=town.plan.order.length,maximum=capacity-1;
  const next=Math.max(0,Math.min(maximum,Math.round(at)));
  busy=true;syncMenu();$('loading').hidden=false;$('loading').textContent='正在载入'+era.name+'…';
  try{
    await scene.show(town.plan,next);
    if(generation!==request)return;
    step=next;
    const visible=constructionLots(town.plan).slice(0,step+1),assets=new Set(visible.map(e=>e.asset));
    streetChoices=streets.filter(([key])=>key==='market'?visible.some(e=>e.group==='trade'):key==='skyline'?assets.has('01-town-hall'):assets.has(key));
    $('loading').hidden=true;
    const url=new URL(location.href);if(explicit)url.searchParams.set('seed',String(seed));else url.searchParams.delete('seed');if(query.has('step')&&explicit)url.searchParams.set('step',String(step));else url.searchParams.delete('step');history.replaceState(null,'',url);
    parent.postMessage({type:'era-location',townName:era.id==='medieval'?town.plan.layout:era.name,seed:explicit?seed:null,step:url.searchParams.get('step')},location.origin);
    return true;
  }catch(e){if(generation===request)failed(e);}
  finally{if(generation===request){busy=false;syncMenu();}}
}
async function changeSeed(choice,at){
  ++request;retry=()=>changeSeed(choice,at);$('retry').hidden=true;busy=true;viewKey='';
  const nextSeed=choice==='own'?ownSeed:Number(choice);
  if(!previews.has(nextSeed))previews.set(nextSeed,{plan:era.generate(nextSeed),step:0});
  const state=previews.get(nextSeed);
  seed=nextSeed;town=state;
  const {water,ridge}=state.plan.terrain.plain;
  land=[shoreNames[water],ridge?'镇外有山':'开阔原野',state.plan.layout].join(' · ');
  const initial=at==='full'?town.plan.order.length-1:at??town.step;
  if(await display(initial)){
    viewKey=scene.state().atFar?'overview':'camp';
    const camera=query.get('camera');if(camera&&streetChoices.some(([key])=>key===camera)){scene.streetView(camera);viewKey=camera;syncMenu();}
  }
}
async function advance(){
  if(!developer||busy||!town)return;busy=true;syncMenu();
  try{
    if(step<town.step){await display(step+1);return;}
    if(step>town.step){await display(town.step);return;}
    town.step=Math.min(town.step+1,town.plan.order.length-1);
    if(await display(town.step))scene.select(constructionLots(town.plan)[town.step],true);
  }catch(e){failed(e);busy=false;}
}
$('close').onclick=()=>scene.select(null);
async function start(){
  scene=settlementScene($('valley'),inspect,era);
  const sync=connectSceneControls(()=>scene.state(),scene);
  $('valley').addEventListener('scene-controls',sync);
  const raw=query.get('seed');
  explicit=raw!==null&&/^\d{1,10}$/.test(raw)&&Number(raw)<=0xffffffff;
  const at=query.get('step');
  await changeSeed(explicit?raw:'own',at==='full'?'full':at!==null&&/^\d+$/.test(at)?Number(at):undefined);
  syncMenu=connectSceneMenu(()=>({
    views:[['overview','全镇'],['camp',era.opening],...streetChoices],view:viewKey,
    actions:[['locate','定位本步元素']],
    build:{seed,step,max:town.plan.order.length-1,progress:town.step,develop:developer,busy,land,nextLabel:step<town.step?'查看下一步':step>town.step?'回到建设进度':'建设下一项',
      event:step?byId.get(constructionLots(town.plan)[step].asset).name:'一人一犬'}
  }),async(action,value)=>{
    if(action==='hour'){scene.jump(value);return;}
    if(busy)return;
    if(action==='view'){viewKey=value;if(value==='overview')scene.overview();else if(value==='camp')scene.opening();else scene.streetView(value);}
    if(action==='seed'||action==='changeSeed'){
      explicit=true;
      const n=action==='seed'?Number(value):crypto.getRandomValues(new Uint32Array(1))[0];
      await changeSeed(String(n));
    }
    if(action==='step'||action==='stage'){if(await display(Number(value))&&action==='stage'){scene.comparison();viewKey='overview';}}
    if(action==='master'){if(await display(town.plan.order.length-1)){scene.comparison();viewKey='overview';}}
    if(action==='resume'){if(await display(town.step)&&town.step===0){scene.opening();viewKey='camp';}}
    if(action==='next')await advance();
    if(action==='locate')scene.select(constructionLots(town.plan)[step],true);
  });
}
if(Object.hasOwn(towns,query.get('era')??'ancient'))start().catch(failed);
