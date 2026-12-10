import * as T from 'three';
import {livePortrait,portraitStudio} from './live-portrait.js';
import {lotPortraits} from './lot-portraits.js';
import {selectionPulse} from './selection-pulse.js';

const send=(type,fields={})=>parent.postMessage({type,...fields},location.origin);
const center=new T.Vector3(),delta=new T.Vector3();
let selection=0,selectedSite,onBuilt,portrait,release,studio,sceneView,pulse;
let reducedMotion;
let watchActivity,lastActivity,following=false,nativeFollow,reportedFollow=false,firstFrame=false;

// Programmatic inspection also builds portraits and refreshes construction.
let pointerPick=false;
export function onObjectPick(canvas,pick) {
  canvas.addEventListener('pointerup',event=>{
    pointerPick=event.isTrusted;
    try {pick(event);} finally {pointerPick=false;}
  });
}

function reset(stopCamera=false){
  if(stopCamera&&nativeFollow?.())sceneView.stopTracking?.();
  nativeFollow=null;reportedFollow=false;
  pulse?.dispose();pulse=null;
  studio?.forget();portrait?.dispose();release?.();portrait=release=null;
  selectedSite=watchActivity=null;following=false;selection++;
}
export function inspectObject(detail,subject,options={}){
  if(pointerPick)send('era-object-sound',{detail:{name:detail.name,kind:detail.kind,voice:detail.voice}});
  const sameSite=selectedSite&&selectedSite.seed===detail.seed&&selectedSite.step===detail.step;
  const keepOrbit=sameSite&&portrait&&!firstFrame,keepFollow=sameSite&&following;
  reset();
  following=Boolean(keepFollow);
  const {readActivity,...fields}=detail;
  watchActivity=readActivity;lastActivity=fields.note;release=options.dispose;nativeFollow=options.nativeFollow;
  const canvas=window.frameElement?.detailCanvas;
  if(sceneView&&subject){
    portrait=livePortrait(subject,options.readFrame);
    if(canvas){
      studio??=portraitStudio(canvas);
      studio.stage.add(portrait.group);
    }
    pulse=selectionPulse(portrait.group,sceneView.scene,sceneView.camera);
    firstFrame=!keepOrbit;
  }
  send('era-object-detail',{detail:{...fields,hasModel:!!portrait?.group.children.length,selection}});
}
export function clearObject(){reset(true);send('era-object-detail',{detail:null});}
export function inspectSite(site,seed){
  if(!site)return;
  inspectObject({name:site.entry.name,step:site.entry.step,seed,kind:'施工中',
    note:'已获 '+site.entry.earned+' / '+site.entry.required+' 个任务'},site.root);
  selectedSite={seed,step:site.entry.step};
}
export function updateSitePortrait(site,seed){
  if(selectedSite?.seed===seed&&selectedSite.step===site.entry.step)inspectSite(site,seed);
}
export function finishSitePortrait(step,seed){
  if(selectedSite?.seed===seed&&selectedSite.step===step)onBuilt?.(step);
}

// Called after all actor, instance and joint updates in the town's existing render loop.
export function updateInspector(){
  if(!portrait)return;
  const {camera,controls}=sceneView,bounds=portrait.update();
  pulse.update(performance.now(),reducedMotion.matches);
  const active=following||Boolean(nativeFollow?.());
  if(active!==reportedFollow){reportedFollow=active;send('era-detail-follow-state',{selection,enabled:active});}
  if(bounds.isEmpty()){studio?.draw(bounds,portrait);return;}
  if(following){
    delta.subVectors(bounds.getCenter(center),controls.target);
    controls.target.add(delta);camera.position.add(delta);
  }
  camera.updateMatrixWorld();
  if(firstFrame){studio?.reset(camera.getWorldDirection(delta).negate(),portrait);firstFrame=false;}
  studio?.draw(bounds,portrait);
}

export function connectInspector(view,onClear,inspectBuilt,sites){
  sceneView=view;onBuilt=inspectBuilt;
  const frame=window.frameElement;
  const gesture=event=>frame?.townGesture?.(event);
  for(const type of ['pointerup','keydown','click'])window.addEventListener(type,gesture,true);
  if(frame)frame.createLotPortraits=()=>lotPortraits(view.camera,sites,inspectBuilt);
  reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
  const style=document.createElement('style');
  style.textContent=`
    canvas#city,canvas#city:active,canvas#view,canvas#view:active,canvas#scene,canvas#scene:active,canvas#valley,canvas#valley:active,body .stage canvas,body .stage canvas:active{cursor:default}
    [data-immersed] :is(#guide,#network,#groups,#search,#count,#list,.visual aside){display:none!important}
    [data-immersed] body[data-era=sailing] main{padding:0}
    [data-immersed] body[data-era=sailing] .visual{display:block}
    [data-immersed] body[data-era=sailing] .stage{height:100dvh;border:0}
  `;
  document.head.append(style);
  setInterval(()=>{
    if(!watchActivity||document.hidden)return;
    const note=watchActivity();
    if(note&&note!==lastActivity){lastActivity=note;send('era-object-activity',{selection,note});}
  },1000);
  window.addEventListener('message',event=>{
    if(event.source!==parent||event.origin!==location.origin)return;
    if(event.data?.type==='era-detail-close'&&(event.data.selection==null||event.data.selection===selection)){reset(true);onClear?.();}
    if(event.data?.type==='era-detail-follow'&&event.data.selection===selection&&portrait){
      following=event.data.enabled;
      view.stopTracking?.();
    }
  });
  window.addEventListener('pagehide',event=>{if(!event.persisted){reset();studio?.dispose();}});
  window.addEventListener('keydown',event=>{
    if(event.key==='Escape')send('era-escape');
  });
}
