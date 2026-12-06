// A site is deliberately transient. The task ledger supplies credits and owns completion.
import * as T from 'three';
import {updateSitePortrait,finishSitePortrait} from './object-detail.js';
import {winterPaint,winterSites} from './winter-surface.js';
import {constructionWorker} from './construction-worker.js';

const wood='#95704d',plank='#c39966',iron='#526367',rope='#cbb995',stone='#b2a595',soil='#8a715a';
const box=new T.BoxGeometry(1,1,1), head=new T.SphereGeometry(1,9,7),materials=new Map();
function material(color){
  if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.88}));
  return materials.get(color);
}
function part(group,x,y,z,w,h,d,color,geometry=box){
  const mesh=new T.Mesh(geometry,material(color));
  mesh.position.set(x,y,z);mesh.scale.set(w,h,d);mesh.castShadow=mesh.receiveShadow=true;
  group.add(mesh);return mesh;
}
function beam(group,a,b,width,color){
  const d=new T.Vector3(...b).sub(new T.Vector3(...a));
  const mesh=part(group,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,width,d.length(),width,color);
  mesh.quaternion.setFromUnitVectors(T.Object3D.DEFAULT_UP,d.normalize());return mesh;
}
function joint(group,x,y,z){
  const child=new T.Group();child.position.set(x,y,z);group.add(child);return child;
}
function craft(name,kind){
  const known={home:'building',building:'building',landmark:'building',bridge:'span',dock:'span',vessel:'ship',vehicle:'vehicle',garden:'garden',animal:'pen',goods:'bench',equipment:'bench'};
  if(known[kind])return known[kind];
  if(/桥|码头|栈桥|栈道|泊位|铁路|轨道|跑道/.test(name))return 'span';
  if(/舰|船|舟|筏|艇|客渡/.test(name))return 'ship';
  if(/车辆|汽车|马车|列车|客机|货车|板车|电车|机车/.test(name)||kind==='transport')return 'vehicle';
  if(kind==='animal'||/畜栏|羊圈|鸡舍/.test(name))return 'pen';
  if(kind==='garden'||/农田|麦田|菜圃|苗圃|花圃|果园|花园|绿地|公园/.test(name))return 'garden';
  if(kind==='furniture'||kind==='cargo'||/货物|备货|货箱|煤袋|货批|货捆/.test(name))return 'bench';
  return 'building';
}
const siteRing=new T.RingGeometry(.92,1,36);
const ringPaint=new T.MeshBasicMaterial({color:'#f2ca77',transparent:true,opacity:.84,side:T.DoubleSide,depthWrite:false});
function makeSite(era,entry,position,routeHome){
  const {x,y,z,yaw=0,unit=1}=position;
  const root=new T.Group();root.position.set(x,y,z);root.rotation.y=yaw;
  root.name='construction-'+entry.step;root.userData.constructionStep=entry.step;
  const w=T.MathUtils.clamp(position.width??4*unit,1.8*unit,28*unit);
  const d=T.MathUtils.clamp(position.depth??3*unit,1.6*unit,26*unit);
  const h=T.MathUtils.clamp(position.height??w*.6,1.15*unit,Math.max(w,d)*1.4);
  const job=craft(position.name??entry.name??'',entry.kind??position.kind);
  const frame=era==='industrial'||era==='modern'?iron:wood;
  const floors=[0,1,2].map(()=>joint(root,0,0,0));
  const [survey,skeleton,finish]=floors;
  if(job==='span'||job==='ship'){
    for(const s of [-1,1]){
      part(survey,s*w*.38,.24*unit,0,.16*unit,.50*unit,d,wood);
      for(const t of [-1,0,1])beam(skeleton,[0,.21*unit,t*d*.41],[s*w*.37,.75*unit,t*d*.41],.12*unit,frame);
      part(finish,s*w*.34,.76*unit,0,.16*unit,.14*unit,d*.89,plank);
    }
    // A working float keeps the carpenter grounded alongside the hull.
    const deckW=Math.max(2.5*unit,w*.39),deckD=Math.max(1.9*unit,d*.36);
    for(let i=0;i<6;i++)part(survey,w*.21+deckW*((i+.5)/6-.5),.006*unit,d*.43,deckW*.161,.09*unit,deckD,plank);
    for(const side of [-1,1])part(survey,w*.21,-.09*unit,d*.43+side*deckD*.35,deckW*.97,.15*unit,.17*unit,wood);
    if(job==='span')for(let i=0;i<7;i++)part(finish,0,.53*unit,(i-3)*d*.12,w*.88,.13*unit,d*.105,plank);
  }else{
    if(job==='garden')part(survey,0,.025*unit,0,w*.83,.048*unit,d*.76,soil);
    // Pegs and string mark out the site on the actual landscape. Individual
    // footings leave the turf visible between foundations on rolling ground.
    if(job==='building')for(const sx of [-1,1])for(const sz of [-1,1]){
      part(survey,sx*w*.36,.061*unit,sz*d*.30,.36*unit,.12*unit,.36*unit,stone);
    }
    for(const sx of [-1,1])for(const sz of [-1,1]){
      part(survey,sx*w*.45,.28*unit,sz*d*.45,.105*unit,.53*unit,.105*unit,wood);
    }
    for(const s of [-1,1]){
      part(survey,s*w*.45,.35*unit,0,.027*unit,.035*unit,d*.9,rope);
      part(survey,0,.35*unit,s*d*.45,w*.90,.035*unit,.027*unit,rope);
    }
    if(job==='building'){
      const wide=w*.72,deep=d*.61,tall=h*.74;
      for(const s of [-1,1]){
        for(const t of [-1,1])part(skeleton,s*wide*.5,tall*.5,t*deep*.5,.15*unit,tall,.15*unit,frame);
        part(skeleton,s*wide*.5,tall,0,.14*unit,.13*unit,deep,frame);
        part(skeleton,0,tall,s*deep*.5,wide,.13*unit,.14*unit,frame);
        beam(skeleton,[s*wide*.5,0,-deep*.5],[s*wide*.5,tall,deep*.5],.10*unit,frame);
        if(era==='modern'||era==='industrial'){
          const slab=part(finish,0,tall*(s<0?.53:1),0,wide+.12*unit,.17*unit,deep+.12*unit,stone);
          if(s>0)slab.material=winterPaint(slab.material,'roof');
        }else{
          beam(finish,[s*wide*.53,tall,-deep*.5],[0,h,-deep*.5],.12*unit,wood);
          beam(finish,[s*wide*.53,tall,deep*.5],[0,h,deep*.5],.12*unit,wood);
        }
      }
      part(finish,0,h,0,.14*unit,.13*unit,deep,frame);
      for(let i=0;i<4;i++)part(finish,-wide*.5+(i+.5)*wide/4,tall*.3,-deep*.5,wide*.235,tall*.56,.15*unit,era==='medieval'?stone:plank);
    }else if(job==='garden'){
      for(let i=0;i<4;i++){
        const gx=(i-1.5)*w*.18;
        part(skeleton,gx,.08*unit,0,w*.10,.145*unit,d*.7,'#6f624c');
        for(let j=-1;j<=1;j++)part(finish,gx,.18*unit,j*d*.22,.12*unit,.17*unit,.14*unit,'#748358',head);
      }
    }else if(job==='pen'){
      for(const s of [-1,1]){
        part(skeleton,s*w*.42,.55*unit,0,.09*unit,.11*unit,d*.82,wood);
        part(finish,0,.56*unit,s*d*.4,w*.84,.11*unit,.09*unit,plank);
      }
    }else{
      part(skeleton,0,.47*unit,0,w*.65,.18*unit,d*.56,frame);
      for(let i=0;i<3;i++)part(finish,(i-1)*w*.18,.76*unit,0,w*.15,.43*unit,d*.47,plank);
    }
  }
  for(let i=0;i<3;i++)part(survey,-w*.28,.09*unit+i*.105*unit,d*.34,w*.34,.092*unit,.14*unit,plank);
  const crew=joint(root,0,0,0);
  const animate=constructionWorker(crew,era,unit,w,d,job,position.resident,start=>{
    const route=routeHome?.(entry,start,position);
    if(route?.points.length)return route;
    // An isolated work float has no walking connection to shore. Its crew
    // can rest on the working deck. Land crews use the staging area by the timber.
    const onDeck=job==='span'||job==='ship';
    const end=new T.Vector3(onDeck?w*.21-.6*unit:-w*.28,.04*unit,onDeck?d*.43:d*.52);
    const corner=new T.Vector3(w*.21,.04*unit,end.z);
    return {points:[corner.applyMatrix4(root.matrix),end.applyMatrix4(root.matrix)]};
  });
  root.addEventListener('removed',()=>crew.dispatchEvent({type:'removed'}));
  const workFace=new T.Vector3(w*.21,unit*.92,d*.44);
  const marker=new T.Mesh(siteRing,ringPaint);marker.userData.inspectorDecoration=true;root.add(marker);
  marker.position.copy(workFace);marker.position.y=.13*unit;marker.rotation.x=-Math.PI/2;
  marker.scale.setScalar(unit*1.16);marker.visible=false;

  function setPhase(phase){
    skeleton.visible=phase>=1;finish.visible=phase>=2;root.userData.phase=phase;
  }
  setPhase(constructionPhase(entry,era));
  return {root,animate,worker:animate.worker,setPhase,crew,marker,workArea:job==='building'?[w*.45,d*.45]:null,height:h,entry,
    finish(ratio){
      skeleton.visible=true;
      finish.scale.y=.80+.20*T.MathUtils.smoothstep(ratio,.08,.45);
      const remove=1-T.MathUtils.smoothstep(ratio,.55,.96);
      skeleton.scale.y=Math.max(.001,remove);finish.visible=ratio>.08&&ratio<.63;
      survey.visible=ratio<.88;
    }};
}
export function constructionPhase({earned,cost,required,step},era){
  if(era==='ancient'&&step===1&&(cost??required)===5)return earned>=3?2:earned>=1?1:0;
  return Math.min(2,Math.floor(Math.max(0,Number(earned)||0)*3/Math.max(1,Number(cost??required)||1)));
}
export function constructionBounds(site){
  return new T.Box3().setFromObject(site.root).getBoundingSphere(new T.Sphere());
}
export function constructionDistance(radius,camera){
  const halfV=T.MathUtils.degToRad(camera.fov*.5);
  const halfH=Math.atan(Math.tan(halfV)*camera.aspect);
  return radius*1.12/Math.sin(Math.min(halfV,halfH));
}
// Clip only the commissioned object's materials, preserving the rest of the
// scene, its shared atlases and any other instances of the same building.
export function revealBuilt(objects,y,height,cleanup){
  const plane=new T.Plane(new T.Vector3(0,-1,0),y);
  const materials=new Map(),original=new Map();
  function clipped(source){
    if(!materials.has(source)){
      const m=source.clone();m.onBeforeCompile=source.onBeforeCompile;m.customProgramCacheKey=source.customProgramCacheKey;
      m.clippingPlanes=[...(source.clippingPlanes??[]),plane];m.clipShadows=true;materials.set(source,m);
    }
    return materials.get(source);
  }
  for(const object of objects)object?.traverse(node=>{
    if(!node.isMesh||original.has(node))return;
    original.set(node,node.material);node.material=Array.isArray(node.material)?node.material.map(clipped):clipped(node.material);
  });
  return {advance(t){plane.constant=y-.015+height*T.MathUtils.smoothstep(t,.04,.90);},
    dispose(){for(const [node,material] of original)node.material=material;
      for(const m of materials.values())m.dispose();cleanup?.();}};
}
export function constructionSites(parent,era,resolve,reveal,routeHome){
  const layer=new T.Group();layer.name='Codex construction sites';parent.add(layer);
  const sites=new Map(),finishing=new Map();let live=false,seed=null,progress=0,lastTime=0,marked=null,primary;
  function state(value){
    const sameTown=live&&value?.live&&seed===value.seed&&value.progress>=progress;
    live=!!value?.live;seed=value?.seed;progress=value?.progress??0;
    if(!sameTown){
      marked=null;
      for(const site of finishing.values()){site.reveal?.dispose?.();site.root.removeFromParent();}
      finishing.clear();
    }
    const keep=new Set();
    for(const entry of live?value.sites??[]:[]){
      if(!Number.isInteger(entry.step)||entry.step<=progress)continue;
      keep.add(entry.step);
      const previous=sites.get(entry.step),key=[seed,entry.id].join('/');
      if(previous?.key===key){
        const changed=previous.entry.earned!==entry.earned||previous.entry.required!==entry.required;
        previous.entry=entry;previous.setPhase(constructionPhase(entry,era));if(changed)updateSitePortrait(previous,seed);
        continue;
      }
      previous?.root.removeFromParent();sites.delete(entry.step);
      const pos=resolve(entry.step);if(!pos)continue;
      const site=makeSite(era,entry,pos,routeHome);site.marker.visible=marked===entry.step;site.key=key;site.animate(lastTime);sites.set(entry.step,site);layer.add(site.root);updateSitePortrait(site,seed);
    }
    for(const [step,site] of sites)if(!keep.has(step)){
      sites.delete(step);
      if(sameTown&&step<=progress){
        site.started=null;site.duration=['landmark','bridge','dock'].includes(site.entry.kind)?8:4;
        finishing.set(step,site);
      }else site.root.removeFromParent();
    }
  }
  function staff(){
    primary=finishing.values().next().value??sites.values().next().value;
    for(const site of [...finishing.values(),...sites.values()]){
      site.crew.visible=site===primary;
      if(site.worker.parent!==site.crew)site.worker.parent.visible=site.crew.visible;
    }
  }
  function mark(step){
    marked=step;
    for(const site of [...finishing.values(),...sites.values()])site.marker.visible=site.entry.step===step;
  }
  function select(step){
    if(!live||!Number.isInteger(step)||step<0||step>progress&&!sites.has(step))return false;
    window.parent.postMessage({type:'era-work-select',step,seed},location.origin);return true;
  }
  function hit(ray,blockers=[]){
    if(!live||!sites.size&&!finishing.size)return null;
    const first=ray.intersectObjects(layer.children,true).find(hit=>{
      for(let obj=hit.object;obj;obj=obj.parent)if(!obj.visible)return false;
      return true;
    });
    if(!first)return null;
    const far=ray.far;
    ray.far=first.distance-.001;
    let obscured;
    try{
      obscured=ray.intersectObjects(blockers,true).some(({object,point})=>{
        for(let n=object;n;n=n.parent)if(!n.visible)return false;
        const {roadAt}=object.userData;
        return !roadAt||roadAt(point.x,point.z)<.03;
      });
    }finally{ray.far=far;}
    if(obscured)return null;
    let object=first.object;while(object&&!Number.isInteger(object.userData.constructionStep))object=object.parent;
    return object?.userData.constructionStep??null;
  }
  const syncGround=()=>winterSites([...sites.values(),...finishing.values()]);
  function finish(step,site){
    site.reveal?.dispose?.();site.root.removeFromParent();finishing.delete(step);finishSitePortrait(step,seed);
  }
  function afterFinish(api){staff();syncGround();api.onFinish?.();}
  return {onFinish:null,state(value){state(value);staff();syncGround();},select,hit,mark,get live(){return live;},get:step=>sites.get(step)??finishing.get(step),
    get building(){return sites.size>0||finishing.size>0;},
    get activeSite(){return primary?.root;},
    visualStep(logical){return finishing.size?Math.min(logical,...[...finishing.keys()].map(s=>s-1)):logical;},
    settle(){
      if(!finishing.size)return;
      for(const [step,site] of finishing)finish(step,site);
      afterFinish(this);
    },
    animate(time,dayShift=true,elapsed){
      lastTime=time;
      if(primary){
        const parentBefore=primary.worker.parent;
        primary.animate(time,dayShift,elapsed);
        if(primary.worker.parent!==parentBefore)updateSitePortrait(primary,seed);
      }
      let finished=false;
      for(const [step,site] of finishing){
        if(site.started===null){
          site.reveal=reveal?.(step,site);
          if(site.reveal===false)continue; // The real model is still being decoded.
          site.started=time;
        }
        const ratio=T.MathUtils.clamp((time-site.started)/site.duration,0,1);
        site.finish(ratio);site.reveal?.advance(ratio);
        if(ratio>=1){finish(step,site);finished=true;}
      }
      if(finished)afterFinish(this);
    }};
}
