import {originalChannel} from './river-survey.js';
import {region,transitLines,regionalFleet} from './region-traffic.js';

const $=id=>document.getElementById(id);
const named={homes:'北坡新村',pit:'西岭煤矿',works:'中央钢厂',mill:'东原工厂',dock:'河口港',south:'南岸住宅',power:'动力厂',station:'中央站'};
export function networkMap(town,{plan,visit,follow,changed,rail,clock}) {
  const panel=$('network'),canvas=$('routeMap'),ctx=canvas.getContext('2d'),selector=$('lineSelect');
  const [xmin,ymin,xmax,ymax]=[-440,-290,415,290];
  const w=720,h=446,pad=32;
  const k=Math.min((w-pad*2)/(xmax-xmin),(h-pad*2)/(ymax-ymin));
  const xy=(x,y)=>[(x-(xmin+xmax)/2)*k+w/2,((ymin+ymax)/2-y)*k+h/2];
  canvas.width=w;canvas.height=h;
  for(const line of region.lines)selector.add(new Option(line.name,line.key));
  selector.add(new Option(plan.rail.stops[0]+'—'+plan.rail.stops.at(-1),'mineral'));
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
    previousPaint=now;ctx.fillStyle='#252f31';ctx.fillRect(0,0,w,h);
    ctx.lineCap='round';ctx.lineJoin='round';
    function landform(left,right,color){
      const points=[...left,...right.reverse()];ctx.beginPath();ctx.fillStyle=color;
      points.forEach(([x,y],i)=>{const p=xy(...plan.map(x,y));if(i)ctx.lineTo(...p);else ctx.moveTo(...p);});
      ctx.closePath();ctx.fill();
    }
    const rows=Array.from({length:121},(_,i)=>-360+i*6);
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
    ctx.strokeStyle='#85918a';ctx.lineWidth=2.2;for(const e of region.edges)trace(e.points);
    for(const r of plan.connections)trace(r.points,false);for(const e of plan.estates)trace(e.road);
    const mineral=selector.value==='mineral';
    ctx.strokeStyle=mineral?'#f5be76':'#d9d2c2';ctx.lineWidth=mineral?3.5:1.8;ctx.setLineDash([5,3]);trace(plan.rail.points,false);for(const loop of plan.rail.turns)trace(loop,false);ctx.setLineDash([]);
    const service=transitLines.get(selector.value)?.[active?.dir??0];
    if(service){
      ctx.strokeStyle=service.line.paint;ctx.lineWidth=3.3;
      trace([...service.path.points,service.path.points[0]].map(p=>[p.x,p.y]));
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
      const e=v.placed.matrix.elements,[x,y]=xy(e[12],-e[14]);
      ctx.beginPath();ctx.arc(x,y,v.line===selector.value?5.2:3.2,0,Math.PI*2);
      ctx.fillStyle=v.line===selector.value?'#f9c787':'#b3cac4';ctx.fill();ctx.lineWidth=1.3;ctx.strokeStyle='#1d2428';ctx.stroke();
    }
    const train=plan.rail.mineralPose(clock()),[tx,ty]=xy(train.x,train.y);
    ctx.fillStyle='#f0ac69';ctx.fillRect(tx-4.5,ty-4.5,9,9);
    const p=mineral?train:active?.placed.pose;
    if(p)$('nextCall').textContent=p.yielding?'路口让行 · 开往 '+(region.stops[p.to]?.name??p.to):p.stopped?'停靠 '+(region.stops[p.from]?.name??p.from)+' · '+p.eta+' 秒后发车':'下一站 '+(region.stops[p.to]?.name??p.to)+' · 约 '+p.eta+' 秒';
  }
  selector.onchange=()=>{lineInfo();draw(performance.now());};
  $('closeNet').onclick=()=>setOpen(false);
  $('stopSelect').onchange=()=>{const stop=region.stops[$('stopSelect').value];if(stop)visit(stop);$('stopSelect').value='';};
  canvas.onclick=e=>{
    const rect=canvas.getBoundingClientRect(),px=(e.clientX-rect.left)*w/rect.width,py=(e.clientY-rect.top)*h/rect.height;
    const nearest=Object.entries(named).map(([id])=>{const [x,y]=xy(...plan.map(...region.stops[id].xy));return [id,Math.hypot(x-px,y-py)];}).sort((a,b)=>a[1]-b[1])[0];
    if(nearest[1]<36)visit(region.stops[nearest[0]]);
  };
  for(const [id,dir] of [['followOut',0],['followBack',1]])$(id).onclick=()=>{
    if(selector.value==='mineral'){rail();return;}
    active=fleet.find(v=>v.line===selector.value&&v.dir===dir);
    const service=transitLines.get(selector.value)[dir],stops=service.path.stops.map(s=>region.stops[s.node].name);
    $('stopsText').textContent=[...stops,stops[0]].join(' → ');follow(active.placed);previousPaint=-Infinity;
  };
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden)setOpen(false);});
  lineInfo();
  return {draw,setOpen,route(line,dir){
    if(line!=='mineral'&&!transitLines.has(line))return;
    selector.value=line;lineInfo();
    if(dir==='0'||dir==='1')$(dir==='1'&&line!=='mineral'?'followBack':'followOut').click();
  }};
}

