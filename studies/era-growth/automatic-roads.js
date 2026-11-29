import {segmentPoints} from './valley.js';

const edgeKey=(a,b)=>a<b?a+'|'+b:b+'|'+a;
const length=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

// Survey easements are shared by entrances. Bake the first construction stage
// that needs each edge so rewinding restores exactly the same connected surface.
const pavementStyles=new WeakMap();
export function connectEntrances(plan){
  const surveyed=plan.elements.filter(e=>e.site==='road');
  const easements=new Set(surveyed.map(e=>e.id));
  plan.elements=plan.elements.filter(e=>!easements.has(e.id));
  plan.order=plan.order.filter(id=>!easements.has(id));
  plan.founding=plan.founding.filter(id=>!easements.has(id));
  plan.kit.access=plan.kit.access.filter(asset=>!surveyed.some(e=>e.asset===asset));
  const lots=new Map(plan.elements.map(e=>[e.id,e]));
  const graph=new Map(),styles=new Map(pavementStyles.get(plan)),byStreet=new Map();
  for(const e of surveyed){
    if(e.street)byStreet.set(e.street,e.asset);
    for(const s of e.sections??[])if(s.id)byStreet.set(s.id,e.asset);
  }
  for(const st of plan.streets)for(let i=1;i<(st.keys?.length??0);i++)
    if(!styles.has(edgeKey(st.keys[i-1],st.keys[i])))styles.set(edgeKey(st.keys[i-1],st.keys[i]),{width:st.width,asset:byStreet.get(st.id)??(plan.era==='medieval'?'burgh-gravel':'earth-trail')});
  for(const link of plan.links){
    delete link.opens;
    for(const [a,b] of [[link.a,link.b],[link.b,link.a]]){
      if(!graph.has(a))graph.set(a,[]);
      graph.get(a).push({node:b,link});
    }
  }
  const connected=new Set([plan.campKey]),arrived=new Map([[plan.campKey,0]]),pavement=[];
  function pave(link,stage){
    const {a,b}=link,style=styles.get(edgeKey(a,b)),start=plan.nodes[a],end=plan.nodes[b];
    link.opens=stage;
    pavement.push({site:'road',id:'way/'+pavement.length,stage,width:style?.width??.55,
      asset:style?.asset??(plan.era==='medieval'?'burgh-gravel':'earth-trail'),
      points:plan.era==='ancient'?segmentPoints(plan.terrain,start,end,true):[start,end]});
  }
  function attach(node,stage){
    if(!node||connected.has(node))return;
    const pending=new Set([node]),dist=new Map([[node,0]]),parent=new Map();
    while(pending.size){
      let here;for(const k of pending)if(here===undefined||dist.get(k)<dist.get(here))here=k;
      if(connected.has(here)){
        while(here!==node){
          const {from,link}=parent.get(here);pave(link,stage);
          connected.add(from);arrived.set(from,stage);here=from;
        }
        return;
      }
      pending.delete(here);
      for(const {node:next,link} of graph.get(here)??[]){
        const cost=dist.get(here)+link.length;
        if(cost>=(dist.get(next)??Infinity))continue;
        dist.set(next,cost);parent.set(next,{from:here,link});pending.add(next);
      }
    }
    throw Error('入口未接入已通行的街道 '+node);
  }
  for(const [stage,id] of plan.order.entries()){
    const lot=lots.get(id);lot.requires=lot.requires.filter(k=>!easements.has(k));
    if(lot.ends){
      const near=lot.ends.find(k=>k.split('/')[0]===plan.campKey.split('/')[0])??lot.node;
      attach(near,stage);for(const k of lot.ends){connected.add(k);if(!arrived.has(k))arrived.set(k,stage);}
    }else if(stage&&lot.site!=='water'){
      attach(lot.node,stage);
      const points=[plan.nodes[lot.node],lot.approach,lot.front].filter(Boolean);
      if(!lot.host&&points.length>1&&points.some(p=>length(p,points[0])>.18))lot.doorPath=points;
    }
  }
  for(const link of plan.links){
    if(link.opens===undefined&&arrived.has(link.a)&&arrived.has(link.b))
      pave(link,Math.max(arrived.get(link.a),arrived.get(link.b)));
  }
  plan.pavement=pavement;pavementStyles.set(plan,styles);
  return plan;
}
