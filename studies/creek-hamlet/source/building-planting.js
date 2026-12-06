import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.89});
const templates=new Map();
const foliage=[0x53732b,0x79963b,0x477345,0x98ad4d];
const flowers=[0xe45166,0xffc447,0xd782cb,0xffe9b6,0x6f88df];
const styles={
  ancient:{edge:0x96816b,soil:0x696043,wood:0x806044,metal:0x6b624f},
  medieval:{edge:0x9f8772,soil:0x614731,wood:0x98633e,metal:0x625854},
  sailing:{edge:0xb86f4b,soil:0x6e4c33,wood:0x94704d,metal:0x56716c},
  industrial:{edge:0xac654b,soil:0x65523a,wood:0x9b7247,metal:0x456a5b}
};

function geometryFor(era,variant,layout){
  const key=era+'/'+variant+'/'+layout;
  if(templates.has(key))return templates.get(key);
  const geos=[],{edge,soil,wood,metal}=styles[era];
  function add(g,color,x,y,z){
    const rgb=new T.Color(color),colors=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<colors.length;i+=3)rgb.toArray(colors,i);
    g.setAttribute('color',new T.BufferAttribute(colors,3));
    geos.push(g.translate(x,y,z));
  }
  const box=(x,y,z,w,h,d,c)=>add(new T.BoxGeometry(w,h,d),c,x,y,z);
  const cylinder=(x,y,z,t,b,h,c,segments=7)=>add(new T.CylinderGeometry(t,b,h,segments),c,x,y,z);
  const mound=(x,y,z,w,h,d,c)=>add(new T.SphereGeometry(1,5,3).scale(w,h,d),c,x,y,z);
  const side=variant%2===0?1:-1;
  const bedColor=flowers[variant%flowers.length],accent=flowers[(variant+2)%flowers.length];

  function bed(x,z,w,d,kind){
    const rim=kind==='wild'?.10:kind==='pot'?.53:kind==='box'?.31:.20;
    if(kind==='pot'){
      cylinder(x,rim/2,z,w*.44,w*.34,rim,edge,9);
      cylinder(x,rim,z,w*.51,w*.51,.065,edge,9);
      cylinder(x,rim+.043,z,w*.45,w*.45,.022,soil,9);
    }else{
      if(kind==='wild'){
        mound(x,rim*.18,z,w*.52,rim*.72,d*.49,soil);
        for(let i=0;i<4;i++){
          const a=(i+.32)*1.53;
          mound(x+Math.sin(a)*w*.40,.065,z+Math.cos(a)*d*.35,.10+(.11*i)% .062,.085,.10,edge);
        }
      }else{
        box(x,rim/2,z,w,rim,d,kind==='box'?wood:edge);
        box(x,rim+.009,z,w*.90,.025,d*.82,soil);
      }
      if(kind==='box'){
        for(const a of [-1,1])box(x+a*w*.40,rim*.51,z+d*.51,.075,rim*.95,.034,edge);
      }
    }
    const n=kind==='wild'?8:kind==='pot'?5:7;
    for(let i=0;i<n;i++){
      const u=(i+.5)/n-.5,v=Math.sin(i*2.4+variant)*.33;
      const px=x+u*w*.9,pz=z+v*d*.96,h=.15+((i*7+variant)%5)*.043;
      mound(px,rim+h*.40,pz,w/(n+1)*1.24,h*.68,d*.29,foliage[(i+variant)%foliage.length]);
      if(i%2===0){
        const leaf=new T.SphereGeometry(1,5,3).scale(w/(n+1)*.75,.038,d*.26).rotateY(i*1.8).rotateZ(.35);
        add(leaf,foliage[(i+variant+1)%foliage.length],px,rim+h*.80,pz+.04);
      }
      // Broad clustered heads remain readable when individual stems disappear.
      const c=i%3===0?accent:bedColor,r=Math.min(.115,w/(n+1)*.77);
      mound(px,rim+h*1.07,pz,r,r*.42,r*.98,c);
      if(i%2===0)mound(px+r*.61,rim+h*.89,pz+r*.49,r*.71,r*.37,r*.64,c);
    }
  }
  function seat(x,z,back){
    box(x,.31,z,.85,.12,.33,wood);
    for(const a of [-1,1])box(x+a*.30,.14,z,.095,.28,.25,era==='ancient'?edge:metal);
    if(back){
      for(const a of [-1,1])box(x+a*.30,.49,z-.13,.064,.42,.075,metal);
      box(x,.61,z-.135,.87,.12,.075,wood);
    }
  }
  function leisure(x){
    const z=.35;
    switch(era){
      case 'ancient': // A pair of low seats around a woven mat.
        box(x,.025,z,.89,.05,.63,0x9f754b);
        for(const a of [-1,1]){box(x+a*.30,.13,z-.17,.23,.26,.21,edge);}
        box(x,.051,z,.09,.009,.58,0xb9a273);
        break;
      case 'medieval': // Stone board-game table and a low wooden seat.
        cylinder(x,.25,z-.07,.11,.20,.50,edge);
        box(x,.53,z-.07,.66,.09,.42,edge);
        for(let i=0;i<4;i++)for(let j=0;j<3;j++)
          box(x-.21+i*.14,.58,z-.19+j*.12,.138,.01,.118,(i+j)%2?0x6d5647:0xc5ab80);
        cylinder(x-.15,.61,z-.18,.044,.048,.043,0x6b4c3d,6);
        cylinder(x+.13,.61,z+.04,.044,.048,.043,0xc89456,6);
        break;
      case 'sailing': // Harbor-side sitting nook.
        seat(x,z,true);
        break;
      case 'industrial': // Use a seesaw on some of the larger lots; elsewhere a bench.
        if(variant%3===0){
          const y=.33;
          box(x,.04,z,1.13,.08,.51,0x8e8271);
          cylinder(x,.19,z,.10,.15,.34,metal);
          add(new T.BoxGeometry(.99,.085,.20).rotateZ(.13),0xbb6843,x,y,z);
          for(const a of [-1,1]){
            box(x+a*.42,y+a*.054+.062,z,.23,.075,.26,wood);
            box(x+a*.24,y+a*.032+.12,z,.048,.22,.059,metal);
            box(x+a*.24,y+a*.032+.22,z,.075,.052,.20,metal);
          }
        }else seat(x,z,true);
        break;
    }
  }

  const kind=era==='ancient'?'wild':era==='medieval'?'stone':era==='sailing'?'pot':'box';
  if(layout==='small'){
    bed(side*1.23,.28,kind==='pot'?.68:1.01,.48,kind);
  }else if(layout==='frontage'){
    bed(side*1.20,.26,kind==='pot'?.79:1.07,.47,kind);
    if(kind==='pot')bed(side*.67,.19,.35,.35,kind);
  }else{
    bed(side*1.23,.28,kind==='pot'?.83:1.07,.49,kind);
    if(era!=='ancient')bed(side*.69,.21,.36,.35,'pot');
    else bed(side*.74,.12,.34,.32,'wild');
    if(layout==='yard')leisure(-side*1.12);
    else bed(-side*1.19,.24,kind==='pot'?.64:.82,.43,kind);
  }
  const result=mergeGeometries(geos);
  geos.forEach(g=>g.dispose());
  result.computeBoundingBox();
  templates.set(key,result);
  return result;
}

/**
 * Local +Z is the facade. Keep a broad entrance between the two wings and
 * place the beds at the facade edge, not over the connecting street.
 */
export function buildingPlanting(era,[left,base,back,right,,front],seed,{residential=false}={}){
  const width=right-left,depth=front-back;
  if(!styles[era]||!Number.isFinite(width+depth+base)||width<1.35||depth<.85)return null;
  const variant=(seed>>>0)%6;
  const yardFits=era==='ancient'?width>=3.17&&depth>=1.9:width>=4.25&&depth>=2.65;
  const layout=width<2.35?'small':!residential?'frontage':yardFits?'yard':'garden';
  const xScale=Math.min(width/3.8,2.32);
  const scale=Math.min(1.38,Math.max(.52,Math.min(width*.24,depth*.45)));
  const mesh=new T.Mesh(geometryFor(era,variant,layout),material);
  mesh.name='墙脚花草';
  mesh.userData.frontage=layout;
  mesh.scale.set(xScale,scale,Math.min(residential?.86:.55,scale));
  mesh.position.set((left+right)/2,base-.018,front-.10*mesh.scale.z);
  mesh.receiveShadow=true;
  return mesh;
}
