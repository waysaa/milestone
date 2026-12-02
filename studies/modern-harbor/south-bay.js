import * as T from 'three';
import {surveyed,surveyFrame,transformedMeshes,blockMeshes,promenade,surveyPad} from './survey.js';
import {seasideCycle,cycleWidth,cycleSurface} from './regional-routes.js';
import {tree} from './planting.js';
import {avenues,streets,southStreets,causeways,lakeBlock,boulevard} from './island-plan.js';
import {vec} from './mesh.js';

const slab=new T.BoxGeometry(1,1,1);
const bridgeProfile=[[88,0],[98,0],[112,4.7],[132,4.7],[145,0],[152,0]];
export function bridgeHeight(z){
  for(let i=1;i<bridgeProfile.length;i++){
    const [a,low]=bridgeProfile[i-1],[b,high]=bridgeProfile[i];
    if(z>=a&&z<=b)return low+(high-low)*(z-a)/(b-a);
  }
  return 0;
}
function cyclePromenade(m){
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=1024;
  const g=canvas.getContext('2d'),chalk='#ead8b7';
  g.fillStyle='#b47f68';g.fillRect(0,0,256,1024);
  g.fillStyle='#c0ac91';g.fillRect(0,0,7,1024);g.fillRect(249,0,7,1024);
  g.fillStyle=chalk;g.fillRect(124,80,8,82);g.fillRect(124,592,8,82);
  for(const [x,y,angle] of [[64,300,0],[192,812,Math.PI]]){
    g.save();g.translate(x,y);g.rotate(angle);g.strokeStyle=chalk;g.lineWidth=4;
    g.beginPath();g.moveTo(0,-31);g.lineTo(0,28);g.moveTo(-12,-14);g.lineTo(0,-32);g.lineTo(12,-14);g.stroke();g.restore();
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.wrapT=T.RepeatWrapping;map.anisotropy=8;
  const pos=[],uv=[],idx=[],segments=seasideCycle.points.length-1;
  for(let i=0;i<=segments;i++){
    const distance=i/segments*seasideCycle.length;
    const left=seasideCycle.sample(distance,-cycleWidth/2),right=seasideCycle.sample(distance,cycleWidth/2);
    for(const [p,y,u] of [[left,0,.01],[left,cycleSurface,0],[right,cycleSurface,1],[right,0,.99]]){
      pos.push(p.x,y,p.z);uv.push(u,distance/18);
    }
    if(i<segments)for(let j=0;j<3;j++){
      const k=4*i+j;idx.push(k,k+1,k+4,k+1,k+5,k+4);
    }
  }
  const last=4*segments;
  idx.push(0,2,1,0,3,2,last,last+1,last+2,last,last+2,last+3);
  const geo=new T.BufferGeometry();geo.setIndex(idx);
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
  m.surface(geo,new T.MeshStandardMaterial({map,roughness:.93,flatShading:true}));
}
export const bayPiers=[[36,150,130],[-30,99,115.8]];
export function southConnections(mesh,part=()=>mesh){
  for(const x of causeways){
    const m=part("bridge",x);
    for(let i=1;i<bridgeProfile.length;i++){
      const [a,low]=bridgeProfile[i-1],[b,high]=bridgeProfile[i],len=Math.hypot(b-a,high-low);
      const q=new T.Quaternion().setFromAxisAngle(vec(1,0,0),-Math.atan2(high-low,b-a));
      for(const [dx,h,w,thickness,color] of [[0,-.10,5.2,.46,'#cfcebd'],[0,.14,3.85,.11,'#677474'],[0,.22,.13,.06,'#f2d78e']]){
        m.instance(slab,x+dx,(low+high)/2+h,(a+b)/2,w,thickness,len,color,0,q);
      }
      const railStart=a===88?a+3.4:a,railEnd=b===152?b-3.4:b;
      for(const s of [-1,1])m.instance(slab,x+s*2.52,(low+high)/2+.72,(railStart+railEnd)/2,.11,.19,Math.hypot(railEnd-railStart,high-low),'#648b8b',0,q);
    }
    for(let z=99;z<145;z+=3)for(const s of [-1,1])m.column(x+s*2.52,bridgeHeight(z)+.41,z,.067,.73,'#688a88');
    for(const z of [111,133])for(const s of [-1,1])m.column(x+s*1.72,.7,z,.49,7.0,'#b3bbb0');
  }
  cyclePromenade(part("cycle",0));
  // Pier heads face each other across the navigable channel.
  for(const [x,z,end] of bayPiers){
    const m=part("pier",x);
    m.box(x,.069,(z+end)/2,2.65,.45,Math.abs(z-end),'#c39b70');
    m.box(x,.08,end,9.6,.46,2.1,'#ceb18a');
    for(const s of [-1,1]){m.column(x+s*4.3,-.57,end,.18,2.6,'#817969');m.column(x+s*4.3,.84,end,.11,1.23,'#ece1c5');}
  }
}
export function busShelters(mesh,stops){
  for(const {x,z,side} of stops){
    const m=blockMeshes(mesh,x,z),cz=z+side*3.9;
    m.box(x,.30,cz,5.9,.26,2.05,'#d4c9b1');
    m.box(x,1.57,cz+side*.76,4.95,2.20,.13,'#93b9b3');
    for(const dx of [-2.32,2.32])m.column(x+dx,1.7,cz,.086,2.70,'#426b68');
    m.box(x,3.09,cz,5.58,.24,2.14,'#478a83');
    m.box(x,.93,cz+side*.24,3.62,.31,.62,'#a78059');
    m.column(x+3.2,1.44,cz,.082,2.33,'#627e74');m.box(x+3.2,2.60,cz,.69,.70,.13,'#4c9b92');
    m.box(x,.205,z+side*1.76,6.65,.025,.16,'#edc67e');
  }
}
export function signalFrame(x,z,side){
  return surveyFrame(x,z).multiply(new T.Matrix4().makeTranslation(x+side*3.34,0,z+side*3.34));
}
export function signalPosts(mesh,nodes){
  for(const {x,z} of nodes)for(const side of [-1,1]){
    const m=transformedMeshes(mesh,signalFrame(x,z,side)),px=0,pz=0;
    m.column(px,1.38,pz,.088,2.50,'#576b68');
    m.box(px,2.66,pz,.43,.87,.43,'#384e50');
  }
}
export function sidewalks(m,xs,zs){
  for(let i=1;i<xs.length;i++)for(let j=1;j<zs.length;j++){
    const x=(xs[i]+xs[i-1])/2,z=(zs[j]+zs[j-1])/2;
    const w=xs[i]-xs[i-1];
    if(zs===streets&&lakeBlock(x,z))continue;
    const left=xs[i-1]+1.99,right=xs[i]-1.99,top=zs[j-1]+(zs[j-1]===boulevard?3.33:1.99),end=zs[j]-(zs[j]===boulevard?3.33:1.99);
    for(const xx of [left+.55,right-.55])m.box(xx,.15,(top+end)/2,1.12,.29,end-top,'#d8cdb7');
    for(const zz of [top+.55,end-.55])m.box(x,.15,zz,w-6.18,.29,1.12,'#d8cdb7');

  }
}

// The east quay occupies the seaward side of the existing industrial workshops.
export function containerQuay(m,crane=()=>m,working=false){
  const cargo=['#ae6650','#668d93','#c49961','#749786','#687d96'];
  m.box(278,-.17,-87,26,1.12,36,'#aeb8ad');
  m.box(278,.43,-87,25.6,.09,35.7,'#b8b5a5');
  m.box(272.35,.54,-91,25.3,.11,3.7,'#78827e');
  for(let x=266;x<287;x+=3.5)m.box(x,.61,-91,1.4,.05,.11,'#e8d292');
  for(let i=0;i<4;i++)for(let j=0;j<3;j++){
    const x=269+i*4.85,z=-102+j*3.05,levels=1+(i+j)%2;
    for(let k=0;k<levels;k++){
      m.box(x,1.36+k*1.74,z,4.3,1.71,2.26,cargo[(i*3+j+k)%5]);
      for(let n=-2;n<=2;n++)m.box(x+n*.74,1.35+k*1.74,z, .1,1.53,2.31,cargo[(i*3+j+k)%5]);
    }
  }
  // Lorry slots, crane rails and a small laydown stack occupy the working apron.
  for(const x of [283.9,288.1])m.box(x,.55,-79.5,.13,.12,18.1,'#646e68');
  for(let j=0;j<3;j++){
    const z=-86.2+j*5.1;
    m.box(270.7,.503,z,7.5,.04,.107,'#d6c38e');
    m.box(267.0,.504,z+.73,.11,.04,1.48,'#d6c38e');
    if(j!==1){
      m.box(271.5,1.47,z+1.81,4.4,1.95,2.3,cargo[j+1]);
      for(const s of [-1,1])for(let k=-2;k<=2;k++)
        m.box(271.5+k*.74,1.46,z+1.81+s*1.17,.09,1.78,.065,'#899690');
    }
  }
  for(const [i,z] of [-84,-74].entries()){
    const m=crane(i);
    for(const dx of [-2.1,2.1])for(const dz of [-1.5,1.5]){
      m.beam(vec(286+dx,.5,z+dz),vec(286+dx*.55,9.3,z+dz),.34,'#b87543');
    }
    for(const dz of [-1.50,1.50]){
      m.beam(vec(284.05,2,z+dz),vec(287.2,8.6,z+dz),.145,'#a98254');
      m.beam(vec(287.94,2,z+dz),vec(284.8,8.6,z+dz),.145,'#a98254');
    }
    m.box(286.5,9.5,z,4.75,.61,3.9,'#cd8a54');
    m.box(285.8,10.25,z,1.9,1.45,2.1,'#6f9191');
    for(const dz of [-.63,.63]){
      for(let j=0;j<7;j++){
        const x=283.0+j*1.94;
        m.beam(vec(x,10.81,z+dz),vec(x+.97,11.76,z+dz),.096,'#d2a36f');
        m.beam(vec(x+.97,11.76,z+dz),vec(x+1.94,10.81,z+dz),.096,'#d2a36f');
      }
      m.beam(vec(282,11.80,z+dz),vec(298,11.80,z+dz),.15,'#bd8c58');
      m.beam(vec(282,11.2,z+dz),vec(298,11.2,z+dz),.27,'#d8a25c');
      m.beam(vec(283,11.3,z+dz),vec(286,14.4,z+dz),.22,'#c68a4f');
      m.beam(vec(286,14.4,z+dz),vec(297.7,11.2,z+dz),.17,'#c68a4f');
    }
    if(working)continue;
    m.box(295.7,10.4,z,1.45,.62,1.67,'#587a82');
    for(const dz of [-.49,.49])m.column(295.7,8.1,z+dz,.045,4.35,'#687571');
    m.box(295.7,5.95,z,1.72,.20,2.2,'#bd8849');
  }
  m.box(265.3,.16,-116.1,15.4,.25,2.1,'#c8bca3');
  for(let z=-103;z<-69;z+=4.2)m.box(291,-.15,z,.45,.95,1.4,'#5f6c68');
}

export function southernStreets(m){
  const left=avenues[0],right=avenues.at(-1),north=southStreets[0],south=southStreets.at(-1);
  surveyPad(m,(left+right)/2,(north+south)/2,right-left+6.4,south-north+6.4,.15,'#d8cdb7',2.5);
  surveyPad(m,(left+right)/2,(north+south)/2,right-left+3.92,south-north+3.92,.17,'#546267',1.96);
  // Extend the outside curb only at the approach mouths, where cars turn into the district.
  for(const [x,z] of [[left,218],[left,284],[left,316],[right,252],[right,south],[-82,south],[53,south]])
    surveyPad(m,x,z,5.5,5.5,.165,'#546267',1.15,.11);
  function link(x,z,xx,zz){
    const dx=xx-x,dz=zz-z,length=Math.hypot(dx,dz);
    if(promenade(x,z,xx,zz)){
      surveyPad(m,(x+xx)/2,(z+zz)/2,4.22,length-4.4,.30,'#d8c7a7',.65);
      for(let n=6;n<length-5;n+=7){
        const [px,pz]=surveyed(x+1.35,z+n);
        m.column(px,.48,pz,.68,.39,'#b6ad91');tree(m,px,pz,.59,.61);
      }
      return;
    }
    const alongX=dx!==0;
    function paint(distance,across,w,d,color){
      const cx=x+dx*distance/length-dz*across/length,cz=z+dz*distance/length+dx*across/length;
      surveyPad(m,cx,cz,alongX?d:w,alongX?w:d,.185,color,0,.011);
    }
    for(let n=6.4;n<length-5.2;n+=5.4)paint(n,0,.105,1.48,'#eadfbc');
    for(const at of [3.42,length-3.42]){
      for(let k=0;k<6;k++)paint(at,(k-2.5)*.56,.27,1.03,'#f1e6c5');
    }
  }
  for(let i=0;i<avenues.length;i++)for(let j=0;j<southStreets.length;j++){
    const x=avenues[i],z=southStreets[j],xx=avenues[i+1],zz=southStreets[j+1];
    if(xx!==undefined)link(x,z,xx,z);
    if(zz!==undefined)link(x,z,x,zz);
    if(xx===undefined||zz===undefined)continue;
    surveyPad(m,(x+xx)/2,(z+zz)/2,xx-x-3.92,zz-z-3.92,.30,'#d8cdb7',1.6);
  }
}

export {cyclePromenade};
