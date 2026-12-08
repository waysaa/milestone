import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {vec,generator} from './mesh.js';
const foliage=['#608454','#799554','#769c63','#528565','#95a260','#639267','#8f9b55'];
let rand=generator(381);
export function withPlantSeed(seed,build){
  const previous=rand;rand=generator(seed);
  try{return build();}finally{rand=previous;}
}
function crown(seed){
  const g=new T.IcosahedronGeometry(1,2),p=g.attributes.position,colors=[];
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const clusters=Math.sin(x*6.4+seed)*Math.cos(z*7.3-y*3.4)+Math.sin(y*8.7+z*3.4+seed)*.6;
    const r=1+.105*clusters,shade=.80+.16*y+.14*clusters;
    p.setXYZ(i,x*r,y*r,z*r);colors.push(shade*(1+.05*y),shade,shade*(1-.06*y));
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();return g;
}
const crowns=[crown(1.7),crown(4.6),crown(8.2)];
export function tree(m,x,z,size=1,y=0){
  const variety=rand(),angle=rand()*Math.PI*2,wide=.88+.25*rand();
  const c=foliage[Math.floor(rand()*foliage.length)],s=size;
  m.column(x,y+1.36*s,z,.155*s,2.72*s,'#776d59');
  if(variety<.19){
    // Narrow upright crowns leave light between the buildings on smaller lots.
    m.instance(crowns[0],x,y+3.12*s,z,1.00*s,2.17*s,.92*s,'#547861',angle);
    m.instance(crowns[1],x+.14*s,y+4.56*s,z,.68*s,1.29*s,.65*s,'#688664',angle+.7);
    return;
  }
  const umbrella=variety>.74,top=umbrella?3.75:3.12,lift=umbrella?.81:1.26;
  for(let i=0;i<4;i++){
    const theta=angle+i*2.39,r=(i===3?.19:.92)*s*wide;
    const px=x+Math.cos(theta)*r,pz=z+Math.sin(theta)*r,py=y+(top+(i===3?.87:rand()*.41))*s;
    if(i!==3)m.beam(vec(x,y+1.81*s,z),vec(px,py-.43*s,pz),.135*s,'#776d59');
    m.instance(crowns[i%3],px,py,pz,(1.29+rand()*.27)*s*wide,lift*s,(1.27+rand()*.30)*s*wide,c,theta);
  }
}
const palmTrunk=new T.CylinderGeometry(.82,1,1,8);
const frondMat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.82});
export function palm(m,x,z,size=1,y=0,angle=0){
  const top=vec(x+.42*size,y+5.3*size,z+.16*size),foot=vec(x,y,z);
  const dir=top.clone().sub(foot),q=new T.Quaternion().setFromUnitVectors(vec(0,1,0),dir.clone().normalize());
  m.instance(palmTrunk,(top.x+x)/2,(top.y+y)/2,(top.z+z)/2,.23*size,dir.length(),.23*size,'#aa8954',0,q);
  const p=[],uv=[],colors=[];
  for(let leaf=0;leaf<10;leaf++){
    const a=angle+leaf*2.40,len=(2.55+(leaf%3)*.38)*size;
    const color=new T.Color(['#759753','#59845a','#8d9d58','#659361'][leaf%4]);
    const point=(t,side,raised)=>{
      const w=Math.sin(t*Math.PI)**.8*.47*size*side;
      return [top.x+Math.cos(a)*len*t-Math.sin(a)*w,top.y+size*(1.75*Math.sin(t*Math.PI)-1.20*t+.14*raised),top.z+Math.sin(a)*len*t+Math.cos(a)*w];
    };
    for(let j=0;j<7;j++)for(const side of [-1,1]){
      const a0=j/7,b=(j+1)/7;
      for(const v of [point(a0,0,1),point(b,0,1),point(b,side,0),point(a0,0,1),point(b,side,0),point(a0,side,0)]){
        p.push(...v);uv.push(0,0);const k=side<0?.84:1;colors.push(color.r*k,color.g*k,color.b*k);
      }
    }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();m.surface(g,frondMat);
}

// --- Volumetric 3D floral templates for Modern planters & building frontages ---
const modernBloomPalettes=[
  [0xe55972,0xf6c347,0xfff0d0],
  [0x7b78dc,0xe889b8,0xf8e7b8],
  [0xf07a48,0xf6cb4e,0xfff3d6],
  [0xd94b6b,0x9378d8,0xf9e9cf],
  [0xe88b54,0xe05875,0xf7d860]
];

function indexedGeo(g){
  if(!g.index){
    const n=g.attributes.position.count,idx=new Uint32Array(n);
    for(let i=0;i<n;i++)idx[i]=i;
    g.setIndex(new T.BufferAttribute(idx,1));
  }
  if(g.attributes.uv)g.deleteAttribute('uv');
  if(!g.attributes.normal)g.computeVertexNormals();
  return g;
}

function petalShape(w,h,len){
  const g=new T.BufferGeometry(),hw=w*.5,mid=len*.52;
  g.setAttribute('position',new T.Float32BufferAttribute([
    0,0,0, -hw,h*.55,mid, hw,h*.55,mid, 0,h*.94,len, 0,h*.18,mid, 0,h*.76,mid
  ],3));
  g.setIndex([0,1,5,0,5,2,1,3,5,5,3,2, 0,4,1,0,2,4,1,4,3,4,2,3]);
  g.computeVertexNormals();
  return g;
}

function leafShape(w,lift,len){
  const g=new T.BufferGeometry(),hw=w*.5,mid=len*.48;
  g.setAttribute('position',new T.Float32BufferAttribute([
    0,0,0, -hw,lift*.72,mid, hw,lift*.72,mid, 0,lift*.45,len, 0,lift*.32,mid
  ],3));
  g.setIndex([0,1,2,1,3,2, 0,4,1,0,2,4,1,4,3,4,2,3]);
  g.computeVertexNormals();
  return g;
}

function makeBloomCluster(palette){
  const geos=[],[primary,secondary,centerCol]=palette;
  const greens=[0x3d6e34,0x558742,0x6e9c4f];
  const push=(raw,hex,x=0,y=0,z=0)=>{
    const g=indexedGeo(raw),c=new T.Color(hex),n=g.attributes.position.count;
    const cols=new Float32Array(n*3);
    for(let i=0;i<cols.length;i+=3)c.toArray(cols,i);
    g.setAttribute('color',new T.BufferAttribute(cols,3));
    if(x||y||z)g.translate(x,y,z);
    geos.push(g);
  };
  // Lush 3D foliage rosette base
  push(new T.IcosahedronGeometry(.34,0).scale(1,.82,1),greens[0],0,.22,0);
  for(let k=0;k<6;k++){
    const a=k*1.047;
    const l=leafShape(.22,.28,.56);l.rotateY(a);
    push(l,greens[k%2?1:2],0,.08,0);
  }
  // Tall central perennial flower spike
  push(new T.CylinderGeometry(.018,.028,.86,5),greens[0],0,.43,0);
  for(let t=0;t<3;t++){
    const ty=.48+t*.14,r=.095-t*.016;
    for(let k=0;k<3;k++){
      const a=t*.9+k*2.094;
      push(new T.IcosahedronGeometry(r,0).scale(.85,1.05,.85),primary,Math.cos(a)*r*.65,ty,Math.sin(a)*r*.65);
    }
  }
  push(new T.IcosahedronGeometry(.075,0).scale(.8,1.1,.8),primary,0,.90,0);
  // 3 cupped 5-petal 3D blooms radiating around the spike
  for(let f=0;f<3;f++){
    const a=f*2.094+.45,dist=.22,sh=.42+(f%2)*.14;
    const fx=Math.cos(a)*dist,fz=Math.sin(a)*dist;
    push(new T.CylinderGeometry(.016,.022,sh,4),greens[0],fx,sh*.5,fz);
    const col=f===1?secondary:primary;
    for(let p=0;p<5;p++){
      const pg=petalShape(.11,.10,.16);pg.rotateY(a+p*1.2566);
      push(pg,col,fx,sh,fz);
    }
    push(new T.IcosahedronGeometry(.055,0),centerCol,fx,sh+.062,fz);
  }
  const merged=mergeGeometries(geos,false);
  geos.forEach(g=>g.dispose());
  return merged;
}

const bloomClusters=modernBloomPalettes.map(makeBloomCluster);

/**
 * Architectural two-tone planter bed filled with volumetric 1:1 3D foliage
 * rosettes, cupped multi-petal flowers, and upright perennial spikes.
 */
export function flowerBed(m,x,z,w,d,y=0,seed=0,style='modern'){
  const h=style==='cottage'?.24:.42;
  const edgeCol=style==='cottage'?'#9b8e78':'#c8c2b4';
  const trimCol=style==='cottage'?'#b5a68e':'#b08256';
  m.box(x,y+h*.5,z,w,h,d,edgeCol);
  if(style==='modern'){
    m.box(x,y+h*.56,z+d*.505,w*.92,h*.58,.04,trimCol);
    m.box(x,y+h+.025,z,w+.06,.05,d+.06,'#d8d3c6');
  }else{
    m.box(x,y+h+.02,z,w+.05,.04,d+.05,trimCol);
  }
  m.box(x,y+h+.015,z,w*.88,.04,d*.82,'#534535');
  const alongX=w>=d,span=alongX?w:d,cross=alongX?d:w;
  const count=Math.max(1,Math.min(5,Math.round(span/.78)));
  const unitScale=Math.min(1.12,Math.max(.56,Math.min(cross*.72,span/(count*1.05))));
  const soilY=y+h+.03;
  for(let i=0;i<count;i++){
    const u=count===1?0:((i+.5)/count-.5)*span*.74;
    const jitter=Math.sin(i*2.3+seed)*cross*.10;
    const px=x+(alongX?u:jitter),pz=z+(alongX?jitter:u);
    const s=unitScale*(.88+((i+seed)%3)*.11);
    const cluster=bloomClusters[(Math.abs(seed)+i)%bloomClusters.length];
    m.instance(cluster,px,soilY,pz,s,s,s,'#ffffff',(seed+i)*1.37);
  }
}

/**
 * Sculpted round ceramic/concrete planter pot topped with volumetric 3D flowers.
 */
export function pottedBloom(m,x,z,y=0,radius=.34,seed=0,potCol='#d0c8b8'){
  const h=radius*1.45;
  m.column(x,y+h*.5,z,radius*.92,h,potCol);
  m.column(x,y+h*.98,z,radius*1.04,.07,'#ded7c8');
  m.column(x,y+h+.01,z,radius*.84,.04,'#534535');
  const s=radius*1.85;
  const cluster=bloomClusters[Math.abs(seed)%bloomClusters.length];
  m.instance(cluster,x,y+h+.02,z,s,s,s,'#ffffff',seed*1.7);
}

/**
 * Architectural perimeter landscaping for Modern commercial, civic, campus,
 * midrise, and tower buildings (~12%–18% of building footprint around front
 * wings and flanks, keeping the central entrance wide open).
 */
export function modernFrontage(m,w,d,y=0,seed=0,role='civic'){
  if(w<4.5||d<4.5)return;
  const front=d/2-.32;
  const entry=Math.min(w*.36,Math.max(2.6,w*.26));
  const wingW=(w-entry)/2-.45;
  if(wingW<1.1)return;
  const bandD=Math.min(2.35,Math.max(1.05,d*.11));
  const turfZ=front-bandD*.52;
  for(const side of [-1,1]){
    const cx=side*(entry/2+wingW/2+.18);
    // Lush architectural pocket lawn bed framed by crisp granite/concrete curbing
    m.box(cx,y+.055,turfZ,wingW,.11,bandD,'#c9c4b8');
    m.box(cx,y+.088,turfZ,wingW-.24,.095,bandD-.24,'#5c8d4c');
    // Volumetric 3D raised planter bed sitting on the pocket lawn
    const bedW=Math.min(3.4,Math.max(1.2,wingW*.68));
    const bedD=Math.min(1.05,Math.max(.62,bandD*.48));
    flowerBed(m,cx,turfZ-.06,bedW,bedD,y+.11,seed+(side>0?1:3),'modern');
    // Flanking entryway sculptural ceramic flower pots
    pottedBloom(m,side*(entry/2+.38),front-.46,y+.04,.34,seed+(side>0?2:5));
  }
  // Modern cedar-and-concrete bench + warm garden bollard on civic/tower/campus frontages
  if((role==='civic'||role==='tower')&&wingW>=2.2){
    const s=seed%2===0?1:-1;
    const bx=s*(entry/2+wingW*.52),bz=front-.40;
    m.box(bx,y+.24,bz,1.55,.44,.48,'#c8c2b4');
    m.box(bx,y+.49,bz,1.48,.07,.44,'#b08256');
    m.column(bx+s*.96,y+.38,bz,.08,.76,'#4d5962');
    m.column(bx+s*.96,y+.68,bz,.065,.14,'#fff0c2');
  }
  // Side flank green borders + 3D planters on larger buildings
  if(w>=10&&d>=10){
    const sideW=Math.min(1.25,w*.065);
    const sideLen=Math.min(5.2,d*.36);
    for(const side of [-1,1]){
      const sx=side*(w/2-sideW*.5-.18),sz=0;
      m.box(sx,y+.055,sz,sideW,.11,sideLen,'#c9c4b8');
      m.box(sx,y+.085,sz,sideW-.22,.09,sideLen-.22,'#588849');
      flowerBed(m,sx,sz,Math.max(.55,sideW*.72),Math.min(2.6,sideLen*.56),y+.11,seed+side*4,'modern');
    }
  }
}
