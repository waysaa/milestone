import * as T from 'three';

// Paint the road into the actual ground material. Its screen depth, shadows
// and sample position stay identical to the terrain as the camera rotates.
export function tradeStreets(model,survey){
  const {plots,streets,links}=survey.trade,points=[...streets.flatMap(s=>[s.start,...s.points]),...links.flatMap(s=>s.path)];
  const xmin=Math.min(...points.map(p=>p[0]))-23,zmin=Math.min(...points.map(p=>p[1]))-14;
  const span=Math.max(...points.map(p=>Math.max(p[0]-xmin+23,p[1]-zmin+12)));
  const canvas=document.createElement('canvas');canvas.width=canvas.height=1536;
  const ctx=canvas.getContext('2d'),scale=canvas.width/span;
  const texture=new T.CanvasTexture(canvas);texture.flipY=false;texture.wrapS=texture.wrapT=T.ClampToEdgeWrapping;
  const mat=model.getObjectByName('Mainland').material,original=mat.onBeforeCompile.bind(mat);
  mat.onBeforeCompile=shader=>{
    original(shader);shader.uniforms.yardRoads={value:texture};
    shader.vertexShader='varying vec2 yardUV;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nyardUV=(position.xz-vec2('+xmin.toFixed(5)+','+zmin.toFixed(5)+'))/'+span.toFixed(5)+';');
    shader.fragmentShader=`uniform sampler2D yardRoads;varying vec2 yardUV;
      float paverHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float groundGrain(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        float n=mix(mix(paverHash(i),paverHash(i+vec2(1,0)),f.x),mix(paverHash(i+vec2(0,1)),paverHash(i+1.),f.x),f.y);
        return mix(n,.5,smoothstep(.12,.88,max(fwidth(p.x),fwidth(p.y))));
      }
      `+shader.fragmentShader.replace('#include <color_fragment>',
      `#include <color_fragment>
       vec3 paint=texture2D(yardRoads,yardUV).rgb;
       vec2 p=yardUV*${span.toFixed(3)};
       float grain=.45*groundGrain(p*.83)+.55*groundGrain(p*4.7);
       vec3 earth=mix(vec3(.43,.34,.214),vec3(.53,.438,.299),paint.g);
       vec2 stone=p/vec2(.86,.52);
       vec2 footprint=max(fwidth(stone),vec2(.001));
       stone.x+=.5*mod(floor(stone.y),2.);
       vec2 seam=min(fract(stone),1.-fract(stone));
       vec2 edge=1.-smoothstep(vec2(.012),.035+footprint,seam);
       float grout=max(edge.x,edge.y)*(1.-smoothstep(.10,.68,max(footprint.x,footprint.y)));
       earth=mix(earth,vec3(.41,.39,.34)*(.91+.17*grain-.22*grout),paint.b);
       diffuseColor.rgb=mix(diffuseColor.rgb,earth*(.92+.12*grain),paint.r*.94);`);
  };mat.customProgramCacheKey=()=>'tidal-trade-roads';mat.needsUpdate=true;
  function stroke(points,width,color){
    if(points.length<2)return;ctx.lineWidth=width;ctx.strokeStyle=color;ctx.beginPath();
    points.forEach(([x,z],i)=>i?ctx.lineTo(x,z):ctx.moveTo(x,z));ctx.stroke();
  }
  const ground=model.getObjectByName('Mainland').geometry;
  const stairs=streets.map(s=>{
    const [x,z]=s.start,[u,v]=s.exit;
    const floor=survey.trade.original(u,v,s.ward<=survey.geography.joint?-1:1).h;
    const dx=u-x,dz=v-z,length=Math.hypot(dx,dz),n=8,h=s.accessHeight;
    const group=new T.Group(),material=new T.MeshStandardMaterial({color:0xb7a58b,roughness:1});
    for(let i=0;i<n;i++){
      const top=h+(floor-h)*((i+.5)/n),bottom=Math.min(floor,h)-.24;
      const tread=new T.Mesh(new T.BoxGeometry(1.36,Math.max(.14,top-bottom),length/n),material);
      tread.position.set(x+(i+.5)*dx/n,(top+bottom)/2,z+(i+.5)*dz/n);tread.rotation.y=Math.atan2(dx,dz);
      tread.receiveShadow=true;group.add(tread);
    }
    group.name='Trade_steps_'+s.ward;model.add(group);return group;
  });
  return visible=>{
    ground.userData.stageYards(visible);
    ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#000';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.setTransform(scale,0,0,scale,-xmin*scale,-zmin*scale);ctx.lineCap='round';ctx.lineJoin='round';
    for(const p of plots){
      if(!visible.has(p.members[0]))continue;
      // Fill the working apron between the sheds as each bench or store opens.
      // The same texture holds timber yards, swept gravel and paved scale courts.
      const tint=['#b37418','#c29ccc','#cd9bdd','#c59a93','#be841e','#ba8790'][p.ward];
      for(const id of p.members){
        if(!visible.has(id))continue;
        const r=survey.trade.buildings[id-219],[x,,z]=r.position;
        stroke([[p.x,p.z],[p.x,z],[x,z]],4.9,tint);
      }
    }
    for(const {path,ends} of links)if(ends.every(id=>visible.has(id))){
      stroke(path,2.02,'#b97610');stroke(path,1.31,'#d59110');
    }
    for(const [i,street] of streets.entries()){
      const open=street.plots.filter(p=>visible.has(p.members[0]));
      stairs[i].visible=!!open.length;if(!open.length)continue;
      const path=street.points.slice(0,Math.max(...open.map(p=>p.streetEnd)));
      stroke(path,2.75,'#a80000');stroke(path,2.02,'#e68400');
    }
    for(const p of plots)if(visible.has(p.members[0])){
      stroke([p.entry,[p.x+p.sign*3.8,p.z]],1.85,'#eb8800');
      stroke([[p.x,p.z-4.2],[p.x,p.z+4.2]],1.63,'#ee9a00');
      for(let k=0;k<p.members.length;k++)if(visible.has(p.members[k])){
        const r=survey.trade.buildings[p.members[k]-219],[x,,z]=r.position;
        if(k<4)stroke([[p.x,z],[x,z]],1.45,'#d47500');
      }
    }
    texture.needsUpdate=true;
  };
}
