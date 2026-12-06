import {originalChannel} from './river-survey.js';
import {region,regionalFleet} from './region-traffic.js';

const $=id=>document.getElementById(id);
const historicNames={homes:'北坡新村',pit:'西岭煤矿',works:'中央钢厂',mill:'东原工厂',dock:'河口港',south:'南岸住宅',power:'动力厂',station:'中央站'};
export function networkMap(town,{plan,visit,canVisit,follow,changed,rail,railReady,clock}) {
  const named=plan.process?{...historicNames,works:'中央收料站'}:historicNames;
  const processVehicles=new Map();
  if(plan.process){
    processVehicles.set('process_motor',town.assets.get('process_motor').locations[0]);
    processVehicles.set('process_lighter',town.assets.get('process_lighter').locations[0]);
  }
  const panel=$('network'),canvas=$('routeMap'),ctx=canvas.getContext('2d'),selector=$('lineSelect');
  const [xmin,ymin,xmax,ymax]=plan.process?[-470,-450,445,290]:[-440,-290,415,290];
  const w=720,h=446,pad=32;
  const k=Math.min((w-pad*2)/(xmax-xmin),(h-pad*2)/(ymax-ymin));
  const xy=(x,y)=>[(x-(xmin+xmax)/2)*k+w/2,((ymin+ymax)/2-y)*k+h/2];
  canvas.width=w;canvas.height=h;
  for(const line of region.lines)selector.add(new Option(line.name,line.key));
  selector.add(new Option(plan.rail.stops[0]+'—'+plan.rail.stops.at(-1),'mineral'));
  for(const [key,vehicle] of processVehicles)selector.add(new Option(vehicle.asset.item.name,key));
  const plantStops={};
  if(plan.process){
    for(const [node,stop] of Object.entries(plan.process.stops)){
      const [key,index]=stop.factory.split('/'),plant=town.assets.get(key).locations[index];
      plantStops[node]={xy:stop.site,name:plant.asset.item.name,plant};
      $('stopSelect').add(new Option(plant.asset.item.name,node));
    }
  }
  for(const [key,stop] of Object.entries(region.stops))if(key in named||['west','bridge'].includes(key))$('stopSelect').add(new Option(stop.name,key));
  const fleet=[];
  for(const [asset,list] of Object.entries(regionalFleet))list.forEach(([line,dir],i)=>{
    fleet.push({line,dir,placed:town.assets.get(asset).locations[i]});
  });
  let active,previousPaint=-Infinity;
  function setOpen(open){
    panel.hidden=!open;
    changed(open);if(open){previousPaint=-Infinity;draw(performance.now());}
  }
  function lineInfo(){
    const proc=processVehicles.get(selector.value);
    if(proc){
      const motor=selector.value==='process_motor';
      $('followOut').textContent=motor?'跟随电车':'跟随货驳';$('followBack').hidden=true;
      $('stopsText').textContent=motor?Object.values(plantStops).map(s=>s.name).join(' ⇄ '):'厂港栈埠 ⇄ 河口港';
      active={placed:proc};previousPaint=-Infinity;return;
    }
    const mineral=selector.value==='mineral';
    $('followOut').textContent=mineral?'跟随货列':'正向跟车';$('followBack').hidden=mineral;
    if(mineral){$('stopsText').textContent=plan.rail.stops.join(' ⇄ ');active=null;previousPaint=-Infinity;return;}
    const l=region.lines.find(l=>l.key===selector.value);
    $('stopsText').textContent=l.stops.map(s=>region.stops[s].name).join(' → ')+' → '+region.stops[l.stops[0]].name;
    active=fleet.find(v=>v.line===l.key&&v.dir===0);previousPaint=-Infinity;
  }
  function trace(points,project=true){
    ctx.beginPath();
    points.forEach(([x,y],i)=>{const [a,b]=xy(...(project?plan.map(x,y):[x,y]));if(i)ctx.lineTo(a,b);else ctx.moveTo(a,b);});
    ctx.stroke();
  }
  function draw(now){
    if(panel.hidden||now-previousPaint<145)return;
    const current=selector.value,available=dir=>fleet.some(v=>v.line===current&&v.dir===dir&&v.placed.built);
    const special=processVehicles.get(current);
    $('followOut').disabled=current==='mineral'?!railReady():special?!special.built:!available(0);
    $('followBack').disabled=!available(1);
    for(const option of $('stopSelect').options)if(option.value){
      const key=option.value;
      option.disabled=plantStops[key]?!plantStops[key].plant.built:!canVisit(key);
    }
    previousPaint=now;ctx.fillStyle='#252f31';ctx.fillRect(0,0,w,h);
    ctx.lineCap='round';ctx.lineJoin='round';
    function landform(left,right,color){
      const points=[...left,...right.reverse()];ctx.beginPath();ctx.fillStyle=color;
      points.forEach(([x,y],i)=>{const p=xy(...plan.map(x,y));if(i)ctx.lineTo(...p);else ctx.moveTo(...p);});
      ctx.closePath();ctx.fill();
    }
    const rows=Array.from({length:151},(_,i)=>-450+i*6);
    landform(rows.map(y=>[originalChannel(y)-9.7,y]),rows.map(y=>[originalChannel(y)+9.7,y]),'#416067');
    for(const rows of plan.river.islands)landform(rows.map(r=>[r.x-r.radius,r.y]),rows.map(r=>[r.x+r.radius,r.y]),'#65705b');
    ctx.fillStyle='#5b625b';
    for(const a of town.assets.values()){
      if(!['住宅','工矿','城镇','商铺'].includes(a.item.group))continue;
      for(const p of a.locations){
        if(!p.built)continue;
        const e=p.matrix.elements,[x,y]=xy(e[12],-e[14]);
        ctx.fillRect(x-a.size.x*k*.32,y-a.size.z*k*.32,Math.max(2,a.size.x*k*.64),Math.max(2,a.size.z*k*.64));
      }
    }
    ctx.strokeStyle='#85918a';ctx.lineWidth=2.2;for(const e of plan.roads)trace(e.points,false);
    ctx.strokeStyle='#747e76';ctx.lineWidth=1.15;
    for(const road of plan.localRoads)trace(road.points??road.raw,!road.points);
    for(const r of plan.connections)trace(r.points,false);for(const e of plan.estates)trace(e.road);
    const mineral=selector.value==='mineral';
    ctx.strokeStyle='#d9d2c2';ctx.lineWidth=1.8;
    for(const line of plan.trains.lines)trace(line.points,false);
    ctx.strokeStyle=mineral?'#f5be76':'#d9d2c2';ctx.lineWidth=mineral?3.5:1.8;ctx.setLineDash([5,3]);trace(plan.rail.points,false);for(const loop of plan.rail.turns)trace(loop,false);ctx.setLineDash([]);
    if(plan.process){
      ctx.strokeStyle=selector.value==='process_motor'?'#f6c280':'#c99468';ctx.lineWidth=selector.value==='process_motor'?3.3:1.8;
      for(const e of plan.process.edges)trace(e.points,false);
      for(const path of plan.process.sidings)trace(path,false);
      if(selector.value==='process_lighter'){ctx.strokeStyle='#73b4cb';trace(plan.process.barge.points,false);}
      for(const [,p] of processVehicles){
        if(!p.built)continue;
        const e=p.matrix.elements,[x,y]=xy(e[12],-e[14]);
        ctx.fillStyle='#c5e0d9';ctx.fillRect(x-3.5,y-3.5,7,7);
      }
    }
    const service=plan.transit.get(selector.value)?.[active?.dir??0];
    if(service){
      ctx.strokeStyle=service.line.paint;ctx.lineWidth=3.3;
      trace([...service.path.points,service.path.points[0]].map(p=>[p.x,p.y]),false);
    }
    ctx.font='500 24px "PingFang SC",sans-serif';ctx.textBaseline='middle';
    for(const [id,name] of Object.entries(named)){
      const [x,y]=xy(...plan.map(...region.stops[id].xy));
      ctx.beginPath();ctx.arc(x,y,4.7,0,Math.PI*2);ctx.fillStyle='#f4debb';ctx.fill();
      const offset=(id==='works'||id==='dock')?12:-13;
      ctx.lineWidth=4;ctx.strokeStyle='#253034';ctx.strokeText(name,x+7,y+offset);
      ctx.fillStyle='#f1e8d2';ctx.fillText(name,x+7,y+offset);
    }
    for(const v of fleet){
      if(!v.placed.built)continue;
      const e=v.placed.matrix.elements,[x,y]=xy(e[12],-e[14]);
      ctx.beginPath();ctx.arc(x,y,v.line===selector.value?5.2:3.2,0,Math.PI*2);
      ctx.fillStyle=v.line===selector.value?'#f9c787':'#b3cac4';ctx.fill();ctx.lineWidth=1.3;ctx.strokeStyle='#1d2428';ctx.stroke();
    }
    const train=railReady()?plan.rail.mineralPose(clock()):null;
    if(train){const [tx,ty]=xy(train.x,train.y);ctx.fillStyle='#f0ac69';ctx.fillRect(tx-4.5,ty-4.5,9,9);}
    const p=mineral?train:active?.placed.built?active.placed.pose:null;
    if(processVehicles.has(selector.value)){
      const v=processVehicles.get(selector.value);
      const destination=plantStops[p?.to]?.name??(p?.index===0?'河口港':'厂港栈埠');
      $('nextCall').textContent=!v.built?'待建设':p?.stopped?'装卸中 · '+p.eta+' 秒后离开':'开往 '+destination;
    }else if(!p)$('nextCall').textContent='待建设';
    else $('nextCall').textContent=p.yielding?'路口让行 · 开往 '+(region.stops[p.to]?.name??p.to):p.stopped?'停靠 '+(region.stops[p.from]?.name??p.from)+' · '+p.eta+' 秒后发车':'下一站 '+(region.stops[p.to]?.name??p.to)+' · 约 '+p.eta+' 秒';
  }
  selector.onchange=()=>{lineInfo();draw(performance.now());};
  $('closeNet').onclick=()=>setOpen(false);
  $('stopSelect').onchange=()=>{const key=$('stopSelect').value;if(plantStops[key]?.plant.built)follow(plantStops[key].plant);else if(region.stops[key]&&canVisit(key))visit(key);$('stopSelect').value='';};
  canvas.onclick=e=>{
    const rect=canvas.getBoundingClientRect(),px=(e.clientX-rect.left)*w/rect.width,py=(e.clientY-rect.top)*h/rect.height;
    const nearest=Object.entries(named).map(([id])=>{const [x,y]=xy(...plan.map(...region.stops[id].xy));return [id,Math.hypot(x-px,y-py)];}).sort((a,b)=>a[1]-b[1])[0];
    if(nearest[1]<36&&canVisit(nearest[0]))visit(nearest[0]);
  };
  for(const [id,dir] of [['followOut',0],['followBack',1]])$(id).onclick=()=>{
    if(selector.value==='mineral'){if(railReady())rail();return;}
    const proc=processVehicles.get(selector.value);
    if(proc){if(proc.built)follow(proc);return;}
    active=fleet.find(v=>v.line===selector.value&&v.dir===dir&&v.placed.built);
    if(!active)return;
    const service=plan.transit.get(selector.value)[dir],stops=service.path.stops.map(s=>region.stops[s.node].name);
    $('stopsText').textContent=[...stops,stops[0]].join(' → ');follow(active.placed);previousPaint=-Infinity;
  };
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden)setOpen(false);});
  lineInfo();
  return {draw,setOpen,route(line,dir){
    if(line!=='mineral'&&!plan.transit.has(line)&&!processVehicles.has(line))return;
    selector.value=line;lineInfo();
    if(dir==='0'||dir==='1')$(dir==='1'&&line!=='mineral'&&!processVehicles.has(line)?'followBack':'followOut').click();
  }};
}

