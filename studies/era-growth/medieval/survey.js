import {hash,random} from '../../../src/random.ts';
import {stream,bankWidth} from './river.js';
import {distance,islandOutline} from '../streets.js';

export const layouts=['河口海港','沿河商镇','河桥市镇','湖畔商镇'];
// The original bridge is stretched along its vaults to reach the two surveyed
// banks. Its five rows of deck stones provide 2.08 m between the parapets.
export const halfBridgeLane=1.04;
export function bridgeStrip(lot,halfWidth=1.40){
  const [a,b]=lot.points,length=distance(a,b);
  const x=(b.z-a.z)*halfWidth/length,z=(a.x-b.x)*halfWidth/length;
  return [{x:a.x+x,z:a.z+z},{x:b.x+x,z:b.z+z},{x:b.x-x,z:b.z-z},{x:a.x-x,z:a.z-z}];
}
export function townOutline(elements,streets,terrain){
  const ends=streets.flatMap(st=>[st.points[0],st.points.at(-1)].map(p=>({...p,radius:st.width+1})));
  return islandOutline([...elements,...ends],terrain);
}
export function survey(seed,t,extension=0){
  const r=random(hash(seed+':burgh-streets')),kind=t.reach;
  const marketX=[1,-5,9,4][kind]+(r()-.5)*(kind===0?10:18);
  const squareWidth=[8,7.5,7.1,8.5][kind]+r()*.8;
  const cross=[[-45,-47,-53,-46][kind]+r()*4,t.bridgeX,marketX+squareWidth+2.5+r()*2,[40,34,43,38][kind]+r()*6];
  const west=cross[0]-7-r()*4-extension,east=cross[3]+8+r()*5+extension;
  const nodes={},links=[],streets=[],frontages=[],lanes=new Map();
  const depths=[[4.4,12,24,36,50],[4.6,13,25,38,51,64],[4.5,12,26,39],[4.5,13,25,40,53]][kind].map((v,i)=>v+(i?r()*2:0)+Math.max(0,i-1)*extension*.23);
  const south=[[4.4,13,25],[4,15],[4.4,14,26,39],[4.5,14,27]][kind];
  const sweepPhase=r()*6.28,fan=2+r()*2.2;
  const head=(side,row,x)=>{
    const depth=(side===-1?depths:south)[row],banks=stream(t,x)+side*bankWidth(t,x);
    const bend=Math.sin(x*.054+sweepPhase+row*.22);
    const sweep=row<1?0:row*(kind===1?fan*bend:kind===2?fan*Math.tanh((x-marketX)/18):kind===3?fan*Math.cos(x*.046+sweepPhase):1.7*bend);
    return {x,z:banks+side*(depth+sweep)};
  };
  const key=(side,row,x)=>side+'/'+row+'/'+x.toFixed(3);
  function addStreet(id,keys,width,side){
    const points=keys.map(k=>nodes[k]);
    for(let i=1;i<keys.length;i++)links.push({a:keys[i-1],b:keys[i],length:distance(points[i-1],points[i])});
    streets.push({id,keys,points,width,side});
  }
  for(const side of [-1,1]){
    const rows=side===-1?depths.length:south.length;
    for(let row=0;row<rows;row++){
      const outer=row===rows-1;
      let lo=west,hi=east;
      if(side===1){
        lo=row===0?t.bridgeX-6:row===1?t.bridgeX-12:t.bridgeX-6;
        hi=row===2?(kind===0?cross[2]+8:kind===1?cross[2]+16:cross[2]+4):east-3;
        if(kind===1&&row===1)hi=cross[2]+17;
      }
      if(side===-1&&outer){lo=kind===0?west+11:west+5;hi=kind===2?east-5:cross[2]+13;}
      if(side===1&&kind===2){lo=west+3+row;hi=east-3-row*2;}
      if(side===-1&&kind===0&&row===4){lo=west+6;hi=east-4;}
      if(side===-1&&kind===1&&row>=3){lo=west+3*(row-2);hi=cross[2]+23-(row-3)*5;}
      if(side===-1&&kind===3&&row>=2){lo=west+3;hi=east-row*2;}
      const turns=[lo,...cross.filter(x=>x>lo&&x<hi),hi];
      if(side===-1&&row>=1&&marketX>lo&&marketX<hi)turns.push(marketX);
      turns.sort((a,b)=>a-b);
      const keys=[];
      for(let i=1;i<turns.length;i++){
        const a=turns[i-1],b=turns[i],n=Math.ceil((b-a)/1.3),section=[];
        for(let j=0;j<=n;j++){
          const x=j===n?b:a+(b-a)*j/n,k=key(side,row,x);
          nodes[k]=head(side,row,x);section.push(k);if(j||!keys.length)keys.push(k);
        }
        const width=row===0?1.14:side===-1&&row===1?1.43:side===1&&row===2?.66:.97;
        const id=side+'-street-'+row+'-'+i;
        addStreet(id,section,width,side);
        for(const k of section.slice(1,-1)){
          const p=nodes[k];
          for(const dir of [-1,1]){
            // Preserve a continuous, generous market square and its main sight line.
            if(side===-1&&((row===1&&dir===-1)||(row===2&&dir===1))&&p.x>marketX-squareWidth-1&&p.x<marketX+squareWidth+1)continue;
            if(row===0&&side*dir<0)continue;
            frontages.push({node:k,p,dir,side,row,width,street:id});
          }
        }
      }
      lanes.set(side+'/'+row,keys);
    }
    for(const [col,x] of cross.entries()){
      for(let row=1;row<rows;row++){
        let inner=x;
        if(side===-1&&col===2&&((kind===1&&row===3)||(kind===2&&row===4)))inner=marketX;
        const prev=lanes.get(side+'/'+(row-1)),next=lanes.get(side+'/'+row);
        const offset=kind===1&&row>=3?Math.sin(col*1.7+row)*11:kind===3&&row>=2?(col-1)*5:kind===2&&side===1&&row>=2?(col%2?7:-6):0;
        const closest=(keys,x)=>keys.reduce((a,b)=>Math.abs(nodes[a].x-x)<Math.abs(nodes[b].x-x)?a:b);
        const a=offset&&nodes[key(side,row-1,inner)]?closest(prev,inner+offset):key(side,row-1,inner);
        const b=offset&&nodes[key(side,row,x)]?closest(next,x-offset):key(side,row,x);
        if(!nodes[a]||!nodes[b])continue;
        if(side===-1&&((col===0&&row===1)||(col===3&&row===3&&kind!==0)))continue;
        addStreet(side+'-alley-'+col+'-'+row,[a,b],col===1?1.42:.89,side);
      }
    }
  }
  // A lane across the common, a quay-side mews or an orchard lane ties two local
  // streets together. Endpoints belong to the walking graph and change the
  // blocks surveyed for this charter, including within a town type.
  const branches=1+Math.floor(r()*3);
  for(let i=0;i<branches;i++){
    const side=i===0||r()<.65?-1:1,rows=side===-1?depths:south;
    const row=side===-1?2+Math.floor(r()*(rows.length-2)):1+Math.floor(r()*(rows.length-1));
    const lo=lanes.get(side+'/'+(row-1)),hi=lanes.get(side+'/'+row);
    const x=marketX+(i%2?1:-1)*(11+r()*15),run=(r()-.5)*12;
    const pick=(keys,want)=>keys.reduce((a,b)=>Math.abs(nodes[a].x-want)<Math.abs(nodes[b].x-want)?a:b);
    const a=pick(lo,x),b=pick(hi,x+run);
    if(links.some(l=>l.a===a&&l.b===b))continue;
    addStreet('ward-lane-'+i,[a,b],.57,side);
  }
  const hallNode=key(-1,2,marketX),gateStreetKey=key(-1,1,t.bridgeX);
  const campKey=lanes.get('-1/0').reduce((a,b)=>
    Math.abs(nodes[a].x-t.bridgeX+5)<Math.abs(nodes[b].x-t.bridgeX+5)?a:b);
  return {marketX,squareWidth,head,key,nodes,links,streets,frontages,lanes,hallNode,gateStreetKey,campKey,camp:nodes[campKey]};
}
