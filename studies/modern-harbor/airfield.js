import * as T from 'three';
import {airlinerModel} from './airliner.js';

// Contiguous top faces. The connectors terminate at the runway and taxiway edges.
// UVs are in airport coordinates so paint and expansion joints share the pavement's depth.
const runway=[[209.5,255.1],[432.5,255.1],[432.5,264.9],[209.5,264.9]];
const taxiway=[[213,278.8],[422,278.8],[422,285.2],[213,285.2]];
const apron=[[296.5,285.2],[375.5,285.2],[375.5,316],[296.5,316]];
const exits=[
  [[213,264.9],[231,264.9],[225,271],[226,274],[238,278.8],[213,278.8]],
  [[400,264.9],[421,264.9],[421,278.8],[396,278.8],[408,274],[411,269]],
];
export const airfieldPaving=[runway,taxiway,apron,...exits];
export const pavementHeight=.30;

// Sample the projected aircraft directly on the pavement so a moving shadow
// follows the wing outline and can never fight the runway for depth.
const aircraft=Array.from({length:3},()=>new T.Vector4(0,0,100,0));
const sunlight=new T.Vector2();
export function moveAircraftShadow(index,position,yaw){
  aircraft[index].set(position.x,position.z,position.y-pavementHeight,yaw);
}
export function hideAircraftShadow(index){aircraft[index].z=100;}
export function airfieldSun(light){
  const d=light.position.clone().sub(light.target.position);
  sunlight.set(-d.x/d.y,-d.z/d.y);
}
function aircraftShade(material){
  const c=document.createElement('canvas');c.width=c.height=256;
  const ctx=c.getContext('2d'),hull=airlinerModel(0),p=hull.attributes.position;
  ctx.fillStyle='white';
  const mask=document.createElement('canvas');mask.width=mask.height=256;
  // Fill each triangle individually so opposite windings cannot cancel.
  for(let i=0;i<p.count;i+=3){
    ctx.beginPath();ctx.moveTo(128+p.getX(i)*256/18,128+p.getZ(i)*256/18);
    for(const j of [i+1,i+2])ctx.lineTo(128+p.getX(j)*256/18,128+p.getZ(j)*256/18);
    ctx.closePath();ctx.fill();
  }
  hull.dispose();
  const blur=mask.getContext('2d');blur.filter='blur(2.2px)';blur.drawImage(c,0,0);
  const silhouette=new T.CanvasTexture(mask);
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{aircraft:{value:aircraft},sunSlope:{value:sunlight},silhouette:{value:silhouette}});
    shader.vertexShader='varying vec2 airfieldXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n airfieldXZ=position.xz;');
    shader.fragmentShader='varying vec2 airfieldXZ; uniform vec4 aircraft[3]; uniform vec2 sunSlope; uniform sampler2D silhouette;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',`
      #include <lights_fragment_end>
      float shade=0.;
      for(int i=0;i<3;i++){
        vec4 ac=aircraft[i]; vec2 diff=airfieldXZ-ac.xy-sunSlope*(ac.z+1.32);
        float cs=cos(ac.w),sn=sin(ac.w);
        vec2 local=vec2(cs*diff.x-sn*diff.y,sn*diff.x+cs*diff.y);
        local/=i==2?vec2(.96,.92):i==1?vec2(1.02,1.06):vec2(1.);
        vec2 st=.5+vec2(local.x,-local.y)/(18.+ac.z*.026);
        if(ac.z<29. && all(lessThan(abs(st-.5),vec2(.50)))){
          shade=max(shade,texture2D(silhouette,st,ac.z*.10).a*(1.-smoothstep(9.,29.,ac.z)));
        }
      }
      reflectedLight.directDiffuse*=1.-.85*shade;
      reflectedLight.indirectDiffuse*=1.-.11*shade;`);
  };
}

export function paveAirfield(mesh){
  const x0=208,z0=254,width=226,depth=64;
  const c=document.createElement('canvas');c.width=4096;c.height=1024;
  const g=c.getContext('2d');
  g.scale(c.width/width,c.height/depth);g.translate(-x0,-z0);
  const rect=(x,z,w,d,color)=>{g.fillStyle=color;g.fillRect(x,z,w,d);};
  const paint='#eee9d8',gold='#e6c36d';
  rect(x0,z0,width,depth,'#757e78');
  rect(x0,z0,width,264.9-z0,'#535f63');
  rect(296.5,285.2,79,32,'#a6aaa0');
  for(const z of [255.45,264.38])rect(210.3,z,221.4,.17,paint);
  for(let x=232;x<414;x+=7)rect(x,259.87,3.3,.26,paint);
  for(const x of [215,422])for(let k=-3;k<=3;k++)rect(x,259.76+k*1.03,5.2,.48,paint);
  for(const [x,text,angle] of [[226,'09',Math.PI/2],[416,'27',-Math.PI/2]]){
    g.save();g.translate(x,260);g.rotate(angle);g.fillStyle=paint;
    g.font='bold 3.2px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(text,0,0);g.restore();
  }
  g.save();g.beginPath();g.rect(x0,264.9,width,depth);g.clip();
  g.strokeStyle=gold;g.lineWidth=.15;g.beginPath();g.moveTo(233,260);
  g.bezierCurveTo(216,260,209,282,234,282);g.lineTo(393,282);
  g.bezierCurveTo(416,282,427,262,400,260);g.stroke();g.restore();
  g.lineWidth=.15;g.strokeStyle=gold;
  for(let x=298;x<375;x+=7)rect(x,285.2,.075,30.8,'#90978e');
  for(let z=286;z<316;z+=5.9)rect(296.5,z,79,.075,'#90978e');
  for(const x of [312,329,346,363]){
    g.beginPath();g.moveTo(x-4,282);g.quadraticCurveTo(x,282,x,287);g.lineTo(x,303);g.stroke();
    rect(x-1.59,303,3.18,.18,gold);
    for(const side of [-1,1]){
      rect(x+side*6.5,294,.16,12,paint);
      rect(side<0?x-6.5:x+2,306,4.66,.16,paint);
    }
    for(let k=0;k<3;k++)rect(x-.68,299+k*1.58,1.36,.15,gold);
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
  const material=new T.MeshStandardMaterial({map,roughness:.96});
  aircraftShade(material);
  for(const polygon of airfieldPaving){
    const geometry=new T.ShapeGeometry(new T.Shape(polygon.map(([x,z])=>new T.Vector2(x,-z))));
    geometry.rotateX(-Math.PI/2);geometry.translate(0,pavementHeight,0);
    const {position,uv}=geometry.attributes;
    for(let i=0;i<uv.count;i++)uv.setXY(i,(position.getX(i)-x0)/width,1-(position.getZ(i)-z0)/depth);
    mesh.surface(geometry,material);
  }
}
