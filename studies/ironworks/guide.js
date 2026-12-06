import * as T from 'three';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';

const $=id=>document.getElementById(id);
export function guide(town,{inspect,onLocate,onClose,onOpen}) {
  const assets=[...new Set([...town.assets.values()].flatMap(a=>a.locations.map(p=>p.asset)))];
  const panel=$('guide'),list=$('inventory'),search=$('findAsset'),group=$('assetGroup');
  let filtered=[],chosen=null;
  for(const g of new Set(assets.map(a=>a.item.group)))group.add(new Option(g,g));
  function show(open) {
    panel.hidden=!open;
    if(open)onOpen();
    if(!open)onClose();
  }
  function select(placed,locate=false) {
    if(!placed)return;
    chosen=placed;const {item}=placed.asset;
    $('assetTitle').textContent=item.name;$('assetDetail').textContent=item.detail;
    $('assetMeta').textContent=(item.wards?.[placed.index]??item.ward)+' · '+item.group+' · '+String(item.id).padStart(3,'0');
    for(const button of list.children)button.setAttribute('aria-pressed',String(button.dataset.key===(item.styleKey??item.key)));
    $('locateAsset').disabled=!placed.built;
    if(locate){if(placed.built)onLocate(placed);else inspect(placed);}
  }
  function filter() {
    const term=search.value.trim().toLowerCase();
    filtered=assets.filter(({item})=>(!group.value||item.group===group.value)&&
      (item.name+item.ward+Object.values(item.wards??{}).join('')+item.group+item.key+String(item.id).padStart(3,'0')).toLowerCase().includes(term));
    const rows=filtered.map(a=>{
      const b=document.createElement('button');b.dataset.key=a.item.styleKey??a.item.key;
      const title=document.createElement('span');title.textContent=a.item.name;
      const region=document.createElement('small');region.textContent=a.item.ward;
      b.append(title,region);b.setAttribute('aria-pressed',String(chosen?.asset===a));
      b.onclick=()=>select(a.locations.find(p=>p.asset===a&&term&&a.item.wards?.[p.index]?.includes(term))??a.locations.find(p=>p.asset===a),true);
      return b;
    });
    list.replaceChildren(...rows);
    $('results').textContent=filtered.length?filtered.length+' 项':'没有匹配的元素';
  }
  $('closeGuide').onclick=()=>show(false);group.onchange=search.oninput=filter;
  $('locateAsset').onclick=()=>chosen&&onLocate(chosen);
  $('soloAsset').onclick=()=>chosen&&inspect(chosen);
  $('saveAsset').onclick=async()=>{
    if(!chosen)return;
    const asset=chosen.asset,b=$('saveAsset');b.disabled=true;
    try{
      const bytes=await new GLTFExporter().parseAsync(asset.template.clone(true),{binary:true,onlyVisible:false});
      const url=URL.createObjectURL(new Blob([bytes],{type:'model/gltf-binary'}));
      const a=document.createElement('a');a.href=url;a.download=asset.item.key+'.glb';a.click();
      setTimeout(()=>URL.revokeObjectURL(url),2000);
    }catch(error){$('assetDetail').textContent='导出模型失败：'+error.message;}
    finally{b.disabled=false;}
  };
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden)show(false);});
  filter();select(assets[0].locations[0]);
  return {toggle:()=>show(panel.hidden),refresh(){if(chosen)$('locateAsset').disabled=!chosen.built;},open(placed){show(true);select(placed,true);}};
}

export function makeStudio(environment) {
  const studio=new T.Scene();studio.background=new T.Color(0xa0aaa8);studio.environment=environment;
  const sun=new T.DirectionalLight(0xffe3bc,2.25);sun.position.set(4,7,3);
  studio.add(new T.HemisphereLight(0xe0eef4,0x817466,1.54),sun);
  let display;
  return {scene:studio,put(asset){display?.removeFromParent();display=asset.template.clone(true);studio.add(display);}};
}

