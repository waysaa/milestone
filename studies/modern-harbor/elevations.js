import * as T from 'three';

// The outer masonry, the return into the opening and the recessed pane occupy
// different planes. Short clipped corners stay solid instead of squeezing in a window.
const frameMaterial = new T.MeshStandardMaterial({vertexColors:true,roughness:.74,metalness:.06});
const paneMaterial = new T.MeshStandardMaterial({vertexColors:true,roughness:.20,metalness:.29,envMapIntensity:1.55});
const evening = {value:0};
paneMaterial.onBeforeCompile = shader => {
  shader.uniforms.evening = evening;
  shader.vertexShader = 'attribute float room; varying float roomId; varying vec2 paneUV; varying vec3 paneEye; varying float floorHeight;\n' + shader.vertexShader;
  shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `
    #include <project_vertex>
    mat4 facadeModel = modelMatrix;
    #ifdef USE_INSTANCING
      facadeModel *= instanceMatrix;
    #endif
    vec3 outside = normalize(mat3(facadeModel)*objectNormal);
    vec3 right = normalize(cross(vec3(0.,1.,0.),outside));
    vec3 pos = (facadeModel*vec4(transformed,1.)).xyz;
    vec3 eye = normalize(cameraPosition-pos);
    paneEye = vec3(dot(eye,right),dot(eye,cross(outside,right)),max(.18,dot(eye,outside)));
    paneUV = uv; roomId = room; floorHeight=pos.y;`);
  shader.fragmentShader = 'varying float roomId; varying vec2 paneUV; varying vec3 paneEye; varying float floorHeight; uniform float evening;\n' + shader.fragmentShader;
  shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
    #include <color_fragment>
    // Trace the view through each pane into a shallow room. The ceiling, side
    // walls, back wall and blinds stay attached to their own depths as it turns.
    vec2 slope = -paneEye.xy / max(.18,paneEye.z);
    vec2 hit = (step(vec2(0.),slope) - paneUV) / (slope+vec2(.00001));
    float depth = max(0.,min(.40,min(hit.x,hit.y)));
    vec2 back = paneUV+slope*depth;
    float roomShade = depth>.397 ? .71 : (hit.x<hit.y ? .43 : (slope.y>0. ? .84 : .35));
    float jamb = smoothstep(.0,.13,min(min(back.x,1.-back.x),min(back.y,1.-back.y)));
    float uvScale = max(fwidth(paneUV.x),fwidth(paneUV.y));
    float roomDivider = smoothstep(.04,.07+uvScale*1.5,abs(back.x-fract(roomId*.63)));
    float blindEdge = 1.-.52*step(.66,roomId)*roomId;
    float blind = smoothstep(blindEdge-uvScale*.75-.005,blindEdge+uvScale*.75+.005,paneUV.y);
    float interior = mix(roomShade*(.79+.21*jamb)*(.76+.24*roomDivider),1.27,blind);
    float reveal = (1.-smoothstep(.06,.50,abs(back.x-.52)))*smoothstep(.60,.76,back.y);
    diffuseColor.rgb *= .78+.58*interior+.15*reveal;
    vec3 roomGlow = vec3(.95,.58,.255)*evening*step(.59,roomId)*interior*(.42+.45*roomDivider);`);
  shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += roomGlow + (1.-evening)*(.052+.13*smoothstep(5.,70.,floorHeight))*mix(vec3(.22,.48,.57),vec3(.61,.78,.89),clamp(.40+paneEye.x*.34+paneUV.y*.09,0.,1.))*interior;');
};
// Blender stores one seed and a unit-square UV for each authored window.
export function glazeLandmark(mesh){
  const {uv}=mesh.geometry.attributes,colors=[],rooms=[];
  const base=new T.Color(mesh.material.name==='Harbor glazing'?'#72a8ae':'#6899b0');
  for(let i=0;i<uv.count;i++){
    const u=uv.getX(i),seed=Math.floor((u+.001)/2),room=seed/37;
    uv.setX(i,u-2*seed);rooms.push(room);
    const k=.84+.29*room;
    colors.push(base.r*k,base.g*k,base.b*k);
  }
  mesh.geometry.setAttribute('room',new T.Float32BufferAttribute(rooms,1));
  mesh.geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));mesh.material=paneMaterial;
}
export function setWindowEvening(amount){evening.value=amount;}

const office = [
  ['#64949e','#8eabae','#425c62',2.20,2.78,.22,.11,.18],
  ['#7693ad','#d0c1a8','#586979',2.65,3.04,.34,.16,.23],
  ['#528980','#879d91','#384e49',2.36,2.88,.24,.13,.27],
  ['#778f9c','#dbc6a3','#655e55',2.75,3.20,.43,.24,.31],
  ['#6e9e93','#d6cebc','#586a60',2.85,3.02,.32,.18,.23],
  ['#678297','#8496a2','#404f61',2.10,3.12,.23,.12,.21]
];
const housing = [
  ['#829da1','#d6bb96','#887158',2.65,2.85,.38,.32,.35],
  ['#799294','#e4dacf','#968f7e',2.48,3.10,.34,.29,.35],
  ['#6d8786','#bf8668','#804e3b',2.45,2.85,.40,.36,.36],
  ['#829c99','#b4c3ae','#697e74',2.74,3.02,.35,.30,.33]
];
function kit([glass,wall,shadow,bay,floor,depth,pier,spandrel]){
  return {glass:new T.Color(glass),wall:new T.Color(wall),shadow:new T.Color(shadow),bay,floor,depth,pier,spandrel};
}
export const officeFinishes=office.map(kit),housingFinishes=housing.map(kit);

// Every face is flat shaded. Indexed quads share the four corners within a face.
function panels(glazed){
  const position=[],color=[],uv=[],rooms=[],index=[];
  return {
    quad(a,b,c,d,tint,seed=0){
      const start=position.length/3;
      for(const p of [a,b,c,d]){position.push(...p);color.push(tint.r,tint.g,tint.b);}
      if(glazed){uv.push(0,0,1,0,1,1,0,1);rooms.push(seed,seed,seed,seed);}
      index.push(start,start+1,start+2,start,start+2,start+3);
    },
    send(mesh){
      if(!index.length)return;
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(position,3));
      g.setAttribute('color',new T.Float32BufferAttribute(color,3));
      if(glazed){g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('room',new T.Float32BufferAttribute(rooms,1));}
      g.setIndex(index);g.computeVertexNormals();mesh.surface(g,glazed?paneMaterial:frameMaterial);
    }
  };
}
// A detached house has individually placed sashes. Batch their panes together
// while sharing the same daylight reflections and evening rooms as the towers.
export function houseWindowPanels(){return panels(true);}
const lerp=T.MathUtils.lerp;
export function elevation(mesh,kit,bottom,top,y0,y1){
  const shell=panels(false),glass=panels(true),tint=new T.Color();
  const floors=Math.max(1,Math.round((y1-y0)/kit.floor));
  for(let i=0;i<bottom.length;i++){
    const j=(i+1)%bottom.length,a=bottom[i],b=bottom[j],c=top[j],d=top[i];
    const dx=b[0]-a[0],dz=b[1]-a[1],width=Math.hypot(dx,dz);
    function point(u,v,inset=0){
      return [lerp(lerp(a[0],b[0],u),lerp(d[0],c[0],u),v)+inset*dz/width,
        lerp(y0,y1,v),lerp(lerp(a[1],b[1],u),lerp(d[1],c[1],u),v)-inset*dx/width];
    }
    if(width<.001)continue;
    if(width<.92){shell.quad(point(0,0),point(1,0),point(1,1),point(0,1),kit.wall);continue;}
    const bays=Math.max(1,Math.round(width/kit.bay));
    for(let row=0;row<floors;row++)for(let col=0;col<bays;col++){
      const u=col/bays,v=row/floors,U=(col+1)/bays,V=(row+1)/floors;
      const margin=kit.pier*.5/bays,sill=kit.spandrel*.73/floors,lintel=kit.spandrel*.27/floors;
      const outer=[point(u,v),point(U,v),point(U,V),point(u,V)];
      const edge=(depth)=>[point(u+margin,v+sill,depth),point(U-margin,v+sill,depth),
        point(U-margin,V-lintel,depth),point(u+margin,V-lintel,depth)];
      const lip=edge(0),back=edge(kit.depth);
      for(let k=0;k<4;k++){
        const l=(k+1)%4;
        shell.quad(outer[k],outer[l],lip[l],lip[k],kit.wall);
        shell.quad(lip[k],lip[l],back[l],back[k],k===0?kit.wall:kit.shadow);
      }
      const hash=Math.sin(a[0]*.79+a[1]*1.47+y0*.71+row*38.63+col*73.71+i)*4153.37;
      const seed=hash-Math.floor(hash);
      glass.quad(...back,tint.copy(kit.glass).multiplyScalar(.78+.37*seed),seed);
    }
  }
  shell.send(mesh);glass.send(mesh);
}
