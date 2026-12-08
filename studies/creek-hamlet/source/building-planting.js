import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {perimeterMetrics} from './building-lawn.js';

const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.84});
const templates=new Map();

const foliageTones=[0x3f6b29,0x558235,0x366941,0x769842,0x4a7b3b];
const eraPalettes={
  ancient:{
    edge:0x94806a,stone:0x8c7f6f,soil:0x574a34,wood:0x7e5d40,metal:0x6a614e,accent:0xb88f5c,
    flowers:[0xd94e4e,0xf0b840,0x8575c9,0xf4df9c,0xe3764b],
    center:0xf8d45c,pot:0xa86c4b
  },
  medieval:{
    edge:0x9b8a77,stone:0x8d8276,soil:0x4f3b28,wood:0x8a5837,metal:0x4d4a4c,accent:0xc8ad82,
    flowers:[0xcf3e59,0xf2be42,0x8d5cb8,0xf6e6c8,0xe66886],
    center:0xf9d85e,pot:0xb36645
  },
  sailing:{
    edge:0xc9ba9d,stone:0xbca98b,soil:0x593f29,wood:0x946a45,metal:0x436661,accent:0xd49a43,
    flowers:[0xd83f72,0xf26e45,0xf7c548,0xe88bc2,0xfff0d4],
    center:0xffe066,pot:0xc46b44
  },
  industrial:{
    edge:0xa55b42,stone:0x8c8780,soil:0x4f3f2d,wood:0x8c643e,metal:0x334c44,accent:0xc8a35a,
    flowers:[0xdc4460,0x6483d9,0xf5b942,0xc86ec2,0xfae4c8],
    center:0xfad759,pot:0x3f534c
  },
  modern:{
    edge:0xc7c2b6,stone:0x9f9b93,soil:0x4e4336,wood:0xb28255,metal:0x4b565e,accent:0xd7b97a,
    flowers:[0xe65c73,0xf2b544,0x7d7ae0,0xf8efe2,0xe88354],
    center:0xfce06d,pot:0xd2cabd
  }
};

const unitPuff=(()=>{
  const phi=(1+Math.sqrt(5))/2;
  const raw=[[-1,phi,0],[1,phi,0],[-1,-phi,0],[1,-phi,0],[0,-1,phi],[0,1,phi],
    [0,-1,-phi],[0,1,-phi],[phi,0,-1],[phi,0,1],[-phi,0,-1],[-phi,0,1]];
  const verts=new Float32Array(raw.length*3);
  raw.forEach(([x,y,z],i)=>{const l=Math.hypot(x,y,z);verts[3*i]=x/l;verts[3*i+1]=y/l;verts[3*i+2]=z/l;});
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(verts,3));
  g.setIndex([0,11,5,0,5,1,0,1,7,0,7,10,0,10,11, 1,5,9,5,11,4,11,10,2,10,7,6,7,1,8,
    3,9,4,3,4,2,3,2,6,3,6,8,3,8,9, 4,9,5,2,4,11,6,2,10,8,6,7,9,8,1]);
  g.computeVertexNormals();
  return g;
})();

function normalizeGeo(g){
  if(!g.index){
    const count=g.attributes.position.count,idx=new Uint32Array(count);
    for(let i=0;i<count;i++)idx[i]=i;
    g.setIndex(new T.BufferAttribute(idx,1));
  }
  if(g.attributes.uv)g.deleteAttribute('uv');
  if(!g.attributes.normal)g.computeVertexNormals();
  return g;
}

// Sculpted 3D cupped diamond petal (6 vertices, 8 triangles): pointed tip,
// flared cheeks, raised central keel, and genuine botanical thickness!
function makePetalGeo(w,h,len){
  const g=new T.BufferGeometry();
  const hw=w*.5,mid=len*.52;
  const verts=new Float32Array([
    0,0,0,              // 0 base
    -hw,h*.55,mid,      // 1 left cheek
    hw,h*.55,mid,       // 2 right cheek
    0,h*.92,len,        // 3 raised tip
    0,h*.18,mid,        // 4 lower keel
    0,h*.75,mid         // 5 upper ridge
  ]);
  const idx=[
    0,1,5, 0,5,2, 1,3,5, 5,3,2,
    0,4,1, 0,2,4, 1,4,3, 4,2,3
  ];
  g.setAttribute('position',new T.BufferAttribute(verts,3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Arched pointed 3D leaf blade (5 vertices, 6 triangles).
function makeLeafGeo(w,lift,len){
  const g=new T.BufferGeometry();
  const hw=w*.5,mid=len*.48;
  const verts=new Float32Array([
    0,0,0,
    -hw,lift*.72,mid,
    hw,lift*.72,mid,
    0,lift*.45,len,
    0,lift*.32,mid
  ]);
  const idx=[0,1,2, 1,3,2, 0,4,1, 0,2,4, 1,4,3, 4,2,3];
  g.setAttribute('position',new T.BufferAttribute(verts,3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function buildGeometry(era,role,wQ,dQ,variant){
  const key=`${era}/${role}/${wQ}/${dQ}/${variant}`;
  if(templates.has(key))return templates.get(key);
  const qm=perimeterMetrics(era,[-wQ/2,0,-dQ/2,wQ/2,1,dQ/2],{role});
  if(!qm)return null;
  const {frontReach,sideReach,entry,wingWidth:wingW}=qm;
  const geos=[],pal=eraPalettes[era];
  const primary=pal.flowers[variant%pal.flowers.length];
  const secondary=pal.flowers[(variant+2)%pal.flowers.length];
  const tertiary=pal.flowers[(variant+4)%pal.flowers.length];
  const sideSign=variant%2===0?1:-1;
  const entryHalf=entry/2;

  function add(raw,colorHex,x=0,y=0,z=0){
    const g=normalizeGeo(raw);
    const rgb=new T.Color(colorHex),count=g.attributes.position.count;
    const colors=new Float32Array(count*3);
    for(let i=0;i<colors.length;i+=3)rgb.toArray(colors,i);
    g.setAttribute('color',new T.BufferAttribute(colors,3));
    if(x||y||z)g.translate(x,y,z);
    geos.push(g);
  }
  const box=(x,y,z,w,h,d,c,ry=0,rx=0,rz=0)=>{
    const g=new T.BoxGeometry(w,h,d);
    if(rx)g.rotateX(rx);if(rz)g.rotateZ(rz);if(ry)g.rotateY(ry);
    add(g,c,x,y,z);
  };
  const cyl=(x,y,z,rt,rb,h,c,seg=7)=>{
    add(new T.CylinderGeometry(rt,rb,h,seg),c,x,y,z);
  };
  // Crisp indexed 12-vertex faceted 3D puff (zero console warnings, 5x fewer verts).
  const puff=(x,y,z,rx,ry,rz,c)=>{
    const g=unitPuff.clone();g.scale(rx,ry,rz);g.computeVertexNormals();
    add(g,c,x,y,z);
  };

  // --- Volumetric 3D botanical primitives (sculpted, crisp, never flat!) ---

  function leafRosette(x,y,z,radius,height,seedOffset){
    const baseCol=foliageTones[(seedOffset+variant)%foliageTones.length];
    const hiCol=foliageTones[(seedOffset+variant+1)%foliageTones.length];
    puff(x,y+height*.42,z,radius*.68,height*.55,radius*.68,baseCol,0);
    for(let k=0;k<5;k++){
      const a=k*1.2566+seedOffset*.73;
      const leaf=makeLeafGeo(radius*.44,height*(.42+(k%2)*.14),radius*1.04);
      leaf.rotateY(a);
      add(leaf,k%2?hiCol:baseCol,x,y+height*.18,z);
    }
  }

  function cuppedFlower(x,y,z,r,stemH,petalCol,rot){
    const stemCol=foliageTones[0];
    cyl(x,y+stemH*.5,z,.015,.021,stemH,stemCol,4);
    const headY=y+stemH;
    cyl(x,headY-.012,z,r*.44,r*.14,r*.34,stemCol,5);
    // 5 sculpted 3D cupped diamond petals rising upward around the pollen dome
    const pr=r*1.16;
    for(let k=0;k<5;k++){
      const a=rot+k*1.2566;
      const petal=makePetalGeo(pr*.76,pr*.70,pr*1.08);
      petal.rotateY(a);
      add(petal,petalCol,x,headY,z);
    }
    puff(x,headY+pr*.44,z,pr*.40,pr*.40,pr*.40,pal.center,0);
  }

  function flowerSpike(x,y,z,h,col,rot){
    cyl(x,y+h*.48,z,.014,.022,h*.96,foliageTones[2],4);
    for(let tier=0;tier<3;tier++){
      const f=tier/3,ty=y+h*(.46+f*.19),r=(.074-f*.014);
      for(let k=0;k<3;k++){
        const a=rot+tier*.95+k*2.094;
        puff(x+Math.cos(a)*r*.62,ty,z+Math.sin(a)*r*.62,r*.66,r*.80,r*.66,col,0);
      }
    }
    puff(x,y+h*.98,z,.052,.078,.052,col,0);
  }

  function bloomDome(x,y,z,r,col,altCol,rot){
    // Plump multi-lobe 3D hydrangea / bush-rose globe (vertical ratio >= 0.88)
    puff(x,y+r*.54,z,r*.84,r*.78,r*.84,col,0);
    for(let k=0;k<4;k++){
      const a=rot+k*1.57;
      puff(x+Math.cos(a)*r*.48,y+r*(.46+(k%2)*.24),z+Math.sin(a)*r*.48,
        r*.48,r*.48,r*.48,k%2?altCol:col,0);
    }
  }

  function pottedSpecimen(x,z,potR,potH,styleKind,bloomCol,seedOffset){
    if(styleKind==='urn'){
      const col=era==='industrial'?pal.metal:pal.stone;
      cyl(x,potH*.13,z,potR*.64,potR*.82,potH*.26,col,8);
      cyl(x,potH*.37,z,potR*.36,potR*.46,potH*.24,col,7);
      cyl(x,potH*.75,z,potR*.96,potR*.52,potH*.52,col,8);
      cyl(x,potH*1.01,z,potR*1.08,potR*1.00,.065,col,8);
    }else if(styleKind==='amphora'){
      cyl(x,potH*.35,z,potR*.92,potR*.58,potH*.70,pal.pot,8);
      cyl(x,potH*.77,z,potR*.74,potR*.92,potH*.26,pal.pot,8);
      cyl(x,potH*.97,z,potR*.88,potR*.78,.072,pal.pot,8);
    }else if(styleKind==='barrel'){
      cyl(x,potH*.50,z,potR*.96,potR*.88,potH,pal.wood,8);
      cyl(x,potH*.25,z,potR*.94,potR*.92,.048,pal.metal,8);
      cyl(x,potH*.76,z,potR*.99,potR*.97,.048,pal.metal,8);
    }else if(styleKind==='modernPot'){
      cyl(x,potH*.50,z,potR*.96,potR*.82,potH,pal.pot,8);
      cyl(x,potH*.99,z,potR*1.02,potR*.98,.052,pal.edge,8);
    }else{
      cyl(x,potH*.48,z,potR*.94,potR*.72,potH*.96,pal.pot,8);
      cyl(x,potH*.98,z,potR*1.06,potR*1.02,.075,pal.pot,8);
    }
    const soilY=potH+.02;
    cyl(x,soilY,z,potR*.86,potR*.86,.035,pal.soil,7);

    if(styleKind==='citrus'||styleKind==='topiary'){
      const trunkH=potH*.88;
      cyl(x,soilY+trunkH*.5,z,.042,.056,trunkH,pal.wood,5);
      const topY=soilY+trunkH,cr=potR*1.12;
      puff(x,topY+cr*.66,z,cr,cr*1.10,cr,foliageTones[1],1);
      puff(x+cr*.25,topY+cr*1.12,z-cr*.15,cr*.65,cr*.70,cr*.65,foliageTones[3],0);
      const fruitCol=era==='sailing'?0xf29530:bloomCol;
      for(let k=0;k<6;k++){
        const a=k*1.05+seedOffset,fy=topY+cr*(.45+(k%3)*.32),fr=cr*.88;
        puff(x+Math.cos(a)*fr,fy,z+Math.sin(a)*fr,.065,.068,.065,fruitCol,0);
      }
      return;
    }

    leafRosette(x,soilY,z,potR*1.12,potR*.94,seedOffset);
    flowerSpike(x,soilY+.04,z,potR*1.70,bloomCol,seedOffset*.8);
    for(let k=0;k<3;k++){
      const a=seedOffset+k*2.094,dist=potR*.46;
      cuppedFlower(x+Math.cos(a)*dist,soilY+.02,z+Math.sin(a)*dist,
        Math.min(.12,potR*.42),potR*(.72+(k%2)*.24),k===0?secondary:bloomCol,a);
    }
  }

  function flowerBed(x,z,w,d,kind,seedOffset){
    const rim=kind==='wild'?.11:kind==='stone'?.26:kind==='brick'?.32:kind==='modern'?.34:.28;
    if(kind==='wild'){
      puff(x,rim*.28,z,w*.52,rim*.85,d*.50,pal.soil,0);
      const stones=Math.max(6,Math.min(10,Math.round((w+d)*2.8)));
      for(let i=0;i<stones;i++){
        const a=i*Math.PI*2/stones+.25;
        const sx=x+Math.cos(a)*w*.48,sz=z+Math.sin(a)*d*.44;
        puff(sx,.072,sz,.098+(i%3)*.018,.080,.095,i%2?pal.edge:pal.stone,0);
      }
    }else if(kind==='brick'||kind==='box'){
      box(x,rim*.5,z,w,rim,d,kind==='brick'?pal.edge:pal.wood);
      box(x,rim+.022,z,w+.06,.046,d+.06,kind==='brick'?pal.stone:pal.edge);
      for(const sx of [-1,1])for(const sz of [-1,1])
        box(x+sx*(w*.47),rim*.52,z+sz*(d*.47),.075,rim*1.02,.075,pal.metal);
      box(x,rim+.018,z,w*.88,.038,d*.82,pal.soil);
    }else if(kind==='modern'){
      box(x,rim*.5,z,w,rim,d,pal.edge);
      box(x,rim*.55,z+d*.505,w*.92,rim*.62,.038,pal.wood);
      box(x,rim+.02,z,w*.88,.038,d*.80,pal.soil);
    }else{
      box(x,rim*.5,z,w,rim,d,pal.edge);
      box(x,rim+.024,z,w+.075,.052,d+.075,pal.stone);
      box(x,rim+.018,z,w*.86,.038,d*.78,pal.soil);
    }

    const cols=Math.max(2,Math.min(4,Math.round(w/.52)));
    const soilY=rim+.032;
    for(let i=0;i<cols;i++){
      const u=cols===1?0:((i+.5)/cols-.5);
      const px=x+u*w*.74;
      const pz=z+Math.sin(i*2.3+seedOffset)*d*.18;
      const rad=Math.min(.25,Math.max(.15,Math.min(w/(cols*1.65),d*.46)));
      leafRosette(px,soilY,pz,rad,rad*1.06,i+seedOffset);
      const col=i%3===0?secondary:i%3===1?primary:tertiary;
      if((i+seedOffset)%3===0){
        flowerSpike(px,soilY+.04,pz-d*.10,rad*2.60,col,i*1.4);
        cuppedFlower(px+rad*.36,soilY+.04,pz+d*.14,rad*.45,rad*1.18,primary,i*2.1);
      }else if((i+seedOffset)%3===1){
        bloomDome(px,soilY+.10,pz,rad*.64,col,primary,i*1.2);
      }else{
        cuppedFlower(px-rad*.22,soilY+.04,pz+d*.08,rad*.49,rad*1.34,col,i*.9);
        cuppedFlower(px+rad*.28,soilY+.04,pz-d*.08,rad*.41,rad*1.08,secondary,i*2.3);
      }
    }
  }

  function climbingTrellis(x,z,w,h,bloomCol){
    for(const u of [-.5,0,.5])box(x+u*w,h*.5,z,.052,h,.052,pal.wood);
    for(let r=1;r<=3;r++)box(x,h*(r/3.4),z,w+.06,.042,.042,pal.wood);
    for(let k=0;k<5;k++){
      const fx=x+Math.sin(k*2.1+variant)*w*.36,fy=.38+k*(h-.48)/4.4;
      puff(fx,fy,z+.065,.14,.135,.10,foliageTones[(k+variant)%foliageTones.length],0);
      if(k%2===0)cuppedFlower(fx,fy+.02,z+.11,.082,.06,bloomCol,k*1.3);
    }
  }

  function gardenBench(x,z,w=.96,backed=true){
    const legCol=era==='ancient'?pal.stone:pal.metal;
    box(x,.34,z,w,.085,.34,pal.wood);
    for(const a of [-1,1]){
      box(x+a*(w*.37),.17,z,.075,.34,.28,legCol);
      if(backed)box(x+a*(w*.37),.52,z-.14,.058,.44,.062,legCol);
    }
    if(backed){
      box(x,.60,z-.15,w+.02,.09,.052,pal.wood);
      box(x,.47,z-.145,w+.02,.075,.048,pal.wood);
    }
  }

  function gardenLantern(x,z,h=1.42){
    const col=era==='ancient'?pal.wood:pal.metal;
    cyl(x,.08,z,.14,.18,.16,pal.stone,6);
    cyl(x,h*.5,z,.042,.058,h,col,6);
    box(x,h+.11,z,.20,.24,.20,0xffe7a8);
    box(x,h+.25,z,.27,.065,.27,col);
    cyl(x,h+.32,z,.01,.11,.09,col,5);
  }

  function featureNook(x,z,availW){
    const w=Math.min(1.18,Math.max(.74,availW*.76));
    switch(era){
      case 'ancient':
        if(role==='civic'||role==='landmark'){
          cyl(x,.28,z,.24,.30,.56,pal.stone,7);
          cyl(x,.59,z,.30,.24,.09,pal.edge,7);
          puff(x,.66,z,.16,.14,.16,0xe07b39,0);
          pottedSpecimen(x+.42,z-.06,.19,.42,'amphora',primary,variant+3);
        }else{
          box(x,.03,z,w,.055,.68,0xa67c4f);
          box(x,.062,z,w*.82,.015,.54,0xc4aa78);
          for(const a of [-1,1])cyl(x+a*(w*.30),.16,z-.16,.13,.15,.26,pal.stone,6);
          pottedSpecimen(x-sideSign*(w*.34),z+.12,.17,.38,'amphora',secondary,variant+2);
        }
        break;
      case 'medieval':
        if(role==='civic'||role==='landmark'){
          pottedSpecimen(x-.18,z,.26,.54,'topiary',primary,variant+1);
          gardenLantern(x+.34,z-.08,1.48);
        }else{
          cyl(x,.26,z-.05,.12,.22,.52,pal.stone,7);
          box(x,.55,z-.05,.68,.085,.46,pal.stone);
          for(let i=0;i<4;i++)for(let j=0;j<3;j++)
            box(x-.21+i*.14,.60,z-.17+j*.12,.135,.014,.115,(i+j)%2?0x665041:0xcab288);
          cyl(x-.15,.635,z-.16,.042,.046,.055,0x5f4234,5);
          cyl(x+.14,.635,z+.05,.042,.046,.055,0xd19b58,5);
          box(x,.23,z+.30,.48,.075,.22,pal.wood);
          for(const a of [-1,1])box(x+a*.17,.11,z+.30,.07,.22,.18,pal.wood);
        }
        break;
      case 'sailing':
        gardenBench(x,z,Math.min(.94,w),true);
        if(availW>=1.45)pottedSpecimen(x-sideSign*(w*.58),z-.04,.22,.46,'citrus',primary,variant+4);
        break;
      case 'industrial':
        if(role==='residential'&&variant%3===0&&availW>=1.35){
          const y=.34;
          box(x,.045,z,1.16,.09,.54,0x8f8372);
          cyl(x,.19,z,.10,.15,.34,pal.metal,7);
          box(x,y,z,1.04,.082,.20,0xbd6541,0,0,.12);
          for(const a of [-1,1]){
            box(x+a*.44,y+a*.054+.062,z,.23,.075,.26,pal.wood);
            box(x+a*.25,y+a*.032+.12,z,.048,.22,.056,pal.metal);
            box(x+a*.25,y+a*.032+.22,z,.075,.052,.20,pal.metal);
          }
        }else{
          gardenBench(x,z,Math.min(1.02,w),true);
          if(role==='civic'||role==='landmark')gardenLantern(x-sideSign*(w*.56),z-.06,1.58);
        }
        break;
      case 'modern':
        box(x,.22,z,w,.44,.42,pal.edge);
        box(x,.46,z,w*.94,.065,.38,pal.wood);
        cyl(x+sideSign*(w*.56),.32,z,.065,.072,.64,pal.metal,6);
        cyl(x+sideSign*(w*.56),.58,z,.056,.056,.12,0xfff0c4,6);
        break;
    }
  }

  const bedKind=era==='ancient'?'wild':era==='medieval'?'stone':era==='sailing'?'stone':era==='industrial'?'brick':'modern';
  const potStyle=era==='ancient'?'amphora':era==='medieval'?'pot':era==='sailing'?'amphora':era==='industrial'?'urn':'modernPot';
  const workPot=era==='ancient'?'amphora':era==='modern'?'modernPot':'barrel';

  const bedDepth=Math.min(.78,Math.max(.36,frontReach*.62));
  const bedZ=Math.min(frontReach*.54,bedDepth*.58+.10);

  // 1. Entryway guardian pots / urns flanking the open doorway
  if(wingW>=.55){
    const potR=Math.min(.24,Math.max(.14,frontReach*.20));
    const potH=potR*(potStyle==='urn'?2.15:1.85);
    const guardX=entryHalf+potR+.10;
    const guardZ=Math.min(frontReach*.42,potR+.12);
    if(guardX+potR<=wQ/2+.04){
      const styleA=role==='workshop'?workPot:(era==='sailing'&&role==='residential'?'citrus':potStyle);
      pottedSpecimen(sideSign*guardX,guardZ,potR,potH,styleA,primary,variant+1);
      if(role==='civic'||role==='landmark'||(role==='commercial'&&wingW>=.90)||(role==='residential'&&wingW>=1.05)){
        pottedSpecimen(-sideSign*guardX,guardZ,potR,potH,styleA,secondary,variant+3);
      }
    }
  }

  // 2. Main front garden wings utilizing the 10–20% perimeter reserve
  const usableStart=entryHalf+(wingW>=.95?.56:.16);
  const usableEnd=wQ/2-.10;
  const wingSpan=Math.max(0,usableEnd-usableStart);
  const wingCenter=(usableStart+usableEnd)/2;

  if(wingSpan>=.50){
    const mainW=Math.min(2.35,Math.max(.58,wingSpan*.92));
    flowerBed(sideSign*wingCenter,bedZ,mainW,bedDepth,bedKind,variant);
    if((role==='residential'||role==='civic'||role==='landmark')&&wingSpan>=.92){
      featureNook(-sideSign*wingCenter,bedZ+.04,wingSpan);
    }else if(role==='workshop'){
      pottedSpecimen(-sideSign*wingCenter,bedZ,.22,.44,workPot,secondary,variant+5);
    }else{
      flowerBed(-sideSign*wingCenter,bedZ,Math.min(1.95,mainW*.88),bedDepth*.94,bedKind,variant+2);
    }
    if((role==='residential'||role==='civic')&&wingSpan>=1.10&&era!=='ancient'){
      climbingTrellis(sideSign*(usableEnd-.34),.06,Math.min(.92,wingSpan*.40),era==='modern'?1.55:1.76,primary);
    }
  }else if(wingW>=.38){
    const cx=entryHalf+wingW*.52;
    flowerBed(sideSign*cx,bedZ,Math.max(.44,wingW*.84),bedDepth*.90,bedKind,variant);
    // Balance compact cottages with an earthenware/ceramic pot + 3D blooms on the opposite wing
    const sPotR=Math.min(.19,Math.max(.13,wingW*.26));
    pottedSpecimen(-sideSign*cx,bedZ,sPotR,sPotR*1.85,role==='workshop'?workPot:potStyle,secondary,variant+4);
  }

  // 3. Side yard accents along building flanks inside the reserved side border
  if(sideReach>=.24&&dQ>=2.6){
    const flankDepth=Math.min(.50,Math.max(.24,sideReach*.72));
    const flankX=wQ/2+flankDepth*.52;
    const flankLen=Math.min(1.70,Math.max(.72,dQ*.26));
    const flankZ=-dQ*.36;
    if(role!=='workshop'||dQ>=4.2){
      flowerBed(sideSign*flankX,flankZ,flankDepth,flankLen,bedKind,variant+4);
      if(role==='residential'||role==='civic'||role==='landmark'){
        const sPotR=Math.min(.21,sideReach*.44);
        pottedSpecimen(-sideSign*flankX,flankZ+.35,sPotR,sPotR*1.85,potStyle,tertiary,variant+6);
        if(dQ>=5.2)pottedSpecimen(-sideSign*flankX,flankZ-.75,sPotR*.92,sPotR*1.75,potStyle,primary,variant+8);
      }
    }
  }

  if(!geos.length)return null;
  const result=mergeGeometries(geos,false);
  geos.forEach(g=>g.dispose());
  result.computeBoundingBox();
  templates.set(key,result);
  return result;
}

/**
 * Exquisite 3D building frontage & perimeter landscaping built at true 1:1
 * undistorted world scale inside each building's 10%–20% perimeter reserve.
 * Local +Z is the facade. Central entrance stays wide open.
 */
export function buildingPlanting(era,bounds,seed,options={}){
  const m=perimeterMetrics(era,bounds,options);
  if(!m)return null;
  const variant=(seed>>>0)%6;
  const wQ=Math.max(1.5,Math.floor(m.width*2)/2);
  const dQ=Math.max(1.0,Math.floor(m.depth*2)/2);
  const geo=buildGeometry(era,m.role,wQ,dQ,variant);
  if(!geo)return null;
  const mesh=new T.Mesh(geo,material);
  mesh.name='建筑庭园花饰';
  mesh.userData.frontage=m.role;
  mesh.userData.reservedRatio=m.reservedRatio;
  mesh.scale.set(1,1,1);
  mesh.position.set(m.center,m.base-.012,m.front);
  mesh.receiveShadow=true;
  mesh.castShadow=true;
  return mesh;
}
