import * as T from 'three';

const material=new T.MeshStandardMaterial({name:'residential-lawn',vertexColors:true,roughness:1,
  polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
const greens={
  ancient:[0x68803d,0x819650,0x929d5d],
  medieval:[0x668346,0x77954c,0x889b58],
  sailing:[0x5d7944,0x718b4c,0x849654],
  industrial:[0x557b40,0x6b8b4b,0x7d9355]
};

/**
 * A shallow front garden under the flowers and seats, with side strips against
 * the foundation. Local +Z is the facade. The current path remains exposed.
 * A sloping site can supply its local ground heights; skip abrupt drops.
 */
export function buildingLawn(era,[left,base,back,right,,front],seed,{groundAt}={}){
  const palette=greens[era],width=right-left,depth=front-back;
  if(!palette||!Number.isFinite(width+depth+base)||width<1.65||depth<1.05)return null;
  const color=palette.map(v=>new T.Color(v)),positions=[],colors=[],indices=[];
  const variant=(seed>>>0)%13;
  const apron=Math.min(1.14,Math.max(.53,width*.16));
  const wrap=Math.min(.68,Math.max(.26,width*.083));
  const center=(left+right)/2,entry=Math.min(width*.49,Math.max(1.24,width*.30));
  const level=Math.max(0,base),baseLift=era==='sailing'||era==='medieval'?.078:.052;
  const blades=[];
  function surface(x,z){return (groundAt?.(x,z)??level)+baseLift;}
  function tuft(x,z,y,k){
    for(let j=0;j<2;j++){
      const a=k*1.87+j*1.54,dx=Math.cos(a)*.035,dz=Math.sin(a)*.035;
      blades.push({p:[[x-dx,y-.008,z-dz],[x+dx,y-.008,z+dz],[x+dz*.75,y+.102+(k%3)*.026,z-dx*.75]],k});
    }
  }
  function strip(a,b,out,reaches,steps){
    for(let i=0;i<steps;i++){
      function row(k){
        const f=k/steps,[x,z]=[T.MathUtils.lerp(a[0],b[0],f),T.MathUtils.lerp(a[1],b[1],f)];
        const r=reaches(k,steps);
        return [[x,z],[x+out[0]*r*.49,z+out[1]*r*.49],[x+out[0]*r,z+out[1]*r]];
      }
      const vertices=[...row(i),...row(i+1)].map(([x,z])=>[x,surface(x,z),z]);
      const ys=vertices.map(v=>v[1]);
      if(ys.some(y=>!Number.isFinite(y))||Math.min(...ys)<level-.34||Math.max(...ys)>level+.42||
        Math.max(...ys)-Math.min(...ys)>.20)continue;
      const start=positions.length/3;
      const mid=vertices[1],next=vertices[4],weight=.30+.14*((i+variant)%3);
      if(i%2===0)tuft(T.MathUtils.lerp(mid[0],next[0],weight),
        T.MathUtils.lerp(mid[2],next[2],weight),T.MathUtils.lerp(mid[1],next[1],weight),i+variant);
      vertices.forEach((p,j)=>{
        positions.push(...p);
        const m=j%3,c=color[m===2?2:(i+variant+(j>=3?1:0))%2];
        colors.push(c.r,c.g,c.b);
      });
      for(let j=0;j<2;j++){
        let p=j,q=j+1,r=j+3,s=j+4;
        if((vertices[q][2]-vertices[p][2])*(vertices[r][0]-vertices[p][0])-
          (vertices[q][0]-vertices[p][0])*(vertices[r][2]-vertices[p][2])<0)[q,r]=[r,q];
        indices.push(start+p,start+q,start+r,start+q,start+s,start+r);
      }
    }
  }
  const scallop=(n,k)=>.86+.11*Math.sin(n*2.19+variant+k);
  // The outer corners taper, but both wings still link to their side strip.
  for(const side of [-1,1]){
    const edge=side<0?left:right,inner=center+side*entry/2;
    const tuck=Math.min(.38,width*.079),join=front-.32;
    strip([edge+(width>=2.25?side*wrap*.64:0),join],[inner,join],[0,1],
      (n,k)=>.13+apron*(n===0?.76:n===k?.44:scallop(n,side)),5);
    if(width>=2.25){
      const wall=edge-side*tuck;
      strip([wall,join],[wall,front-depth*.80],[side,0],
        (n,k)=>tuck+wrap*(n===0?.64:n===k?.12:scallop(n,side)),6);
    }
  }
  if(!indices.length)return null;
  const surfaceVertices=positions.length/3;
  for(const {p,k} of blades){
    const start=positions.length/3,c=color[k%2].clone().multiplyScalar(k%3===0?1.12:.77);
    for(const v of p){positions.push(...v);colors.push(c.r,c.g,c.b);}
    indices.push(start,start+1,start+2);
    for(const v of [...p].reverse()){positions.push(...v);colors.push(c.r,c.g,c.b);}
    indices.push(start+3,start+4,start+5);
  }
  const geometry=new T.BufferGeometry();
  geometry.userData.surfaceVertices=surfaceVertices;
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh=new T.Mesh(geometry,material);
  mesh.name='住宅草地';
  mesh.userData.residentialGround=true;
  mesh.receiveShadow=true;
  return mesh;
}
