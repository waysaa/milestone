import {inspectObject,clearObject} from '../creek-hamlet/source/object-detail.js';
import {connectSceneMenu,sceneVisit} from '../creek-hamlet/source/scene-menu.js';
import {settlementStops} from '../creek-hamlet/source/growth-stops.js';
import {ancientTradition} from './ancient-catalog.js';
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
const seeds=era.id==='medieval'?[[137,'河口海港'],[894,'沿河商镇'],[2,'河桥市镇'],[2701,'湖畔商镇']]:
  [[0,'河畔谷作村'],[894,'滨海木作村'],[2701,'湖畔苇编村']];
const developer=import.meta.env.DEV&&query.get('develop')==='1';
let explicit=false,land='',viewKey='',streetChoices=[],milestones=[];
const streets=[['homes','住宅街'],['transport','水陆运输'],['market','市集'],['garden-riverside','河畔花园'],['garden-cloister','修院药草园'],['skyline','石桥与天际线'],['01-town-hall','市政广场'],['02-gatehouse','城门'],['item-128','商队货栈'],['item-087','河港码头']];
let town,seed,step=0,request=0,busy=false,rendered=false;

const districts={hall:'集会场',granary:'谷仓区',terrace:'台地',homes:'居住区',villas:'宅院',quay:'溪岸',market:'集市',kilns:'窑场',fields:'田园'};
function inspect(e,object,options){
  if(!e){clearObject();return;}
  const asset=byId.get(e.asset),index=town.plan.order.indexOf(e.id);
  const district=districts[e.district]??(/[^a-z-]/i.test(e.district??'')?e.district:'');
  inspectObject({name:asset.name,seed,step:index>=0?index:null,area:district,
    voice:e.group==='transport'?(e.site==='water'?'vessel':'vehicle'):e.group,kind:groupNames[e.group],readActivity:e.readActivity,note:e.activity??(index===0?'随先行居民抵达':'')},object,options);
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
    step=next;rendered=true;
    const visible=constructionLots(town.plan).slice(0,step+1),assets=new Set(visible.map(e=>e.asset));
    const visibleGroups=new Set(visible.map(e=>e.group));
    const streetGroups={market:'trade',homes:'home',transport:'transport'};
    streetChoices=streets.filter(([key])=>streetGroups[key]?visibleGroups.has(streetGroups[key]):assets.has(key==='skyline'?'01-town-hall':key));
    if(visible.some(e=>e.group==='transport'&&e.site==='water'))streetChoices.push(['river-traffic','河上舟运']);
    if(era.id==='medieval')for(const key of ['item-113','item-028','item-020','item-111']){
      if(assets.has(key)&&!streetChoices.some(([id])=>id===key))streetChoices.push([key,byId.get(key).name]);
    }
    if(visible.some(e=>e.harborYard))streetChoices.push(['harbor-works',town.plan.harborWorks.name]);
    if(viewKey&&!['camp','overview'].includes(viewKey)&&!streetChoices.some(([key])=>key===viewKey)){
      viewKey=step?'overview':'camp';if(step)scene.overview();else scene.opening();
    }
    $('loading').hidden=true;
    const url=new URL(location.href);if(explicit)url.searchParams.set('seed',String(seed));else url.searchParams.delete('seed');if(query.has('step')&&explicit)url.searchParams.set('step',String(step));else url.searchParams.delete('step');history.replaceState(null,'',url);
    const townName=era.id==='medieval'?town.plan.layout:era.name;
    $('valley').setAttribute('aria-label','可旋转的三维'+townName);
    parent.postMessage({type:'era-location',townName,seed:explicit?seed:null,step:url.searchParams.get('step')},location.origin);
    return true;
  }catch(e){if(generation===request){rendered=false;failed(e);}}
  finally{if(generation===request){busy=false;syncMenu();}}
}
async function changeSeed(choice,at){
  scene?.sites.state(null);
  ++request;retry=()=>changeSeed(choice,at);$('retry').hidden=true;busy=true;viewKey='';
  const nextSeed=choice==='own'?ownSeed:Number(choice);
  const visit=sceneVisit(nextSeed);
  if(!previews.has(nextSeed))previews.set(nextSeed,{plan:era.generate(nextSeed,Number(query.get('planVersion'))||(era.id==='ancient'?3:5)),step:visit?.progress??0});
  const state=previews.get(nextSeed);
  seed=nextSeed;town=state;milestones=settlementStops(constructionLots(town.plan),byId);
  const {water,ridge}=state.plan.terrain.plain;
  const place=era.id==='ancient'?ancientTradition(seed).name:state.plan.layout;
  land=[place,shoreNames[water],ridge?'镇外有山':'开阔原野',era.id==='ancient'?state.plan.layout:null].filter(Boolean).join(' · ');
  const initial=at==='full'?town.plan.order.length-1:at??town.step;
  if(await display(initial)){
    viewKey=scene.state().atFar?'overview':'camp';
    const camera=query.get('camera')??visit?.view;
    if(camera==='overview'){scene.overview();viewKey=camera;}
    if(camera==='camp'){scene.opening();viewKey=camera;}
    if(camera&&streetChoices.some(([key])=>key===camera)){scene.streetView(camera);viewKey=camera;syncMenu();}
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
async function start(){
  scene=settlementScene($('valley'),inspect,era);
  const sync=connectSceneControls(()=>scene.state(),{...scene,zoom(inward){
    scene.zoom(inward);
    if(scene.state().atFar&&viewKey!=='overview'){viewKey='overview';syncMenu();}
  }});
  $('valley').addEventListener('scene-controls',sync);
  const raw=query.get('seed');
  explicit=raw!==null&&/^\d{1,10}$/.test(raw)&&Number(raw)<=0xffffffff;
  const at=query.get('step');
  const visit=sceneVisit(raw);
  await changeSeed(explicit?raw:visit?.seed??'own',at==='full'?'full':at!==null&&/^\d+$/.test(at)?Number(at):visit?.step);
  syncMenu=connectSceneMenu(()=>({
    views:rendered?[['overview',era.overview],['camp',era.opening],...streetChoices]:[],view:viewKey,
    build:{seed,seeds,step,settledStep:scene.sites.visualStep(step),milestones,max:town.plan.order.length-1,progress:town.step,develop:developer,busy:busy||!rendered,land,nextLabel:step<town.step?'查看下一步':step>town.step?'回到建设进度':'建设下一项',
      event:step?byId.get(constructionLots(town.plan)[step].asset).name:'一人一犬'}
  }),async(action,value)=>{
    if(action==='workState'){
      if(Number(value?.seed)!==seed)return;
      scene.sites.state(value);
      if(value.live){
        const target=Math.min(town.plan.order.length-1,Math.max(0,value.progress));
        town.step=target;
        if(step!==target||busy)await display(target);
      }
      return;
    }
    if(action==='workLocate'){
      if(!busy&&scene.sites.live&&Number(value?.seed)===seed)scene.locateWork(value.step,value.inspect);
      return;
    }
    if(busy)return;
    if(action==='finale'){
      if(value)scene.sites.settle();
      const lot=constructionLots(town.plan)[step];
      scene.streetView(({home:'homes',transport:'transport'})[lot.group]??lot.asset,lot);return;
    }
    if(action==='view'){viewKey=value;if(value==='overview')scene.overview();else if(value==='camp')scene.opening();else scene.streetView(value);}
    if(typeof __TOWN_PRODUCTION__ !== 'undefined')return;
    if(action==='seed'||action==='changeSeed'){
      explicit=true;
      const n=action==='seed'?Number(value):crypto.getRandomValues(new Uint32Array(1))[0];
      if(n===seed)return;
      const previousView=viewKey;
      const at=step===town.step?undefined:step===town.plan.order.length-1?'full':step;
      await changeSeed(String(n),at);
      if(streetChoices.some(([key])=>key===previousView)){scene.streetView(previousView);viewKey=previousView;}
      else if(previousView==='camp'){scene.opening();viewKey='camp';}
      else if(previousView==='overview'||at!=null){scene.comparison();viewKey='overview';}
    }
    if(action==='step'||action==='stage'){if(await display(Number(value))&&action==='stage'){scene.comparison();viewKey='overview';}}
    if(action==='milestone'&&await display(Number(value))){
      const lot=constructionLots(town.plan)[step];
      if(step===0){scene.opening();scene.select(lot);viewKey='camp';}
      else{
        const view={home:'homes',transport:'transport'}[lot.group]??lot.asset;
        scene.streetView(view,lot);scene.select(lot);viewKey='';
      }
    }
    if(action==='master'){if(await display(town.plan.order.length-1)){scene.comparison();viewKey='overview';}}
    if(action==='resume'){if(await display(town.step)&&town.step===0){scene.opening();viewKey='camp';}}
    if(action==='next')await advance();
  },scene.clockState);
  scene.sites.onFinish=syncMenu;
}
if(Object.hasOwn(towns,query.get('era')??'ancient'))start().catch(failed);
